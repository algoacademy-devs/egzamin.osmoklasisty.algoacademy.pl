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
from matura_scraper.schemas import ArkuszSharedInfoBlock, RawArkuszTask, TaskType

_TASK_START_RE = re.compile(
    r"^(?:\d+(?:\.\d+)?\.\s*)?Zadanie\s+(?P<number>\d+(?:\.\d+)?)\.",
    re.IGNORECASE,
)
_POINTS_RE = re.compile(
    r"(?:\((?P<paren>\d+)\s*pkt(?:\.|)\)|(?P<bare>\d+)\s*pkt|(?P<range>\d+)\s*[-/\u2013\u2014]\s*(?P<range_max>\d+)\s*(?:pkt|)\))"
)
_ABCD_HINT_RE = re.compile(r"\b[A-D]\b(?:.*\b[A-D]\b){2,}", re.IGNORECASE)
_TF_HINT_RE = re.compile(r"\b(?:P\/F|prawda|fałsz|true|false)\b", re.IGNORECASE)
# Shared introduction block: "Informacja do zadań 8.–10." (applies to tasks 8,9,10)
_INFORMACJA_LINE_START_RE = re.compile(
    r"^Informacja\s+do\s+zad(?:ania|ań)\b",
    re.IGNORECASE,
)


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


def _parse_informacja_heading_to_task_numbers(heading: str) -> list[str] | None:
    """Parse ``Informacja do zadania/zadań …`` into task number(s), or None if unknown shape."""
    s = heading.strip()
    m = re.match(
        r"^Informacja\s+do\s+zadania\s+(?P<num>\d+(?:\.\d+)?)\s*\.?\s*$",
        s,
        re.IGNORECASE,
    )
    if m:
        return [m.group("num")]
    # Range with optional dots before the dash: "8.–10." / "8.–10"
    m = re.match(
        r"^Informacja\s+do\s+zadań\s+(?P<a>\d+)\s*\.\s*[–\u2013\u2014\-]\s*(?P<b>\d+)\s*\.?\s*$",
        s,
        re.IGNORECASE,
    )
    if m:
        a, b = int(m.group("a")), int(m.group("b"))
        if a <= b:
            return [str(n) for n in range(a, b + 1)]
        return None
    m = re.match(
        r"^Informacja\s+do\s+zadań\s+(?P<a>\d+)\s*[–\u2013\u2014\-]\s*(?P<b>\d+)\s*\.?\s*$",
        s,
        re.IGNORECASE,
    )
    if m:
        a, b = int(m.group("a")), int(m.group("b"))
        if a <= b:
            return [str(n) for n in range(a, b + 1)]
        return None
    # Enumerated list: "10. i 11." (Polish) — e.g. 2016 PP; must not use findall on "7.–9." (no " i ").
    if re.match(
        r"^Informacja\s+do\s+zadań\s+",
        s,
        re.IGNORECASE,
    ) and re.search(r"\s+i\s+", s, re.IGNORECASE):
        found = re.findall(r"\b(\d+)\s*\.", s)
        if len(found) >= 2:
            return list(dict.fromkeys(found))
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


def _line_starts_task_with_points(line: str) -> bool:
    """True if this line opens a scored task (same rule as block starts in ``_split_blocks``)."""
    if _TASK_START_RE.search(line) is None:
        return False
    return _extract_points(line) is not None


def _extract_informacja_blocks_per_page(
    lines: list[str], page_number: int
) -> list[ArkuszSharedInfoBlock]:
    """Collect shared ``Informacja do zadań …`` blocks (one entry per header on this page)."""
    out: list[ArkuszSharedInfoBlock] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if _INFORMACJA_LINE_START_RE.search(line) is None:
            i += 1
            continue
        applies = _parse_informacja_heading_to_task_numbers(line)
        if not applies:
            i += 1
            continue
        body_lines: list[str] = []
        j = i + 1
        while j < len(lines):
            nxt = lines[j]
            if _INFORMACJA_LINE_START_RE.search(nxt):
                break
            if _line_starts_task_with_points(nxt):
                break
            body_lines.append(nxt)
            j += 1
        body = "\n".join(body_lines).strip()
        out.append(
            ArkuszSharedInfoBlock(
                heading=line,
                body=body,
                applies_to_task_numbers=applies,
                pdf_page=page_number,
            )
        )
        i = j
    return out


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
    return [task for task in tasks if not any(other.startswith(f"{task.number}.") for other in numbers)]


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
    return [block for block in blocks if not any(other.startswith(f"{block.number}.") for other in numbers)]


def _find_heading_line(lines: list[str], number: str) -> str:
    for line in lines:
        match = _TASK_START_RE.search(line)
        if match is not None and match.group("number") == number:
            return line
    return ""


def _extract_parent_stems_per_page(lines: list[str]) -> dict[str, str]:
    """Extract parent-task shared stems from page text.

    Multi-part tasks in CKE arkusz share a common parent header like
    "Zadanie 12." (no points) followed by setup text (function definition,
    figure description, common data) and then sub-tasks like "12.1. (2 pkt)".
    The extractor's `_split_blocks` requires a points marker to create a
    block, so point-less parent headers are never captured as blocks — their
    body text is lost before `_drop_group_headers_blocks` runs.

    This function recovers that shared stem. For every line that matches
    `_TASK_START_RE` but has no points annotation AND is followed by at
    least one sub-task marker starting with "{number}.", we collect the
    lines between the header line and the next marker as the parent stem.

    Returns `{parent_number: stem_text}`. Stems are plain text, no header
    line, ready to be injected into the sub-task's grading_rubric as the
    "shared context" prefix.

    Fixes the multi-part context bug documented in
    `matura-scraper/docs/DEEP_AUDIT_PHASE3_2026-04-21.md` §Finding 2.
    """
    # Pass 1: collect every "Zadanie N." marker on the page, with points info.
    markers: list[tuple[str, int, int | None]] = []
    for idx, line in enumerate(lines):
        match = _TASK_START_RE.search(line)
        if match is None:
            continue
        markers.append((match.group("number"), idx, _extract_points(line)))

    # Pass 2: for each point-less marker, check if it has sub-task children
    # and extract the body between its header and the next marker.
    stems: dict[str, str] = {}
    for i, (number, line_idx, points) in enumerate(markers):
        if points is not None:
            continue  # has points => is a real task, not a parent header
        has_children = any(other_number.startswith(f"{number}.") for other_number, _, _ in markers[i + 1 :])
        if not has_children:
            continue
        next_marker_idx = markers[i + 1][1] if i + 1 < len(markers) else len(lines)
        body_lines = lines[line_idx + 1 : next_marker_idx]
        body = " ".join(body_lines).strip()
        if body:
            stems[number] = body
    return stems


def parent_stem_line_spans_on_page(lines: list[str]) -> list[tuple[str, int, int]]:
    """Line index span ``[i0, i1]`` (inclusive) for each *Zadanie N.* parent header (no points) that has sub-tasks.

    Uses the same marker rules as :func:`_extract_parent_stems_per_page` — ``i0`` is the
    *Zadanie N.* line, ``i1`` is the last line of shared content before the first
    *Zadanie N.m.* (or other next marker) line. Used to rasterize
    ``{year}_tasks2_des_N_pageXXX.png`` for newer multi-part layouts.
    """
    markers: list[tuple[str, int, int | None]] = []
    for idx, line in enumerate(lines):
        match = _TASK_START_RE.search(line)
        if match is None:
            continue
        markers.append((match.group("number"), idx, _extract_points(line)))
    out: list[tuple[str, int, int]] = []
    for i, (number, line_idx, points) in enumerate(markers):
        if points is not None:
            continue
        has_children = any(
            other_number.startswith(f"{number}.") for other_number, _, _ in markers[i + 1 :]
        )
        if not has_children:
            continue
        next_marker_idx = markers[i + 1][1] if i + 1 < len(markers) else len(lines)
        end_inclusive = next_marker_idx - 1
        out.append((number, line_idx, end_inclusive))
    return out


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

    def extract_with_stems(
        self, pdf_path: Path
    ) -> tuple[list[RawArkuszTask], dict[str, str], list[ArkuszSharedInfoBlock]]:
        """Like extract(), but also returns parent-task shared stems (multi-part)
        and ``Informacja do zadań …`` blocks (shared context for task ranges).
        """
        blocks, stems, shared = extract_arkusz_with_stems(pdf_path)
        return [_block_to_raw_task(block) for block in blocks], stems, shared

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
    blocks, _stems, _shared = extract_arkusz_with_stems(pdf_path)
    return blocks


def extract_arkusz_with_stems(
    pdf_path: Path,
) -> tuple[list[ArkuszBlock], dict[str, str], list[ArkuszSharedInfoBlock]]:
    """Like `extract_arkusz_blocks`, but additionally returns a map of parent
    task number -> shared stem text for multi-part tasks, and a list of
    ``Informacja do zadań …`` blocks (shared context for a range of tasks).

    The pipeline uses the stems to inject parent context into the grading
    rubric of sub-tasks. Without this, LLM grading of multi-part tasks is
    blind to the shared setup (function definition, figure description).
    """
    blocks: list[ArkuszBlock] = []
    parent_stems: dict[str, str] = {}
    informacja_blocks: list[ArkuszSharedInfoBlock] = []
    with pdfplumber.open(pdf_path) as pdf:
        for page_index, page in enumerate(pdf.pages, start=1):
            text = page_raw_text(page)
            if not text:
                text = "\n".join(page_lines(page))
            lines = [line.strip() for line in text.splitlines() if line.strip()]
            # Collect parent stems before _split_blocks drops point-less headers.
            for parent_number, stem in _extract_parent_stems_per_page(lines).items():
                # First stem wins if a parent number repeats across pages.
                parent_stems.setdefault(parent_number, stem)
            informacja_blocks.extend(_extract_informacja_blocks_per_page(lines, page_index))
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
    return _drop_group_headers_blocks(_dedupe_blocks(blocks)), parent_stems, informacja_blocks
