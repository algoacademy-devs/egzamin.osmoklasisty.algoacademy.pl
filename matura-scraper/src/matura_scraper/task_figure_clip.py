"""Locate diagram / figure region inside a task stem (vector paths and embedded images)."""

from __future__ import annotations

import fitz

from matura_scraper.task_region_crop import ClipRect, clip_rect_to_fitz

# Ignore full-width rules and decorative bars inside the stem.
_MIN_FIGURE_RECT_AREA = 120.0
_MIN_CLUSTER_AREA = 900.0
_WIDE_BAR_WIDTH_FRAC = 0.52
_WIDE_BAR_MAX_HEIGHT = 18.0
_THIN_RULE_MAX_HEIGHT = 4.0
_THIN_RULE_MIN_WIDTH_FRAC = 0.42
_MERGE_GAP_PT = 10.0
# Padding around detected diagram geometry (PDF points).
_FIGURE_CLUSTER_PAD_PT = 4.0
# Extra vertical margin so axis ticks / marks slightly outside the tight bbox are kept.
_FIGURE_Y_MARGIN_PT = 16.0


def figure_export_clip(diagram_rect: fitz.Rect, page_rect: fitz.Rect) -> fitz.Rect:
    """Full page width, diagram vertical extent plus margin (for rasterized exports)."""
    diagram_rect = diagram_rect & page_rect
    if diagram_rect.is_empty:
        return diagram_rect
    y0 = max(page_rect.y0, diagram_rect.y0 - _FIGURE_Y_MARGIN_PT)
    y1 = min(page_rect.y1, diagram_rect.y1 + _FIGURE_Y_MARGIN_PT)
    if y1 <= y0 + 0.5:
        return diagram_rect
    return fitz.Rect(page_rect.x0, y0, page_rect.x1, y1) & page_rect


def _is_noise_bar(rect: fitz.Rect, page_width: float) -> bool:
    w, h = rect.width, rect.height
    if h <= _THIN_RULE_MAX_HEIGHT and w >= page_width * _THIN_RULE_MIN_WIDTH_FRAC:
        return True
    return bool(w >= page_width * _WIDE_BAR_WIDTH_FRAC and h <= _WIDE_BAR_MAX_HEIGHT)


def _rects_intersect_or_close(a: fitz.Rect, b: fitz.Rect, gap: float) -> bool:
    if not (a & b).is_empty:
        return True
    expanded = fitz.Rect(
        a.x0 - gap,
        a.y0 - gap,
        a.x1 + gap,
        a.y1 + gap,
    )
    return not (expanded & b).is_empty


def _merge_clusters_fixed(rects: list[fitz.Rect], gap: float) -> list[fitz.Rect]:
    if not rects:
        return []
    remaining = list(rects)
    unions: list[fitz.Rect] = []
    while remaining:
        seed = remaining.pop()
        group = [seed]
        changed = True
        while changed:
            changed = False
            i = 0
            while i < len(remaining):
                r = remaining[i]
                if any(_rects_intersect_or_close(r, g, gap) for g in group):
                    group.append(r)
                    remaining.pop(i)
                    changed = True
                else:
                    i += 1
        u = group[0]
        for r in group[1:]:
            u |= r
        unions.append(u)
    return unions


def compute_vector_figure_rect(fitz_page: fitz.Page, stem_clip: ClipRect) -> fitz.Rect | None:
    """Return bbox for diagram raster: vertical extent from vector drawings in the stem.

    The export uses **full page width** (no horizontal crop) and adds vertical margin so
    ticks and marks near the diagram edge are less likely to be clipped.
    """
    page_rect = fitz_page.rect
    stem = clip_rect_to_fitz(stem_clip) & page_rect
    if stem.is_empty:
        return None

    page_w = float(page_rect.width)
    candidates: list[fitz.Rect] = []
    for d in fitz_page.get_drawings():
        r = d.get("rect")
        if r is None:
            continue
        r = fitz.Rect(r) & stem
        if r.is_empty or r.get_area() < _MIN_FIGURE_RECT_AREA:
            continue
        if _is_noise_bar(r, page_w):
            continue
        candidates.append(r)

    if not candidates:
        return None

    clusters = _merge_clusters_fixed(candidates, _MERGE_GAP_PT)
    clusters.sort(key=lambda c: -c.get_area())
    for cl in clusters:
        if cl.get_area() >= _MIN_CLUSTER_AREA:
            pad = _FIGURE_CLUSTER_PAD_PT
            tight = (
                fitz.Rect(
                    max(0, cl.x0 - pad),
                    max(0, cl.y0 - pad),
                    min(page_rect.x1, cl.x1 + pad),
                    min(page_rect.y1, cl.y1 + pad),
                )
                & page_rect
            )
            if tight.is_empty:
                return None
            return figure_export_clip(tight, page_rect)
    return None


def pick_embedded_image_in_stem(
    fitz_page: fitz.Page,
    stem_clip: ClipRect,
) -> tuple[int, fitz.Rect] | None:
    """If a raster image lies mostly inside the stem, return (xref, rect)."""
    stem = clip_rect_to_fitz(stem_clip) & fitz_page.rect
    if stem.is_empty:
        return None

    best: tuple[float, int, fitz.Rect] | None = None
    for info in fitz_page.get_images(full=True):
        xref = int(info[0])
        for r in fitz_page.get_image_rects(xref):
            inter = r & stem
            if inter.is_empty:
                continue
            overlap = inter.get_area() / max(r.get_area(), 1.0)
            if overlap < 0.35:
                continue
            score = inter.get_area()
            if best is None or score > best[0]:
                best = (score, xref, r)

    if best is None:
        return None
    return best[1], best[2]
