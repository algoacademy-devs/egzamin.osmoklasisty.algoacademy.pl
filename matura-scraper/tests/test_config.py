from __future__ import annotations

from pathlib import Path

import pytest

from matura_scraper import config


def test_load_source_registry_rejects_duplicate_keys(tmp_path: Path) -> None:
    duplicate_registry = tmp_path / "sources.json"
    duplicate_registry.write_text(
        (
            "{\n"
            '  "pp_2025": {"source": "matura_pp_2025", "year": 2025, "level": "PP", '
            '"formula": "F2023", "expected_task_count": 35, "expected_total_points": 50, '
            '"pdf_urls": {"arkusz": "a", "zasady": "b", "sprawozdanie": "c"}, '
            '"filenames": {"arkusz": "a.pdf", "zasady": "b.pdf", "sprawozdanie": "c.pdf"}},\n'
            '  "pp_2025": {"source": "matura_pp_2025_dup", "year": 2025, "level": "PP", '
            '"formula": "F2023", "expected_task_count": 31, "expected_total_points": 46, '
            '"pdf_urls": {"arkusz": "x", "zasady": "y", "sprawozdanie": "z"}, '
            '"filenames": {"arkusz": "x.pdf", "zasady": "y.pdf", "sprawozdanie": "z.pdf"}}\n'
            "}\n"
        ),
        encoding="utf-8",
    )

    original_path = config.SOURCES_PATH
    config.load_source_registry.cache_clear()
    try:
        config.SOURCES_PATH = duplicate_registry
        with pytest.raises(config.DuplicateJsonKeyError, match="pp_2025"):
            config.load_source_registry()
    finally:
        config.SOURCES_PATH = original_path
        config.load_source_registry.cache_clear()


def test_read_json_file_allows_duplicates_when_not_strict(tmp_path: Path) -> None:
    duplicate_json = tmp_path / "data.json"
    duplicate_json.write_text('{"a": 1, "a": 2}\n', encoding="utf-8")

    payload = config.read_json_file(duplicate_json)

    assert payload == {"a": 2}
