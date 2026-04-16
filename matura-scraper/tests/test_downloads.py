from __future__ import annotations

import json
from pathlib import Path

import pytest

from matura_scraper import config, downloader
from matura_scraper.config import SourceDefinition


def _make_source(year: int) -> SourceDefinition:
    return SourceDefinition.model_validate(
        {
            "source": f"matura_pp_{year}",
            "year": year,
            "level": "PP",
            "formula": "F2023",
            "expected_task_count": 3,
            "expected_total_points": 3,
            "pdf_urls": {
                "arkusz": f"https://example.invalid/{year}/arkusz.pdf",
                "zasady": f"https://example.invalid/{year}/zasady.pdf",
                "sprawozdanie": f"https://example.invalid/{year}/sprawozdanie.pdf",
            },
            "filenames": {
                "arkusz": f"arkusz_pp_{year}.pdf",
                "zasady": f"zasady_pp_{year}.pdf",
                "sprawozdanie": f"sprawozdanie_{year}.pdf",
            },
        }
    )


def test_collect_download_status_and_snapshot(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    source = _make_source(2099)
    monkeypatch.setattr(config, "RAW_MATURA_DIR", tmp_path)
    monkeypatch.setattr(config, "load_source_registry", lambda: {"pp_2099": source})

    existing = tmp_path / "arkusz_pp_2099.pdf"
    existing.write_bytes(b"pdf")

    statuses = config.collect_download_status(2099, "PP")

    assert len(statuses) == 3
    assert sum(1 for status in statuses if status.exists) == 1
    assert statuses[0].source_key == "pp_2099"

    snapshot_path = config.write_download_status_snapshot(
        statuses,
        tmp_path / "download_status.json",
    )
    payload = json.loads(snapshot_path.read_text(encoding="utf-8"))

    assert payload["summary"]["files_total"] == 3
    assert payload["summary"]["files_present"] == 1
    assert payload["summary"]["files_missing"] == 2


def test_collect_download_status_supports_all_levels(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    pp_source = _make_source(2099)
    pr_source = SourceDefinition.model_validate(
        {
            **pp_source.model_dump(mode="python"),
            "source": "matura_pr_2099",
            "level": "PR",
            "filenames": {
                "arkusz": "arkusz_pr_2099.pdf",
                "zasady": "zasady_pr_2099.pdf",
                "sprawozdanie": "sprawozdanie_2099.pdf",
            },
        }
    )

    monkeypatch.setattr(config, "RAW_MATURA_DIR", tmp_path)
    monkeypatch.setattr(
        config,
        "load_source_registry",
        lambda: {"pp_2099": pp_source, "pr_2099": pr_source},
    )

    statuses = config.collect_download_status(level="ALL")

    assert len(statuses) == 6
    assert {status.source_key for status in statuses} == {"pp_2099", "pr_2099"}


def test_download_pdfs_skips_existing_and_downloads_missing(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    source = _make_source(2099)
    snapshot_path = tmp_path / "download_status.json"

    monkeypatch.setattr(config, "RAW_MATURA_DIR", tmp_path)
    monkeypatch.setattr(config, "DOWNLOAD_STATUS_PATH", snapshot_path)
    monkeypatch.setattr(config, "load_source_registry", lambda: {"pp_2099": source})

    (tmp_path / "arkusz_pp_2099.pdf").write_bytes(b"already-here")

    calls: list[tuple[str, str]] = []

    class FakeResponse:
        def __init__(self, payload: bytes) -> None:
            self.payload = payload

        def __enter__(self) -> FakeResponse:
            return self

        def __exit__(self, exc_type: object, exc: object, tb: object) -> bool:
            return False

        def raise_for_status(self) -> None:
            return None

        def iter_bytes(self) -> list[bytes]:
            return [self.payload]

    class FakeClient:
        def __init__(self, *_args: object, **_kwargs: object) -> None:
            return None

        def __enter__(self) -> FakeClient:
            return self

        def __exit__(self, exc_type: object, exc: object, tb: object) -> bool:
            return False

        def stream(self, method: str, url: str) -> FakeResponse:
            calls.append((method, url))
            return FakeResponse(f"downloaded:{url}".encode())

    monkeypatch.setattr(downloader.httpx, "Client", FakeClient)

    results = downloader.download_pdfs(2099, "PP")
    actions = {result.pdf_kind: result.action for result in results}

    assert actions["arkusz"] == "skipped"
    assert actions["zasady"] == "downloaded"
    assert actions["sprawozdanie"] == "downloaded"
    assert len(calls) == 2
    assert (tmp_path / "zasady_pp_2099.pdf").exists()
    assert (tmp_path / "sprawozdanie_2099.pdf").exists()
    assert snapshot_path.exists()


def test_download_pdfs_deduplicates_shared_files(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    pp_source = _make_source(2099)
    pr_source = SourceDefinition.model_validate(
        {
            **pp_source.model_dump(mode="python"),
            "source": "matura_pr_2099",
            "level": "PR",
            "filenames": {
                "arkusz": "arkusz_pr_2099.pdf",
                "zasady": "zasady_pr_2099.pdf",
                "sprawozdanie": "sprawozdanie_2099.pdf",
            },
        }
    )

    monkeypatch.setattr(config, "RAW_MATURA_DIR", tmp_path)
    monkeypatch.setattr(config, "DOWNLOAD_STATUS_PATH", tmp_path / "download_status.json")
    monkeypatch.setattr(
        config,
        "load_source_registry",
        lambda: {"pp_2099": pp_source, "pr_2099": pr_source},
    )

    calls: list[str] = []

    class FakeResponse:
        def __init__(self, payload: bytes) -> None:
            self.payload = payload

        def __enter__(self) -> FakeResponse:
            return self

        def __exit__(self, exc_type: object, exc: object, tb: object) -> bool:
            return False

        def raise_for_status(self) -> None:
            return None

        def iter_bytes(self) -> list[bytes]:
            return [self.payload]

    class FakeClient:
        def __init__(self, *_args: object, **_kwargs: object) -> None:
            return None

        def __enter__(self) -> FakeClient:
            return self

        def __exit__(self, exc_type: object, exc: object, tb: object) -> bool:
            return False

        def stream(self, method: str, url: str) -> FakeResponse:
            calls.append(url)
            return FakeResponse(url.encode())

    monkeypatch.setattr(downloader.httpx, "Client", FakeClient)

    results = downloader.download_pdfs(level="ALL")

    assert len(calls) == 5
    assert sum(1 for result in results if result.detail == "shared file already handled") == 1
