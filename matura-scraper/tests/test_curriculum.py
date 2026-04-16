from __future__ import annotations

from pathlib import Path

import pytest

from matura_scraper.curriculum import (
    CURRICULUM_SOURCE_REGISTRY_PATH,
    CurriculumLevel,
    CurriculumRequirementsBundle,
    CurriculumSource,
    collect_curriculum_requirements,
    download_curriculum_pdfs,
    extract_curriculum_requirements_from_text,
    load_curriculum_sources,
)
from matura_scraper.schemas import SourceFormula

SAMPLE_TEXT = """
I. Liczby rzeczywiste. Zdający:
1) rozpoznaje liczby rzeczywiste
i wykonuje proste obliczenia
2) porządkuje liczby i zapisuje je w postaci
ułamka zwykłego albo dziesiętnego
Zasady oceniania
1 pkt - odpowiedź poprawna.
Zadanie 1. (0-1)
To jest przykład, nie wymaganie.

II. Wyrażenia algebraiczne. Zdający:
1) upraszcza wyrażenia algebraiczne
2) stosuje własności działań na potęgach
Nr strony/stron
Zakres zmiany
1. Zadanie 4. (s. 18-19)
"""


def test_load_curriculum_sources_registry() -> None:
    sources = load_curriculum_sources(CURRICULUM_SOURCE_REGISTRY_PATH)

    assert len(sources) == 7
    assert sources[0].level in {CurriculumLevel.PP, CurriculumLevel.PR}
    assert sources[-1].formula in {SourceFormula.F2015, SourceFormula.F2023}


def test_extract_curriculum_requirements_from_text_groups_numbered_items() -> None:
    source = CurriculumSource.model_validate(
        {
            "source_key": "sample",
            "formula": "F2023",
            "level": "PP",
            "applies_to_years": [2025],
            "title": "Sample",
            "pdf_url": "https://example.invalid/sample.pdf",
            "filename": "sample.pdf",
            "source_kind": "informator",
        }
    )

    requirements = extract_curriculum_requirements_from_text(source, SAMPLE_TEXT)

    assert [req.code for req in requirements] == ["I.1", "I.2", "II.1", "II.2"]
    assert requirements[0].section_title == "Liczby rzeczywiste"
    assert (
        requirements[0].requirement_text
        == "rozpoznaje liczby rzeczywiste i wykonuje proste obliczenia"
    )
    assert "Zasady oceniania" not in requirements[1].requirement_text
    assert "Zadanie 1" not in requirements[1].requirement_text
    assert "Zakres zmiany" not in requirements[3].requirement_text
    assert "Zdający" in requirements[0].raw_text
    assert requirements[3].code == "II.2"


def test_collect_curriculum_requirements_reports_missing_pdfs(tmp_path: Path) -> None:
    registry_path = tmp_path / "curriculum_sources.json"
    registry_path.write_text(
        """
        [
          {
            "source_key": "sample",
            "formula": "F2023",
            "level": "PP",
            "applies_to_years": [2025],
            "title": "Sample",
            "pdf_url": "https://example.invalid/sample.pdf",
            "filename": "sample.pdf",
            "source_kind": "informator"
          }
        ]
        """.strip()
        + "\n",
        encoding="utf-8",
    )

    raw_dir = tmp_path / "raw" / "curriculum"
    raw_dir.mkdir(parents=True)

    with pytest.raises(FileNotFoundError, match=r"sample\.pdf"):
        collect_curriculum_requirements(
            registry_path=registry_path,
            raw_dir=raw_dir,
            output_path=tmp_path / "curriculum_requirements.json",
            write_output=False,
        )


def test_download_curriculum_pdfs_uses_registry_and_skips_existing(tmp_path: Path) -> None:
    registry_path = tmp_path / "curriculum_sources.json"
    registry_path.write_text(
        """
        [
          {
            "source_key": "sample",
            "formula": "F2023",
            "level": "PP",
            "applies_to_years": [2025],
            "title": "Sample",
            "pdf_url": "https://example.invalid/sample.pdf",
            "filename": "sample.pdf",
            "source_kind": "informator"
          }
        ]
        """.strip()
        + "\n",
        encoding="utf-8",
    )
    raw_dir = tmp_path / "raw" / "curriculum"

    results = download_curriculum_pdfs(
        registry_path=registry_path,
        raw_dir=raw_dir,
        fetch_bytes=lambda url: b"%PDF sample",
    )

    assert results[0].action == "downloaded"
    assert (raw_dir / "sample.pdf").read_bytes() == b"%PDF sample"

    skipped = download_curriculum_pdfs(
        registry_path=registry_path,
        raw_dir=raw_dir,
        fetch_bytes=lambda url: b"new data",
    )

    assert skipped[0].action == "skipped"
    assert (raw_dir / "sample.pdf").read_bytes() == b"%PDF sample"


def test_curriculum_bundle_round_trips_json() -> None:
    source = load_curriculum_sources(CURRICULUM_SOURCE_REGISTRY_PATH)[0]
    requirement = extract_curriculum_requirements_from_text(source, SAMPLE_TEXT)[0]
    bundle = CurriculumRequirementsBundle(
        generated_at="2026-04-08T00:00:00+00:00",
        sources=[source],
        requirements=[requirement],
        summary={"sources_total": 1, "requirements_total": 1},
    )

    payload = bundle.model_dump(mode="json")
    parsed = CurriculumRequirementsBundle.model_validate(payload)

    assert parsed.sources[0].source_key == source.source_key
    assert parsed.requirements[0].code == "I.1"
