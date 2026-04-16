from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pdfplumber

from matura_scraper.extractors.base import (
    BasePdfExtractor,
    normalize_whitespace,
    page_lines,
    page_raw_text,
)
from matura_scraper.schemas import RawArkuszTask, TaskType

_TASK_START_RE = re.compile(
    r"^(?:\d+(?:\.\d+)?\.\s*)?Zadanie\s+(?P<number>\d+(?:\.\d+)?)\.",
    re.IGNORECASE,
)
_POINTS_RE = re.compile(
    r"(?:\((?P<paren>\d+)\s*pkt(?:\.|)\)|(?P<bare>\d+)\s*pkt|(?P<range>\d+)\s*[-/\u2013\u2014]\s*(?P<range_max>\d+)\s*(?:pkt|)\))"
)
_ABCD_HINT_RE = re.compile(r"\b[A-D]\b(?:.*\b[A-D]\b){2,}", re.IGNORECASE)
_TF_HINT_RE = re.compile(r"\b(?:P\/F|prawda|fałsz|true|false)\b", re.IGNORECASE)


@dataclass(slots=True)
class ArkuszBlock:
    number: str
    page_number: int
    text: str
    heading_line: str


def _classify_task(block: str) -> TaskType | None:
    if _TF_HINT_RE.search(block) is not None:
        return TaskType.CLOSED_TF
    if _ABCD_HINT_RE.search(block) is not None:
        return TaskType.CLOSED_ABCD
    return None


def _extract_points(block: str) -> int | None:
    match = _POINTS_RE.search(block)
    if match is None:
        return None
    for group_name in ("paren", "bare", "range_max", "range"):
        value = match.group(group_name)
        if value is not None:
            return int(value)
    return None


def _split_blocks(text: str) -> list[tuple[str, str]]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    markers: list[tuple[str, int, str]] = []
    for index, line in enumerate(lines):
        match = _TASK_START_RE.search(line)
        if match is None:
            continue
        if _extract_points(line) is None:
            continue
        markers.append((match.group("number"), index, line))

    blocks: list[tuple[str, str]] = []
    for index, (number, start, _heading_line) in enumerate(markers):
        end = markers[index + 1][1] if index + 1 < len(markers) else len(lines)
        blocks.append((number, "\n".join(lines[start:end]).strip()))
    return blocks


def _drop_group_headers(tasks: list[RawArkuszTask]) -> list[RawArkuszTask]:
    numbers = {task.number for task in tasks}
    return [
        task for task in tasks if not any(other.startswith(f"{task.number}.") for other in numbers)
    ]


def _dedupe_tasks(tasks: list[RawArkuszTask]) -> list[RawArkuszTask]:
    deduped: dict[str, RawArkuszTask] = {}
    for task in tasks:
        current = deduped.get(task.number)
        if current is None or len(task.source_text) > len(current.source_text):
            deduped[task.number] = task
    return sorted(
        deduped.values(),
        key=lambda task: tuple(int(part) for part in task.number.split(".")),
    )


def _dedupe_blocks(blocks: list[ArkuszBlock]) -> list[ArkuszBlock]:
    deduped: dict[str, ArkuszBlock] = {}
    for block in blocks:
        current = deduped.get(block.number)
        if current is None or len(block.text) > len(current.text):
            deduped[block.number] = block
    return sorted(
        deduped.values(),
        key=lambda block: tuple(int(part) for part in block.number.split(".")),
    )


def _drop_group_headers_blocks(blocks: list[ArkuszBlock]) -> list[ArkuszBlock]:
    numbers = {block.number for block in blocks}
    return [
        block
        for block in blocks
        if not any(other.startswith(f"{block.number}.") for other in numbers)
    ]


def _find_heading_line(lines: list[str], number: str) -> str:
    for line in lines:
        match = _TASK_START_RE.search(line)
        if match is not None and match.group("number") == number:
            return line
    return ""


def _block_to_raw_task(block: ArkuszBlock) -> RawArkuszTask:
    return RawArkuszTask(
        number=block.number,
        task_type=_classify_task(block.text),
        max_points=_extract_points(block.heading_line),
        stem_excerpt=normalize_whitespace(block.text[:240]),
        pdf_page=block.page_number,
        source_text=block.text,
    )


class ArkuszExtractor(BasePdfExtractor[list[RawArkuszTask]]):
    def extract(self, pdf_path: Path) -> list[RawArkuszTask]:
        return [_block_to_raw_task(block) for block in extract_arkusz_blocks(pdf_path)]

    def _extract_from_page(self, page: Any, page_number: int) -> list[RawArkuszTask]:
        text = page_raw_text(page)
        if not text:
            text = "\n".join(page_lines(page))
        tasks: list[RawArkuszTask] = []
        for number, block in _split_blocks(text):
            task_type = _classify_task(block)
            points = _extract_points(block)
            excerpt = normalize_whitespace(block[:240])
            tasks.append(
                RawArkuszTask(
                    number=number,
                    task_type=task_type,
                    max_points=points,
                    stem_excerpt=excerpt,
                    pdf_page=page_number,
                    source_text=block,
                )
            )
        return tasks


def extract_arkusz(pdf_path: Path) -> list[RawArkuszTask]:
    return ArkuszExtractor().extract(pdf_path)


def extract_arkusz_blocks(pdf_path: Path) -> list[ArkuszBlock]:
    """Return stable task blocks for future crop/image-based extraction.

    The current pipeline still uses text extraction, but this boundary layer can
    be reused later to render/crop the exact task regions without changing the
    public extractor contract.
    """

    blocks: list[ArkuszBlock] = []
    with pdfplumber.open(pdf_path) as pdf:
        for page_index, page in enumerate(pdf.pages, start=1):
            text = page_raw_text(page)
            if not text:
                text = "\n".join(page_lines(page))
            lines = [line.strip() for line in text.splitlines() if line.strip()]
            for number, block in _split_blocks("\n".join(lines)):
                heading_line = _find_heading_line(lines, number)
                blocks.append(
                    ArkuszBlock(
                        number=number,
                        page_number=page_index,
                        text=block,
                        heading_line=heading_line,
                    )
                )
    return _drop_group_headers_blocks(_dedupe_blocks(blocks))
