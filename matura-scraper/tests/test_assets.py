from __future__ import annotations

import pytest

from matura_scraper.assets import (
    ASSET_ROOT,
    TaskAssetRef,
    build_task_asset_metadata,
    build_task_crop_path,
    slug_task_number,
)


def test_slug_task_number_handles_dotted_and_legacy_codes() -> None:
    assert slug_task_number("12.1") == "12_1"
    assert slug_task_number("10.R.3") == "10_R_3"
    assert slug_task_number("  7.2  ") == "7_2"


def test_task_asset_ref_builds_stable_relative_paths() -> None:
    ref = TaskAssetRef(level="pp", year=2025, task_number="12.1", page_number=7)

    assert ref.normalized_level == "PP"
    assert ref.source_key == "pp_2025"
    assert ref.task_dir == ASSET_ROOT / "pp" / "2025" / "task-12_1"
    assert ref.manifest_path() == ASSET_ROOT / "pp" / "2025" / "task-12_1" / "manifest.json"
    assert ref.page_image_path() == ASSET_ROOT / "pp" / "2025" / "task-12_1" / "page-007.png"
    assert ref.crop_path() == ASSET_ROOT / "pp" / "2025" / "task-12_1" / "crop-007.png"


def test_build_task_asset_metadata_is_serializable() -> None:
    metadata = build_task_asset_metadata(
        level="PR",
        year=2024,
        task_number="10.R.3",
        page_number=12,
    )

    assert metadata["source_key"] == "pr_2024"
    assert metadata["task_slug"] == "10_R_3"
    assert metadata["page_number"] == 12
    assert (
        metadata["page_image_path"].replace("\\", "/")
        == (ASSET_ROOT / "pr" / "2024" / "task-10_R_3" / "page-012.png").as_posix()
    )
    assert (
        metadata["crop_path"].replace("\\", "/")
        == (ASSET_ROOT / "pr" / "2024" / "task-10_R_3" / "crop-012.png").as_posix()
    )


def test_crop_path_requires_page_number() -> None:
    ref = TaskAssetRef(level="PP", year=2025, task_number="1")

    with pytest.raises(ValueError, match="page_number is required"):
        ref.crop_path()

    with pytest.raises(ValueError, match="page_number is required"):
        ref.to_metadata()


def test_build_task_crop_path_rejects_invalid_level() -> None:
    with pytest.raises(ValueError, match="Unsupported source level"):
        build_task_crop_path(level="invalid", year=2025, task_number="1", page_number=1)
