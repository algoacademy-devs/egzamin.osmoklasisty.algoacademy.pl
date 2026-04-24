"""Export PNGs / crops from the CKE *arkusz* PDF (per task in JSON + optional embedded rasters).

This package is the home for the ``extract-arkusz-images`` CLI implementation (folder name
in prose: *extract-tasks-from-arkusze*; import path: ``matura_scraper.extract_tasks_from_arkusze``).
"""

from .images import (
    ArkuszImageSource,
    TaskPageCropMode,
    extract_arkusz_embedded_images,
)

__all__ = [
    "ArkuszImageSource",
    "TaskPageCropMode",
    "extract_arkusz_embedded_images",
]
