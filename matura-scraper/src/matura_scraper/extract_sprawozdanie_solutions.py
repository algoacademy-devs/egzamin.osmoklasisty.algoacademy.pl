"""Rasterize **handwritten** „Przykład N.” solution crops from CKE sprawozdanie PDFs.

Writes **PNG only** under ``…/sprawozdanie/solution/`` (no JSON sidecars, no ``assessment/``).

Rules (heuristic, text-assisted):

- **Anchor** each block at the printed line „Przykład N.” / „Przykładem N.” (pdfplumber search).
- **First page crop** starts **just below** that line (the framed grid with handwriting is under
  the printed label, not including the label in the PNG).
- **Continuation pages** start **below** the top-of-page printed band (e.g. „Egzamin maturalny…”,
  „Sprawozdanie…”) so the PNG top is not dominated by typeset headers—only the framed / grid
  handwriting band (text in that strip may still be empty if the scan is vector-only).
- **Omit** only **first-page** strips that are title/banners alone (no body). **Continuation**
  pages often show only „Egzamin maturalny…” / „Sprawozdanie…” above a handwritten frame—those
  are **always emitted** (even when pdfplumber also picks up typeset lines in the same band).

``{year}__{pp|pr}__{task}__{attempt}_{NN}`` — *task* is inferred from the nearest preceding
``Zadanie X.`` mention (heuristic).
"""

from __future__ import annotations

import io
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import fitz
import httpx
import pdfplumber
from pydantic import BaseModel, ConfigDict, Field
from rich.console import Console

console = Console()

_MAX_PRZYKLAD = 60
# ``Przykład N.`` or ``Przykładem N.`` (instrumental case section headers)
_PRZYKLAD_NUM_RE = re.compile(r"Przykład(?:em)?\s+(\d+)\s*\.")
_HEADER_BODY_GAP_PT = 3.0
_BOTTOM_GAP_PT = 8.0
_FOOTER_FRAC = 0.72
_CONTINUATION_TOP_FALLBACK_PT = 56.0
_CONTINUATION_UNDER_BANNER_GAP_PT = 8.0
_TOP_BANNER_FRAC = 0.14
_SOLUTION_DIR = "solution"

_CONTEXT_TASK_RE = re.compile(
    r"(?:^|[\s(])(?:Zadanie|W zadaniu|w zadaniu|Do zadania|do zadania|"
    r"Zadania|z zadania|zadaniu)\s+(\d+(?:\.\d+)?)\s*\.",
    re.IGNORECASE | re.MULTILINE,
)


class _TasksJson(BaseModel):
    model_config = ConfigDict(extra="ignore")

    year: int
    level: str = "PR"
    pdf_urls: dict[str, str] = Field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class SprawozdanieSource:
    year: int
    level: str
    sprawozdanie_url: str

    @classmethod
    def from_json_path(cls, path: Path) -> SprawozdanieSource:
        raw = json.loads(path.read_text(encoding="utf-8"))
        parsed = _TasksJson.model_validate(raw)
        url = parsed.pdf_urls.get("sprawozdanie", "")
        if not url:
            raise ValueError("tasks JSON has no pdf_urls.sprawozdanie")
        return cls(year=parsed.year, level=parsed.level, sprawozdanie_url=url)


def _open_pdf(url_or_path: str) -> tuple[fitz.Document, Path | None]:
    if url_or_path.startswith("http://") or url_or_path.startswith("https://"):
        console.print(f"Downloading sprawozdanie PDF...\n{url_or_path}")
        with httpx.Client(follow_redirects=True, timeout=120.0) as client:
            response = client.get(url_or_path)
            response.raise_for_status()
        doc = fitz.open(stream=response.content, filetype="pdf")
        return doc, None
    path = Path(url_or_path)
    if not path.is_file():
        raise FileNotFoundError(f"PDF not found: {path}")
    return fitz.open(path), None


def _sanitize_task_number(task: str) -> str:
    return task.replace(".", "_")


def _continuation_y0_fallback(page: Any) -> float:
    """Fallback top when no clear top banner box is found (no „Przykład” on this page)."""
    words = page.extract_words() or []
    foot = _footer_top(page)
    tops: list[float] = []
    for w in words:
        top = float(w.get("top", 0))
        if top < foot - 36.0 and top < float(page.height) * 0.38:
            tops.append(top)
    if not tops:
        return min(_CONTINUATION_TOP_FALLBACK_PT, float(page.height) * 0.09)
    return max(4.0, min(tops) - 6.0)


def _continuation_y0_below_top_printed_band(page: Any) -> float:
    """Start continuation solution crops below the highest top-of-page printed lines (not under handwriting)."""
    words = page.extract_words() or []
    h = float(page.height)
    strip = h * _TOP_BANNER_FRAC
    banner_words = [w for w in words if float(w.get("top", 0)) < strip]
    foot = _footer_top(page)
    fb = _continuation_y0_fallback(page)
    if not banner_words:
        return fb
    y_below = max(float(w.get("bottom", 0)) for w in banner_words) + _CONTINUATION_UNDER_BANNER_GAP_PT
    capped = min(y_below, foot - 24.0)
    return max(4.0, fb, capped)


def _footer_top(page: Any) -> float:
    hits = page.search("Strona") or []
    best = 0.0
    h = float(page.height)
    for hit in hits:
        t = float(hit.get("top", 0))
        if t > h * _FOOTER_FRAC:
            best = max(best, t)
    return best - _BOTTOM_GAP_PT if best > 0 else h - 36.0


def _extract_text_in_rect(page: Any, x0: float, y0: float, x1: float, y1: float) -> str:
    """Plain text inside the PDF rectangle (pdfplumber coordinates: origin top-left)."""
    if y1 <= y0 + 0.5:
        return ""
    try:
        cropped = page.crop((x0, y0, x1, y1))
        return (cropped.extract_text() or "").strip()
    except (ValueError, OSError, TypeError):
        return ""


# ``(?:em)?`` matches nominative „Przykład” or instrumental „Przykładem”; ``em?`` alone is wrong.
_STANDALONE_SECTION_TITLE = re.compile(r"^Przykład(?:em)?\s*\d+\s*\.$", re.UNICODE | re.IGNORECASE)
_STANDALONE_SPRAWOZDANIE = re.compile(r"^Sprawozdanie za rok 20\d{2}\s*$", re.IGNORECASE)
_STANDALONE_EGZAMIN = re.compile(r"^Egzamin maturalny\s*[–-]\s*matematyka\s*$", re.IGNORECASE)


def _lines_are_only_boilerplate(raw: str) -> bool:
    """Every non-empty line is a section title or page banner (typeset noise)."""
    lines = [ln.strip() for ln in (raw or "").splitlines() if ln.strip()]
    if not lines:
        return False
    for ln in lines:
        if _STANDALONE_SECTION_TITLE.match(ln):
            continue
        if _STANDALONE_SPRAWOZDANIE.match(ln):
            continue
        if _STANDALONE_EGZAMIN.match(ln):
            continue
        return False
    return True


def _omit_entire_clip(text_raw: str, part_idx: int) -> bool:
    """Drop strip only for **first** part when text is title/banners alone (never on continuation)."""
    if part_idx > 1:
        return False
    if not _lines_are_only_boilerplate(text_raw):
        return False
    return True


def _emit_solution_raster(*, part_idx: int, text_raw: str) -> bool:
    """Emit handwritten-solution PNG.

    Continuation parts (``part_idx > 1``) are **always** kept: they often have no „Przykład” line,
    only a page header plus a handwritten frame; pdfplumber may still see examiner prose in the
    same vertical band, which must not suppress the crop.

    First page: skip when the strip is title/banners alone (no body).
    """
    if part_idx > 1:
        return True
    if _lines_are_only_boilerplate(text_raw):
        return False
    return True


def _write_clip_png(
    *,
    doc: fitz.Document,
    page_w: float,
    p_idx: int,
    y0: float,
    y1: float,
    dpi: int,
    dest_png: Path,
    png_rel: str,
    force: bool,
    written: list[Path],
    manifest_rows: list[dict[str, object]],
    row: dict[str, object],
) -> None:
    """Write one solution PNG; append ``row`` (with ``width`` / ``height`` when rendered)."""
    png_exists = dest_png.exists()
    if png_exists and not force:
        console.print(f"[dim]skip (exists): {png_rel}[/dim]")
        manifest_rows.append(row)
        return

    fitz_page = doc[p_idx]
    clip = fitz.Rect(0.0, y0, page_w, y1) & fitz_page.rect
    pix = fitz_page.get_pixmap(dpi=dpi, alpha=False, clip=clip)
    pix.save(str(dest_png))
    written.append(dest_png)
    row["width"] = pix.width
    row["height"] = pix.height
    manifest_rows.append(row)
    console.print(f"[green]wrote[/green] {png_rel}")


def _context_text_before(pl_pages: list[Any], page_idx: int, cutoff_top: float) -> str:
    parts: list[str] = []
    for j in range(page_idx):
        parts.append(pl_pages[j].extract_text() or "")
    words = pl_pages[page_idx].extract_words() or []
    for w in sorted(words, key=lambda x: (float(x.get("top", 0)), float(x.get("x0", 0)))):
        if float(w.get("top", 0)) < cutoff_top - 1.0:
            parts.append(str(w.get("text", "")))
    return "\n".join(parts)


def _infer_task(text: str) -> str | None:
    hits = list(_CONTEXT_TASK_RE.finditer(text))
    if not hits:
        return None
    return hits[-1].group(1)


@dataclass(slots=True)
class _PrzykladHit:
    page_idx: int  # 0-based
    attempt: int
    top: float
    bottom: float


def _hit_for_przyklad_on_page(page: Any, attempt: int) -> dict[str, float] | None:
    """Prefer section header ``Przykład N.``; else ``Przykładem N.``."""
    for label in (f"Przykład {attempt}.", f"Przykładem {attempt}."):
        hits = page.search(label)
        if hits:
            return hits[0]
    return None


def _collect_przyklad_hits(pl_pages: list[Any]) -> list[_PrzykladHit]:
    found: list[_PrzykladHit] = []
    for page_idx, page in enumerate(pl_pages):
        text = page.extract_text() or ""
        candidates = {int(m.group(1)) for m in _PRZYKLAD_NUM_RE.finditer(text)}
        for attempt in sorted(n for n in candidates if 1 <= n <= _MAX_PRZYKLAD):
            hit = _hit_for_przyklad_on_page(page, attempt)
            if hit is None:
                continue
            found.append(
                _PrzykladHit(
                    page_idx=page_idx,
                    attempt=attempt,
                    top=float(hit["top"]),
                    bottom=float(hit["bottom"]),
                )
            )
    found.sort(key=lambda h: (h.page_idx, h.top))
    return found


def _segment_vertical_clips(
    hit: _PrzykladHit,
    next_hit: _PrzykladHit | None,
    pl_pages: list[Any],
) -> list[tuple[int, float, float]]:
    """Return ordered (page_idx, y0, y1) PDF-space clips for one Przykład block (may span pages)."""
    p0 = hit.page_idx
    page0 = pl_pages[p0]
    h0 = float(page0.height)
    y0_first = min(h0 - 28.0, max(0.0, hit.bottom + _HEADER_BODY_GAP_PT))

    if next_hit is not None and next_hit.page_idx == p0:
        y1 = min(h0, min(next_hit.top - _BOTTOM_GAP_PT, _footer_top(page0)))
        return [(p0, y0_first, max(y1, y0_first + 24.0))]

    clips: list[tuple[int, float, float]] = []
    y1_first = min(h0, _footer_top(page0))
    clips.append((p0, y0_first, max(y1_first, y0_first + 24.0)))

    if next_hit is None:
        for p in range(p0 + 1, len(pl_pages)):
            pg = pl_pages[p]
            hp = float(pg.height)
            cy0 = _continuation_y0_below_top_printed_band(pg)
            cy1 = min(hp, _footer_top(pg))
            if cy1 > cy0 + 24.0:
                clips.append((p, cy0, cy1))
        return clips

    p_last = next_hit.page_idx
    for p in range(p0 + 1, p_last):
        pg = pl_pages[p]
        hp = float(pg.height)
        cy0 = _continuation_y0_below_top_printed_band(pg)
        cy1 = min(hp, _footer_top(pg))
        if cy1 > cy0 + 24.0:
            clips.append((p, cy0, cy1))

    pg = pl_pages[p_last]
    hp = float(pg.height)
    cy0 = _continuation_y0_below_top_printed_band(pg)
    cy1 = min(hp, min(next_hit.top - _BOTTOM_GAP_PT, _footer_top(pg)))
    if cy1 > cy0 + 24.0:
        clips.append((p_last, cy0, cy1))
    return clips


def extract_sprawozdanie_solution_images(
    source: SprawozdanieSource,
    out_dir: Path,
    *,
    pdf_path: Path | str | None = None,
    force: bool = False,
    dpi: int = 160,
) -> list[Path]:
    """Write ``solution/*.png`` only; ``manifest.json`` lists ``solutions`` rows (``file`` only)."""
    pdf_ref = str(pdf_path) if pdf_path is not None else source.sprawozdanie_url
    out_dir.mkdir(parents=True, exist_ok=True)
    solution_dir = out_dir / _SOLUTION_DIR
    solution_dir.mkdir(parents=True, exist_ok=True)

    doc, tmp = _open_pdf(pdf_ref)
    written: list[Path] = []
    solution_rows: list[dict[str, object]] = []
    last_task = "0"

    try:
        pdf_bytes = doc.tobytes()
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf_pb:
            pl_pages = list(pdf_pb.pages)
            hits = _collect_przyklad_hits(pl_pages)
            for i, hit in enumerate(hits):
                next_hit = hits[i + 1] if i + 1 < len(hits) else None
                segment_clips = _segment_vertical_clips(hit, next_hit, pl_pages)

                ctx = _context_text_before(pl_pages, hit.page_idx, hit.top)
                inferred = _infer_task(ctx)
                if inferred is not None:
                    last_task = inferred
                task_raw = last_task
                task_safe = _sanitize_task_number(task_raw)
                level_lc = source.level.strip().lower()

                parts_total = len(segment_clips)
                for part_idx, (p_idx, y0, y1) in enumerate(segment_clips, start=1):
                    page = pl_pages[p_idx]
                    page_w = float(page.width)
                    fname = (
                        f"{source.year}__{level_lc}__{task_safe}__{hit.attempt}_{part_idx:02d}.png"
                    )
                    jname = f"{source.year}__{level_lc}__{task_safe}__{hit.attempt}_{part_idx:02d}.json"
                    clip_pdf = [0.0, y0, page_w, y1]
                    text_raw = _extract_text_in_rect(page, 0.0, y0, page_w, y1)
                    sol_png_rel = f"{_SOLUTION_DIR}/{fname}"
                    sol_png = solution_dir / fname
                    sol_json = solution_dir / jname

                    if _omit_entire_clip(text_raw, part_idx):
                        sol_png.unlink(missing_ok=True)
                        sol_json.unlink(missing_ok=True)
                        continue

                    if not _emit_solution_raster(part_idx=part_idx, text_raw=text_raw):
                        sol_png.unlink(missing_ok=True)
                        sol_json.unlink(missing_ok=True)
                        continue

                    row_sol: dict[str, object] = {
                        "file": sol_png_rel,
                        "year": source.year,
                        "level": source.level,
                        "task_inferred": task_raw,
                        "attempt": hit.attempt,
                        "part": part_idx,
                        "parts_total": parts_total,
                        "pdf_page": p_idx + 1,
                        "clip_pdf": clip_pdf,
                    }
                    sol_json.unlink(missing_ok=True)
                    _write_clip_png(
                        doc=doc,
                        page_w=page_w,
                        p_idx=p_idx,
                        y0=y0,
                        y1=y1,
                        dpi=dpi,
                        dest_png=sol_png,
                        png_rel=sol_png_rel,
                        force=force,
                        written=written,
                        manifest_rows=solution_rows,
                        row=row_sol,
                    )

    finally:
        doc.close()
        if tmp is not None:
            tmp.unlink(missing_ok=True)

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {"year": source.year, "level": source.level, "solutions": solution_rows},
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    console.print(f"[green]manifest[/green] {manifest_path}")
    return written
