from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pdfplumber

from matura_scraper.extractors.base import (
    BasePdfExtractor,
    normalize_whitespace,
    page_raw_text,
)
from matura_scraper.schemas import RawRequirementCode, RawSprawozdanieTask

_TASK_NUMBER_RE = re.compile(r"^(?P<number>\d+(?:\.\d+)?)$")
_TASK_NUMBER_TEXT_RE = re.compile(
    r"^(?:zadanie\s+)?(?P<number>\d+(?:\.\d+)?)\.?\b",
    re.IGNORECASE,
)
_PERCENT_RE = re.compile(r"(?P<percent>\d{1,3}(?:[.,]\d+)?)\s*%")
_TRAILING_PERCENT_RE = re.compile(r"(?P<percent>\d{1,3}(?:[.,]\d+)?)\s*$")
_AREA_RE = re.compile(r"\b(?P<area>I|II|III|IV|V)\b")
_CODE_RE = re.compile(
    r"\b(?P<code>"
    r"(?:I{1,3}|IV|V|VI|VII|VIII|IX|X|XI|XII)\.\d+|XIII(?:\.\d+)?"
    r"|\d{1,2}\.R\.\d+"
    r"|(?:SP|[GPR])?\d{1,2}\.\d+"
    r")\b"
)
_TASK_TABLE_MARKERS = (
    "TABELA 5",
    "T ABELA 5",
    "TABELA 10",
    "T ABELA 10",
    "Poziom wykonania zadań",
    "Poziom wykonania zadania",
    "Nr zad.",
)
_LEVEL_SECTIONS = {"PP", "PR"}
_SECTION_HEADERS = {
    "PP": "POZIOM PODSTAWOWY",
    "PR": "POZIOM ROZSZERZONY",
}


@dataclass(slots=True)
class _PendingTableRow:
    number: str
    area: str
    requirement: str
    percent: float
    page_number: int
    source_text: str


def _as_float(value: str) -> float | None:
    try:
        return float(value.replace(",", "."))
    except ValueError:
        return None


def _normalize_requirement_code(code_text: str) -> str:
    legacy_extended_match = re.fullmatch(r"(?P<section>\d{1,2})\.R\.(?P<item>\d+)", code_text)
    if legacy_extended_match is not None:
        return f"R{legacy_extended_match.group('section')}.{legacy_extended_match.group('item')}"
    return code_text


def _extract_codes(text: str) -> list[RawRequirementCode]:
    codes: list[RawRequirementCode] = []
    seen: set[str] = set()
    for match in _CODE_RE.finditer(text):
        code_text = _normalize_requirement_code(match.group(0))
        if code_text in seen:
            continue
        seen.add(code_text)
        codes.append(RawRequirementCode(code=code_text, description=""))
    return codes


def _extract_area(text: str) -> str:
    match = _AREA_RE.search(text)
    if match is None:
        return ""
    return match.group("area")


def _extract_percent(text: str) -> float | None:
    match = _PERCENT_RE.search(text)
    if match is not None:
        return _as_float(match.group("percent"))
    trailing = _TRAILING_PERCENT_RE.search(text)
    if trailing is None:
        return None
    return _as_float(trailing.group("percent"))


def _extract_task_number(text: str) -> str | None:
    match = _TASK_NUMBER_TEXT_RE.match(text.strip())
    if match is None:
        return None
    return match.group("number")


def _make_task(
    *,
    number: str,
    area: str,
    requirement: str,
    percent: float,
    page_number: int,
    source_text: str,
) -> RawSprawozdanieTask | None:
    normalized_requirement = normalize_whitespace(requirement)
    codes = _extract_codes(normalized_requirement)
    if not codes or not 0.0 <= percent <= 100.0:
        return None
    return RawSprawozdanieTask(
        number=number,
        cke_area=area,
        cke_requirement=normalized_requirement,
        cke_requirement_codes=codes,
        cke_percent=percent,
        pdf_page=page_number,
        source_text=source_text,
    )


class SprawozdanieExtractor(BasePdfExtractor[list[RawSprawozdanieTask]]):
    def extract(self, pdf_path: Path, level: str | None = None) -> list[RawSprawozdanieTask]:
        target_level = level.upper() if level is not None else None
        if target_level is not None and target_level not in _LEVEL_SECTIONS:
            raise ValueError(f"Unsupported level: {level!r}")

        tasks: list[RawSprawozdanieTask] = []
        seen_numbers_by_section: dict[str, set[str]] = {}
        current_section: str | None = None
        in_task_section = False
        pending_table_row: _PendingTableRow | None = None
        with pdfplumber.open(pdf_path) as pdf:
            for page_index, page in enumerate(pdf.pages, start=1):
                normalized_page_text = normalize_whitespace(page_raw_text(page))
                detected_section = self._detect_section(normalized_page_text)
                if detected_section is not None and detected_section != current_section:
                    current_section = detected_section
                    in_task_section = False
                    pending_table_row = None

                if target_level is not None and current_section != target_level:
                    pending_table_row = None
                    continue

                looks_like_task_table = self._text_looks_like_task_table(normalized_page_text)
                if not in_task_section and not looks_like_task_table:
                    continue
                in_task_section = True
                page_tasks, pending_table_row = self._extract_from_page(
                    page,
                    page_index,
                    pending_table_row,
                )
                if not page_tasks:
                    if pending_table_row is None:
                        in_task_section = False
                    continue

                section_key = current_section or "UNKNOWN"
                seen_numbers = seen_numbers_by_section.setdefault(section_key, set())
                for task in page_tasks:
                    if task.number in seen_numbers:
                        continue
                    seen_numbers.add(task.number)
                    tasks.append(task)
        return tasks

    def _detect_section(self, normalized_text: str) -> str | None:
        upper_text = normalized_text.upper()
        has_pp = _SECTION_HEADERS["PP"] in upper_text
        has_pr = _SECTION_HEADERS["PR"] in upper_text
        if has_pp == has_pr:
            return None
        return "PP" if has_pp else "PR"

    def _page_looks_like_task_table(self, page: Any) -> bool:
        return self._text_looks_like_task_table(normalize_whitespace(page_raw_text(page)))

    def _text_looks_like_task_table(self, normalized_text: str) -> bool:
        return any(marker in normalized_text for marker in _TASK_TABLE_MARKERS)

    def _extract_from_page(
        self,
        page: Any,
        page_number: int,
        pending_table_row: _PendingTableRow | None = None,
    ) -> tuple[list[RawSprawozdanieTask], _PendingTableRow | None]:
        tables = page.extract_tables()
        if tables:
            return self._extract_from_tables(tables, page_number, pending_table_row)
        return self._extract_from_text(page, page_number), None

    def _extract_from_tables(
        self,
        tables: list[list[list[str | None]]],
        page_number: int,
        pending_table_row: _PendingTableRow | None = None,
    ) -> tuple[list[RawSprawozdanieTask], _PendingTableRow | None]:
        tasks: list[RawSprawozdanieTask] = []
        pending = pending_table_row
        for table in tables:
            for row in table:
                if pending is not None:
                    continuation = self._parse_continuation_row(row)
                    if continuation:
                        pending.requirement = f"{pending.requirement} {continuation}"
                        pending.source_text = f"{pending.source_text} | {continuation}"
                        parsed_pending = _make_task(
                            number=pending.number,
                            area=pending.area,
                            requirement=pending.requirement,
                            percent=pending.percent,
                            page_number=pending.page_number,
                            source_text=pending.source_text,
                        )
                        if parsed_pending is not None:
                            tasks.append(parsed_pending)
                            pending = None
                            continue
                    if not self._row_starts_task(row):
                        continue
                    pending = None

                parsed = self._parse_table_row(row, page_number)
                if parsed is not None:
                    tasks.append(parsed)
                    continue
                pending = self._parse_pending_table_row(row, page_number)
        return tasks, pending

    def _row_starts_task(self, row: list[str | None]) -> bool:
        trimmed = [normalize_whitespace(cell) for cell in row if cell and cell.strip()]
        if not trimmed:
            return False
        return _TASK_NUMBER_RE.fullmatch(trimmed[0].removesuffix(".")) is not None

    def _parse_continuation_row(self, row: list[str | None]) -> str:
        trimmed = [normalize_whitespace(cell) for cell in row if cell and cell.strip()]
        if not trimmed or self._row_starts_task(row):
            return ""
        return " ".join(trimmed)

    def _parse_pending_table_row(
        self,
        row: list[str | None],
        page_number: int,
    ) -> _PendingTableRow | None:
        trimmed = [normalize_whitespace(cell) for cell in row if cell and cell.strip()]
        if len(trimmed) < 4:
            return None

        number_text = trimmed[0].removesuffix(".")
        if _TASK_NUMBER_RE.fullmatch(number_text) is None:
            return None

        area = _extract_area(trimmed[1])
        percent = _extract_percent(trimmed[-1])
        if area == "" or percent is None or not 0 <= percent <= 100:
            return None

        return _PendingTableRow(
            number=number_text,
            area=area,
            requirement=" ".join(trimmed[2:-1]),
            percent=percent,
            page_number=page_number,
            source_text=" | ".join(trimmed),
        )

    def _parse_table_row(
        self,
        row: list[str | None],
        page_number: int,
    ) -> RawSprawozdanieTask | None:
        pending = self._parse_pending_table_row(row, page_number)
        if pending is None or not _extract_codes(pending.requirement):
            return None
        return _make_task(
            number=pending.number,
            area=pending.area,
            requirement=pending.requirement,
            percent=pending.percent,
            page_number=pending.page_number,
            source_text=pending.source_text,
        )

    def _parse_row(self, row: str, page_number: int) -> RawSprawozdanieTask | None:
        if "|" in row:
            maybe_task = self._parse_pipe_row(row, page_number)
            if maybe_task is not None:
                return maybe_task
        number = _extract_task_number(row)
        percent = _extract_percent(row)
        if number is None or percent is None:
            return None
        area = _extract_area(row)
        return _make_task(
            number=number,
            area=area,
            requirement=row,
            percent=percent,
            page_number=page_number,
            source_text=row,
        )

    def _parse_pipe_row(self, row: str, page_number: int) -> RawSprawozdanieTask | None:
        parts = [normalize_whitespace(part) for part in row.split("|")]
        trimmed = [part for part in parts if part]
        if len(trimmed) < 4:
            return None
        number = _extract_task_number(trimmed[0])
        percent = _extract_percent(trimmed[-1])
        if number is None or percent is None:
            return None
        area = _extract_area(trimmed[1])
        requirement = " ".join(trimmed[2:-1])
        return _make_task(
            number=number,
            area=area,
            requirement=requirement,
            percent=percent,
            page_number=page_number,
            source_text=row,
        )

    def _extract_from_text(
        self,
        page: Any,
        page_number: int,
    ) -> list[RawSprawozdanieTask]:
        raw_text = page_raw_text(page)
        if not raw_text:
            return []
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        tasks: list[RawSprawozdanieTask] = []
        buffer: list[str] = []

        for line in lines:
            if re.match(r"^(?:zadanie\s+)?\d+(?:\.\d+)?\b", line, re.IGNORECASE) is not None:
                if buffer:
                    maybe_task = self._parse_buffer(buffer, page_number)
                    if maybe_task is not None:
                        tasks.append(maybe_task)
                buffer = [line]
                continue
            buffer.append(line)

        if buffer:
            maybe_task = self._parse_buffer(buffer, page_number)
            if maybe_task is not None:
                tasks.append(maybe_task)
        return tasks

    def _parse_buffer(
        self,
        lines: list[str],
        page_number: int,
    ) -> RawSprawozdanieTask | None:
        text = normalize_whitespace(" ".join(lines))
        if "|" in text:
            maybe_task = self._parse_pipe_row(text, page_number)
            if maybe_task is not None:
                return maybe_task
        number = _extract_task_number(text)
        percent = _extract_percent(text)
        if number is None or percent is None:
            return None
        area = _extract_area(text)
        return _make_task(
            number=number,
            area=area,
            requirement=text,
            percent=percent,
            page_number=page_number,
            source_text=text,
        )


def extract_sprawozdanie(
    pdf_path: Path,
    level: str | None = None,
) -> list[RawSprawozdanieTask]:
    return SprawozdanieExtractor().extract(pdf_path, level=level)
