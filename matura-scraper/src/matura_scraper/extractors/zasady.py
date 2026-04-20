from __future__ import annotations

import re
from pathlib import Path

import pdfplumber

from matura_scraper.extractors.base import (
    BasePdfExtractor,
    normalize_whitespace,
    page_lines,
    page_raw_text,
)
from matura_scraper.schemas import RawAnswer, TaskType

_TASK_HEADER_RE = re.compile(
    r"^(?:\d+(?:\.\d+)?\.\s*)?Zadanie\s+(?P<number>\d+(?:\.\d+)?)\.",
    re.IGNORECASE,
)
_TASK_POINTS_RE = re.compile(
    r"Zadanie\s+\d+(?:\.\d+)?\.\s*\(\s*0\s*[-/\u2013\u2014\u2212]\s*(?P<max>\d+)\s*\)",
    re.IGNORECASE,
)
_ABCD_RE = re.compile(r"^[ABCD](?:\s*[.,;:/-]?\s*[ABCD])*$")
_TF_RE = re.compile(r"^[PF](?:\s*[.,;:/-]?\s*[PF])*$")
_ANSWER_SUFFIX_RE = re.compile(
    r"(?P<answer>[ABCDPF](?:\s*[.,;:/-]?\s*[ABCDPF])*)$",
    re.IGNORECASE,
)
_TF_WORD_RE = re.compile(r"\b(?:prawda|fałsz|false|true)\b", re.IGNORECASE)
_APPENDIX_MARKER = "Ocena prac osób ze stwierdzoną dyskalkulią"
_FOOTER_RE = re.compile(r"^Strona\s+\d+\s+z\s+\d+$", re.IGNORECASE)
# PDF chrome (page headers/footers, legal annexes) that bleeds into the raw text
# stream when pdfplumber joins multi-page task blocks. We strip these during
# rubric body assembly so the LLM-facing `grading_rubric` doesn't have the
# point ladder broken up by mid-rubric "Strona X z Y" / "Egzamin maturalny..."
# lines. Discovered in deep audit 2026-04-21 — affects ~271 of 541 tasks (50%).
# See `matura-scraper/docs/DEEP_AUDIT_PHASE2_2026-04-21.md` §Pattern 2.
_PDF_CHROME_RE = re.compile(
    # Each alternative also accepts the same text without Polish diacritics
    # because pdfplumber font encoding can strip them (observed across the
    # 2015-2025 corpus). Patterns are anchored at line start/end to avoid
    # eating mid-line content.
    r"^(?:"
    r"Strona\s+\d+\s+z\s+\d+"
    r"|Egzamin\s+maturalny\s+z\s+matematyki.*"
    r"|Zasady\s+oceniania\s+rozwi[ąa]za[ńn]\s+zada[ńn]"
    r"|EMAP-[PR]\d+_\d+"
    r"|Za[łl][ąa]cznik\s+nr\s+\d+\s+do\s+rozporz[ąa]dzenia.*"
    r"|Strona\s+\d+\s+z\s+\d+\s+EMAP-[PR]\d+_\d+"
    r")\s*$",
    re.IGNORECASE,
)
_VERSION_MARKERS = ("Wersja A Wersja B",)
_WORKED_SOLUTION_MARKERS = (
    "Przykładowe pełne rozwiązanie",
    "Przykładowe pełne rozwiązania",
    "Przykładowe rozwiązanie",
    "I sposób",
    "II sposób",
    "III sposób",
    "IV sposób",
)
_SCORING_LINE_RE = re.compile(
    r"^\s*\d+\s*pkt\b",
    re.IGNORECASE,
)
_LAYOUT_NOISE_PREFIXES = (
    "POPRAWNA",
    "ODP.",
    "WYMAGANIE OGÓLNE",
    "WYMAGANIA OGÓLNE",
    "WYMAGANIE SZCZEGÓŁOWE",
    "WYMAGANIA OGÓLNE",
    "WYMAGANIA SZCZEGÓŁOWE",
    "WYMAGANIA EGZAMINACYJNE",
    "ZASADY OCENIANIA",
    "ZADANIE",
    "ZASADY OCENIANIA",
)
_ANSWER_TABLE_MARKERS = (
    "Poprawna",
    "odp.",
    "Wersja Wersja",
    "Wymagania ogólne",
    "Wymagania szczegółowe",
)
# Positive signal that a multipoint task really is CLOSED (not a misclassified OPEN
# where a stray capital letter from the body, e.g. "punkt A" or "trójkąt ABCD",
# leaked into the answer). CKE wording: "dwie poprawne odpowiedzi",
# "poprawne uzupełnienie N zdań", "wybranie N poprawnych odpowiedzi".
_CLOSED_POSITIVE_RE = re.compile(
    r"dwie\s+poprawne\s+odpowiedzi"
    r"|poprawne\s+uzupe[łl]nienie"
    r"|wybranie\s+\w+\s+poprawn",
    re.IGNORECASE,
)
# Lines that must never be stored as answer_key. PDF page footers, CKE
# points-distribution filler rows, and layout headers pollute the
# solution_summary fallback path otherwise.
_REJECT_ANSWER_RE = re.compile(
    r"^Egzamin\s+maturalny"
    r"|^Strona\s+\d+\s+z\s+\d+"
    r"|pełne\s+\.{5,}"
    r"|^z\s+matematyki\s+",
    re.IGNORECASE,
)


def _classify_answer(text: str) -> TaskType:
    normalized = normalize_whitespace(text).upper()
    if _ABCD_RE.fullmatch(normalized) is not None:
        return TaskType.CLOSED_ABCD
    if _TF_RE.fullmatch(normalized) is not None:
        return TaskType.CLOSED_TF
    if _TF_WORD_RE.search(text) is not None:
        return TaskType.CLOSED_TF
    letters = {char for char in normalized if char in {"A", "B", "C", "D"}}
    if len(letters) == 1 and len(normalized) <= 3:
        return TaskType.CLOSED_ABCD
    if set(normalized) <= {"P", "F", " ", ",", ".", ";", ":", "/", "-", "\n", "\t"}:
        stripped = normalized.replace(" ", "").replace(",", "").replace(".", "")
        stripped = stripped.replace(";", "").replace(":", "").replace("/", "").replace("-", "")
        if stripped and set(stripped) <= {"P", "F"}:
            return TaskType.CLOSED_TF
    return TaskType.OPEN


def _split_blocks(text: str, pattern: re.Pattern[str]) -> list[tuple[str, str]]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    markers: list[tuple[str, int]] = []
    for index, line in enumerate(lines):
        match = pattern.search(line)
        if match is None:
            continue
        markers.append((match.group("number"), index))

    blocks: list[tuple[str, str]] = []
    for index, (number, start) in enumerate(markers):
        end = markers[index + 1][1] if index + 1 < len(markers) else len(lines)
        blocks.append((number, "\n".join(lines[start:end]).strip()))
    return blocks


def _clean_answer(body: str) -> str:
    answer = body.strip()
    answer = re.sub(r"^(?:odpowiedź|odp\.?)\s*[:\-]?\s*", "", answer, flags=re.IGNORECASE)
    answer = re.sub(r"\s+", " ", answer)
    return answer.strip()


def _normalize_answer_fragment(fragment: str) -> str:
    cleaned = _clean_answer(fragment)
    tokens = re.findall(r"[A-Z0-9]+", cleaned.upper())
    if len(tokens) >= 2 and all(len(token) == 1 for token in tokens):
        if set(tokens) <= {"P", "F"}:
            return ", ".join(tokens)
        return " / ".join(tokens)
    return cleaned


def _is_layout_noise_line(line: str) -> bool:
    cleaned = normalize_whitespace(line).strip()
    if not cleaned:
        return True
    if _SCORING_LINE_RE.match(cleaned) is not None:
        return True
    if _TASK_HEADER_RE.match(cleaned) is not None:
        return True
    if _FOOTER_RE.fullmatch(cleaned) is not None:
        return True
    upper = cleaned.upper()
    if upper in {"ROZWIĄZANIE", "WERSJA A WERSJA B", "WERSJA WERSJA"}:
        return True
    return upper.startswith(_LAYOUT_NOISE_PREFIXES)


def _contains_any(text: str, markers: tuple[str, ...]) -> bool:
    return any(marker in text for marker in markers)


def _extract_max_points(block: str) -> int | None:
    match = _TASK_POINTS_RE.search(block)
    if match is None:
        return None
    return int(match.group("max"))


def _extract_answer_fragment(line: str) -> str | None:
    cleaned = _clean_answer(line)
    if not cleaned or _is_layout_noise_line(cleaned):
        return None

    upper = cleaned.upper()
    if _ABCD_RE.fullmatch(upper) is not None or _TF_RE.fullmatch(upper) is not None:
        return _normalize_answer_fragment(cleaned)

    suffix_match = _ANSWER_SUFFIX_RE.search(upper)
    if suffix_match is None:
        return None

    answer = suffix_match.group("answer")
    if not answer:
        return None
    return _normalize_answer_fragment(answer)


def _extract_prefix_before_markers(block: str, markers: tuple[str, ...]) -> str:
    trimmed = block
    for marker in markers:
        if marker in trimmed:
            trimmed = trimmed.split(marker, 1)[0]
    return trimmed


# Unique PP 2021 format: each version's answer sits on its own labeled line,
# e.g.  "Wersja A: B\nWersja B: D"  (as opposed to the F2015 shared-row format
# "Wersja A Wersja B\nB D" used by 2015-2020 and 2022). Without dedicated
# handling the extractor treated the label letters A/B as candidate answers
# and produced "A / B / D" where only the trailing letter was the real answer
# of Wersja B — Wersja A's real answer was silently lost. All 28 PP 2021 ABCD
# tasks were affected. See DEEP_AUDIT_PHASE2_2026-04-21.md §S0 A.
_LABELED_VERSION_ROW_RE = re.compile(
    r"Wersja\s+[A-Z]\s*:\s*([A-D]+(?:\s*[,;/]\s*[A-D]+)*|[PF]+(?:\s*[,;/]\s*[PF]+)*)",
    re.IGNORECASE,
)


def _extract_labeled_version_rows(block: str) -> list[str] | None:
    """Extract per-version answers from the F2021 labeled layout.

    Matches the pattern 'Wersja X: ANSWER' repeated per version, captures
    only the ANSWER letter(s) (NEVER the version label letter), returns the
    list in the order they appear (Wersja A, Wersja B, ...).
    """
    matches = _LABELED_VERSION_ROW_RE.findall(block)
    if len(matches) < 2:
        return None
    return [_normalize_answer_fragment(m) for m in matches]


def _extract_version_answer_rows(block: str) -> list[str] | None:
    marker = next((candidate for candidate in _VERSION_MARKERS if candidate in block), None)
    if marker is None:
        return None

    version_section = block.split(marker, 1)[1]
    rows: list[str] = []
    started = False
    for line in version_section.splitlines():
        cleaned = _clean_answer(line)
        if not cleaned:
            continue
        if _is_layout_noise_line(cleaned):
            continue
        upper = cleaned.upper()
        if upper.startswith("ZADANIE ") or upper.startswith("STRONA "):
            break
        if _contains_any(cleaned, _WORKED_SOLUTION_MARKERS):
            break
        tokens = re.findall(r"[A-Z0-9]+", upper)
        if len(tokens) >= 2 and all(len(token) == 1 for token in tokens):
            started = True
            rows.append(_normalize_answer_fragment(cleaned))
            continue
        # New-format PP "Oceń prawdziwość" tasks (2023+) use 2-4 char P/F
        # sequences per version, e.g. "PF FP" for Wersja A / Wersja B.
        if len(tokens) == 2 and all(
            set(token) <= {"P", "F"} and 1 <= len(token) <= 4 for token in tokens
        ):
            started = True
            rows.append(" / ".join(tokens))
            continue
        if started:
            break
    return rows or None


def _extract_table_answer(block: str) -> str | None:
    if _contains_any(block, _VERSION_MARKERS):
        return None
    max_points = _extract_max_points(block)
    prefix = _extract_prefix_before_markers(block, _WORKED_SOLUTION_MARKERS)
    if (
        max_points is not None
        and max_points > 1
        and not _contains_any(
            prefix,
            _ANSWER_TABLE_MARKERS,
        )
    ):
        return None
    for line in reversed(prefix.splitlines()):
        answer = _extract_answer_fragment(line)
        if answer is not None:
            return answer
    return None


def _extract_solution_summary(block: str) -> str | None:
    if "Rozwiązanie" not in block:
        return None
    solution_section = block.split("Rozwiązanie", 1)[1]
    for line in solution_section.splitlines():
        cleaned = _clean_answer(line)
        if not cleaned or _is_layout_noise_line(cleaned):
            continue
        upper = cleaned.upper()
        if upper in {"ROZWIĄZANIE", "WERSJA A WERSJA B", "WERSJA WERSJA"}:
            continue
        if _contains_any(cleaned, _WORKED_SOLUTION_MARKERS):
            continue
        if upper.startswith("ZASADY OCENIANIA") or upper.startswith("POPRAWNA"):
            continue
        if _REJECT_ANSWER_RE.search(cleaned):
            continue
        if not any(char.islower() for char in cleaned) and not any(
            symbol in cleaned for symbol in ("=", "+", "-", "*", ":", "/")
        ):
            continue
        return cleaned
    return None


def _extract_first_meaningful_line(block: str) -> str | None:
    for line in block.splitlines():
        cleaned = _clean_answer(line)
        if cleaned and not _is_layout_noise_line(cleaned):
            return cleaned
    return None


def _should_force_open(block: str, task_type: TaskType, is_multipoint: bool) -> bool:
    """Downgrade a closed classification to OPEN when the rubric has no explicit
    closed-positive marker. Protects against stray capital letters in the rubric
    body (e.g. 'punkt A', 'wierzchołki trójkąta ABCD', 'PF' from "prawda/fałsz")
    being mistaken for the official answer on multi-point problems."""
    if not is_multipoint:
        return False
    if task_type not in {TaskType.CLOSED_ABCD, TaskType.CLOSED_TF}:
        return False
    return _CLOSED_POSITIVE_RE.search(block) is None


def _extract_answer(block: str) -> tuple[str, TaskType | None]:
    max_points = _extract_max_points(block)
    is_multipoint = max_points is not None and max_points > 1

    # F2021 PP labeled-per-line format MUST be checked before the F2015
    # shared-row format, because pdfplumber surfaces 'Wersja A: B' as a
    # normal line and the shared-row extractor would otherwise catch it
    # by accident and latch onto the label 'A' as an answer candidate.
    labeled_rows = _extract_labeled_version_rows(block)
    if labeled_rows is not None:
        answer = " / ".join(labeled_rows)
        task_type = _classify_answer(labeled_rows[0])
        if _should_force_open(block, task_type, is_multipoint):
            return "", TaskType.OPEN
        return answer, task_type

    version_rows = _extract_version_answer_rows(block)
    if version_rows is not None:
        answer = "; ".join(version_rows)
        task_type = _classify_answer(version_rows[0])
        if _should_force_open(block, task_type, is_multipoint):
            return "", TaskType.OPEN
        return answer, task_type
    table_answer = _extract_table_answer(block)
    if table_answer is not None:
        task_type = _classify_answer(table_answer)
        if _should_force_open(block, task_type, is_multipoint):
            return "", TaskType.OPEN
        return table_answer, task_type
    solution_summary = _extract_solution_summary(block)
    if solution_summary is not None:
        return solution_summary, TaskType.OPEN
    return "", TaskType.OPEN


class ZasadyExtractor(BasePdfExtractor[dict[str, RawAnswer]]):
    def extract(self, pdf_path: Path) -> dict[str, RawAnswer]:
        # Collect lines across ALL pages with per-line page attribution so task
        # blocks spanning page boundaries are captured as one. The previous
        # per-page split truncated multi-page rubrics at "Strona X z Y".
        lines_with_page: list[tuple[str, int]] = []
        with pdfplumber.open(pdf_path) as pdf:
            for page_index, page in enumerate(pdf.pages, start=1):
                text = page_raw_text(page)
                if not text:
                    text = "\n".join(page_lines(page))
                if _APPENDIX_MARKER in text:
                    # match prior behavior: stop entirely, discard page content
                    break
                for line in text.splitlines():
                    stripped = line.strip()
                    if stripped:
                        lines_with_page.append((stripped, page_index))
        return self._build_answers(lines_with_page)

    def _build_answers(self, lines_with_page: list[tuple[str, int]]) -> dict[str, RawAnswer]:
        markers: list[tuple[str, int, int]] = []
        for index, (line, page) in enumerate(lines_with_page):
            match = _TASK_HEADER_RE.search(line)
            if match is None:
                continue
            markers.append((match.group("number"), index, page))

        answers: dict[str, RawAnswer] = {}
        for marker_index, (number, start, page) in enumerate(markers):
            if number in answers:
                continue  # first occurrence wins (was setdefault before)
            end = (
                markers[marker_index + 1][1]
                if marker_index + 1 < len(markers)
                else len(lines_with_page)
            )
            body = "\n".join(
                line
                for line, _ in lines_with_page[start:end]
                if _PDF_CHROME_RE.match(line.strip()) is None
            ).strip()
            answer_text, answer_type = _extract_answer(body)
            task_type = answer_type or _classify_answer(answer_text)
            if task_type in {TaskType.CLOSED_ABCD, TaskType.CLOSED_TF} and not answer_text:
                continue
            answers[number] = RawAnswer(
                number=number,
                task_type=task_type,
                answer=answer_text,
                grading_rubric=body,
                pdf_page=page,
                source_text=body,
            )
        return answers


def extract_zasady(pdf_path: Path) -> dict[str, str]:
    answers = ZasadyExtractor().extract(pdf_path)
    return {number: raw_answer.answer for number, raw_answer in answers.items()}
