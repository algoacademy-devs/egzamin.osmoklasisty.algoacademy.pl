"""Extract embedded raster images from a CKE arkusz PDF into one folder.

Filenames include the exam year and task number(s), derived from ``arkusz_pdf_page``
in the task JSON (1-based page index in the arkusz PDF).
"""

from __future__ import annotations

import io
import json
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import fitz
import httpx
import pdfplumber
from pydantic import BaseModel, ConfigDict, Field
from rich.console import Console

from matura_scraper.task_figure_clip import (
    compute_vector_figure_rect,
    figure_export_clip,
    pick_embedded_image_in_stem,
)
from matura_scraper.task_region_crop import clip_rect_to_fitz, compute_task_clip_rect

console = Console()

TaskPageCropMode = Literal["full", "content", "figure"]

# PDF points (~1/72 in). Grows the stem/figure box before rasterizing so tight pdfplumber
# bounds are less likely to cut ascenders, descenders, or fraction lines.
_STEM_RENDER_PAD_TOP_BOTTOM_PT = 12.0
_STEM_RENDER_PAD_SIDES_PT = 5.0
# After clip + padding, move the top/bottom edge inward by this many output pixels (see render_dpi).
_DEFAULT_TASK_PAGE_TOP_TRIM_PX = 15
_DEFAULT_TASK_PAGE_BOTTOM_TRIM_PX = 15
# After render (PNG): normalize to exactly this many full rows of 255 at top and bottom of the image.
_POST_RENDER_TARGET_WHITE_EDGE_ROWS = 30
# After that, crop this many output pixels from the left and from the right (0 = off).
_POST_RENDER_TRIM_LEFT_PX = 70
_POST_RENDER_TRIM_RIGHT_PX = 70


def _row_is_all_pure_white(pix: Any, y: int) -> bool:
    """A row is pure white if every pixel is 255 in each used colorant (and alpha=255 if present)."""
    w, n, stride, s = int(pix.width), int(pix.n), int(pix.stride), pix.samples
    if w < 1 or s is None or y < 0 or y >= int(pix.height):
        return False
    base = y * stride
    if n == 1:
        return all(s[base + x] == 255 for x in range(w))
    if n == 3:
        return all(
            s[base + x * 3] == 255
            and s[base + x * 3 + 1] == 255
            and s[base + x * 3 + 2] == 255
            for x in range(w)
        )
    return False


def _first_row_not_all_white(pix: Any) -> int:
    """First row that is not all 255, or ``height`` if every row is white."""
    h = int(pix.height)
    for y in range(h):
        if not _row_is_all_pure_white(pix, y):
            return y
    return h


def _last_row_not_all_white(pix: Any) -> int:
    """Last row that is not all 255, or ``-1`` if every row is white."""
    h = int(pix.height)
    for y in range(h - 1, -1, -1):
        if not _row_is_all_pure_white(pix, y):
            return y
    return -1


def _normalize_top_bottom_white_row_margins_pixmap(pix: Any, *, target_white_rows: int) -> Any:
    """Rebuild the image as ``target_white`` white edge rows, then all non-marginal rows, then ``target_white`` white.

    "White" = full row 255,255,255 (or gray 255). Too much edge white is cut; too little is filled with 255.
    """
    if target_white_rows < 0:
        return pix
    w, h, n = int(pix.width), int(pix.height), int(pix.n)
    if w < 1 or h < 1 or n not in (1, 3):
        return pix
    t = target_white_rows
    first = _first_row_not_all_white(pix)
    last = _last_row_not_all_white(pix)
    if first == h:
        new_h = 2 * t
        out_b = bytearray(new_h * w * n)
        out_b[:] = b"\xff" * len(out_b)
    else:
        if last < first:
            return pix
        bottom_w = h - 1 - last
        if first == t and bottom_w == t:
            return pix
        ch = last - first + 1
        new_h = t + ch + t
        stride, s = int(pix.stride), pix.samples
        out_b = bytearray(new_h * w * n)
        out_b[:] = b"\xff" * len(out_b)
        for y in range(ch):
            src_y = first + y
            for x in range(w):
                di = (t + y) * w * n + x * n
                si = src_y * stride + x * n
                out_b[di : di + n] = s[si : si + n]
    if n == 1:
        new_pix = fitz.Pixmap(fitz.csGRAY, w, new_h, bytes(out_b), 0)
    else:
        new_pix = fitz.Pixmap(fitz.csRGB, w, new_h, bytes(out_b), 0)
    if hasattr(pix, "close"):
        pix.close()
    return new_pix


def _trim_pixmap_left_right_columns(pix: Any, left_px: int, right_px: int) -> Any:
    """Remove ``left_px`` columns from the left and ``right_px`` from the right of the bitmap."""
    if left_px <= 0 and right_px <= 0:
        return pix
    w, h, n = int(pix.width), int(pix.height), int(pix.n)
    if w < 1 or h < 1 or n not in (1, 3):
        return pix
    cut = int(left_px) + int(right_px)
    if cut < 0 or cut >= w:
        return pix
    new_w = w - cut
    x0 = int(left_px)
    stride, s = int(pix.stride), pix.samples
    out_b = bytearray(new_w * h * n)
    for y in range(h):
        for x in range(new_w):
            di = (y * new_w + x) * n
            si = y * stride + (x0 + x) * n
            out_b[di : di + n] = s[si : si + n]
    if n == 1:
        new_pix = fitz.Pixmap(fitz.csGRAY, new_w, h, bytes(out_b), 0)
    else:
        new_pix = fitz.Pixmap(fitz.csRGB, new_w, h, bytes(out_b), 0)
    if hasattr(pix, "close"):
        pix.close()
    return new_pix


def _column_is_all_pure_white(pix: Any, x: int) -> bool:
    """A column is pure white if every row in that x is 255 in each used colorant."""
    w, h, n, stride, s = int(pix.width), int(pix.height), int(pix.n), int(pix.stride), pix.samples
    if w < 1 or h < 1 or s is None or x < 0 or x >= w:
        return False
    if n == 1:
        return all(s[y * stride + x] == 255 for y in range(h))
    if n == 3:
        return all(
            s[y * stride + x * 3] == 255
            and s[y * stride + x * 3 + 1] == 255
            and s[y * stride + x * 3 + 2] == 255
            for y in range(h)
        )
    return False


def _first_column_not_all_white(pix: Any) -> int:
    """Leftmost column that is not all 255, or ``width`` if every column is white."""
    w = int(pix.width)
    for x in range(w):
        if not _column_is_all_pure_white(pix, x):
            return x
    return w


def _last_column_not_all_white(pix: Any) -> int:
    """Rightmost column that is not all 255, or ``-1`` if every column is white."""
    w = int(pix.width)
    for x in range(w - 1, -1, -1):
        if not _column_is_all_pure_white(pix, x):
            return x
    return -1


def _trim_leading_trailing_white_columns_pixmap(pix: Any) -> Any:
    """Remove leading and trailing columns that are entirely pure white (255 in each channel)."""
    w, h, n = int(pix.width), int(pix.height), int(pix.n)
    if w < 1 or h < 1 or n not in (1, 3):
        return pix
    left = _first_column_not_all_white(pix)
    right = _last_column_not_all_white(pix)
    if left >= w or right < 0 or left > right:
        return pix
    if left == 0 and right == w - 1:
        return pix
    new_w = right - left + 1
    stride, s = int(pix.stride), pix.samples
    out_b = bytearray(new_w * h * n)
    for y in range(h):
        for x in range(new_w):
            di = (y * new_w + x) * n
            si = y * stride + (left + x) * n
            out_b[di : di + n] = s[si : si + n]
    if n == 1:
        new_pix = fitz.Pixmap(fitz.csGRAY, new_w, h, bytes(out_b), 0)
    else:
        new_pix = fitz.Pixmap(fitz.csRGB, new_w, h, bytes(out_b), 0)
    if hasattr(pix, "close"):
        pix.close()
    return new_pix


def _expand_stem_render_clip(clip: Any, page_rect: Any) -> Any:
    """Inset stem/figure clip with margin; clamped to the page (PyMuPDF Rect)."""
    if clip is None or clip.is_empty:
        return clip
    pv = _STEM_RENDER_PAD_TOP_BOTTOM_PT
    ph = _STEM_RENDER_PAD_SIDES_PT
    c = fitz.Rect(clip)
    c.y0 = max(float(page_rect.y0), float(c.y0) - pv)
    c.y1 = min(float(page_rect.y1), float(c.y1) + pv)
    c.x0 = max(float(page_rect.x0), float(c.x0) - ph)
    c.x1 = min(float(page_rect.x1), float(c.x1) + ph)
    return c if not c.is_empty else clip


def _shrink_clip_top_by_render_px(clip: Any, page_rect: Any, top_trim_px: int, dpi: int) -> Any:
    """Move the clip top edge down by ``top_trim_px`` in pixmap pixels at ``dpi`` (trim from the top)."""
    if clip is None or clip.is_empty or top_trim_px <= 0 or dpi <= 0:
        return clip
    trim_pt = float(top_trim_px) * 72.0 / float(dpi)
    c = fitz.Rect(clip)
    c.y0 = max(float(page_rect.y0), float(c.y0) + trim_pt)
    if c.y0 >= float(c.y1) - 0.5:
        return clip
    return c if not c.is_empty else clip


def _shrink_clip_bottom_by_render_px(clip: Any, page_rect: Any, bottom_trim_px: int, dpi: int) -> Any:
    """Raise the clip bottom by ``bottom_trim_px`` in pixmap pixels at ``dpi`` (72 pt per inch)."""
    if clip is None or clip.is_empty or bottom_trim_px <= 0 or dpi <= 0:
        return clip
    trim_pt = float(bottom_trim_px) * 72.0 / float(dpi)
    c = fitz.Rect(clip)
    c.y1 = min(float(page_rect.y1), float(c.y1) - trim_pt)
    if c.y1 <= float(c.y0) + 0.5:
        return clip
    return c if not c.is_empty else clip


def _figure_clip_inside_stem(fitz_page: Any, stem: Any) -> Any | None:
    """PDF clip for diagram only (embedded raster bbox or merged vector bounds in stem)."""
    page_rect = fitz_page.rect
    picked = pick_embedded_image_in_stem(fitz_page, stem)
    if picked is not None:
        _xref, img_rect = picked
        clip = img_rect & page_rect
        if clip.is_empty:
            return None
        return figure_export_clip(clip, page_rect)
    vrect = compute_vector_figure_rect(fitz_page, stem)
    if vrect is None or vrect.is_empty:
        return None
    return vrect


def _clip_rect_for_task_page_render(
    *,
    crop_mode: TaskPageCropMode,
    fitz_page: Any,
    pl_page: Any,
    task_number: str,
    siblings: list[str],
    render_dpi: int,
) -> tuple[Any | None, str]:
    """Returns (fitz.Rect clip or None for full page, label for logging)."""
    if crop_mode == "full":
        return None, "full page"

    stem = compute_task_clip_rect(pl_page, task_number, siblings, render_dpi=render_dpi)
    if stem is None:
        return None, "full page (no stem)"

    stem_rect = clip_rect_to_fitz(stem) & fitz_page.rect
    if stem_rect.is_empty:
        return None, "full page (empty stem)"

    if crop_mode == "content":
        return stem_rect, "stem (task content)"

    clip = _figure_clip_inside_stem(fitz_page, stem)
    if clip is not None and not clip.is_empty:
        return clip & fitz_page.rect, "figure"

    clip2 = stem_rect
    if not clip2.is_empty:
        return clip2, "stem (figure crop unavailable)"
    return None, "full page"


class _ExtractTaskRef(BaseModel):
    """Minimal task row for image extraction (ignores fields we do not need)."""

    model_config = ConfigDict(extra="ignore")

    number: str
    arkusz_pdf_page: int | None = None


class _ExtractTaskSet(BaseModel):
    """Subset of task JSON sufficient for PDF image extraction."""

    model_config = ConfigDict(extra="ignore")

    year: int
    level: str = "PR"
    pdf_urls: dict[str, str] = Field(default_factory=dict)
    tasks: list[_ExtractTaskRef]


@dataclass(frozen=True, slots=True)
class ArkuszImageSource:
    year: int
    level: str
    pdf_urls: dict[str, str]
    tasks: list[_ExtractTaskRef]

    @classmethod
    def from_json_path(cls, path: Path) -> ArkuszImageSource:
        raw = json.loads(path.read_text(encoding="utf-8"))
        parsed = _ExtractTaskSet.model_validate(raw)
        return cls(
            year=parsed.year,
            level=parsed.level,
            pdf_urls=parsed.pdf_urls,
            tasks=parsed.tasks,
        )


def _task_sort_key(task_nr: str) -> tuple[int, ...]:
    parts = [p for p in re.split(r"\D+", task_nr) if p != ""]
    if not parts:
        return (0,)
    return tuple(int(p) for p in parts)


def _build_page_to_task_numbers(source: ArkuszImageSource) -> dict[int, list[str]]:
    page_to_numbers: dict[int, list[str]] = defaultdict(list)
    for task in source.tasks:
        if task.arkusz_pdf_page is None:
            continue
        page_to_numbers[task.arkusz_pdf_page].append(task.number)
    return {page: sorted(set(numbers), key=_task_sort_key) for page, numbers in page_to_numbers.items()}


def _slug_for_page_tasks(task_numbers: list[str]) -> str:
    if len(task_numbers) == 1:
        return f"task{task_numbers[0]}"
    joined = "-".join(task_numbers)
    return f"tasks_{joined}"


def _open_pdf(pdf_url_or_path: str, console: Console) -> tuple[Any, Path | None]:
    """Returns (fitz.Document, temp_path or None if local)."""
    if pdf_url_or_path.startswith("http://") or pdf_url_or_path.startswith("https://"):
        console.print(f"Downloading PDF...\n{pdf_url_or_path}")
        with httpx.Client(follow_redirects=True, timeout=120.0) as client:
            response = client.get(pdf_url_or_path)
            response.raise_for_status()
        # Open from bytes so Windows does not keep a temp file locked after doc.close().
        doc = fitz.open(stream=response.content, filetype="pdf")
        return doc, None

    path = Path(pdf_url_or_path)
    if not path.is_file():
        raise FileNotFoundError(f"PDF not found: {path}")
    return fitz.open(path), None


def extract_arkusz_embedded_images(
    source: ArkuszImageSource,
    out_dir: Path,
    *,
    pdf_path: Path | str | None = None,
    force: bool = False,
    export_embedded_rasters: bool = False,
    render_task_pages: bool = False,
    render_task_figures: bool = False,
    render_dpi: int = 160,
    task_page_crop: TaskPageCropMode = "content",
    render_task_page_top_trim_px: int = _DEFAULT_TASK_PAGE_TOP_TRIM_PX,
    render_task_page_bottom_trim_px: int = _DEFAULT_TASK_PAGE_BOTTOM_TRIM_PX,
) -> list[Path]:
    """Write images to ``out_dir``; returns list of written paths.

    **Embedded rasters** (``export_embedded_rasters=True``) use ``get_images`` and write
    files like ``{year}_page1_img00.png`` or ``{year}_tasks_1-2-3_img00.png``. By default
    this is **off** so the folder stays limited to per-task outputs below.

    CKE PDFs are often mostly vector; for stem PNGs use ``render_task_pages=True`` to
    write ``{year}_task{n}_pageXXX.png`` (includes diagrams as vectors in the crop).

    ``task_page_crop`` controls clipping for those renders:

    - ``content`` (default): task stem (heading through figures / options), excluding
      the ruled handwriting grid when detectable.
    - ``figure``: diagram region only (same heuristics as ``render_task_figures``);
      falls back to stem when no diagram box is found.
    - ``full``: entire PDF page.

    With clipped task-page renders, ``render_task_page_top_trim_px`` and
    ``render_task_page_bottom_trim_px`` (default 15 each) move the top edge down
    and bottom edge up by that many **pixels** in the output (at ``render_dpi``).

    After ``get_pixmap``, each task PNG is rebuilt so the **edge** white bands (all
    rows 255) match ``_POST_RENDER_TARGET_WHITE_EDGE_ROWS`` (30) at the top and
    bottom, trimming excess or padding with white as needed, then
    ``_POST_RENDER_TRIM_LEFT_PX`` / ``_POST_RENDER_TRIM_RIGHT_PX`` (70 each by default) are
    removed from the left and right, then any remaining **leading and trailing
    all-white columns** are stripped (scanned from the left and from the right).

    Use ``render_task_figures=True`` to write ``{year}_task<n>_figure.png`` (or
    the embedded image extension) containing only the diagram: embedded rasters
    are copied when present; otherwise vector path bounds inside the stem are
    merged and rasterized.
    """
    year = source.year
    pdf_ref = str(pdf_path) if pdf_path is not None else source.pdf_urls.get("arkusz", "")
    if not pdf_ref:
        raise ValueError("No arkusz PDF URL/path: set pdf_urls.arkusz or pass pdf_path.")

    out_dir.mkdir(parents=True, exist_ok=True)
    page_to_tasks = _build_page_to_task_numbers(source)
    if not export_embedded_rasters and not render_task_pages and not render_task_figures:
        raise ValueError(
            "Nothing to export: set export_embedded_rasters=True, render_task_pages=True, "
            "and/or render_task_figures=True."
        )

    doc, tmp_pdf = _open_pdf(pdf_ref, console)
    written: list[Path] = []
    manifest_rows: list[dict[str, object]] = []
    page_renders: list[dict[str, object]] = []
    figure_renders: list[dict[str, object]] = []

    try:
        if export_embedded_rasters:
            for page_idx in range(doc.page_count):
                page_num = page_idx + 1  # match arkusz_pdf_page (1-based)
                page = doc[page_idx]
                image_list = page.get_images(full=True)
                task_numbers = page_to_tasks.get(page_num, [])
                slug = _slug_for_page_tasks(task_numbers) if task_numbers else f"page{page_num}"

                seen_xref: set[int] = set()
                img_seq = 0
                for info in image_list:
                    xref = int(info[0])
                    if xref in seen_xref:
                        continue
                    seen_xref.add(xref)

                    data = doc.extract_image(xref)
                    ext = str(data.get("ext", "png"))
                    image_bytes: bytes = data["image"]
                    base = f"{year}_{slug}_img{img_seq:02d}.{ext}"
                    dest = out_dir / base
                    row: dict[str, object] = {
                        "file": base,
                        "arkusz_pdf_page": page_num,
                        "task_numbers": task_numbers,
                        "xref": xref,
                        "width": data.get("width"),
                        "height": data.get("height"),
                    }
                    if dest.exists() and not force:
                        console.print(f"[dim]skip (exists): {dest.name}[/dim]")
                        manifest_rows.append(row)
                        img_seq += 1
                        continue
                    dest.write_bytes(image_bytes)
                    written.append(dest)
                    manifest_rows.append(row)
                    console.print(f"[green]wrote[/green] {dest.name}")
                    img_seq += 1
        else:
            console.print(
                "[dim]skip embedded rasters (pass --include-embedded-rasters to export "
                "…_imgNN.png and page logos)[/dim]"
            )

        if render_task_pages or render_task_figures:
            pdf_bytes = doc.tobytes()
            with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf_pb:
                if render_task_pages:
                    for task in source.tasks:
                        if task.arkusz_pdf_page is None:
                            continue
                        p = task.arkusz_pdf_page
                        if p < 1 or p > doc.page_count:
                            console.print(f"[yellow]skip render: page {p} out of range for task {task.number}[/yellow]")
                            continue
                        base = f"{year}_task{task.number}_page{p:03d}.png"
                        dest = out_dir / base
                        row = {
                            "file": base,
                            "kind": "rendered_page",
                            "arkusz_pdf_page": p,
                            "task_numbers": [task.number],
                            "task_page_crop": task_page_crop,
                        }
                        if dest.exists() and not force:
                            console.print(f"[dim]skip render (exists): {dest.name}[/dim]")
                            page_renders.append(row)
                            continue
                        fitz_page = doc[p - 1]
                        pl_page = pdf_pb.pages[p - 1]
                        siblings = page_to_tasks.get(p, [task.number])
                        clip_rect, crop_label = _clip_rect_for_task_page_render(
                            crop_mode=task_page_crop,
                            fitz_page=fitz_page,
                            pl_page=pl_page,
                            task_number=task.number,
                            siblings=siblings,
                            render_dpi=render_dpi,
                        )
                        if clip_rect is not None and not clip_rect.is_empty and task_page_crop != "full":
                            clip_rect = _expand_stem_render_clip(clip_rect, fitz_page.rect)
                            clip_rect = _shrink_clip_top_by_render_px(
                                clip_rect,
                                fitz_page.rect,
                                render_task_page_top_trim_px,
                                render_dpi,
                            )
                            clip_rect = _shrink_clip_bottom_by_render_px(
                                clip_rect,
                                fitz_page.rect,
                                render_task_page_bottom_trim_px,
                                render_dpi,
                            )
                        if crop_label.startswith("stem (figure") and task_page_crop == "figure":
                            console.print(f"[yellow]task {task.number}: figure crop unavailable; using stem[/yellow]")
                        try:
                            pix = fitz_page.get_pixmap(
                                dpi=render_dpi,
                                alpha=False,
                                clip=clip_rect,
                            )
                        except Exception as exc:
                            console.print(f"[yellow]clip render failed ({exc}); full page[/yellow]")
                            pix = fitz_page.get_pixmap(dpi=render_dpi, alpha=False)
                        pix = _normalize_top_bottom_white_row_margins_pixmap(
                            pix, target_white_rows=_POST_RENDER_TARGET_WHITE_EDGE_ROWS
                        )
                        pix = _trim_pixmap_left_right_columns(
                            pix, _POST_RENDER_TRIM_LEFT_PX, _POST_RENDER_TRIM_RIGHT_PX
                        )
                        pix = _trim_leading_trailing_white_columns_pixmap(pix)
                        pix.save(str(dest))
                        written.append(dest)
                        page_renders.append(
                            {
                                **row,
                                "crop_applied": crop_label,
                                "width": pix.width,
                                "height": pix.height,
                                "clip_pdf": (
                                    [clip_rect.x0, clip_rect.y0, clip_rect.x1, clip_rect.y1]
                                    if clip_rect is not None
                                    else None
                                ),
                            }
                        )
                        console.print(f"[green]rendered ({crop_label})[/green] {dest.name}")

                if render_task_figures:
                    for task in source.tasks:
                        if task.arkusz_pdf_page is None:
                            continue
                        p = task.arkusz_pdf_page
                        if p < 1 or p > doc.page_count:
                            continue
                        pl_page = pdf_pb.pages[p - 1]
                        siblings = page_to_tasks.get(p, [task.number])
                        stem = compute_task_clip_rect(pl_page, task.number, siblings, render_dpi=render_dpi)
                        if stem is None:
                            console.print(f"[dim]skip figure: no stem box for task {task.number}[/dim]")
                            continue
                        fitz_page = doc[p - 1]
                        base_stem = f"{year}_task{task.number}_figure"
                        picked = pick_embedded_image_in_stem(fitz_page, stem)
                        row_f: dict[str, object] = {
                            "arkusz_pdf_page": p,
                            "task_numbers": [task.number],
                        }
                        if picked is not None:
                            xref, _img_rect = picked
                            try:
                                data = doc.extract_image(xref)
                            except Exception as exc:
                                console.print(f"[yellow]figure xref {xref} task {task.number}: {exc}[/yellow]")
                                continue
                            ext = str(data.get("ext", "png"))
                            dest = out_dir / f"{base_stem}.{ext}"
                            fname = dest.name
                            row_f["file"] = fname
                            row_f["kind"] = "embedded_raster"
                            row_f["xref"] = xref
                            if dest.exists() and not force:
                                console.print(f"[dim]skip figure (exists): {fname}[/dim]")
                                figure_renders.append(row_f)
                                continue
                            dest.write_bytes(data["image"])
                            written.append(dest)
                            row_f["width"] = data.get("width")
                            row_f["height"] = data.get("height")
                            figure_renders.append(row_f)
                            console.print(f"[green]figure (embedded)[/green] {fname}")
                            continue

                        vrect = compute_vector_figure_rect(fitz_page, stem)
                        if vrect is None or vrect.is_empty:
                            console.print(f"[dim]skip figure: no diagram region for task {task.number}[/dim]")
                            continue
                        dest = out_dir / f"{base_stem}.png"
                        fname = dest.name
                        row_f["file"] = fname
                        row_f["kind"] = "vector_render"
                        row_f["clip_pdf"] = [vrect.x0, vrect.y0, vrect.x1, vrect.y1]
                        if dest.exists() and not force:
                            console.print(f"[dim]skip figure (exists): {fname}[/dim]")
                            figure_renders.append(row_f)
                            continue
                        try:
                            pix = fitz_page.get_pixmap(
                                dpi=render_dpi,
                                alpha=False,
                                clip=vrect,
                            )
                        except Exception as exc:
                            console.print(f"[yellow]figure render task {task.number}: {exc}[/yellow]")
                            continue
                        pix = _trim_pixmap_left_right_columns(
                            pix, _POST_RENDER_TRIM_LEFT_PX, _POST_RENDER_TRIM_RIGHT_PX
                        )
                        pix = _trim_leading_trailing_white_columns_pixmap(pix)
                        pix.save(str(dest))
                        written.append(dest)
                        row_f["width"] = pix.width
                        row_f["height"] = pix.height
                        figure_renders.append(row_f)
                        console.print(f"[green]figure (vector)[/green] {fname}")
    finally:
        doc.close()
        if tmp_pdf is not None:
            tmp_pdf.unlink(missing_ok=True)

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "year": year,
                "images": manifest_rows,
                "rendered_pages": page_renders,
                "rendered_figures": figure_renders,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    console.print(f"[green]manifest[/green] {manifest_path}")
    if export_embedded_rasters and not render_task_pages and not render_task_figures and len(manifest_rows) < 5:
        console.print(
            "[yellow]Few embedded rasters in this PDF. For stem PNGs per task "
            "(vectors and diagrams), re-run with --render-task-pages.[/yellow]"
        )
    return written
