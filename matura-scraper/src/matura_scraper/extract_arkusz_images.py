"""Extract embedded raster images from a CKE arkusz PDF into one folder.

Filenames include the exam year and task number(s), derived from ``arkusz_pdf_page``
in the task JSON (1-based page index in the arkusz PDF).
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import fitz
import httpx
import io

import pdfplumber
from pydantic import BaseModel, ConfigDict, Field
from rich.console import Console

from matura_scraper.task_region_crop import clip_rect_to_fitz, compute_task_clip_rect

console = Console()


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
    return {
        page: sorted(set(numbers), key=_task_sort_key)
        for page, numbers in page_to_numbers.items()
    }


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
    render_task_pages: bool = False,
    render_dpi: int = 160,
    crop_task_stems: bool = True,
) -> list[Path]:
    """Write embedded images to ``out_dir``; returns list of written paths.

    CKE arkusz PDFs are often mostly vector art; ``get_images`` may find few or no
    rasters. Use ``render_task_pages=True`` to rasterize each task's
    ``arkusz_pdf_page`` as a PNG (includes diagrams drawn as vectors).

    When ``crop_task_stems`` is True (default), rendered pages are clipped to the
    task stem (heading through figures / MC options), excluding the ruled
    handwriting grid when the PDF exposes it as vector lines.
    """
    year = source.year
    pdf_ref = str(pdf_path) if pdf_path is not None else source.pdf_urls.get("arkusz", "")
    if not pdf_ref:
        raise ValueError("No arkusz PDF URL/path: set pdf_urls.arkusz or pass pdf_path.")

    out_dir.mkdir(parents=True, exist_ok=True)
    page_to_tasks = _build_page_to_task_numbers(source)

    doc, tmp_pdf = _open_pdf(pdf_ref, console)
    written: list[Path] = []
    manifest_rows: list[dict[str, object]] = []
    page_renders: list[dict[str, object]] = []

    try:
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
                row = {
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

        if render_task_pages:
            pdf_bytes = doc.tobytes()
            with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf_pb:
                for task in source.tasks:
                    if task.arkusz_pdf_page is None:
                        continue
                    p = task.arkusz_pdf_page
                    if p < 1 or p > doc.page_count:
                        console.print(
                            f"[yellow]skip render: page {p} out of range for task {task.number}[/yellow]"
                        )
                        continue
                    base = f"{year}_task{task.number}_page{p:03d}.png"
                    dest = out_dir / base
                    row: dict[str, object] = {
                        "file": base,
                        "kind": "rendered_page",
                        "arkusz_pdf_page": p,
                        "task_numbers": [task.number],
                        "cropped": crop_task_stems,
                    }
                    if dest.exists() and not force:
                        console.print(f"[dim]skip render (exists): {dest.name}[/dim]")
                        page_renders.append(row)
                        continue
                    fitz_page = doc[p - 1]
                    clip_rect = None
                    if crop_task_stems:
                        pl_page = pdf_pb.pages[p - 1]
                        siblings = page_to_tasks.get(p, [task.number])
                        clip = compute_task_clip_rect(pl_page, task.number, siblings)
                        if clip is not None:
                            clip_rect = clip_rect_to_fitz(clip)
                            clip_rect = clip_rect & fitz_page.rect
                            if clip_rect.is_empty:
                                clip_rect = None
                    try:
                        pix = fitz_page.get_pixmap(
                            dpi=render_dpi,
                            alpha=False,
                            clip=clip_rect,
                        )
                    except Exception as exc:
                        console.print(f"[yellow]clip render failed ({exc}); full page[/yellow]")
                        pix = fitz_page.get_pixmap(dpi=render_dpi, alpha=False)
                    pix.save(str(dest))
                    written.append(dest)
                    page_renders.append(
                        {
                            **row,
                            "width": pix.width,
                            "height": pix.height,
                            "clip_pdf": (
                                [clip_rect.x0, clip_rect.y0, clip_rect.x1, clip_rect.y1]
                                if clip_rect is not None
                                else None
                            ),
                        }
                    )
                    label = "rendered (stem crop)" if clip_rect is not None else "rendered (full page)"
                    console.print(f"[green]{label}[/green] {dest.name}")
    finally:
        doc.close()
        if tmp_pdf is not None:
            tmp_pdf.unlink(missing_ok=True)

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {"year": year, "images": manifest_rows, "rendered_pages": page_renders},
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    console.print(f"[green]manifest[/green] {manifest_path}")
    if not render_task_pages and len(manifest_rows) < 5:
        console.print(
            "[yellow]Few embedded rasters in this PDF. For full-page PNGs per task "
            "(vectors and diagrams), re-run with --render-task-pages.[/yellow]"
        )
    return written
