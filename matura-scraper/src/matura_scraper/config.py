from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Any, cast

from pydantic import BaseModel, ConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data"
RAW_MATURA_DIR = DATA_DIR / "raw" / "matura"
PROCESSED_MATURA_DIR = DATA_DIR / "processed" / "matura"
MAPPINGS_DIR = DATA_DIR / "mappings"
SOURCES_PATH = MAPPINGS_DIR / "sources.json"
DOWNLOAD_STATUS_PATH = RAW_MATURA_DIR / "download_status.json"


class SourceDefinition(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    source: str
    year: int
    level: str
    formula: str
    expected_task_count: int
    expected_total_points: int
    pdf_urls: dict[str, str]
    filenames: dict[str, str]


@dataclass(frozen=True, slots=True)
class MissingDownload:
    source_key: str
    pdf_kind: str
    filename: str
    expected_path: Path
    url: str


@dataclass(frozen=True, slots=True)
class DownloadStatus:
    source_key: str
    pdf_kind: str
    filename: str
    expected_path: Path
    url: str
    exists: bool
    size_bytes: int | None
    modified_at: str | None


class DuplicateJsonKeyError(ValueError):
    """Raised when a JSON object contains duplicate keys."""


def _reject_duplicate_json_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise DuplicateJsonKeyError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json_file(path: Path, *, reject_duplicates: bool = False) -> Any:
    object_pairs_hook = _reject_duplicate_json_keys if reject_duplicates else None
    return json.loads(
        path.read_text(encoding="utf-8"),
        object_pairs_hook=object_pairs_hook,
    )


@lru_cache(maxsize=1)
def load_source_registry() -> dict[str, SourceDefinition]:
    raw_registry = cast(
        dict[str, dict[str, object]],
        read_json_file(SOURCES_PATH, reject_duplicates=True),
    )
    return {
        source_key: SourceDefinition.model_validate(payload)
        for source_key, payload in raw_registry.items()
    }


def build_source_key(year: int, level: str) -> str:
    return f"{level.lower()}_{year}"


def list_sources() -> list[tuple[str, SourceDefinition]]:
    return sorted(load_source_registry().items(), key=lambda item: item[1].year, reverse=True)


def get_source(year: int, level: str = "PP") -> SourceDefinition:
    source_key = build_source_key(year, level)
    registry = load_source_registry()
    if source_key not in registry:
        raise KeyError(f"Unknown source: {source_key}")
    return registry[source_key]


def raw_pdf_path(source: SourceDefinition, pdf_kind: str) -> Path:
    return RAW_MATURA_DIR / source.filenames[pdf_kind]


def processed_json_path(source: SourceDefinition) -> Path:
    file_name = f"{build_source_key(source.year, source.level)}.json"
    return PROCESSED_MATURA_DIR / file_name


def _select_sources(year: int | None = None, level: str | None = "PP") -> list[SourceDefinition]:
    normalized_level = None if level is None or level.upper() == "ALL" else level.upper()
    sources = [source for _, source in list_sources()]
    if normalized_level is not None:
        sources = [source for source in sources if source.level == normalized_level]
    if year is not None:
        sources = [source for source in sources if source.year == year]
    return sources


def verify_downloads(year: int | None = None, level: str | None = "PP") -> list[MissingDownload]:
    sources = _select_sources(year, level)

    missing: list[MissingDownload] = []
    for source in sources:
        source_key = build_source_key(source.year, source.level)
        for pdf_kind, filename in source.filenames.items():
            expected_path = RAW_MATURA_DIR / filename
            if expected_path.exists():
                continue
            missing.append(
                MissingDownload(
                    source_key=source_key,
                    pdf_kind=pdf_kind,
                    filename=filename,
                    expected_path=expected_path,
                    url=source.pdf_urls[pdf_kind],
                )
            )
    return missing


def collect_download_status(
    year: int | None = None,
    level: str | None = "PP",
) -> list[DownloadStatus]:
    sources = _select_sources(year, level)
    statuses: list[DownloadStatus] = []
    for source in sources:
        source_key = build_source_key(source.year, source.level)
        for pdf_kind, filename in source.filenames.items():
            expected_path = RAW_MATURA_DIR / filename
            if expected_path.exists():
                stat = expected_path.stat()
                size_bytes = stat.st_size
                modified_at = datetime.fromtimestamp(stat.st_mtime, tz=UTC).isoformat()
            else:
                size_bytes = None
                modified_at = None
            statuses.append(
                DownloadStatus(
                    source_key=source_key,
                    pdf_kind=pdf_kind,
                    filename=filename,
                    expected_path=expected_path,
                    url=source.pdf_urls[pdf_kind],
                    exists=expected_path.exists(),
                    size_bytes=size_bytes,
                    modified_at=modified_at,
                )
            )
    return statuses


def write_download_status_snapshot(
    statuses: list[DownloadStatus],
    path: Path | None = None,
) -> Path:
    snapshot_path = path if path is not None else DOWNLOAD_STATUS_PATH
    snapshot_path.parent.mkdir(parents=True, exist_ok=True)
    summary = {
        "files_total": len(statuses),
        "files_present": sum(1 for status in statuses if status.exists),
        "files_missing": sum(1 for status in statuses if not status.exists),
        "sources_total": len({status.source_key for status in statuses}),
    }
    payload = {
        "generated_at": datetime.now(tz=UTC).isoformat(),
        "summary": summary,
        "items": [
            {
                "source_key": status.source_key,
                "pdf_kind": status.pdf_kind,
                "filename": status.filename,
                "expected_path": str(status.expected_path),
                "url": status.url,
                "status": "present" if status.exists else "missing",
                "size_bytes": status.size_bytes,
                "modified_at": status.modified_at,
            }
            for status in statuses
        ],
    }
    snapshot_path.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return snapshot_path
