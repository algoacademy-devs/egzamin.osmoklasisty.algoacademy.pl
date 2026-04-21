from __future__ import annotations

from pathlib import Path

from matura_scraper.config import SourceDefinition
from matura_scraper.pipeline import MaturaPipeline
from matura_scraper.schemas import (
    MegaTag,
    RawAnswer,
    RawArkuszTask,
    RawRequirementCode,
    RawSprawozdanieTask,
    SubTag,
    TaskType,
)


def _make_source() -> SourceDefinition:
    return SourceDefinition.model_validate(
        {
            "source": "matura_pp_2025",
            "year": 2025,
            "level": "PP",
            "formula": "F2023",
            "expected_task_count": 1,
            "expected_total_points": 1,
            "pdf_urls": {
                "arkusz": "https://example.invalid/arkusz.pdf",
                "zasady": "https://example.invalid/zasady.pdf",
                "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            },
            "filenames": {
                "arkusz": "arkusz.pdf",
                "zasady": "zasady.pdf",
                "sprawozdanie": "sprawozdanie.pdf",
            },
        }
    )


def test_pipeline_carries_grading_rubric_into_final_task() -> None:
    class FakeSprawozdanieExtractor:
        def extract(
            self,
            pdf_path: Path,
            level: str | None = None,
        ) -> list[RawSprawozdanieTask]:
            assert level == "PP"
            return [
                RawSprawozdanieTask(
                    number="1",
                    cke_area="I",
                    cke_requirement="VII.2) stosuje zaleznosci trygonometryczne",
                    cke_requirement_codes=[
                        RawRequirementCode(
                            code="VII.2",
                            description="stosuje zaleznosci trygonometryczne",
                        ),
                        RawRequirementCode(
                            code="XIII",
                            description="minimalizuje lub maksymalizuje",
                        ),
                        RawRequirementCode(
                            code="VII.2.1",
                            description="stosuje zaleznosci trygonometryczne",
                        ),
                    ],
                    cke_percent=71.0,
                    pdf_page=1,
                    source_text="source text",
                )
            ]

    class FakeArkuszExtractor:
        def extract(self, pdf_path: Path) -> list[RawArkuszTask]:
            return [
                RawArkuszTask(
                    number="1",
                    task_type=TaskType.OPEN,
                    max_points=1,
                    stem_excerpt="Oblicz wynik.",
                    pdf_page=9,
                    source_text="arkusz text",
                )
            ]

    class FakeZasadyExtractor:
        def extract(self, pdf_path: Path) -> dict[str, RawAnswer]:
            return {
                "1": RawAnswer(
                    number="1",
                    task_type=TaskType.OPEN,
                    answer="B",
                    grading_rubric=(
                        "Zadanie 1.\n"
                        "Zasady oceniania\n"
                        "1 pkt - poprawna odpowiedz.\n"
                        "0 pkt - odpowiedz niepoprawna.\n"
                    ),
                    pdf_page=1,
                    source_text="full rubric body",
                )
            }

    pipeline = MaturaPipeline(
        sprawozdanie_extractor=FakeSprawozdanieExtractor(),
        arkusz_extractor=FakeArkuszExtractor(),
        zasady_extractor=FakeZasadyExtractor(),
    )

    result = pipeline.run(_make_source(), write_output=False)

    assert result.task_set.task_count == 1
    assert result.warnings == []
    task = result.task_set.tasks[0]
    assert task.answer_key == "B"
    assert task.solution_short == "B"
    assert task.cke_requirement_code == "VII.2"
    assert task.cke_requirement_codes == ["VII.2", "XIII", "VII.2.1"]
    assert task.tag_refs == [
        (MegaTag.FUNKCJE_CIAGI, SubTag.TRYGONOMETRIA),
        (MegaTag.FUNKCJE_CIAGI, SubTag.OPTYMALIZACJA),
    ]
    assert task.pdf_page == 1
    assert task.arkusz_pdf_page == 9
    assert task.task_asset is not None
    assert task.task_asset.page_number == 9
    assert task.task_asset.page_image_path.endswith("/page-009.png")
    assert task.task_asset.crop_path.endswith("/crop-009.png")
    assert "Zasady oceniania" in task.grading_rubric
    assert task.grading_rubric.endswith("0 pkt - odpowiedz niepoprawna.\n")


def _source_for(
    level: str, year: int, task_number: str, *, formula: str = "F2015"
) -> SourceDefinition:
    """Helper: minimal SourceDefinition for testing override behavior per (level, year, task)."""
    return SourceDefinition.model_validate(
        {
            "source": f"matura_{level.lower()}_{year}",
            "year": year,
            "level": level,
            "formula": formula,
            "expected_task_count": 1,
            "expected_total_points": 1,
            "pdf_urls": {
                "arkusz": "https://example.invalid/arkusz.pdf",
                "zasady": "https://example.invalid/zasady.pdf",
                "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            },
            "filenames": {
                "arkusz": "arkusz.pdf",
                "zasady": "zasady.pdf",
                "sprawozdanie": "sprawozdanie.pdf",
            },
        }
    )


def _run_override_pipeline(
    level: str,
    year: int,
    task_number: str,
    extracted_answer: str,
    *,
    task_type: TaskType = TaskType.OPEN,
    max_points: int = 2,
) -> tuple[str, list[str]]:
    """Run pipeline with a fake extractor that returns `extracted_answer` as the
    raw answer. Returns (final_answer_key, warnings). Used to verify that the
    manual override dict takes priority over buggy/garbage extracted answers.
    """

    class FakeSpraw:
        def extract(self, pdf_path: Path, level: str | None = None) -> list[RawSprawozdanieTask]:
            return [
                RawSprawozdanieTask(
                    number=task_number,
                    cke_area="I",
                    cke_requirement="stub requirement",
                    cke_requirement_codes=[
                        RawRequirementCode(code="VII.2", description="stub"),
                    ],
                    cke_percent=50.0,
                    pdf_page=1,
                    source_text="stub",
                )
            ]

    class FakeArk:
        def extract(self, pdf_path: Path) -> list[RawArkuszTask]:
            return [
                RawArkuszTask(
                    number=task_number,
                    task_type=task_type,
                    max_points=max_points,
                    stem_excerpt="stub",
                    pdf_page=1,
                    source_text="stub",
                )
            ]

    class FakeZas:
        def extract(self, pdf_path: Path) -> dict[str, RawAnswer]:
            return {
                task_number: RawAnswer(
                    number=task_number,
                    task_type=task_type,
                    answer=extracted_answer,
                    grading_rubric="stub rubric",
                    pdf_page=1,
                    source_text="stub",
                )
            }

    pipeline = MaturaPipeline(
        sprawozdanie_extractor=FakeSpraw(),
        arkusz_extractor=FakeArk(),
        zasady_extractor=FakeZas(),
    )
    result = pipeline.run(_source_for(level, year, task_number), write_output=False)
    assert result.task_set.task_count == 1
    return result.task_set.tasks[0].answer_key, result.warnings


def test_pipeline_override_replaces_empty_extracted_answer_wpisz_cyfre() -> None:
    """Existing behavior: when zasady extractor produces empty answer for a
    known wpisz-cyfrę task (PR 2015/2016/2017/2018), override fills it in."""
    for level, year, number, expected in [
        ("PR", 2015, "6", "143"),
        ("PR", 2016, "6", "753"),
        ("PR", 2017, "5", "125"),
        ("PR", 2018, "5", "166"),
    ]:
        got, _warnings = _run_override_pipeline(
            level, year, number, extracted_answer="", max_points=2
        )
        assert got == expected, f"override failed for {level}_{year}_{number}"


def test_pipeline_override_replaces_garbage_extracted_answer() -> None:
    """2026-04-21 Sprint A #3: override must take priority even when the
    extractor returns a non-empty but WRONG answer. Covers pp_2018_23
    (answer='A' but real is 'B / D'), pr_2019_11 (method-name garbage),
    pr_2021_05 and pr_2022_05 (boilerplate instead of digit answer).

    Without this behavior, the override dict only helped the 4 empty
    wpisz-cyfrę cases and couldn't correct extractor bugs that produce
    wrong-but-non-empty answers.
    """
    for level, year, number, garbage, expected in [
        # pp_2018_23: extractor sees "Wersja I B / Wersja II D" weirdly, picks just "A"
        ("PP", 2018, "23", "A", "B / D"),
        # pr_2019_11: extractor latched onto method-name label from rubric
        (
            "PR",
            2019,
            "11",
            "z wykorzystaniem odległości środków okręgów stycznych",
            "a = 6 lub a = 6+6√3 lub a = 6-6√3",
        ),
        # pr_2021_05: wpisz cyfrę task, extractor picked up boilerplate "1. Akceptowane..."
        ("PR", 2021, "5", "1. Akceptowane są wszystkie rozwiązania", "125"),
        # pr_2022_05: wpisz cyfrę task, extractor picked up "Uwagi ogólne:" header
        ("PR", 2022, "5", "Uwagi ogólne:", "411"),
    ]:
        got, _warnings = _run_override_pipeline(
            level, year, number, extracted_answer=garbage, max_points=2
        )
        assert got == expected, (
            f"override did not replace garbage for {level}_{year}_{number}: "
            f"got {got!r}, expected {expected!r}"
        )


def test_pipeline_no_override_keeps_extracted_answer() -> None:
    """Regression guard: for tasks NOT in the override dict, the extracted
    answer must pass through untouched (even if it looks suspicious). The
    override mechanism must not accidentally become a global filter."""
    got, _warnings = _run_override_pipeline(
        "PP", 2099, "99", extracted_answer="original answer", max_points=2
    )
    assert got == "original answer"


def _run_pipeline_full(
    level: str,
    year: int,
    task_number: str,
    *,
    extracted_answer: str,
    extracted_task_type: TaskType,
    arkusz_task_type: TaskType,
    max_points: int,
) -> tuple[str, TaskType]:
    """Like _run_override_pipeline but also returns final task_type.
    Used to verify _TASK_TYPE_OVERRIDES atomically corrects both
    task_type AND answer_key for known-misclassified tasks."""

    class FakeSpraw:
        def extract(self, pdf_path: Path, level: str | None = None) -> list[RawSprawozdanieTask]:
            return [
                RawSprawozdanieTask(
                    number=task_number,
                    cke_area="I",
                    cke_requirement="stub",
                    cke_requirement_codes=[
                        RawRequirementCode(code="VII.2", description="stub"),
                    ],
                    cke_percent=50.0,
                    pdf_page=1,
                    source_text="stub",
                )
            ]

    class FakeArk:
        def extract(self, pdf_path: Path) -> list[RawArkuszTask]:
            return [
                RawArkuszTask(
                    number=task_number,
                    task_type=arkusz_task_type,
                    max_points=max_points,
                    stem_excerpt="stub",
                    pdf_page=1,
                    source_text="stub",
                )
            ]

    class FakeZas:
        def extract(self, pdf_path: Path) -> dict[str, RawAnswer]:
            return {
                task_number: RawAnswer(
                    number=task_number,
                    task_type=extracted_task_type,
                    answer=extracted_answer,
                    grading_rubric="stub rubric",
                    pdf_page=1,
                    source_text="stub",
                )
            }

    pipeline = MaturaPipeline(
        sprawozdanie_extractor=FakeSpraw(),
        arkusz_extractor=FakeArk(),
        zasady_extractor=FakeZas(),
    )
    result = pipeline.run(_source_for(level, year, task_number), write_output=False)
    task = result.task_set.tasks[0]
    return task.answer_key, task.task_type


def test_pipeline_task_type_override_corrects_misclassified_fill_in() -> None:
    """2026-04-21 Sprint B #2: pp_2024_14_1 is a fill-in task ("wpisz
    odpowiedni przedział") that the extractor misclassified as
    closed_abcd with answer_key='B'. The new _TASK_TYPE_OVERRIDES dict
    should atomically correct task_type → OPEN AND answer_key → "[-2,4]".

    Without this fix, the app routes the task to instant ABCD grading
    which compares the student's typed interval to the letter 'B' and
    always returns 'wrong'.
    """
    answer, task_type = _run_pipeline_full(
        "PP",
        2024,
        "14.1",
        extracted_answer="B",
        extracted_task_type=TaskType.CLOSED_ABCD,
        arkusz_task_type=TaskType.CLOSED_ABCD,
        max_points=1,
    )
    assert task_type == TaskType.OPEN
    assert answer == "[-2,4]"


def test_pipeline_no_task_type_override_preserves_extracted_type() -> None:
    """Regression guard: tasks NOT in _TASK_TYPE_OVERRIDES keep the
    extractor's classification unchanged. The override mechanism must
    not accidentally rewrite types globally."""
    _answer, task_type = _run_pipeline_full(
        "PP",
        2099,
        "99",
        extracted_answer="A",
        extracted_task_type=TaskType.CLOSED_ABCD,
        arkusz_task_type=TaskType.CLOSED_ABCD,
        max_points=1,
    )
    assert task_type == TaskType.CLOSED_ABCD


# --- Sprint B #3: dirty-OPEN-answer detection ---


def test_pipeline_blanks_dirty_open_answer_w_ktorym_postep() -> None:
    """Sprint B #3: scoring-tier filler 'w którym postęp jest niewielki...'
    — the opening of a partial-credit description — must be blanked for
    OPEN tasks, not stored as answer_key."""
    answer, _ = _run_pipeline_full(
        "PP",
        2099,
        "100",
        extracted_answer=", w którym postęp jest niewielki, ale konieczny na drodze",
        extracted_task_type=TaskType.OPEN,
        arkusz_task_type=TaskType.OPEN,
        max_points=4,
    )
    assert answer == ""


def test_pipeline_blanks_dirty_open_answer_zadania_sklada_sie() -> None:
    """Structural-preamble filler 'Rozwiązanie zadania składa się z N etapów'
    is not an answer — blank it."""
    answer, _ = _run_pipeline_full(
        "PP",
        2099,
        "101",
        extracted_answer="zadania składa się z dwóch etapów.",
        extracted_task_type=TaskType.OPEN,
        arkusz_task_type=TaskType.OPEN,
        max_points=3,
    )
    assert answer == ""


def test_pipeline_blanks_dirty_open_answer_zdajacy_prefix() -> None:
    """Extractor sometimes catches the scoring-tier line 'Zdający obliczy...'
    — filler, not answer."""
    answer, _ = _run_pipeline_full(
        "PP",
        2099,
        "102",
        extracted_answer="Zdający przeprowadzi pełne rozumowanie.",
        extracted_task_type=TaskType.OPEN,
        arkusz_task_type=TaskType.OPEN,
        max_points=3,
    )
    assert answer == ""


def test_pipeline_blanks_dirty_open_answer_oznaczmy_przyjmijmy() -> None:
    """Setup-phrase fillers 'Oznaczmy...' / 'Przyjmijmy oznaczenia...' are
    rubric opening sentences, not answers."""
    for setup in ("Oznaczmy BAP = PAD = alpha.", "Przyjmijmy oznaczenia jak na rysunku."):
        answer, _ = _run_pipeline_full(
            "PP",
            2099,
            "103",
            extracted_answer=setup,
            extracted_task_type=TaskType.OPEN,
            arkusz_task_type=TaskType.OPEN,
            max_points=3,
        )
        assert answer == "", f"failed to blank: {setup!r}"


def test_pipeline_preserves_clean_open_answer() -> None:
    """Regression guard: legitimate short answers for OPEN tasks (numeric
    result, interval, formula) must pass through untouched. Dirty-pattern
    detection cannot over-trigger on real answers."""
    clean_answers = [
        "x = 5",
        "a = 6 lub a = 6+6√3 lub a = 6-6√3",
        "[-2,4]",
        "f(x) = 2x + 3",
        "P(A) = 9/25",
        "V = 32/3",
        "125",
        "k = 27",
    ]
    for clean in clean_answers:
        answer, _ = _run_pipeline_full(
            "PP",
            2099,
            "104",
            extracted_answer=clean,
            extracted_task_type=TaskType.OPEN,
            arkusz_task_type=TaskType.OPEN,
            max_points=3,
        )
        assert answer == clean, f"over-blanked clean answer: {clean!r}"


def test_pipeline_preserves_closed_abcd_answer() -> None:
    """Regression guard: dirty-OPEN detection must NOT affect closed_abcd/tf."""
    answer, _ = _run_pipeline_full(
        "PP",
        2099,
        "105",
        extracted_answer="A",
        extracted_task_type=TaskType.CLOSED_ABCD,
        arkusz_task_type=TaskType.CLOSED_ABCD,
        max_points=1,
    )
    assert answer == "A"


def test_normalize_identical_multi_version_collapses_when_all_same() -> None:
    """Quick Win 3: answer_key 'A / A' -> 'A' (picker zbędny). Must collapse
    2 or 3 identical versions."""
    from matura_scraper.pipeline import _normalize_identical_multi_version

    assert _normalize_identical_multi_version("A / A") == "A"
    assert _normalize_identical_multi_version("B / B") == "B"
    assert _normalize_identical_multi_version("D / D / D") == "D"
    assert _normalize_identical_multi_version(" A  /  A ") == "A"


def test_normalize_identical_multi_version_preserves_different_letters() -> None:
    """Regression guard: 'A / D' must pass through unchanged — different
    letters per version means picker IS needed."""
    from matura_scraper.pipeline import _normalize_identical_multi_version

    assert _normalize_identical_multi_version("A / D") == "A / D"
    assert _normalize_identical_multi_version("B / C / D") == "B / C / D"
    assert _normalize_identical_multi_version("A") == "A"
    assert _normalize_identical_multi_version("FP / FF") == "FP / FF"
    # Identical PF pair collapses too
    assert _normalize_identical_multi_version("FP / FP") == "FP"


def test_clean_title_noise_strips_duplicate_prefix() -> None:
    """Sprint B: '10. Zadanie 10. (0-3) ...' -> 'Zadanie 10. (0-3) ...' — the
    leading table-row number must be removed, keeping the Zadanie header."""
    from matura_scraper.pipeline import _clean_title_noise

    assert (
        _clean_title_noise("10. Zadanie 10. (0-3) Rozwiaz nierownosc.")
        == "Zadanie 10. (0-3) Rozwiaz nierownosc."
    )
    assert _clean_title_noise("12.1. Zadanie 12.1. (0-2) Oblicz.") == "Zadanie 12.1. (0-2) Oblicz."
    # Only strips when the prefix matches the Zadanie number
    assert _clean_title_noise("5. Zadanie 10. (0-3)") == "5. Zadanie 10. (0-3)"
    # No duplicate prefix — unchanged
    assert _clean_title_noise("Zadanie 10. (0-3) Rozwiaz.") == "Zadanie 10. (0-3) Rozwiaz."


def test_clean_title_noise_strips_ladder_marker() -> None:
    """'0-1-2-3' ladder marker from the CKE margin must be removed."""
    from matura_scraper.pipeline import _clean_title_noise

    assert (
        _clean_title_noise("Zadanie 10. (0-3) 0-1-2-3 Rozwiaz.") == "Zadanie 10. (0-3)  Rozwiaz."
    ) or _clean_title_noise("Zadanie 10. (0-3) 0-1-2-3 Rozwiaz.") == "Zadanie 10. (0-3) Rozwiaz."
    # En-dash variant (U+2013) — both common in CKE PDFs
    result = _clean_title_noise("Zadanie 10. (0\u20133) 0\u20131\u20132 Rozwiaz.")
    assert "0\u20131\u20132" not in result
    # Must NOT strip the standard (0-1) points annotation (only 2 numbers)
    assert _clean_title_noise("Zadanie 1. (0-1) Oblicz.") == "Zadanie 1. (0-1) Oblicz."


def test_clean_title_noise_preserves_regular_title() -> None:
    """Regression guard: normal titles without duplicate prefix or ladder
    markers must pass through unchanged."""
    titles = [
        "Zadanie 1. (0-1) Oblicz wartosc wyrazenia.",
        "Zadanie 12. (0-4) W ukladzie wspolrzednych narysowano wykres.",
        "Zadanie 5. (0-2) Udowodnij, ze suma katow w trojkacie = 180 stopni.",
    ]
    from matura_scraper.pipeline import _clean_title_noise

    for t in titles:
        assert _clean_title_noise(t) == t


def test_pipeline_injects_parent_stem_into_grading_rubric() -> None:
    """Multi-part parent stem fix: for dotted sub-tasks (12.1, 12.2, ...)
    the shared parent-task stem extracted from the arkusz must be prepended
    to grading_rubric so the LLM grader has access to the function
    definition / figure description from the parent block.

    Zero app-side change — the rubric is already passed to the grader as-is.
    See DEEP_AUDIT_PHASE3_2026-04-21.md §Finding 2.
    """

    class FakeSpraw:
        def extract(self, pdf_path: Path, level: str | None = None) -> list[RawSprawozdanieTask]:
            return [
                RawSprawozdanieTask(
                    number="12.1",
                    cke_area="I",
                    cke_requirement="stub",
                    cke_requirement_codes=[RawRequirementCode(code="VII.2", description="stub")],
                    cke_percent=50.0,
                    pdf_page=1,
                    source_text="stub",
                )
            ]

    class FakeArkWithStems:
        def extract(self, pdf_path: Path) -> list[RawArkuszTask]:
            return [
                RawArkuszTask(
                    number="12.1",
                    task_type=TaskType.OPEN,
                    max_points=2,
                    stem_excerpt="stub",
                    pdf_page=1,
                    source_text="stub",
                )
            ]

        def extract_with_stems(self, pdf_path: Path) -> tuple[list[RawArkuszTask], dict[str, str]]:
            return self.extract(pdf_path), {
                "12": "W ukladzie wspolrzednych narysowano wykres funkcji y = f(x). "
                "Wykres przechodzi przez punkty (0, 3) oraz (2, -1)."
            }

    class FakeZas:
        def extract(self, pdf_path: Path) -> dict[str, RawAnswer]:
            return {
                "12.1": RawAnswer(
                    number="12.1",
                    task_type=TaskType.OPEN,
                    answer="",
                    grading_rubric="Zadanie 12.1. (0-2) Rozwiazanie: x = 3",
                    pdf_page=1,
                    source_text="stub",
                )
            }

    pipeline = MaturaPipeline(
        sprawozdanie_extractor=FakeSpraw(),
        arkusz_extractor=FakeArkWithStems(),
        zasady_extractor=FakeZas(),
    )
    result = pipeline.run(_source_for("PP", 2099, "12.1"), write_output=False)
    task = result.task_set.tasks[0]

    # The shared parent stem must be prefixed to the rubric
    assert task.grading_rubric.startswith("Kontekst zadania nadrzędnego (Zadanie 12.):")
    assert "wykres funkcji y = f(x)" in task.grading_rubric
    # Original rubric body is preserved after the parent stem
    assert "Zadanie 12.1. (0-2) Rozwiazanie: x = 3" in task.grading_rubric


def test_pipeline_no_parent_stem_injection_for_toplevel_tasks() -> None:
    """Regression guard: single-number tasks (no dot in number) get no
    parent stem injection — the rubric stays exactly as the extractor
    produced it."""

    class FakeSpraw:
        def extract(self, pdf_path: Path, level: str | None = None) -> list[RawSprawozdanieTask]:
            return [
                RawSprawozdanieTask(
                    number="5",
                    cke_area="I",
                    cke_requirement="stub",
                    cke_requirement_codes=[RawRequirementCode(code="VII.2", description="stub")],
                    cke_percent=50.0,
                    pdf_page=1,
                    source_text="stub",
                )
            ]

    class FakeArkWithStems:
        def extract(self, pdf_path: Path) -> list[RawArkuszTask]:
            return [
                RawArkuszTask(
                    number="5",
                    task_type=TaskType.OPEN,
                    max_points=2,
                    stem_excerpt="stub",
                    pdf_page=1,
                    source_text="stub",
                )
            ]

        def extract_with_stems(self, pdf_path: Path) -> tuple[list[RawArkuszTask], dict[str, str]]:
            # Even if stems exist for other parents, this task has no parent
            return self.extract(pdf_path), {"12": "some irrelevant stem"}

    class FakeZas:
        def extract(self, pdf_path: Path) -> dict[str, RawAnswer]:
            return {
                "5": RawAnswer(
                    number="5",
                    task_type=TaskType.OPEN,
                    answer="",
                    grading_rubric="Zadanie 5. Oblicz wartosc.",
                    pdf_page=1,
                    source_text="stub",
                )
            }

    pipeline = MaturaPipeline(
        sprawozdanie_extractor=FakeSpraw(),
        arkusz_extractor=FakeArkWithStems(),
        zasady_extractor=FakeZas(),
    )
    result = pipeline.run(_source_for("PP", 2099, "5"), write_output=False)
    task = result.task_set.tasks[0]

    # No "Kontekst zadania nadrzędnego" prefix for single-number task
    assert not task.grading_rubric.startswith("Kontekst zadania")
    assert task.grading_rubric == "Zadanie 5. Oblicz wartosc."


def test_pipeline_override_still_wins_over_dirty_filter() -> None:
    """Critical: override wins even when extractor produced dirty-pattern
    garbage. pr_2019_11 extracts "z wykorzystaniem..." (matches dirty
    filter) — without this gate, override would never fire and we'd lose
    the corrective value."""
    answer, _ = _run_pipeline_full(
        "PR",
        2019,
        "11",
        extracted_answer="z wykorzystaniem odległości środków okręgów stycznych",
        extracted_task_type=TaskType.OPEN,
        arkusz_task_type=TaskType.OPEN,
        max_points=6,
    )
    assert answer == "a = 6 lub a = 6+6√3 lub a = 6-6√3"
