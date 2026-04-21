"""Task-set validation (warnings-first per DECISIONS.md).

Beyond basic schema/integrity checks, this module catches regression of
the data-quality bug classes fixed in Sprint A, B, and Phase 3. Every
pattern corresponds to a documented finding — see
`matura-scraper/docs/DEEP_AUDIT_*.md` and `EXTRACTION_EDGE_CASES.md`.

The validator NEVER raises: it returns a list of warning strings that
the pipeline logs. CI and `pre-commit` surface these warnings visibly
so silent regression in data quality is impossible to miss.
"""

# ruff: noqa: RUF001
from __future__ import annotations

import re
from collections import Counter

from matura_scraper.schemas import TaskSet, TaskType


def _number_sort_key(number: str) -> tuple[int, ...]:
    parts = number.split(".")
    return tuple(int(part) for part in parts)


# ---- Regression patterns (each corresponds to a documented bug class) ----

# Sprint A #1 — PDF chrome residuals in rubric body.
_CHROME_IN_RUBRIC_RE = re.compile(
    r"Strona\s+\d+\s+z\s+\d+"
    r"|Egzamin\s+maturalny\s+z\s+matematyki"
    r"|Zasady\s+oceniania\s+rozwi[ąa]za[ńn]\s+zada[ńn]"
    r"|EMAP-[PR]\d+_\d+",
    re.IGNORECASE,
)

# Sprint B #1 — Adobe Symbol font PUA codepoints.
# Unicode PUA range: U+E000..U+F8FF. Simpler to check by codepoint than regex.
_PUA_START = 0xE000
_PUA_END = 0xF8FF

# Title duplicate prefix: "10. Zadanie 10. (0-3)..." — the leading "10. " is a
# table-row number accidentally captured before the Zadanie header.
_TITLE_DUPLICATE_PREFIX_RE = re.compile(r"^\d+(?:\.\d+)?\.\s+Zadanie\s+\d")

# Title ladder marker: "0-1-2-3-..." from the CKE margin point-ladder visual.
# Must require AT LEAST 3 numbers (0-1-2 minimum) to avoid false positive on
# the standard "(0-1)" task-points annotation in every header.
_TITLE_LADDER_RE = re.compile(r"\b0\s*[-–]\s*1\s*[-–]\s*\d(?:\s*[-–]\s*\d){0,4}\b")

# Sprint B #3 — dirty answer_key patterns for OPEN tasks. Must stay in
# sync with _DIRTY_OPEN_ANSWER_PATTERNS in pipeline.py — validator catches
# regression if pipeline's dirty-filter ever stops working.
_DIRTY_OPEN_ANSWER_RE = re.compile(
    r"w\s+któr\w+\s+post[ęe]p\s+jest"
    r"|zadania\s+sk[łl]ada\s+si[ęe]"
    r"|zadania\s+dzielimy\s+na"
    r"|nierówno[śs]ci\s+kwadratow[ej]+\s+sk[łl]ada"
    r"|^Oznaczmy\b"
    r"|^Przyjmijmy\b"
    r"|^Zdający\s+(?:zapisze|przeprowadzi|obliczy|poda)"
    r"|^Rozwi[ąa]zanie\s"
    r"|^[.,;:\s]+[a-ząćęłńóśźż]"
    r"|^z\s+wykorzystaniem",
    re.IGNORECASE,
)

# Phase 3 — parent-stem injection prefix for multi-part sub-tasks.
_PARENT_STEM_PREFIX = "Kontekst zadania nadrzędnego"

# Threshold below which an OPEN multipoint rubric is suspiciously short.
# Real CKE rubrics for 2+ pkt tasks are ~500-2000 chars (full ladder,
# example solution). Under 400 suggests extraction failure.
_SHORT_RUBRIC_THRESHOLD = 400


def _has_pua_codepoints(text: str) -> bool:
    """Fast scan for any Unicode PUA character in the text."""
    return any(_PUA_START <= ord(c) <= _PUA_END for c in text)


def _is_identical_multi_version(answer_key: str) -> bool:
    """Return True iff answer_key has format 'X / X' (or 'X / X / X')
    where every version carries the same letter — the multi-version picker
    is redundant UX noise in this case."""
    if " / " not in answer_key:
        return False
    parts = [part.strip() for part in answer_key.split(" / ")]
    return len(parts) >= 2 and len(set(parts)) == 1


def validate_task_set(
    task_set: TaskSet,
    *,
    expected_task_count: int | None = None,
    expected_total_points: int | None = None,
) -> list[str]:
    warnings: list[str] = []

    # --- Existing schema/integrity checks ---------------------------------

    if task_set.task_count != len(task_set.tasks):
        warnings.append(
            f"task_count={task_set.task_count} but JSON contains {len(task_set.tasks)} tasks"
        )

    task_ids = [task.id for task in task_set.tasks]
    duplicate_ids = [task_id for task_id, count in Counter(task_ids).items() if count > 1]
    if duplicate_ids:
        warnings.append(f"duplicate task ids: {', '.join(sorted(duplicate_ids))}")

    task_numbers = [task.number for task in task_set.tasks]
    duplicate_numbers = [number for number, count in Counter(task_numbers).items() if count > 1]
    if duplicate_numbers:
        warnings.append(f"duplicate task numbers: {', '.join(sorted(duplicate_numbers))}")

    sorted_numbers = sorted(task_numbers, key=_number_sort_key)
    if task_numbers != sorted_numbers:
        warnings.append("tasks are not sorted by task number")

    if expected_task_count is not None and len(task_set.tasks) != expected_task_count:
        warnings.append(f"expected {expected_task_count} tasks but extracted {len(task_set.tasks)}")

    points_sum = sum(task.max_points for task in task_set.tasks)
    if points_sum != task_set.total_points:
        warnings.append(
            f"task point sum is {points_sum}, but TaskSet.total_points is {task_set.total_points}"
        )
    if expected_total_points is not None and points_sum != expected_total_points:
        warnings.append(f"expected {expected_total_points} total points but computed {points_sum}")

    # --- Per-task data quality checks (regression guards) -----------------

    for task in task_set.tasks:
        if not 0.0 <= task.cke_percent <= 100.0:
            warnings.append(f"task {task.number} has invalid cke_percent={task.cke_percent}")
        if not 800 <= task.difficulty_rating <= 2400:
            warnings.append(
                f"task {task.number} has suspicious difficulty_rating={task.difficulty_rating}"
            )

        # Sprint A #1: PDF chrome residuals in grading_rubric.
        if _CHROME_IN_RUBRIC_RE.search(task.grading_rubric):
            warnings.append(
                f"task {task.number}: PDF chrome residual in grading_rubric "
                "(expected clean after Sprint A #1 — see _PDF_CHROME_RE in extractors/zasady.py)"
            )

        # Sprint B #1: Adobe Symbol font PUA codepoints in rubric or title.
        if _has_pua_codepoints(task.grading_rubric) or _has_pua_codepoints(task.title):
            warnings.append(
                f"task {task.number}: PUA codepoints in rubric/title "
                "(expected clean after Sprint B #1 fix — see _PUA_TO_UNICODE in extractors/base.py)"
            )

        # Title hygiene: duplicate prefix "N. Zadanie N. ..."
        if _TITLE_DUPLICATE_PREFIX_RE.match(task.title):
            warnings.append(
                f"task {task.number}: title starts with duplicate prefix — '{task.title[:40]}...'"
            )

        # Title hygiene: ladder marker "0-1-2-3" from margin.
        if _TITLE_LADDER_RE.search(task.title):
            warnings.append(f"task {task.number}: title contains ladder marker '0-1-2-...'")

        # Sprint B #3: dirty answer_key for OPEN tasks.
        if (
            task.task_type == TaskType.OPEN
            and task.answer_key
            and _DIRTY_OPEN_ANSWER_RE.search(task.answer_key)
        ):
            warnings.append(
                f"task {task.number}: dirty answer_key for OPEN task — "
                f"{task.answer_key[:60]!r} (expected blanked by pipeline dirty-filter)"
            )

        # Closed ABCD/TF must have an answer_key — otherwise instant grader
        # can't function.
        if task.task_type in {TaskType.CLOSED_ABCD, TaskType.CLOSED_TF} and not task.answer_key:
            warnings.append(
                f"task {task.number}: empty answer_key for closed task "
                f"({task.task_type.value}) — instant grader will always return 'wrong'"
            )

        # Phase 3: multi-part (dotted number) sub-tasks must have parent
        # stem injected in the rubric.
        if "." in task.number and not task.grading_rubric.startswith(_PARENT_STEM_PREFIX):
            warnings.append(
                f"task {task.number}: multi-part task missing parent stem in grading_rubric "
                "(expected prefix after Phase 3 fix — see pipeline.py merge())"
            )

        # Cosmetic: identical multi-version answer_key. The version picker
        # in the UI becomes noise when both versions carry the same letter.
        if _is_identical_multi_version(task.answer_key):
            warnings.append(
                f"task {task.number}: identical multi-version answer_key "
                f"'{task.answer_key}' — picker zbędny"
            )

        # Rubric completeness: OPEN multipoint tasks should have a
        # substantive rubric (full ladder + example solution).
        if (
            task.task_type == TaskType.OPEN
            and task.max_points >= 2
            and len(task.grading_rubric) < _SHORT_RUBRIC_THRESHOLD
        ):
            warnings.append(
                f"task {task.number}: short rubric for OPEN {task.max_points}pkt "
                f"({len(task.grading_rubric)} chars, threshold {_SHORT_RUBRIC_THRESHOLD}) — "
                "rubryka prawdopodobnie niekompletna, warto sprawdzić vs PDF"
            )

    return warnings
