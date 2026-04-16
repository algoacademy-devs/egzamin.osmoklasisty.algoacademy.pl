from __future__ import annotations

import json
from concurrent.futures import ProcessPoolExecutor, as_completed
from typing import Any

from matura_scraper.config import ROOT_DIR, list_sources, raw_pdf_path
from matura_scraper.extractors.sprawozdanie import extract_sprawozdanie

INVENTORY_JSON = ROOT_DIR / "data" / "mappings" / "cke_code_inventory.json"
INVENTORY_MD = ROOT_DIR / "docs" / "CKE_CODE_INVENTORY.md"


def _number_sort_key(number: str) -> tuple[int, ...]:
    return tuple(int(part) for part in number.split("."))


def _extract_source(source_key: str) -> dict[str, Any]:
    source = dict(list_sources())[source_key]
    pdf_path = raw_pdf_path(source, "sprawozdanie")
    tasks = extract_sprawozdanie(pdf_path, level=source.level)
    return {
        "source_key": source_key,
        "source": source.source,
        "year": source.year,
        "level": source.level,
        "formula": source.formula,
        "expected_task_count": source.expected_task_count,
        "extracted_task_count": len(tasks),
        "sprawozdanie_filename": source.filenames["sprawozdanie"],
        "tasks": [
            {
                "number": task.number,
                "cke_area": task.cke_area,
                "cke_requirement": task.cke_requirement,
                "cke_requirement_codes": [
                    {
                        "code": code.code,
                        "description": code.description,
                    }
                    for code in task.cke_requirement_codes
                ],
                "cke_percent": task.cke_percent,
                "pdf_page": task.pdf_page,
            }
            for task in sorted(tasks, key=lambda task: _number_sort_key(task.number))
        ],
    }


def _sorted_source_keys() -> list[str]:
    return [
        source_key
        for source_key, _source in sorted(
            list_sources(),
            key=lambda item: (item[1].year, item[1].level),
        )
    ]


def _build_code_index(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    records: dict[str, dict[str, Any]] = {}
    for source in sources:
        for task in source["tasks"]:
            for code in task["cke_requirement_codes"]:
                code_text = code["code"]
                record = records.setdefault(
                    code_text,
                    {
                        "code": code_text,
                        "formulas": set(),
                        "levels": set(),
                        "years": set(),
                        "tasks_seen": [],
                        "requirements": set(),
                    },
                )
                record["formulas"].add(source["formula"])
                record["levels"].add(source["level"])
                record["years"].add(source["year"])
                record["tasks_seen"].append(
                    {
                        "source_key": source["source_key"],
                        "task_number": task["number"],
                        "cke_area": task["cke_area"],
                        "cke_percent": task["cke_percent"],
                    }
                )
                if task["cke_requirement"]:
                    record["requirements"].add(task["cke_requirement"])

    normalized_records: list[dict[str, Any]] = []
    for code_text, record in records.items():
        normalized_records.append(
            {
                "code": code_text,
                "formulas": sorted(record["formulas"]),
                "levels": sorted(record["levels"]),
                "years": sorted(record["years"]),
                "tasks_seen": sorted(
                    record["tasks_seen"],
                    key=lambda task: (task["source_key"], _number_sort_key(task["task_number"])),
                ),
                "requirements": sorted(record["requirements"]),
            }
        )
    return sorted(normalized_records, key=lambda record: record["code"])


def _write_markdown(payload: dict[str, Any]) -> None:
    extracted_task_count = sum(source["extracted_task_count"] for source in payload["sources"])
    lines = [
        "# CKE Code Inventory",
        "",
        "Generated from official main-session matura matematyka sprawozdania in `sources.json`.",
        "",
        "## Source Summary",
        "",
        "| Source | Formula | Tasks | Unique codes | Status |",
        "|---|---:|---:|---:|---|",
    ]
    for source in payload["sources"]:
        unique_codes = {
            code["code"]
            for task in source["tasks"]
            for code in task["cke_requirement_codes"]
        }
        expected = source["expected_task_count"]
        extracted = source["extracted_task_count"]
        status = "ok" if expected == extracted else f"expected {expected}"
        lines.append(
            f"| `{source['source_key']}` | {source['formula']} | {extracted} | "
            f"{len(unique_codes)} | {status} |"
        )

    lines.extend(
        [
            "",
            "## Code Summary",
            "",
            f"- Sources: {len(payload['sources'])}",
            f"- Tasks extracted: {extracted_task_count}",
            f"- Unique CKE codes: {len(payload['codes'])}",
            "",
            "## Codes",
            "",
        ]
    )
    for record in payload["codes"]:
        task_refs = ", ".join(
            f"{task['source_key']}:{task['task_number']}" for task in record["tasks_seen"][:10]
        )
        if len(record["tasks_seen"]) > 10:
            task_refs += f", ... (+{len(record['tasks_seen']) - 10})"
        sample_requirement = record["requirements"][0] if record["requirements"] else ""
        lines.extend(
            [
                f"### `{record['code']}`",
                "",
                f"- Formulas: {', '.join(record['formulas'])}",
                f"- Levels: {', '.join(record['levels'])}",
                f"- Years: {', '.join(str(year) for year in record['years'])}",
                f"- Seen in: {task_refs}",
                f"- Requirement sample: {sample_requirement}",
                "",
            ]
        )

    INVENTORY_MD.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")


def main() -> None:
    source_keys = _sorted_source_keys()
    results_by_key: dict[str, dict[str, Any]] = {}
    with ProcessPoolExecutor() as executor:
        future_to_key = {
            executor.submit(_extract_source, source_key): source_key for source_key in source_keys
        }
        for future in as_completed(future_to_key):
            source_key = future_to_key[future]
            results_by_key[source_key] = future.result()

    sources = [results_by_key[source_key] for source_key in source_keys]
    payload = {
        "sources": sources,
        "codes": _build_code_index(sources),
    }
    INVENTORY_JSON.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    _write_markdown(payload)


if __name__ == "__main__":
    main()
