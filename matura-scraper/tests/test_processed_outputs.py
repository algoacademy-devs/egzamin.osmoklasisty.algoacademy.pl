from __future__ import annotations

import json
import re
from pathlib import Path

from matura_scraper.config import list_sources, processed_json_path
from matura_scraper.tag_mapper import map_cke_to_tag

ROOT_DIR = Path(__file__).resolve().parents[1]
INVENTORY_PATH = ROOT_DIR / "data" / "mappings" / "cke_code_inventory.json"


def _load_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8"))


def test_source_registry_and_processed_outputs_are_complete() -> None:
    sources = list_sources()

    assert len(sources) == 22

    for _, source in sources:
        output_path = processed_json_path(source)
        assert output_path.exists(), output_path

        payload = _load_json(output_path)
        assert payload["task_count"] == source.expected_task_count
        assert payload["total_points"] == source.expected_total_points

        tasks = payload["tasks"]
        assert tasks, output_path
        for task in tasks:
            assert task["cke_requirement_codes"], (output_path, task["number"])
            assert task["tag_refs"], (output_path, task["number"])
            assert task["tag_refs"][0] == [task["mega_tag"], task["sub_tag"]], (
                output_path,
                task["number"],
                task["tag_refs"],
            )
            assert len({tuple(tag_ref) for tag_ref in task["tag_refs"]}) == len(task["tag_refs"]), (
                output_path,
                task["number"],
                task["tag_refs"],
            )
            if task["task_type"] == "open":
                assert task["grading_rubric"], (output_path, task["number"])
            else:
                assert task["answer_key"], (output_path, task["number"])
            assert not str(task["solution_short"]).startswith("Zadanie"), (
                output_path,
                task["number"],
                task["solution_short"],
            )


def test_inventory_codes_are_fully_mapped() -> None:
    inventory = _load_json(INVENTORY_PATH)
    codes = inventory["codes"]

    assert len(codes) == 191
    assert all(map_cke_to_tag(record["code"]) is not None for record in codes)


def test_old_pp_outputs_have_normalized_closed_answers() -> None:
    normalized_pair = re.compile(r"^[ABCD](?:\s*/\s*[ABCD])$")

    for year in (2015, 2016, 2017):
        source = next(
            source for _, source in list_sources() if source.year == year and source.level == "PP"
        )
        payload = _load_json(processed_json_path(source))

        early_tasks = payload["tasks"][:6]
        assert early_tasks, source
        assert all(task["task_type"] == "closed_abcd" for task in early_tasks), source
        assert all(normalized_pair.fullmatch(task["solution_short"]) for task in early_tasks), (
            source,
            [(task["number"], task["solution_short"]) for task in early_tasks],
        )
