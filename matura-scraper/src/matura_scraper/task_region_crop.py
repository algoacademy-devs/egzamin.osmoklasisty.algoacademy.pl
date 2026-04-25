"""Infer PDF clip rectangles for a single matura task (stem + figures, no answer grid).

Stem bottoms are capped above the CKE page footer (``Strona n z m``) when found.
"""

from __future__ import annotations

import itertools
import re
from dataclasses import dataclass
from typing import Any

# Vertical gap (pt) for clustering task headings into the same row (two-column pages).
_ROW_CLUSTER_PT = 22.0
# Minimum horizontal lines in a tight band to treat as ruled "writing" area.
_MIN_GRID_LINES = 7
# Line must span at least this fraction of page width to count as grid ruling.
_MIN_LINE_WIDTH_FRAC = 0.38
# Maximum vertical gap (pt) between consecutive lines in one grid band.
_MAX_GRID_LINE_GAP_PT = 16.0
# CKE page footer, e.g. "Strona 3 z 24" — keep stem clips above this line.
_FOOTER_STRONA_RE = r"(?i)Strona\s+\d+\s+z\s+\d+"
# Gap (pt) between clip bottom and the top of the footer text line.
_FOOTER_CLIP_GAP_PT = 8.0
# If the last heading row is at the page bottom, trim a huge run of white only when
# the gap (pt) from the last line of text to the clip bottom exceeds this.
_MIN_EXCESS_TEXT_BOTTOM_WHITESPACE_PT = 40.0


@dataclass(frozen=True, slots=True)
class ClipRect:
    """PDF coordinates (origin top-left), same convention as PyMuPDF / pdfplumber."""

    x0: float
    y0: float
    x1: float
    y1: float


def _task_sort_key(task_nr: str) -> tuple[int, ...]:
    parts = [p for p in re.split(r"\D+", task_nr) if p != ""]
    if not parts:
        return (0,)
    return tuple(int(p) for p in parts)


def _search_heading_rects(page: Any, task_number: str) -> list[dict[str, float]]:
    pattern = rf"Zadanie\s+{re.escape(task_number)}\."
    try:
        return page.search(pattern) or []
    except Exception:
        return []


def _heading_union_top_left(hits: list[dict[str, float]]) -> tuple[float, float, float, float]:
    x0 = min(h["x0"] for h in hits)
    top = min(h["top"] for h in hits)
    x1 = max(h["x1"] for h in hits)
    bottom = max(h["bottom"] for h in hits)
    return x0, top, x1, bottom


def _assign_heading_rows(
    boxes: list[tuple[str, float, float, float, float, float]],
) -> list[list[tuple[str, float, float, float, float, float]]]:
    """Group heading boxes into rows by vertical center proximity."""
    rows: list[list[tuple[str, float, float, float, float, float]]] = []
    for b in sorted(boxes, key=lambda x: (x[5], x[1])):
        cy = b[5]
        placed = False
        for row in rows:
            rep = sum(x[5] for x in row) / len(row)
            if abs(cy - rep) <= _ROW_CLUSTER_PT:
                row.append(b)
                placed = True
                break
        if not placed:
            rows.append([b])
    rows.sort(key=lambda r: min(x[2] for x in r))
    return rows


def _column_split_x(
    boxes: list[tuple[str, float, float, float, float, float]],
) -> float | None:
    if len(boxes) < 2:
        return None
    xs = sorted(b[1] for b in boxes)
    best_gap = 0.0
    split: float | None = None
    for a, b in itertools.pairwise(xs):
        g = b - a
        if g > best_gap:
            best_gap = g
            split = (a + b) / 2.0
    if best_gap < 80 or split is None:
        return None
    return split


def _find_writing_grid_top(
    page: Any,
    y_min: float,
    y_max: float,
    *,
    page_width: float,
) -> float | None:
    """Detect ruled answer paper: CKE often encodes horizontal rules as thin ``rects``."""
    hlines: list[float] = []

    for obj in page.lines or []:
        top = float(obj.get("top", 0))
        bottom = float(obj.get("bottom", 0))
        x0 = float(obj.get("x0", 0))
        x1 = float(obj.get("x1", 0))
        dy = abs(bottom - top)
        dx = abs(x1 - x0)
        if dy > 3.0:
            continue
        if dx < _MIN_LINE_WIDTH_FRAC * page_width:
            continue
        cy = (top + bottom) / 2.0
        if y_min <= cy <= y_max:
            hlines.append(cy)

    for r in page.rects or []:
        h = float(r.get("height", 0))
        w = float(r.get("width", 0))
        if h > 4.0 or w < _MIN_LINE_WIDTH_FRAC * page_width:
            continue
        top = float(r.get("top", 0))
        bottom = float(r.get("bottom", 0))
        cy = (top + bottom) / 2.0
        if y_min <= cy <= y_max:
            hlines.append(cy)

    hlines.sort()
    merged: list[float] = []
    for y in hlines:
        if merged and abs(y - merged[-1]) < 1.5:
            continue
        merged.append(y)
    hlines = merged
    best_start: float | None = None
    best_len = 0
    i = 0
    while i < len(hlines):
        j = i
        while j + 1 < len(hlines) and hlines[j + 1] - hlines[j] <= _MAX_GRID_LINE_GAP_PT:
            j += 1
        length = j - i + 1
        if length >= _MIN_GRID_LINES and length > best_len:
            best_len = length
            best_start = hlines[i]
        i = j + 1
    if best_start is None:
        return None
    return max(y_min, best_start - 6.0)


def _page_footer_strona_top_y(page: Any) -> float | None:
    """Top edge (pdfplumber ``top``) of the bottom-most ``Strona n z m`` on the page, if any."""
    try:
        hits = page.search(_FOOTER_STRONA_RE) or []
    except Exception:
        return None
    if not hits:
        return None
    h = max(hits, key=lambda x: float(x.get("top", 0.0)))
    return float(h["top"])


def _lowest_text_bottom_in_column(
    page: Any,
    x0: float,
    y_top: float,
    x1: float,
    y_max: float,
    footer_text_top: float | None,
) -> float | None:
    """Largest character ``bottom`` in the column band, excluding the footer line."""
    best: float | None = None
    for ch in page.chars or []:
        t = float(ch.get("top", 0.0))
        b = float(ch.get("bottom", 0.0))
        if b <= y_top or t >= y_max:
            continue
        cx0 = float(ch.get("x0", 0.0))
        cx1 = float(ch.get("x1", 0.0))
        if cx1 < x0 or cx0 > x1:
            continue
        if footer_text_top is not None and t >= footer_text_top - 0.5:
            continue
        if best is None or b > best:
            best = b
    return best


def _lowest_image_bottom_in_column(
    page: Any,
    x0: float,
    y_top: float,
    x1: float,
    y_max: float,
    footer_text_top: float | None,
) -> float | None:
    """Largest pdfplumber embedded image ``bottom`` in the column band (diagrams, photos in the stem)."""
    best: float | None = None
    for im in page.images or []:
        t = float(im.get("top", 0.0))
        b = float(im.get("bottom", 0.0))
        if b <= y_top or t >= y_max:
            continue
        ix0 = float(im.get("x0", 0.0))
        ix1 = float(im.get("x1", ix0 + float(im.get("width", 0.0))))
        if ix1 < x0 or ix0 > x1:
            continue
        if footer_text_top is not None and t >= footer_text_top - 0.5:
            continue
        if best is None or b > best:
            best = b
    return best


def _lowest_content_bottom_in_column(
    page: Any,
    x0: float,
    y_top: float,
    x1: float,
    y_max: float,
    footer_text_top: float | None,
) -> float | None:
    """Bottom edge of the lowest text or embedded raster in the task column (above the footer)."""
    a = _lowest_text_bottom_in_column(page, x0, y_top, x1, y_max, footer_text_top)
    b = _lowest_image_bottom_in_column(page, x0, y_top, x1, y_max, footer_text_top)
    if a is None:
        return b
    if b is None:
        return a
    return max(a, b)


def _tighten_bottom_to_last_text(
    page: Any,
    x0: float,
    y_top: float,
    x1: float,
    y_bottom: float,
    *,
    hbottom: float,
    my_row_idx: int,
    n_heading_rows: int,
    footer_text_top: float | None,
    render_dpi: int,
) -> float:
    """When the last Zadanie row is at the page bottom, trim excess margin below the last text or image."""
    if my_row_idx + 1 < n_heading_rows:
        return y_bottom
    pad = 15.0 * 72.0 / float(max(1, render_dpi))
    y_scan_hi = y_bottom
    if footer_text_top is not None:
        y_scan_hi = min(y_scan_hi, footer_text_top - 1.0)
    content_lo = _lowest_content_bottom_in_column(page, x0, y_top, x1, y_scan_hi, footer_text_top)
    if content_lo is None:
        return y_bottom
    excess = y_bottom - content_lo
    if excess < max(_MIN_EXCESS_TEXT_BOTTOM_WHITESPACE_PT, pad * 1.2):
        return y_bottom
    y2 = min(y_bottom, content_lo + pad)
    return max(y2, hbottom + 14.0)


def compute_task_clip_rect(
    page: Any,
    task_number: str,
    sibling_task_numbers_on_page: list[str],
    *,
    render_dpi: int = 160,
) -> ClipRect | None:
    """Return clip rect for ``task_number`` on this pdfplumber page, or None to use full page.

    For the bottommost Zadanie row, large blank margin below the last text **or** embedded
    image is trimmed to ~15px at ``render_dpi`` (see ``_tighten_bottom_to_last_text``).
    """
    hits = _search_heading_rects(page, task_number)
    if not hits:
        return None

    hx0, htop, hx1, hbottom = _heading_union_top_left(hits)
    page_w = float(page.width)
    page_h = float(page.height)

    siblings = sorted(set(sibling_task_numbers_on_page), key=_task_sort_key)
    heading_boxes: list[tuple[str, float, float, float, float, float]] = []
    for sn in siblings:
        sh = _search_heading_rects(page, sn)
        if not sh:
            continue
        sx0, st, sx1, sb = _heading_union_top_left(sh)
        heading_boxes.append((sn, sx0, st, sx1, sb, (st + sb) / 2.0))

    if not heading_boxes:
        return None

    rows = _assign_heading_rows(heading_boxes)
    my_row_idx = 0
    found = False
    for ri, row in enumerate(rows):
        if any(sn == task_number for sn, *_ in row):
            my_row_idx = ri
            found = True
            break
    if not found:
        my_row_idx = 0

    row_boxes = rows[my_row_idx]
    split_x = _column_split_x(row_boxes)
    my_cx = (hx0 + hx1) / 2.0

    if split_x is None:
        x0, x1 = 0.0, page_w
    elif my_cx < split_x:
        x0, x1 = 0.0, min(page_w, split_x + 12.0)
    else:
        x0, x1 = max(0.0, split_x - 12.0), page_w

    y_top = max(0.0, htop - 10.0)

    if my_row_idx + 1 < len(rows):
        next_row_top = min(b[2] for b in rows[my_row_idx + 1])
        y_bottom = next_row_top - 8.0
    else:
        y_bottom = page_h - 12.0

    grid_top = _find_writing_grid_top(page, y_top + 20.0, y_bottom, page_width=page_w)
    if grid_top is not None and grid_top > y_top + 40.0:
        y_bottom = min(y_bottom, grid_top)

    y_bottom = max(y_bottom, hbottom + 14.0)
    y_bottom = min(y_bottom, page_h)

    footer_top = _page_footer_strona_top_y(page)
    if footer_top is not None and footer_top > y_top + 20.0:
        y_bottom = min(y_bottom, footer_top - _FOOTER_CLIP_GAP_PT)

    y_bottom = _tighten_bottom_to_last_text(
        page,
        x0,
        y_top,
        x1,
        y_bottom,
        hbottom=hbottom,
        my_row_idx=my_row_idx,
        n_heading_rows=len(rows),
        footer_text_top=footer_top,
        render_dpi=render_dpi,
    )

    x0 = max(0.0, x0)
    x1 = min(page_w, x1)
    if x1 <= x0 + 8.0 or y_bottom <= y_top + 8.0:
        return None
    return ClipRect(x0=x0, y0=y_top, x1=x1, y1=y_bottom)


def clip_rect_to_fitz(rect: ClipRect) -> Any:
    import fitz

    return fitz.Rect(rect.x0, rect.y0, rect.x1, rect.y1)
