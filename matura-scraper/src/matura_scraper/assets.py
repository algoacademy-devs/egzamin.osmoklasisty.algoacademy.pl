from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from pydantic import BaseModel, ConfigDict

ASSET_ROOT = Path("data/assets/matura")
_SLUG_RE = re.compile(r"[^0-9A-Za-z]+")


def slug_task_number(task_number: str) -> str:
    """Return a filesystem-safe slug for a task number.

    The helper preserves the task structure while making dotted numbers and
    legacy codes safe for paths, e.g. ``12.1`` -> ``12_1`` and ``10.R.3`` ->
    ``10_R_3``.
    """

    slug = _SLUG_RE.sub("_", task_number.strip())
    return slug.strip("_")


def _normalize_level(level: str) -> str:
    normalized = level.strip().upper()
    if normalized not in {"PP", "PR"}:
        raise ValueError(f"Unsupported source level: {level!r}")
    return normalized


def _require_page_number(page_number: int | None) -> int:
    if page_number is None:
        raise ValueError("page_number is required for task asset paths")
    if page_number < 1:
        raise ValueError(f"page_number must be positive, got {page_number}")
    return page_number


class TaskAsset(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    source_key: str
    level: str
    year: int
    task_number: str
    task_slug: str
    page_number: int
    asset_root: str
    task_dir: str
    page_image_path: str
    crop_path: str
    manifest_path: str


@dataclass(frozen=True, slots=True)
class TaskAssetRef:
    level: str
    year: int
    task_number: str
    page_number: int | None = None

    @property
    def normalized_level(self) -> str:
        return _normalize_level(self.level)

    @property
    def task_slug(self) -> str:
        slug = slug_task_number(self.task_number)
        if not slug:
            raise ValueError(f"task_number cannot be empty: {self.task_number!r}")
        return slug

    @property
    def source_key(self) -> str:
        return f"{self.normalized_level.lower()}_{self.year}"

    @property
    def task_dir(self) -> Path:
        return ASSET_ROOT / self.normalized_level.lower() / str(self.year) / f"task-{self.task_slug}"

    def crop_path(self, *, suffix: str = ".png") -> Path:
        page_number = _require_page_number(self.page_number)
        return self.task_dir / f"crop-{page_number:03d}{suffix}"

    def page_image_path(self, *, suffix: str = ".png") -> Path:
        page_number = _require_page_number(self.page_number)
        return self.task_dir / f"page-{page_number:03d}{suffix}"

    def manifest_path(self) -> Path:
        return self.task_dir / "manifest.json"

    def to_task_asset(self) -> TaskAsset:
        page_number = _require_page_number(self.page_number)
        return TaskAsset(
            source_key=self.source_key,
            level=self.normalized_level,
            year=self.year,
            task_number=self.task_number,
            task_slug=self.task_slug,
            page_number=page_number,
            asset_root=ASSET_ROOT.as_posix(),
            task_dir=self.task_dir.as_posix(),
            page_image_path=self.page_image_path().as_posix(),
            crop_path=self.crop_path().as_posix(),
            manifest_path=self.manifest_path().as_posix(),
        )

    def to_metadata(self) -> dict[str, str | int]:
        page_number = _require_page_number(self.page_number)
        return {
            "source_key": self.source_key,
            "level": self.normalized_level,
            "year": self.year,
            "task_number": self.task_number,
            "task_slug": self.task_slug,
            "page_number": page_number,
            "asset_root": ASSET_ROOT.as_posix(),
            "task_dir": self.task_dir.as_posix(),
            "page_image_path": self.page_image_path().as_posix(),
            "crop_path": self.crop_path().as_posix(),
            "manifest_path": self.manifest_path().as_posix(),
        }


def build_task_asset_ref(
    *,
    level: str,
    year: int,
    task_number: str,
    page_number: int | None = None,
) -> TaskAssetRef:
    return TaskAssetRef(
        level=level,
        year=year,
        task_number=task_number,
        page_number=page_number,
    )


def build_task_crop_path(
    *,
    level: str,
    year: int,
    task_number: str,
    page_number: int,
    suffix: str = ".png",
) -> Path:
    return build_task_asset_ref(
        level=level,
        year=year,
        task_number=task_number,
        page_number=page_number,
    ).crop_path(suffix=suffix)


def build_task_asset_metadata(
    *,
    level: str,
    year: int,
    task_number: str,
    page_number: int,
) -> dict[str, str | int]:
    return build_task_asset_ref(
        level=level,
        year=year,
        task_number=task_number,
        page_number=page_number,
    ).to_metadata()
