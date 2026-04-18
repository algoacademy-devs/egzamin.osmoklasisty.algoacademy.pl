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
