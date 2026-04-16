from __future__ import annotations

from pathlib import Path

from matura_scraper.extractors.sprawozdanie import extract_sprawozdanie


def test_sprawozdanie_2025_real_pdf_has_expected_task_count() -> None:
    pdf_path = Path("/home/mcjmk/matura-scraper/data/raw/matura/sprawozdanie_2025.pdf")
    tasks = extract_sprawozdanie(pdf_path, level="PP")

    assert len(tasks) == 35
    assert [task.number for task in tasks[:5]] == ["1", "2", "3", "4", "5"]
    assert [task.number for task in tasks[-5:]] == ["27", "28", "29", "30", "31"]
    assert tasks[0].pdf_page == 8
    assert tasks[-1].pdf_page == 10


def test_sprawozdanie_2025_real_pdf_extracts_pr_section() -> None:
    pdf_path = Path("/home/mcjmk/matura-scraper/data/raw/matura/sprawozdanie_2025.pdf")
    tasks = extract_sprawozdanie(pdf_path, level="PR")

    assert len(tasks) == 13
    assert [task.number for task in tasks[:5]] == ["1", "2", "3", "4", "5"]
    assert [task.number for task in tasks[-3:]] == ["11", "12.1", "12.2"]
    assert all(task.cke_requirement_codes for task in tasks)
    assert all(0 <= task.cke_percent <= 100 for task in tasks)


def test_sprawozdanie_f2015_real_pdfs_extract_both_levels() -> None:
    expected_counts = {
        2021: {"PP": 35, "PR": 15},
        2022: {"PP": 35, "PR": 15},
    }

    for year, levels in expected_counts.items():
        pdf_path = Path(f"/home/mcjmk/matura-scraper/data/raw/matura/sprawozdanie_{year}.pdf")
        for level, expected_count in levels.items():
            tasks = extract_sprawozdanie(pdf_path, level=level)

            assert len(tasks) == expected_count
            assert all(task.cke_requirement_codes for task in tasks)
            assert all(task.cke_area in {"I", "II", "III", "IV", "V"} for task in tasks)
