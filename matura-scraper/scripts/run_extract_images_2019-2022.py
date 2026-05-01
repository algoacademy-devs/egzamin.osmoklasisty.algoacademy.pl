"""Extract task PNGs from osmoklasisty arkusz PDFs (2019-2022) with enforced layout.

Each rendered PNG is post-processed to ensure:
1. width == 1052 px
2. The "Zadanie N." gray header band spans the entire 1052 px width (no white pixels)
3. Top edge of image == exactly 6 px above the top of the gray band
4. If a krata (graph-paper answer grid) appears below the task text, the PNG is
   cropped at that boundary (the grid area is excluded from the output).
"""
from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

import numpy as np
from PIL import Image

from matura_scraper.extract_arkusz_images import (
    ArkuszImageSource,
    extract_arkusz_embedded_images,
)
from matura_scraper.extractors.arkusz import ArkuszExtractor

SCRAPER_ROOT = Path(__file__).resolve().parent.parent
PDF_LINKS_JSON = SCRAPER_ROOT / "data" / "processed" / "pdf-links.json"
RAW_DIR = SCRAPER_ROOT / "data" / "raw" / "osmoklasisty"
PROCESSED_DIR = SCRAPER_ROOT / "data" / "processed" / "osmoklasisty"
ASSETS_DIR = SCRAPER_ROOT / "data" / "assets" / "osmoklasisty"

YEARS = [2019, 2020, 2021, 2022]

TARGET_WIDTH = 1052
PADDING_ABOVE_BAND_PX = 6
GRAY_FILL_RGB = (195, 195, 195)
WHITE_THRESHOLD = 240
GRAY_LO = 180
GRAY_HI = 220
GRAY_CHANNEL_DELTA = 10
GRAY_ROW_MIN_FRACTION = 0.5
MIN_BAND_ROWS = 3
BAND_SEARCH_DEPTH = 200

# Krata (graph-paper answer grid) detection.
# Horizontal grid lines show up as rows where ≥15% of pixels are dark ink (<100).
# We look for ≥6 such line-events with regular spacing to confirm it's a krata.
# 6 events minimum rules out ABCD option boxes (which have at most 5 border lines).
# Scanning starts at band_bottom + KRATA_MIN_GAP_FROM_BAND_PX to avoid triggering
# on formatting elements (table borders, separators) immediately below the header.
KRATA_DARK_THRESHOLD = 100          # pixel channel value for "ink"
KRATA_LINE_DARK_FRACTION = 0.15     # min fraction of dark pixels per row to be a line event
KRATA_MIN_LINE_EVENTS = 6           # how many line events confirm krata
KRATA_MIN_LINE_GAP_PX = 15          # min spacing between events (rules out dense text)
KRATA_MAX_LINE_GAP_CV = 0.35        # max coefficient of variation — regularity check
KRATA_MIN_GAP_FROM_BAND_PX = 60     # don't scan until this many px below gray band
KRATA_CONFIRM_EVENTS = 8            # after first detection, need ≥8 more events within…
KRATA_CONFIRM_SCAN_PX = 400         # …this many px to confirm it's a real krata region


def download_pdf_if_missing(url: str, dest: Path) -> None:
    if dest.is_file():
        print(f"  PDF already present: {dest.name}")
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"  Downloading {url} -> {dest}")
    with urllib.request.urlopen(url, timeout=120) as resp:
        dest.write_bytes(resp.read())


def extract_tasks_to_json(pdf: Path, year: int, arkusz_url: str) -> Path:
    tasks, _stems, _shared = ArkuszExtractor().extract_with_stems(pdf)

    full_json = PROCESSED_DIR / f"matematyka-{year}.json"
    full_json.parent.mkdir(parents=True, exist_ok=True)
    full_json.write_text(
        json.dumps(
            {
                "source": arkusz_url,
                "total_tasks": len(tasks),
                "tasks": [
                    {
                        "number": t.number,
                        "pdf_page": t.pdf_page,
                        "task_type": str(t.task_type).replace("TaskType.", "")
                        if t.task_type
                        else "otwarte",
                        "max_points": t.max_points,
                        "stem_excerpt": t.stem_excerpt,
                        "source_text": t.source_text,
                    }
                    for t in tasks
                ],
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    source_json = PROCESSED_DIR / f"matematyka-{year}-source.json"
    source_json.write_text(
        json.dumps(
            {
                "year": year,
                "level": "PP",
                "pdf_urls": {"arkusz": arkusz_url},
                "tasks": [
                    {"number": t.number, "arkusz_pdf_page": t.pdf_page} for t in tasks
                ],
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"  Extracted {len(tasks)} tasks -> {source_json.name}")
    return source_json


def find_gray_band(arr: np.ndarray) -> tuple[int, int] | None:
    """Returns (top, bottom) row indices of the topmost gray header band, or None."""
    h, w, _ = arr.shape
    limit = min(h, BAND_SEARCH_DEPTH)
    is_gray_row = np.zeros(h, dtype=bool)
    for y in range(limit):
        row = arr[y].astype(int)
        r, g, b = row[:, 0], row[:, 1], row[:, 2]
        gray_mask = (
            (r >= GRAY_LO) & (r <= GRAY_HI)
            & (g >= GRAY_LO) & (g <= GRAY_HI)
            & (b >= GRAY_LO) & (b <= GRAY_HI)
            & (np.abs(r - g) < GRAY_CHANNEL_DELTA)
            & (np.abs(g - b) < GRAY_CHANNEL_DELTA)
        )
        if gray_mask.sum() >= GRAY_ROW_MIN_FRACTION * w:
            is_gray_row[y] = True

    for y in range(limit - MIN_BAND_ROWS + 1):
        if all(is_gray_row[y + k] for k in range(MIN_BAND_ROWS)):
            top = y
            bottom = y
            while bottom + 1 < limit and is_gray_row[bottom + 1]:
                bottom += 1
            return top, bottom
    return None


def find_krata_start(arr: np.ndarray, scan_from: int = 0) -> int | None:
    """Return the row index where a krata (graph-paper grid) begins, or None.

    Strategy: group consecutive dark rows into "line events" (horizontal grid
    lines), then check whether 4+ events are evenly spaced.  The 15% dark-pixel
    threshold is chosen so that only full horizontal lines (≈85% dark) count —
    rows that only cross vertical grid lines (≈3% dark) are ignored.
    """
    h, w, _ = arr.shape
    if scan_from >= h:
        return None

    # For each row compute fraction of dark pixels (all channels < threshold).
    dark_frac = np.zeros(h)
    for y in range(scan_from, h):
        row = arr[y].astype(int)
        dark = (
            (row[:, 0] < KRATA_DARK_THRESHOLD)
            & (row[:, 1] < KRATA_DARK_THRESHOLD)
            & (row[:, 2] < KRATA_DARK_THRESHOLD)
        ).sum()
        dark_frac[y] = dark / w

    # Group consecutive dark rows into events; record each event's start row.
    events: list[int] = []
    in_event = False
    for y in range(scan_from, h):
        if dark_frac[y] >= KRATA_LINE_DARK_FRACTION:
            if not in_event:
                events.append(y)
                in_event = True
        else:
            in_event = False

    if len(events) < KRATA_MIN_LINE_EVENTS:
        return None

    # Slide a window of KRATA_MIN_LINE_EVENTS consecutive events and check
    # whether their spacing is regular (low coefficient of variation).
    for i in range(len(events) - KRATA_MIN_LINE_EVENTS + 1):
        window = events[i : i + KRATA_MIN_LINE_EVENTS]
        gaps = [window[j + 1] - window[j] for j in range(len(window) - 1)]
        mean_gap = sum(gaps) / len(gaps)
        if mean_gap < KRATA_MIN_LINE_GAP_PX:
            continue  # too tight — probably dense content, not a grid
        variance = sum((g - mean_gap) ** 2 for g in gaps) / len(gaps)
        cv = (variance ** 0.5) / mean_gap
        if cv > KRATA_MAX_LINE_GAP_CV:
            continue

        # Candidate found at window[0].  Confirm that the regular pattern
        # continues for at least KRATA_CONFIRM_SCAN_PX more pixels — a real
        # krata answer area extends far, while a coordinate-grid figure in
        # the task content is compact and ends quickly.
        candidate = window[0]
        scan_end = min(h, candidate + KRATA_CONFIRM_SCAN_PX)
        extra_events = 0
        in_ev = False
        for y in range(candidate + 1, scan_end):
            if dark_frac[y] >= KRATA_LINE_DARK_FRACTION:
                if not in_ev:
                    extra_events += 1
                    in_ev = True
            else:
                in_ev = False
        if extra_events >= KRATA_CONFIRM_EVENTS:
            return candidate

    return None


def pad_or_crop_width(arr: np.ndarray, target: int) -> np.ndarray:
    h, w, c = arr.shape
    if w == target:
        return arr
    if w < target:
        diff = target - w
        left = diff // 2
        right = diff - left
        left_pad = np.full((h, left, c), 255, dtype=arr.dtype)
        right_pad = np.full((h, right, c), 255, dtype=arr.dtype)
        return np.concatenate([left_pad, arr, right_pad], axis=1)
    diff = w - target
    left = diff // 2
    return arr[:, left : left + target, :]


def fill_white_in_band(arr: np.ndarray, band_top: int, band_bottom: int) -> np.ndarray:
    band = arr[band_top : band_bottom + 1].copy()
    white_mask = (
        (band[:, :, 0] > WHITE_THRESHOLD)
        & (band[:, :, 1] > WHITE_THRESHOLD)
        & (band[:, :, 2] > WHITE_THRESHOLD)
    )
    band[white_mask] = GRAY_FILL_RGB
    arr[band_top : band_bottom + 1] = band
    return arr


def enforce_constraints(png_path: Path) -> dict:
    img = Image.open(png_path).convert("RGB")
    arr = np.array(img)

    band = find_gray_band(arr)
    if band is None:
        return {
            "file": png_path.name,
            "status": "skipped_no_band",
            "width": arr.shape[1],
            "height": arr.shape[0],
        }

    band_top, band_bottom = band
    band_height = band_bottom - band_top + 1

    crop_top = band_top - PADDING_ABOVE_BAND_PX
    if crop_top < 0:
        diff = -crop_top
        white_pad = np.full((diff, arr.shape[1], arr.shape[2]), 255, dtype=arr.dtype)
        arr = np.concatenate([white_pad, arr], axis=0)
        crop_top = 0
        band_top += diff
        band_bottom += diff
    arr = arr[crop_top:]
    band_top -= crop_top
    band_bottom -= crop_top

    # Detect and crop at krata boundary before adjusting width.
    krata_row = find_krata_start(arr, scan_from=band_bottom + KRATA_MIN_GAP_FROM_BAND_PX)
    if krata_row is not None:
        arr = arr[:krata_row]

    arr = pad_or_crop_width(arr, TARGET_WIDTH)
    arr = fill_white_in_band(arr, band_top, band_bottom)

    assert arr.shape[1] == TARGET_WIDTH, f"width {arr.shape[1]} != {TARGET_WIDTH}"
    assert band_top == PADDING_ABOVE_BAND_PX, (
        f"band_top {band_top} != {PADDING_ABOVE_BAND_PX}"
    )
    mid_row = arr[band_top + band_height // 2]
    row_min_per_pixel = mid_row.min(axis=1)
    assert (row_min_per_pixel <= WHITE_THRESHOLD).all(), (
        f"gray band middle row has white pixels in {png_path.name}"
    )

    Image.fromarray(arr).save(png_path)
    return {
        "file": png_path.name,
        "status": "ok",
        "width": int(arr.shape[1]),
        "height": int(arr.shape[0]),
        "band_top": int(band_top),
        "band_bottom": int(band_bottom),
        "krata_cropped": krata_row is not None,
    }


def process_year(year: int, urls: dict[str, str]) -> list[dict]:
    print(f"\n=== {year} ===")
    arkusz_url = urls.get("arkusz")
    if not arkusz_url:
        print(f"  No arkusz URL for {year}, skipping")
        return []

    pdf = RAW_DIR / Path(arkusz_url).name
    download_pdf_if_missing(arkusz_url, pdf)

    source_json = extract_tasks_to_json(pdf, year, arkusz_url)
    out_dir = ASSETS_DIR / str(year)

    source = ArkuszImageSource.from_json_path(source_json)
    extract_arkusz_embedded_images(
        source,
        out_dir,
        pdf_path=pdf,
        render_task_pages=True,
        task_page_crop="content",
        render_dpi=160,
        force=True,
    )

    print(f"  Post-processing PNGs in {out_dir}")
    reports = []
    for png in sorted(out_dir.glob(f"{year}_task*_page*.png")):
        reports.append(enforce_constraints(png))
    return reports


def main() -> int:
    pdf_links = json.loads(PDF_LINKS_JSON.read_text(encoding="utf-8"))
    all_reports: list[tuple[int, dict]] = []

    for year in YEARS:
        urls = pdf_links.get(str(year), {})
        for r in process_year(year, urls):
            all_reports.append((year, r))

    print("\n=== Final report ===")
    print(f"{'Year':6} {'File':45} {'Status':20} {'WxH':12} {'Band':10} {'Krata':5}")
    ok = skipped = failed = krata_count = 0
    for year, r in all_reports:
        status = r.get("status", "?")
        size = f"{r.get('width', '?')}x{r.get('height', '?')}"
        band = (
            f"{r.get('band_top', '-')}-{r.get('band_bottom', '-')}"
            if "band_top" in r
            else "-"
        )
        krata = "YES" if r.get("krata_cropped") else "-"
        print(f"{year:6} {r['file']:45} {status:20} {size:12} {band:10} {krata:5}")
        if status == "ok":
            ok += 1
            if r.get("krata_cropped"):
                krata_count += 1
        elif status == "skipped_no_band":
            skipped += 1
        else:
            failed += 1
    print(f"\nTotal: {ok} ok ({krata_count} krata-cropped), {skipped} skipped, {failed} failed")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
