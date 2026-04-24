"""Compatibility re-exports; implementation in :mod:`matura_scraper.extract_tasks_from_arkusze`."""

from __future__ import annotations

from matura_scraper.extract_tasks_from_arkusze import (
    ArkuszImageSource,
    TaskPageCropMode,
    extract_arkusz_embedded_images,
)

__all__ = [
    "ArkuszImageSource",
    "TaskPageCropMode",
    "extract_arkusz_embedded_images",
]
