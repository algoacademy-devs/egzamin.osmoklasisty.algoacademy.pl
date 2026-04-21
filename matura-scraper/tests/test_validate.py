"""Regression guards for `validate.py` — ensures future `run --all` catches
any reappearance of the bug classes fixed in Sprint A, B, and Phase 3.

Every check here corresponds to a concrete finding documented in:
- `matura-scraper/docs/DEEP_AUDIT_2026-04-20.md`
- `matura-scraper/docs/DEEP_AUDIT_PHASE2_2026-04-21.md`
- `matura-scraper/docs/DEEP_AUDIT_PHASE3_2026-04-21.md`

Warnings-first by locked decision (DECISIONS.md) — `validate_task_set`
returns a list of warning strings, never raises. CI + pipeline log these
so silent regression in data quality becomes visible.
"""

# ruff: noqa: RUF001
from __future__ import annotations

from matura_scraper.schemas import (
    MegaTag,
    SubTag,
    Task,
    TaskSet,
    TaskType,
)
from matura_scraper.validate import validate_task_set


def _task(
    *,
    number: str = "1",
    task_type: TaskType = TaskType.OPEN,
    max_points: int = 2,
    title: str = "Zadanie 1. (0–2) Oblicz.",
    answer_key: str = "",
    grading_rubric: str = "Zadanie 1. (0-2) 2 pkt - rozwiazanie pelne. 0 pkt - niepoprawne.",
) -> Task:
    """Build a minimal valid Task for testing individual validator checks."""
    return Task.model_validate(
        {
            "id": f"matura_pp_2099_{number.replace('.', '_').zfill(2)}",
            "number": number,
            "title": title,
            "task_type": task_type.value,
            "max_points": max_points,
            "cke_percent": 50.0,
            "difficulty_rating": 1500,
            "mega_tag": MegaTag.ALGEBRA.value,
            "sub_tag": SubTag.ROWNANIA_NIEROWNOSCI.value,
            "tag_refs": [[MegaTag.ALGEBRA.value, SubTag.ROWNANIA_NIEROWNOSCI.value]],
            "cke_requirement": "stub",
            "cke_requirement_code": "VII.2",
            "cke_requirement_codes": ["VII.2"],
            "cke_area": "I",
            "answer_key": answer_key,
            "solution_short": answer_key,
            "grading_rubric": grading_rubric,
            "arkusz_pdf_page": 1,
            "task_asset": None,
            "pdf_page": 1,
            "source_year": 2099,
            "source_level": "PP",
            "source_formula": "F2023",
            "pdf_urls": {
                "arkusz": "https://example.invalid/arkusz.pdf",
                "zasady": "https://example.invalid/zasady.pdf",
                "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            },
        }
    )


def _task_set(*tasks: Task) -> TaskSet:
    total_points = sum(t.max_points for t in tasks)
    return TaskSet.model_validate(
        {
            "source": "matura_pp_2099",
            "year": 2099,
            "level": "PP",
            "formula": "F2023",
            "task_count": len(tasks),
            "total_points": total_points,
            "tasks": [t.model_dump() for t in tasks],
            "pdf_urls": {
                "arkusz": "https://example.invalid/arkusz.pdf",
                "zasady": "https://example.invalid/zasady.pdf",
                "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            },
            "extracted_at": "2099-01-01",
        }
    )


# --- Sprint A #1: PDF chrome residuals in rubric -----------------------


def test_validate_warns_on_pdf_strona_footer_in_rubric() -> None:
    """Regression guard for Sprint A #1 (commit 0c0b05c). Before the fix
    271 tasks had "Strona X z Y" mid-rubric splitting the point ladder."""
    task = _task(grading_rubric="4 pkt - rozwiazanie.\nStrona 5 z 37\n3 pkt - postep.")
    warnings = validate_task_set(_task_set(task))
    assert any("PDF chrome" in w and "1" in w for w in warnings), warnings


def test_validate_warns_on_egzamin_maturalny_in_rubric() -> None:
    task = _task(grading_rubric="2 pkt.\nEgzamin maturalny z matematyki - termin glowny.\n1 pkt.")
    warnings = validate_task_set(_task_set(task))
    assert any("PDF chrome" in w for w in warnings), warnings


def test_validate_warns_on_zasady_oceniania_footer_in_rubric() -> None:
    task = _task(grading_rubric="Rozwiazanie.\nZasady oceniania rozwiazan zadan\n")
    warnings = validate_task_set(_task_set(task))
    assert any("PDF chrome" in w for w in warnings), warnings


# --- Sprint B #1: PUA codepoints in rubric ------------------------------


def test_validate_warns_on_pua_codepoint_in_rubric() -> None:
    """Regression guard for Sprint B #1 (commit 65f4b9e). Adobe Symbol
    font glyphs leaking through as U+F0xx PUA codes broke 90 tasks'
    mathematical notation."""
    task = _task(grading_rubric="a\uf028b\uf029 = 0")
    warnings = validate_task_set(_task_set(task))
    assert any("PUA" in w for w in warnings), warnings


# --- Title hygiene (Sprint B leftover, about to be fixed) ----------------


def test_validate_warns_on_title_duplicate_prefix() -> None:
    """Regression guard: 15 tasks 2023-2025 have `"N. Zadanie N. (0-M) ..."`
    where the leading `"N. "` is a table-row number accidentally captured
    by the extractor."""
    task = _task(title="10. Zadanie 10. (0-3) Rozwiaz nierownosc.")
    warnings = validate_task_set(_task_set(task))
    assert any("duplicate prefix" in w for w in warnings), warnings


def test_validate_warns_on_title_ladder_marker() -> None:
    """Regression guard: 16 tasks have marker `"0-1-2"` or similar
    (CKE's visual point-ladder marker from the margin) leaked into title."""
    task = _task(title="Zadanie 10. (0-3) 0-1-2-3 Rozwiaz.")
    warnings = validate_task_set(_task_set(task))
    assert any("ladder marker" in w for w in warnings), warnings


# --- Sprint B #3: dirty answer_key for OPEN -----------------------------


def test_validate_warns_on_dirty_answer_key_for_open_task() -> None:
    """Regression guard for Sprint B #3 (commit d2e2a25). If dirty-pattern
    detection stops working in pipeline.py, we catch it here."""
    task = _task(
        task_type=TaskType.OPEN,
        answer_key=", w ktorym postep jest niewielki",
        max_points=3,
    )
    warnings = validate_task_set(_task_set(task))
    assert any("dirty answer_key" in w for w in warnings), warnings


def test_validate_no_dirty_warning_for_clean_open_answer() -> None:
    """Regression guard: legitimate short answers like 'k = 27' or
    intervals must not trigger the dirty-pattern warning."""
    for clean in ("k = 27", "[-2, 4]", "x = 5 lub x = -5", "125", "Dowod (patrz rubryka)"):
        task = _task(task_type=TaskType.OPEN, answer_key=clean, max_points=3)
        warnings = validate_task_set(_task_set(task))
        assert not any("dirty answer_key" in w for w in warnings), (clean, warnings)


# --- Closed tasks should have non-empty answer_key ----------------------


def test_validate_warns_on_empty_answer_key_for_closed_abcd() -> None:
    """Closed ABCD tasks MUST have an answer_key — otherwise the instant
    grader can't match the student's letter to anything."""
    task = _task(
        task_type=TaskType.CLOSED_ABCD,
        max_points=1,
        answer_key="",
        grading_rubric="1 pkt poprawna. 0 pkt niepoprawna.",
    )
    warnings = validate_task_set(_task_set(task))
    assert any("empty answer_key for closed" in w for w in warnings), warnings


# --- Phase 3: multi-part parent stem ------------------------------------


def test_validate_warns_on_multipart_without_parent_stem() -> None:
    """Regression guard for Phase 3 (commit 04087ca). Multi-part sub-tasks
    (number with dot) must have 'Kontekst zadania nadrzędnego' prefix in
    grading_rubric after the parent-stem injection fix."""
    task = _task(
        number="12.1",
        grading_rubric="Zadanie 12.1. (0-2) 1 pkt - poprawne. 0 pkt.",
    )
    warnings = validate_task_set(_task_set(task))
    assert any("multi-part" in w and "parent stem" in w for w in warnings), warnings


def test_validate_no_warning_for_multipart_with_parent_stem() -> None:
    """Regression guard: properly-injected parent stem must not trigger
    the missing-parent-stem warning."""
    task = _task(
        number="12.1",
        grading_rubric=(
            "Kontekst zadania nadrzędnego (Zadanie 12.):\n"
            "W ukladzie wspolrzednych narysowano wykres funkcji y = f(x).\n\n"
            "Zadanie 12.1. (0-2) 1 pkt - poprawne. 0 pkt."
        ),
    )
    warnings = validate_task_set(_task_set(task))
    assert not any("parent stem" in w for w in warnings), warnings


# --- Cosmetic: identical multi-version answer_key ----------------------


def test_validate_warns_on_identical_multi_version_answer_key() -> None:
    """15 PP ABCD tasks have answer_key like 'A / A' — both versions map
    to the same letter, the version picker is redundant UX noise."""
    task = _task(task_type=TaskType.CLOSED_ABCD, max_points=1, answer_key="A / A")
    warnings = validate_task_set(_task_set(task))
    assert any("identical multi-version" in w for w in warnings), warnings


def test_validate_no_warning_for_genuine_multi_version() -> None:
    """Regression guard: answer_key 'A / D' is a real multi-version answer
    (different letters per Wersja) — must not trigger the identical warning."""
    task = _task(task_type=TaskType.CLOSED_ABCD, max_points=1, answer_key="A / D")
    warnings = validate_task_set(_task_set(task))
    assert not any("identical multi-version" in w for w in warnings), warnings


# --- Rubric completeness for multipoint OPEN tasks ----------------------


def test_validate_warns_on_short_rubric_for_multipoint_open() -> None:
    """OPEN tasks with max_points >= 2 and rubric shorter than 400 chars
    are suspicious — CKE normally publishes a full point ladder (1pkt ...
    Npkt) that's easily 500+ chars. Under 400 suggests extraction failure."""
    short_rubric = "Zadanie. (0-3) " + "x" * 50  # well under 400
    task = _task(task_type=TaskType.OPEN, max_points=3, grading_rubric=short_rubric)
    warnings = validate_task_set(_task_set(task))
    assert any("short rubric" in w or "niekompletna" in w for w in warnings), warnings


def test_validate_no_warning_for_short_rubric_on_1pkt_task() -> None:
    """Regression guard: 1-pkt tasks legitimately have short rubrics
    ('1 pkt poprawna. 0 pkt niepoprawna.'), must NOT trigger warning."""
    task = _task(task_type=TaskType.OPEN, max_points=1, grading_rubric="Krotka rubryka.")
    warnings = validate_task_set(_task_set(task))
    assert not any("short rubric" in w or "niekompletna" in w for w in warnings), warnings


# --- Full-clean-task regression guard (no new warnings for valid data) --


def test_validate_no_new_warnings_for_fully_clean_task() -> None:
    """Critical regression guard: a fully-clean task (no chrome, no PUA,
    proper title, proper rubric, complete ladder, matched answer_key)
    must produce ZERO new warnings. If any check over-triggers on valid
    data, users will drown in false positives."""
    task = _task(
        number="5",
        task_type=TaskType.OPEN,
        max_points=3,
        title="Zadanie 5. (0-3) Oblicz wartosc wyrazenia 2^10.",
        answer_key="1024",
        grading_rubric=(
            "Zadanie 5. (0-3)\n"
            "Wymagania egzaminacyjne: zdajacy wykonuje obliczenia z potegami "
            "o wykladnikach calkowitych.\n"
            "Zasady oceniania\n"
            "3 pkt - poprawne rozwiazanie pelne i wynik 1024, z zachowaniem "
            "wszystkich wymaganych krokow algebraicznych.\n"
            "2 pkt - poprawny zapis potegi z niepelnym rozwinieciem: np. "
            "poprawne zapisanie 2^10 = 2*2*...*2 (10 czynnikow).\n"
            "1 pkt - zapisanie definicji potegi lub pojedynczego kroku "
            "posredniego typu 2^5 = 32.\n"
            "0 pkt - rozwiazanie bledne lub brak.\n"
            "Rozwiazanie\n"
            "2^10 = 1024 mozemy obliczyc dzielnie 10 przez 2: "
            "2^10 = 2^5 * 2^5 = 32 * 32 = 1024."
        ),
    )
    assert len(task.grading_rubric) >= 400  # sanity: not caught by short-rubric check
    warnings = validate_task_set(_task_set(task))
    # Only the existing basic checks might fire, but no Sprint A/B/3 warnings
    noise_keywords = (
        "PDF chrome",
        "PUA",
        "duplicate prefix",
        "ladder marker",
        "dirty answer_key",
        "empty answer_key",
        "parent stem",
        "identical multi-version",
        "short rubric",
        "niekompletna",
    )
    for keyword in noise_keywords:
        assert not any(keyword in w for w in warnings), (keyword, warnings)
