from __future__ import annotations

from pathlib import Path

from PIL import Image

from matura_scraper.merge_arkusz_informacja_stems import (
    merge_informacja_into_task_stems,
    merge_tasks2_des_into_task_stems,
)


def _red_png(path: Path, w: int, h: int) -> None:
    Image.new("RGB", (w, h), (200, 0, 0)).save(path, "PNG")


def _blue_png(path: Path, w: int, h: int) -> None:
    Image.new("RGB", (w, h), (0, 0, 200)).save(path, "PNG")


def test_merge_stacks_des_on_top_of_each_task(tmp_path: Path) -> None:
    d = tmp_path
    _red_png(d / "2020_tasks_des_7_8_9_page004.png", 100, 20)
    _blue_png(d / "2020_task7_page004.png", 80, 30)
    _blue_png(d / "2020_task8_page004.png", 80, 30)
    _blue_png(d / "2020_task9_page004.png", 80, 30)

    out = merge_informacja_into_task_stems(d, c=None)
    assert len(out) == 3

    merged7 = Image.open(d / "2020_task7_page004.png").convert("RGB")
    assert merged7.size == (100, 20 + 30)
    assert merged7.getpixel((0, 0)) == (200, 0, 0)
    assert merged7.getpixel((0, 25)) == (0, 0, 200)


def test_merge_skips_missing_task_file(tmp_path: Path) -> None:
    d = tmp_path
    _red_png(d / "2020_tasks_des_7_8_9_page004.png", 10, 10)
    _blue_png(d / "2020_task7_page004.png", 8, 8)
    # no task8, task9

    out = merge_informacja_into_task_stems(d, c=None)
    assert len(out) == 1


def test_merge_tasks2_stacks_on_all_subtasks_different_pages(tmp_path: Path) -> None:
    d = tmp_path
    _red_png(d / "2025_tasks2_des_12_page012.png", 90, 12)
    _blue_png(d / "2025_task12.1_page012.png", 70, 20)
    _blue_png(d / "2025_task12.2_page013.png", 60, 18)
    _blue_png(d / "2025_task12.3_page013.png", 60, 18)

    out = merge_tasks2_des_into_task_stems(d, c=None)
    assert len(out) == 3

    m = Image.open(d / "2025_task12.2_page013.png").convert("RGB")
    assert m.size == (90, 12 + 18)
    assert m.getpixel((0, 0)) == (200, 0, 0)
    assert m.getpixel((0, 15)) == (0, 0, 200)


def test_merge_tasks2_does_not_match_other_parent(tmp_path: Path) -> None:
    d = tmp_path
    _red_png(d / "2025_tasks2_des_14_page015.png", 5, 5)
    _blue_png(d / "2025_task12.1_page012.png", 10, 10)

    out = merge_tasks2_des_into_task_stems(d, c=None)
    assert out == []
