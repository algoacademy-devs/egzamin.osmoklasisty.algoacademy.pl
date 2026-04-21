"""Rasterize „Przykład N.” blocks from CKE sprawozdanie PDFs.

Output (under ``…/sprawozdanie/`` by default) uses two sibling folders:

- **``solution/``** — crops for the **solution** material (typically framed work below
  „Przykład N.” / „Przykładem N.”). **Every** vertical part of a block is written here
  (``_01``, ``_02``, … when the key continues across pages). PNG + JSON; JSON ``text`` / ``lines``
  are the **full** ``pdfplumber`` extract for that crop (no assessment filter).

- **``assessment/``** — crops whose **filtered** text is examiner-style **commentary**
  (references to przykłady in prose, etc.). The **first** part of a **multi-page** block is only
  the solution page, so it is **not** duplicated here; parts with no text after filtering are
  skipped. With ``--force``, files for skipped assessment parts are removed.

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
_TOP_MARGIN_PT = 10.0
_BOTTOM_GAP_PT = 8.0
_FOOTER_FRAC = 0.72
_CONTINUATION_TOP_FALLBACK_PT = 56.0
_SOLUTION_DIR = "solution"
_ASSESSMENT_DIR = "assessment"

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


def _continuation_y0(page: Any) -> float:
    """Top crop on continuation pages (no „Przykład” line): below banner, above footer."""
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


# Narrative references to examples (assessment commentary), not the solution block title alone.
_REF_PRZYKLAD_IN_PROSE = re.compile(
    r"\(\s*[Pp]rzykład(?:em)?\s*\d+"
    r"|\b[Pp]rzykładem\s+\d+\.\s*\S"
    r"|\b[Pp]rzykład\s+\d+\s*,\s*\d+"
    r"|\b[Pp]rzykład\s+\d+\s*,\s*[Pp]rzykład"
)
_STANDALONE_SECTION_TITLE = re.compile(r"^Przykładem?\s*\d+\s*\.$", re.UNICODE | re.IGNORECASE)
_STANDALONE_SPRAWOZDANIE = re.compile(r"^Sprawozdanie za rok 20\d{2}\s*$", re.IGNORECASE)
_STANDALONE_EGZAMIN = re.compile(r"^Egzamin maturalny\s*[–-]\s*matematyka\s*$", re.IGNORECASE)


def _filter_assessment_comment_text(raw: str) -> tuple[str, list[str]]:
    """Keep assessment lines that discuss przykłady; drop lone headers and page banners."""
    raw = (raw or "").strip()
    if not raw:
        return "", []
    has_prose_ref = _REF_PRZYKLAD_IN_PROSE.search(raw) is not None
    out: list[str] = []
    for ln in raw.splitlines():
        s = ln.strip()
        if not s:
            continue
        if _STANDALONE_SECTION_TITLE.match(s):
            continue
        if not has_prose_ref:
            if _STANDALONE_SPRAWOZDANIE.match(s) or _STANDALONE_EGZAMIN.match(s):
                continue
        out.append(s)
    text = "\n".join(out).strip()
    if not text:
        return "", []
    lines_out = text.splitlines()
    return text, lines_out


def _emit_assessment_comment_clip(*, part_idx: int, parts_total: int, filtered_text: str) -> bool:
    """True only for commentary strips: drop empty tails and the first page of multi-page solutions."""
    if not (filtered_text or "").strip():
        return False
    if parts_total > 1 and part_idx == 1:
        return False
    return True


def _full_clip_text_lines(raw: str) -> tuple[str, list[str]]:
    """Unfiltered extract for ``solution/`` JSON sidecars."""
    raw = raw or ""
    text = raw.strip()
    lines = raw.splitlines()
    return text, lines


def _write_clip_png_json(
    *,
    doc: fitz.Document,
    page_w: float,
    p_idx: int,
    y0: float,
    y1: float,
    dpi: int,
    dest_png: Path,
    dest_json: Path,
    png_rel: str,
    json_rel: str,
    force: bool,
    written: list[Path],
    manifest_rows: list[dict[str, object]],
    row: dict[str, object],
    sidecar: dict[str, object],
    pixmap: fitz.Pixmap | None = None,
) -> fitz.Pixmap | None:
    """Write one clip’s PNG+JSON. Reuse ``pixmap`` when saving the same raster to a second path."""
    png_exists = dest_png.exists()
    json_exists = dest_json.exists()
    if png_exists and json_exists and not force:
        console.print(f"[dim]skip (exists): {png_rel} + {json_rel}[/dim]")
        manifest_rows.append(row)
        return None

    need_png = force or not png_exists
    need_json = force or not json_exists
    pix_out: fitz.Pixmap | None = None

    if need_png:
        fitz_page = doc[p_idx]
        clip = fitz.Rect(0.0, y0, page_w, y1) & fitz_page.rect
        pix = pixmap if pixmap is not None else fitz_page.get_pixmap(dpi=dpi, alpha=False, clip=clip)
        pix.save(str(dest_png))
        written.append(dest_png)
        row["width"] = pix.width
        row["height"] = pix.height
        pix_out = pix
        console.print(f"[green]wrote[/green] {png_rel}")

    if need_json:
        dest_json.write_text(
            json.dumps(sidecar, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        written.append(dest_json)
        console.print(f"[green]wrote[/green] {json_rel}")

    manifest_rows.append(row)
    return pix_out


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
    y0_first = max(0.0, hit.top - _TOP_MARGIN_PT)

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
            cy0 = _continuation_y0(pg)
            cy1 = min(hp, _footer_top(pg))
            if cy1 > cy0 + 24.0:
                clips.append((p, cy0, cy1))
        return clips

    p_last = next_hit.page_idx
    for p in range(p0 + 1, p_last):
        pg = pl_pages[p]
        hp = float(pg.height)
        cy0 = _continuation_y0(pg)
        cy1 = min(hp, _footer_top(pg))
        if cy1 > cy0 + 24.0:
            clips.append((p, cy0, cy1))

    pg = pl_pages[p_last]
    hp = float(pg.height)
    cy0 = _continuation_y0(pg)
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
    """Write ``solution/`` and ``assessment/`` PNG+JSON; ``manifest.json`` lists both."""
    pdf_ref = str(pdf_path) if pdf_path is not None else source.sprawozdanie_url
    out_dir.mkdir(parents=True, exist_ok=True)
    solution_dir = out_dir / _SOLUTION_DIR
    assessment_dir = out_dir / _ASSESSMENT_DIR
    solution_dir.mkdir(parents=True, exist_ok=True)
    assessment_dir.mkdir(parents=True, exist_ok=True)

    doc, tmp = _open_pdf(pdf_ref)
    written: list[Path] = []
    solution_rows: list[dict[str, object]] = []
    assessment_rows: list[dict[str, object]] = []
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
                    text_solution, lines_solution = _full_clip_text_lines(text_raw)
                    text_assessment, lines_assessment = _filter_assessment_comment_text(text_raw)

                    sol_png_rel = f"{_SOLUTION_DIR}/{fname}"
                    sol_json_rel = f"{_SOLUTION_DIR}/{jname}"
                    sol_png = solution_dir / fname
                    sol_json = solution_dir / jname

                    row_sol: dict[str, object] = {
                        "file": sol_png_rel,
                        "json": sol_json_rel,
                        "year": source.year,
                        "level": source.level,
                        "task_inferred": task_raw,
                        "attempt": hit.attempt,
                        "part": part_idx,
                        "parts_total": parts_total,
                        "pdf_page": p_idx + 1,
                        "clip_pdf": clip_pdf,
                    }
                    sidecar_sol: dict[str, object] = {
                        "png": sol_png_rel,
                        "json": sol_json_rel,
                        "year": source.year,
                        "level": source.level,
                        "task_inferred": task_raw,
                        "attempt": hit.attempt,
                        "part": part_idx,
                        "parts_total": parts_total,
                        "pdf_page": p_idx + 1,
                        "clip_pdf": clip_pdf,
                        "text": text_solution,
                        "lines": lines_solution,
                    }
                    shared_pix = _write_clip_png_json(
                        doc=doc,
                        page_w=page_w,
                        p_idx=p_idx,
                        y0=y0,
                        y1=y1,
                        dpi=dpi,
                        dest_png=sol_png,
                        dest_json=sol_json,
                        png_rel=sol_png_rel,
                        json_rel=sol_json_rel,
                        force=force,
                        written=written,
                        manifest_rows=solution_rows,
                        row=row_sol,
                        sidecar=sidecar_sol,
                        pixmap=None,
                    )

                    asm_png_rel = f"{_ASSESSMENT_DIR}/{fname}"
                    asm_json_rel = f"{_ASSESSMENT_DIR}/{jname}"
                    asm_png = assessment_dir / fname
                    asm_json = assessment_dir / jname

                    if not _emit_assessment_comment_clip(
                        part_idx=part_idx,
                        parts_total=parts_total,
                        filtered_text=text_assessment,
                    ):
                        if force:
                            asm_json.unlink(missing_ok=True)
                            asm_png.unlink(missing_ok=True)
                        continue

                    row_asm: dict[str, object] = {
                        "file": asm_png_rel,
                        "json": asm_json_rel,
                        "year": source.year,
                        "level": source.level,
                        "task_inferred": task_raw,
                        "attempt": hit.attempt,
                        "part": part_idx,
                        "parts_total": parts_total,
                        "pdf_page": p_idx + 1,
                        "clip_pdf": clip_pdf,
                    }
                    sidecar_asm: dict[str, object] = {
                        "png": asm_png_rel,
                        "json": asm_json_rel,
                        "year": source.year,
                        "level": source.level,
                        "task_inferred": task_raw,
                        "attempt": hit.attempt,
                        "part": part_idx,
                        "parts_total": parts_total,
                        "pdf_page": p_idx + 1,
                        "clip_pdf": clip_pdf,
                        "text": text_assessment,
                        "lines": lines_assessment,
                    }
                    _write_clip_png_json(
                        doc=doc,
                        page_w=page_w,
                        p_idx=p_idx,
                        y0=y0,
                        y1=y1,
                        dpi=dpi,
                        dest_png=asm_png,
                        dest_json=asm_json,
                        png_rel=asm_png_rel,
                        json_rel=asm_json_rel,
                        force=force,
                        written=written,
                        manifest_rows=assessment_rows,
                        row=row_asm,
                        sidecar=sidecar_asm,
                        pixmap=shared_pix,
                    )

    finally:
        doc.close()
        if tmp is not None:
            tmp.unlink(missing_ok=True)

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "year": source.year,
                "level": source.level,
                "solutions": solution_rows,
                "assessments": assessment_rows,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    console.print(f"[green]manifest[/green] {manifest_path}")
    return written
