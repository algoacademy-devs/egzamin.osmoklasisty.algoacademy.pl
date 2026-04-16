from __future__ import annotations

from types import SimpleNamespace

import pytest

from matura_scraper.config import SourceDefinition


def _make_source(year: int, level: str) -> SourceDefinition:
    return SourceDefinition.model_validate(
        {
            "source": f"matura_{level.lower()}_{year}",
            "year": year,
            "level": level,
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


def test_handle_run_all_selects_pp_and_pr(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper import cli

    sources = [
        ("pp_2025", _make_source(2025, "PP")),
        ("pr_2025", _make_source(2025, "PR")),
    ]
    seen_levels: list[str] = []

    class FakePipeline:
        def run(self, source: SourceDefinition, *, write_output: bool = True) -> object:
            seen_levels.append(source.level)
            return SimpleNamespace(
                task_set=SimpleNamespace(task_count=1),
                output_path=None,
                warnings=[],
            )

    monkeypatch.setattr(cli, "list_sources", lambda: sources)
    monkeypatch.setattr(cli, "verify_downloads", lambda _year, _level: [])
    monkeypatch.setattr(cli, "MaturaPipeline", lambda: FakePipeline())

    exit_code = cli._handle_run(None, "ALL", True)

    assert exit_code == 0
    assert seen_levels == ["PP", "PR"]
