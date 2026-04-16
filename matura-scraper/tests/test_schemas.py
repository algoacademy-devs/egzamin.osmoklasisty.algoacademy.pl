from __future__ import annotations

from matura_scraper.assets import TaskAssetRef
from matura_scraper.schemas import MegaTag, SubTag, Task, TaskSet, TaskType


def test_task_accepts_valid_tag_pair_and_dotted_number() -> None:
    task = Task(
        id="matura_pp_2025_12_1",
        number="12.1",
        title="",
        task_type=TaskType.OPEN,
        max_points=1,
        cke_percent=65.0,
        difficulty_rating=1392,
        mega_tag=MegaTag.FUNKCJE_CIAGI,
        sub_tag=SubTag.FUNKCJA_KWADRATOWA,
        tag_refs=[
            (MegaTag.FUNKCJE_CIAGI, SubTag.FUNKCJA_KWADRATOWA),
            (MegaTag.GEOMETRIA, SubTag.PLANIMETRIA),
        ],
        cke_requirement="V.9) odczytuje wartości z wykresu",
        cke_requirement_code="V.9",
        cke_area="II",
        answer_key="",
        solution_short="",
        arkusz_pdf_page=7,
        task_asset=TaskAssetRef(
            level="PP",
            year=2025,
            task_number="12.1",
            page_number=7,
        ).to_task_asset(),
        pdf_page=7,
        source_year=2025,
        source_level="PP",
        source_formula="F2023",
        pdf_urls={
            "arkusz": "https://example.invalid/pp_2025.pdf",
            "zasady": "https://example.invalid/zasady.pdf",
            "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
        },
    )

    assert task.number == "12.1"
    assert task.mega_tag == MegaTag.FUNKCJE_CIAGI
    assert task.arkusz_pdf_page == 7
    assert task.task_asset is not None
    assert task.tag_refs[0] == (MegaTag.FUNKCJE_CIAGI, SubTag.FUNKCJA_KWADRATOWA)


def test_task_rejects_invalid_tag_pair() -> None:
    try:
        Task(
            id="bad",
            number="1",
            title="",
            task_type=TaskType.CLOSED_ABCD,
            max_points=1,
            cke_percent=50.0,
            difficulty_rating=1500,
            mega_tag=MegaTag.ALGEBRA,
            sub_tag=SubTag.TRYGONOMETRIA,
            cke_requirement="VII.2) coś",
            cke_requirement_code="VII.2",
            cke_area="I",
            answer_key="A",
            solution_short="A",
            arkusz_pdf_page=1,
            pdf_page=1,
            source_year=2025,
            source_level="PP",
            source_formula="F2023",
            pdf_urls={
                "arkusz": "https://example.invalid/pp_2025.pdf",
                "zasady": "https://example.invalid/zasady.pdf",
                "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            },
        )
    except ValueError as exc:
        assert "not valid" in str(exc)
    else:  # pragma: no cover - defensive
        raise AssertionError("Task should reject invalid tag pairs")


def test_task_rejects_invalid_tag_refs() -> None:
    try:
        Task(
            id="bad",
            number="1",
            title="",
            task_type=TaskType.CLOSED_ABCD,
            max_points=1,
            cke_percent=50.0,
            difficulty_rating=1500,
            mega_tag=MegaTag.GEOMETRIA,
            sub_tag=SubTag.PLANIMETRIA,
            tag_refs=[
                (MegaTag.GEOMETRIA, SubTag.PLANIMETRIA),
                (MegaTag.ALGEBRA, SubTag.TRYGONOMETRIA),
            ],
            cke_requirement="VII.2) coś",
            cke_requirement_code="VII.2",
            cke_area="I",
            answer_key="A",
            solution_short="A",
            arkusz_pdf_page=1,
            pdf_page=1,
            source_year=2025,
            source_level="PP",
            source_formula="F2023",
            pdf_urls={
                "arkusz": "https://example.invalid/pp_2025.pdf",
                "zasady": "https://example.invalid/zasady.pdf",
                "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            },
        )
    except ValueError as exc:
        assert "not valid" in str(exc)
    else:  # pragma: no cover - defensive
        raise AssertionError("Task should reject invalid tag refs")


def test_taskset_round_trips() -> None:
    task = Task(
        id="matura_pp_2025_01",
        number="1",
        title="",
        task_type=TaskType.CLOSED_ABCD,
        max_points=1,
        cke_percent=71.0,
        difficulty_rating=1098,
        mega_tag=MegaTag.ALGEBRA,
        sub_tag=SubTag.POTEGI_PIERWIASTKI_LOGARYTMY,
        cke_requirement="I.4) stosuje potęgi",
        cke_requirement_code="I.4",
        cke_area="I",
        answer_key="B",
        solution_short="B",
        arkusz_pdf_page=1,
        pdf_page=1,
        source_year=2025,
        source_level="PP",
        source_formula="F2023",
        pdf_urls={
            "arkusz": "https://example.invalid/pp_2025.pdf",
            "zasady": "https://example.invalid/zasady.pdf",
            "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
        },
    )
    task_set = TaskSet(
        source="matura_pp_2025",
        year=2025,
        level="PP",
        formula="F2023",
        total_points=50,
        task_count=1,
        extracted_at="2026-04-06",
        pdf_urls={
            "arkusz": "https://example.invalid/arkusz.pdf",
            "sprawozdanie": "https://example.invalid/sprawozdanie.pdf",
            "zasady": "https://example.invalid/zasady.pdf",
        },
        tasks=[task],
    )

    assert task_set.task_count == 1
    assert task_set.tasks[0].id == "matura_pp_2025_01"
