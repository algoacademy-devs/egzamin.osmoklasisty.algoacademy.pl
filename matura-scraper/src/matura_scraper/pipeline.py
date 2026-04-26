from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from matura_scraper.assets import build_task_asset_ref
from matura_scraper.config import (
    SourceDefinition,
    get_source,
    processed_json_path,
    raw_pdf_path,
)
from matura_scraper.difficulty import cke_percent_to_rating
from matura_scraper.extractors.arkusz import ArkuszExtractor
from matura_scraper.extractors.sprawozdanie import SprawozdanieExtractor
from matura_scraper.extractors.zasady import ZasadyExtractor
from matura_scraper.schemas import (
    ArkuszSharedInfoBlock,
    RawArkuszTask,
    RawSprawozdanieTask,
    Task,
    TaskSet,
    TaskType,
)
from matura_scraper.tag_mapper import map_first_known_code, map_requirement_tag_refs
from matura_scraper.validate import validate_task_set


@dataclass(slots=True)
class ExtractionBundle:
    sprawozdanie_tasks: list[RawSprawozdanieTask]
    arkusz_tasks: list[RawArkuszTask]
    answers: dict[str, str]
    grading_rubrics: dict[str, str]
    answer_types: dict[str, TaskType]
    # Page in the zasady PDF where each task's section header was found (1-indexed).
    zasady_pdf_pages: dict[str, int]
    # Parent-task shared stems for multi-part tasks (number -> stem text).
    # See extractors/arkusz.py::_extract_parent_stems_per_page and
    # DEEP_AUDIT_PHASE3_2026-04-21.md §Finding 2.
    arkusz_parent_stems: dict[str, str]
    # "Informacja do zadań X.–Y." blocks (shared stem for several tasks)
    arkusz_shared_info: list[ArkuszSharedInfoBlock]


# Manual answer_key overrides applied AFTER extraction — always authoritative.
#
# Override semantics (2026-04-21 — changed from "fill empty" to "always wins"):
#   If (level, year, number) is in this dict, the value REPLACES whatever the
#   extractor produced. This is needed because the extractor can produce both
#   (a) empty answers — fine with fill-empty, and (b) garbage non-empty answers
#   (e.g. fragment of rubric text, boilerplate header, or wrong letter from a
#   multi-version table). Fill-empty would miss case (b). Always-wins covers
#   both at the cost of one extra warning line per overridden task.
#
# Every entry here MUST be verified manually against the source CKE zasady PDF.
#
# Groups:
#
# 1. PR "wpisz cyfrę" — 2-pkt short-form, student writes 2-3 digits. CKE
#    publishes these in the global "Kartoteka" table of the zasady PDF, not
#    in per-task "Odpowiedź" sections, so the extractor sees nothing or picks
#    up boilerplate. Added 2026-04-20 (4 entries) and 2026-04-21 (2 more).
# 2. Multi-version ABCD extraction bugs — PP tasks where the extractor failed
#    to capture the "Wersja I / Wersja II" pair cleanly. Added 2026-04-21.
# 3. OPEN tasks where the extractor captured a section header or method name
#    instead of the final answer. Added 2026-04-21.
#
# See matura-scraper/docs/DEEP_AUDIT_PHASE2_2026-04-21.md for background.
_ANSWER_KEY_OVERRIDES: dict[tuple[str, int, str], str] = {
    # wpisz-cyfrę family
    ("PR", 2015, "6"): "143",  # Granica ciągu; 43/30 = 1,43... (3 cyfry)
    ("PR", 2016, "6"): "753",  # Prawdopodobieństwo warunkowe (3 cyfry)
    ("PR", 2017, "5"): "125",  # Reszta z dzielenia wielomianu (3 cyfry)
    ("PR", 2018, "5"): "166",  # Granica funkcji homograficznej (3 cyfry)
    ("PR", 2021, "5"): "125",  # Granica ciągu z parametrem (3 cyfry)
    ("PR", 2022, "5"): "411",  # Wpisz cyfrę (3 cyfry)
    # Multi-version ABCD extraction bugs
    ("PP", 2018, "23"): "B / D",  # Średnia ważona; Wersja I=B, Wersja II=D
    # OPEN: extractor picked up method-name label from rubric
    # Final answers from zasady_pr_2019.pdf: "a=6+6√3 lub a=6-6√3 lub a=6"
    ("PR", 2019, "11"): "a = 6 lub a = 6+6√3 lub a = 6-6√3",
    # Fill-in task misclassified as closed_abcd. See _TASK_TYPE_OVERRIDES.
    ("PP", 2024, "14.1"): "[-2,4]",
    # pp_2025_11: 4-pkt fill-in with 4 separate intervals. Classifier gate
    # _CLOSED_POSITIVE_RE was too liberal — matched "poprawne uzupełnienie
    # czterech zdań" and kept closed_abcd classification. See
    # DEEP_AUDIT_PHASE3_2026-04-21.md §Finding 1.
    ("PP", 2025, "11"): "1) [-4,4);  2) (-3,3];  3) [-4,3);  4) [-2,2]",
}


# Manual task_type overrides for mis-classified tasks. Applied AFTER answer
# extraction and BEFORE the final Task is constructed. Typically paired with
# an entry in _ANSWER_KEY_OVERRIDES because a misclassified task usually has
# a garbage answer_key too.
#
# See DEEP_AUDIT_PHASE2_2026-04-21.md for context.
# Known patterns of extractor-produced garbage in OPEN task answer_keys.
# The extractor's _extract_solution_summary fallback sometimes latches onto
# the opening line of the CKE scoring scheme ("Rozwiązanie nierówności
# kwadratowej składa się z dwóch etapów...") or a scoring-tier header
# ("w którym postęp jest niewielki...") instead of the final mathematical
# result. For an OPEN task, an answer_key made of this filler is actively
# misleading — the UI displays it as the correct answer, and it shows up
# in the LLM grading prompt as the expected result.
#
# Since the real answer is usually embedded deep in the rubric body (and
# the rubric is preserved unchanged, LLM still has access to it), the
# safest fix is to BLANK these answer_keys for OPEN tasks only. Loses the
# short-form answer hint in UI for some tasks that happen to contain both
# filler and result (e.g. "Zdający obliczy k: k=27") but avoids every
# false-positive scenario. An override in _ANSWER_KEY_OVERRIDES still wins
# if present (applied first).
#
# See DEEP_AUDIT_PHASE2_2026-04-21.md §S1 E — affects ~60 OPEN tasks.
_DIRTY_OPEN_ANSWER_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"w\s+któr\w+\s+post[ęe]p\s+jest", re.IGNORECASE),
    re.compile(r"zadania\s+sk[łl]ada\s+si[ęe]", re.IGNORECASE),
    re.compile(r"zadania\s+dzielimy\s+na", re.IGNORECASE),
    re.compile(r"nierówno[śs]ci\s+kwadratow[ej]+\s+sk[łl]ada", re.IGNORECASE),
    re.compile(r"^Oznaczmy\b", re.IGNORECASE),
    re.compile(r"^Przyjmijmy\b", re.IGNORECASE),
    re.compile(r"^Zdający\s+(?:zapisze|przeprowadzi|obliczy|poda)", re.IGNORECASE),
    re.compile(r"^Rozwi[ąa]zanie\s", re.IGNORECASE),
    # Sentence-fragment indicator: leading punctuation followed by a lowercase
    # letter is a clear sign of mid-sentence extraction (e.g. ", w którym...")
    re.compile(r"^[.,;:\s]+[a-ząćęłńóśźż]", re.IGNORECASE),
    # Rubric method labels ("z wykorzystaniem odległości..." — naming the
    # method rather than the result)
    re.compile(r"^z\s+wykorzystaniem", re.IGNORECASE),
)


def _normalize_identical_multi_version(answer_key: str) -> str:
    """Collapse answer_key of the form 'X / X' (or 'X / X / X') to 'X'.

    CKE PP arkusze have multiple exam versions (Wersja I, II, III). When all
    versions happen to carry the same answer, the extractor produces e.g.
    'A / A'. The app's version picker then presents a choice with identical
    outcomes — UX noise. Collapse to single letter so no picker is needed.

    Genuine multi-version answers like 'A / D' (different letters per Wersja)
    are returned unchanged.

    Regression guard in validate.py (_is_identical_multi_version) catches
    any regression here.
    """
    if " / " not in answer_key:
        return answer_key
    parts = [part.strip() for part in answer_key.split(" / ")]
    if len(parts) >= 2 and len(set(parts)) == 1:
        return parts[0]
    return answer_key


def _is_dirty_open_answer(answer_key: str) -> bool:
    """Return True if the answer_key text is recognisable as extractor noise
    (section header, scoring-scheme filler, method name, or sentence
    fragment) rather than an actual mathematical answer. Used only for
    OPEN tasks — for closed/ABCD/TF answers the letters/markers are short
    and would never match these patterns anyway."""
    if not answer_key:
        return False
    return any(pattern.search(answer_key) for pattern in _DIRTY_OPEN_ANSWER_PATTERNS)


_TASK_TYPE_OVERRIDES: dict[tuple[str, int, str], TaskType] = {
    # pp_2024 #14.1 is "Uzupełnij zdanie. Wpisz odpowiedni przedział" — a
    # fill-in task where the correct answer is "[-2,4]" (the interval
    # satisfying f(x) ≥ 0 on the parent parabola). The extractor saw the
    # letter 'B' in the rubric table and tagged it closed_abcd. Without
    # this override the app routes to instant ABCD grading and always
    # marks the student wrong.
    ("PP", 2024, "14.1"): TaskType.OPEN,
    # pp_2025_11 is "Uzupełnij zdania. Wpisz odpowiednie przedziały" — a
    # 4-pkt fill-in with 4 separate interval answers. Classifier kept
    # closed_abcd because _CLOSED_POSITIVE_RE matched "poprawne
    # uzupełnienie czterech zdań". See DEEP_AUDIT_PHASE3_2026-04-21.md.
    ("PP", 2025, "11"): TaskType.OPEN,
}


@dataclass(slots=True)
class PipelineResult:
    task_set: TaskSet
    warnings: list[str]
    output_path: Path | None = None


def _parent_number(number: str) -> str | None:
    """Return parent task number for dotted sub-tasks, else None.

    Examples: '12.1' -> '12', '12.1.1' -> '12.1', '5' -> None.
    Used to look up shared parent stems for multi-part tasks.
    """
    parts = number.split(".")
    return ".".join(parts[:-1]) if len(parts) > 1 else None


def _number_sort_key(number: str) -> tuple[int, ...]:
    return tuple(int(part) for part in number.split("."))


def _task_id(level: str, year: int, number: str) -> str:
    parts = number.split(".")
    head = parts[0].zfill(2)
    tail = "_".join(parts[1:])
    suffix = f"{head}_{tail}" if tail else head
    return f"matura_{level.lower()}_{year}_{suffix}"


def _first_non_none(*values: int | None) -> int | None:
    for value in values:
        if value is not None:
            return value
    return None


# Title hygiene regexes. See DEEP_AUDIT_PHASE2_2026-04-21.md S1 and the
# matching patterns in validate.py (_TITLE_DUPLICATE_PREFIX_RE / _TITLE_LADDER_RE).

# "10. Zadanie 10. ..." - the leading "10. " is a table-row number accidentally
# captured by the extractor before the Zadanie header.
_TITLE_STRIP_DUPLICATE_PREFIX_RE = re.compile(r"^(\d+(?:\.\d+)?)\.\s+(?=Zadanie\s+\1\b)")

# "0-1-2-3" point-ladder visual from the CKE margin (both ASCII hyphen and
# en-dash variants). Strip when embedded in the title. Match >=3 numbers
# (0-1-2 minimum) to avoid false positive on the standard "(0-1)" annotation.
_TITLE_STRIP_LADDER_RE = re.compile(r"\s*\b0\s*[-\u2013]\s*1\s*[-\u2013]\s*\d(?:\s*[-\u2013]\s*\d){0,4}\b\s*")


def _clean_title_noise(text: str) -> str:
    """Strip known title noise patterns (duplicate prefix, ladder markers)
    introduced by the extractor picking up margin text. Runs before
    truncation in `_title_from_excerpt`."""
    text = _TITLE_STRIP_DUPLICATE_PREFIX_RE.sub("", text)
    text = _TITLE_STRIP_LADDER_RE.sub(" ", text)
    return text.strip()


def _title_from_excerpt(excerpt: str) -> str:
    trimmed = _clean_title_noise(excerpt.strip())
    if not trimmed:
        return ""
    if len(trimmed) <= 80:
        return trimmed
    return f"{trimmed[:77].rstrip()}..."


class MaturaPipeline:
    def __init__(
        self,
        *,
        sprawozdanie_extractor: SprawozdanieExtractor | None = None,
        arkusz_extractor: ArkuszExtractor | None = None,
        zasady_extractor: ZasadyExtractor | None = None,
    ) -> None:
        self._sprawozdanie_extractor = sprawozdanie_extractor or SprawozdanieExtractor()
        self._arkusz_extractor = arkusz_extractor or ArkuszExtractor()
        self._zasady_extractor = zasady_extractor or ZasadyExtractor()

    def extract(self, source: SourceDefinition) -> ExtractionBundle:
        sprawozdanie_tasks = self._sprawozdanie_extractor.extract(
            raw_pdf_path(source, "sprawozdanie"),
            level=source.level,
        )
        # Duck-type: prefer extract_with_stems when available, fall back to
        # plain extract() for fake extractors in tests. See
        # DEEP_AUDIT_PHASE3_2026-04-21.md §Finding 2.
        arkusz_path = raw_pdf_path(source, "arkusz")
        if hasattr(self._arkusz_extractor, "extract_with_stems"):
            arkusz_tasks, arkusz_parent_stems, arkusz_shared_info = self._arkusz_extractor.extract_with_stems(
                arkusz_path
            )
        else:
            arkusz_tasks = self._arkusz_extractor.extract(arkusz_path)
            arkusz_parent_stems = {}
            arkusz_shared_info = []
        raw_answers = self._zasady_extractor.extract(raw_pdf_path(source, "zasady"))
        answers = {number: raw_answer.answer for number, raw_answer in raw_answers.items()}
        grading_rubrics = {number: raw_answer.grading_rubric for number, raw_answer in raw_answers.items()}
        answer_types = {number: raw_answer.task_type for number, raw_answer in raw_answers.items()}
        zasady_pdf_pages = {
            number: raw_answer.pdf_page
            for number, raw_answer in raw_answers.items()
            if raw_answer.pdf_page is not None
        }
        return ExtractionBundle(
            sprawozdanie_tasks=sprawozdanie_tasks,
            arkusz_tasks=arkusz_tasks,
            answers=answers,
            grading_rubrics=grading_rubrics,
            answer_types=answer_types,
            zasady_pdf_pages=zasady_pdf_pages,
            arkusz_parent_stems=arkusz_parent_stems,
            arkusz_shared_info=arkusz_shared_info,
        )

    def merge(self, source: SourceDefinition, bundle: ExtractionBundle) -> PipelineResult:
        warnings: list[str] = []
        arkusz_by_number = {task.number: task for task in bundle.arkusz_tasks}
        tasks: list[Task] = []

        for raw_task in sorted(bundle.sprawozdanie_tasks, key=lambda task: _number_sort_key(task.number)):
            requirement_codes = [code.code for code in raw_task.cke_requirement_codes]
            mapped = map_first_known_code(requirement_codes)
            if mapped is None:
                warnings.append(f"no tag mapping for task {raw_task.number}: {requirement_codes!r}")
                continue

            resolved_code, (mega_tag, sub_tag) = mapped
            tag_refs = map_requirement_tag_refs(requirement_codes)
            arkusz_task = arkusz_by_number.get(raw_task.number)
            task_type = bundle.answer_types.get(
                raw_task.number,
                arkusz_task.task_type if arkusz_task is not None and arkusz_task.task_type else TaskType.OPEN,
            )
            task_type_override_key = (source.level, source.year, raw_task.number)
            if task_type_override_key in _TASK_TYPE_OVERRIDES:
                forced_type = _TASK_TYPE_OVERRIDES[task_type_override_key]
                if task_type != forced_type:
                    warnings.append(
                        f"task_type override for task {raw_task.number}: "
                        f"extractor tagged {task_type.value!r}, using {forced_type.value!r}"
                    )
                task_type = forced_type

            max_points = _first_non_none(
                arkusz_task.max_points if arkusz_task is not None else None,
                raw_task.max_points,
            )
            if max_points is None:
                max_points = 1
                warnings.append(f"missing max_points for task {raw_task.number}; defaulting to 1")

            page_number = raw_task.pdf_page
            if page_number is None and arkusz_task is not None:
                page_number = arkusz_task.pdf_page

            excerpt = arkusz_task.stem_excerpt if arkusz_task is not None else ""
            answer_key = bundle.answers.get(raw_task.number, "")
            override_key = (source.level, source.year, raw_task.number)
            if override_key in _ANSWER_KEY_OVERRIDES:
                # Override ALWAYS wins when present. Replacing garbage (e.g.
                # wrong letter from multi-version bug, boilerplate header) is
                # as important as filling emptiness. See _ANSWER_KEY_OVERRIDES
                # docstring and DEEP_AUDIT_PHASE2_2026-04-21.md.
                override_value = _ANSWER_KEY_OVERRIDES[override_key]
                if answer_key != override_value:
                    warnings.append(
                        f"answer_key override for task {raw_task.number}: "
                        f"extractor produced {answer_key!r}, using {override_value!r}"
                    )
                answer_key = override_value
            elif task_type == TaskType.OPEN and _is_dirty_open_answer(answer_key):
                # No override but the extractor produced recognisable noise —
                # blank it so the LLM and UI don't see a section header as
                # the "correct answer". The rubric body retains the full
                # solution, so downstream grading is unaffected.
                warnings.append(f"blanking dirty answer_key for OPEN task {raw_task.number}: {answer_key[:60]!r}")
                answer_key = ""
            # Collapse identical multi-version answers: "A / A" -> "A" so the
            # app's version picker doesn't render a redundant choice. Applied
            # AFTER override/dirty logic so a manual override "A / D" is safe
            # (different letters won't be collapsed).
            answer_key = _normalize_identical_multi_version(answer_key)
            solution_short = answer_key
            if raw_task.number not in bundle.answers and override_key not in _ANSWER_KEY_OVERRIDES:
                warnings.append(f"missing answer key for task {raw_task.number}")

            arkusz_pdf_page = arkusz_task.pdf_page if arkusz_task is not None else None
            task_asset = (
                build_task_asset_ref(
                    level=source.level,
                    year=source.year,
                    task_number=raw_task.number,
                    page_number=arkusz_pdf_page,
                ).to_task_asset()
                if arkusz_pdf_page is not None
                else None
            )

            # Multi-part parent stem injection: for dotted sub-tasks, prepend
            # the shared parent context to the grading rubric so the LLM
            # grader has access to the function definition / figure description
            # from the parent block. Zero app-side change — the rubric is
            # already passed to the grader as-is. See DEEP_AUDIT_PHASE3.
            base_rubric = bundle.grading_rubrics.get(raw_task.number, "")
            parent_num = _parent_number(raw_task.number)
            parent_stem = bundle.arkusz_parent_stems.get(parent_num, "") if parent_num else ""
            if parent_stem:
                grading_rubric = (
                    f"Kontekst zadania nadrzędnego (Zadanie {parent_num}.):\n{parent_stem}\n\n{base_rubric}"
                )
            else:
                grading_rubric = base_rubric

            tasks.append(
                Task(
                    id=_task_id(source.level, source.year, raw_task.number),
                    number=raw_task.number,
                    title=_title_from_excerpt(excerpt),
                    task_type=task_type,
                    max_points=max_points,
                    cke_percent=raw_task.cke_percent,
                    difficulty_rating=cke_percent_to_rating(raw_task.cke_percent),
                    mega_tag=mega_tag,
                    sub_tag=sub_tag,
                    tag_refs=tag_refs,
                    cke_requirement=raw_task.cke_requirement,
                    cke_requirement_code=resolved_code,
                    cke_requirement_codes=requirement_codes,
                    cke_area=raw_task.cke_area,
                    answer_key=answer_key,
                    solution_short=solution_short,
                    grading_rubric=grading_rubric,
                    arkusz_pdf_page=arkusz_pdf_page,
                    zasady_pdf_page=bundle.zasady_pdf_pages.get(raw_task.number),
                    task_asset=task_asset,
                    pdf_page=page_number,
                    source_year=source.year,
                    source_level=source.level,
                    source_formula=source.formula,
                    pdf_urls=source.pdf_urls,
                )
            )

        task_set = TaskSet(
            source=source.source,
            year=source.year,
            level=source.level,
            formula=source.formula,
            total_points=sum(task.max_points for task in tasks),
            task_count=len(tasks),
            extracted_at=date.today().isoformat(),
            pdf_urls=source.pdf_urls,
            tasks=tasks,
            arkusz_shared_info=bundle.arkusz_shared_info,
        )
        warnings.extend(
            validate_task_set(
                task_set,
                expected_task_count=source.expected_task_count,
                expected_total_points=source.expected_total_points,
            )
        )
        return PipelineResult(task_set=task_set, warnings=warnings)

    def run(self, source: SourceDefinition, *, write_output: bool = True) -> PipelineResult:
        result = self.merge(source, self.extract(source))
        if write_output:
            output_path = processed_json_path(source)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            output_path.write_text(
                json.dumps(result.task_set.model_dump(mode="json"), ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            result.output_path = output_path
        return result

    def run_for_year(self, year: int, level: str = "PP", *, write_output: bool = True) -> PipelineResult:
        return self.run(get_source(year, level), write_output=write_output)
