from __future__ import annotations

from contextlib import suppress
from dataclasses import dataclass
from pathlib import Path

import httpx

from matura_scraper import config

USER_AGENT = "Mozilla/5.0 (compatible; matura-scraper/0.1)"


@dataclass(frozen=True, slots=True)
class DownloadResult:
    source_key: str
    pdf_kind: str
    filename: str
    path: Path
    url: str
    action: str
    detail: str


def _download_one(
    client: httpx.Client,
    status: config.DownloadStatus,
    *,
    force: bool,
) -> DownloadResult:
    if status.exists and not force:
        return DownloadResult(
            source_key=status.source_key,
            pdf_kind=status.pdf_kind,
            filename=status.filename,
            path=status.expected_path,
            url=status.url,
            action="skipped",
            detail="already present",
        )

    status.expected_path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = status.expected_path.with_suffix(f"{status.expected_path.suffix}.part")

    try:
        with client.stream("GET", status.url) as response:
            response.raise_for_status()
            with temp_path.open("wb") as file_handle:
                for chunk in response.iter_bytes():
                    file_handle.write(chunk)
        temp_path.replace(status.expected_path)
    except httpx.HTTPError as exc:
        if temp_path.exists():
            temp_path.unlink()
        return DownloadResult(
            source_key=status.source_key,
            pdf_kind=status.pdf_kind,
            filename=status.filename,
            path=status.expected_path,
            url=status.url,
            action="failed",
            detail=str(exc),
        )

    size_bytes = status.expected_path.stat().st_size
    action = "redownloaded" if status.exists and force else "downloaded"
    return DownloadResult(
        source_key=status.source_key,
        pdf_kind=status.pdf_kind,
        filename=status.filename,
        path=status.expected_path,
        url=status.url,
        action=action,
        detail=f"{size_bytes} bytes",
    )


def download_pdfs(
    year: int | None = None,
    level: str = "PP",
    *,
    force: bool = False,
) -> list[DownloadResult]:
    statuses = config.collect_download_status(year, level)
    seen_paths: set[Path] = set()
    with httpx.Client(
        follow_redirects=True,
        timeout=60.0,
        headers={"User-Agent": USER_AGENT},
    ) as client:
        results: list[DownloadResult] = []
        for status in statuses:
            if status.expected_path in seen_paths:
                results.append(
                    DownloadResult(
                        source_key=status.source_key,
                        pdf_kind=status.pdf_kind,
                        filename=status.filename,
                        path=status.expected_path,
                        url=status.url,
                        action="skipped",
                        detail="shared file already handled",
                    )
                )
                continue
            results.append(_download_one(client, status, force=force))
            seen_paths.add(status.expected_path)
    with suppress(OSError):
        config.write_download_status_snapshot(config.collect_download_status(year, level))
    return results
