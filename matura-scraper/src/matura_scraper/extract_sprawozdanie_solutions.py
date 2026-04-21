"""Rasterize **handwritten** „Przykład N.” solution crops from CKE sprawozdanie PDFs.

Writes **PNG only** under ``…/sprawozdanie/solution/`` (no JSON sidecars, no ``assessment/``).

Rules (heuristic, text-assisted):

- **Anchor** each block at the printed line „Przykład N.” / „Przykładem N.” (pdfplumber search).
- **Frame required**: a solution PNG is emitted **only** when pdfplumber finds a qualifying stroked
  **rectangle** (table border) overlapping the vertical band for that part; the raster is the **inside**
  of that rect (small inset). **If no such rectangle exists for that page part, nothing is written**
  (no full-page or loose-strip fallback).
- **Loose band** (below „Przykład” / continuation headers to footer or next example) is used only to
  **locate** which rectangle belongs to that part, not as the final crop by itself.
- **Continuation pages** use the same rule: loose vertical band locates the frame; **no vector
  rect → skip** that part.
- **Omit** only **first-page** parts (when a frame exists) whose extracted text is title/banners
  alone. Continuation parts with a frame still use the same boilerplate / emit rules on the **frame**
  interior text.

``{year}__{pp|pr}__{task}__{attempt}_{NN}`` — *task* is inferred from the nearest preceding
``Zadanie X.`` mention (heuristic). For one PDF covering PP and PR, the CLI splits when ``pp_{year}.json`` and ``pr_{year}.json`` are
siblings: **section** follows printed PP/PR headings (several CKE phrasings, e.g. **„Na poziomie …”**,
**„Analiza wyników matury z matematyki na poziomie …”**, **„Analiza jakościowa zadań – poziom …”**);
if a ``Przykład`` has no such line above it, ``pp_*.json`` **task_count** is used as fallback.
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
# Vector table frame around handwritten solutions (pdfplumber ``rects``): crop to interior only.
_FRAME_MIN_WIDTH_FRAC = 0.26
_FRAME_MIN_HEIGHT_PT = 48.0
_FRAME_MAX_HEIGHT_FRAC = 0.94
_FRAME_INSET_PT = 2.5

_CONTEXT_TASK_RE = re.compile(
    r"(?:^|[\s(])(?:Zadanie|W zadaniu|w zadaniu|Do zadania|do zadania|"
    r"Zadania|z zadania|zadaniu)\s+(\d+(?:\.\d+)?)\s*\.",
    re.IGNORECASE | re.MULTILINE,
)
# CKE sprawozdanie: PP/PR section titles differ by year; any match below anchors level for following „Przykład” blocks.
_RE_SECTION_PP = re.compile(r"Na\s+poziomie\s+podstawowym", re.IGNORECASE)
_RE_SECTION_PR = re.compile(r"Na\s+poziomie\s+rozszerzonym", re.IGNORECASE)
# ~2020: banner „ANALIZA JAKOŚCIOWA ZADAŃ” plus subtitle, e.g. „Analiza wyników matury z matematyki na poziomie podstawowym”.
_RE_ANALIZA_WYNIKOW_PP = re.compile(
    r"Analiza\s+wynik[óo]w\s+matury\s+z\s+matematyki\s+na\s+poziomie\s+podstawowym",
    re.IGNORECASE,
)
_RE_ANALIZA_WYNIKOW_PR = re.compile(
    r"Analiza\s+wynik[óo]w\s+matury\s+z\s+matematyki\s+na\s+poziomie\s+rozszerzonym",
    re.IGNORECASE,
)
# ~2023+: „Analiza jakościowa zadań – poziom podstawowy / rozszerzony”.
_RE_ANALIZA_JAK_PP = re.compile(
    r"Analiza\s+jako[śs]ciowa\s+zada[ńn]\s*[–-]\s*poziom\s+podstawowy",
    re.IGNORECASE,
)
_RE_ANALIZA_JAK_PR = re.compile(
    r"Analiza\s+jako[śs]ciowa\s+zada[ńn]\s*[–-]\s*poziom\s+rozszerzony",
    re.IGNORECASE,
)

_SECTION_MARKER_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (_RE_SECTION_PP, "pp"),
    (_RE_SECTION_PR, "pr"),
    (_RE_ANALIZA_WYNIKOW_PP, "pp"),
    (_RE_ANALIZA_WYNIKOW_PR, "pr"),
    (_RE_ANALIZA_JAK_PP, "pp"),
    (_RE_ANALIZA_JAK_PR, "pr"),
)
# 2015 sprawozdania: only these substrings (no „Analiza …” / full „Na poziomie …”-only set).
_RE_2015_POZIOM_PP = re.compile(r"poziomie\s+podstawowym", re.IGNORECASE)
_RE_2015_POZIOM_PR = re.compile(
    r"poziomie\s+(?:rozszerzonym|rozszeroznym)",
    re.IGNORECASE,
)

_SECTION_MARKER_PATTERNS_2015: tuple[tuple[re.Pattern[str], str], ...] = (
    (_RE_2015_POZIOM_PP, "pp"),
    (_RE_2015_POZIOM_PR, "pr"),
)
# 2020: use only „Na poziomie …” — broader „Analiza … na poziomie …” strings can appear in TOC
# and flip PR too early (e.g. Przykład 28–34 mis-tagged as PR).
_SECTION_MARKER_PATTERNS_2020: tuple[tuple[re.Pattern[str], str], ...] = (
    (_RE_SECTION_PP, "pp"),
    (_RE_SECTION_PR, "pr"),
)


def _section_marker_patterns_for_year(year: int) -> tuple[tuple[re.Pattern[str], str], ...]:
    if year == 2015:
        return _SECTION_MARKER_PATTERNS_2015
    if year == 2020:
        return _SECTION_MARKER_PATTERNS_2020
    return _SECTION_MARKER_PATTERNS


class _TasksJson(BaseModel):
    model_config = ConfigDict(extra="ignore")

    year: int
    level: str = "PR"
    task_count: int | None = None
    pdf_urls: dict[str, str] = Field(default_factory=dict)


_PP_PR_JSON_NAME = re.compile(r"^(?P<lvl>pp|pr)_(?P<year>\d{4})\.json$", re.IGNORECASE)


def try_pp_pr_sprawozdanie_split(tasks_json: Path) -> tuple[int, int | None, str] | None:
    """If ``pp_{year}.json`` and ``pr_{year}.json`` sit beside ``tasks_json`` and share sprawozdanie, return split metadata; else ``None``."""
    m = _PP_PR_JSON_NAME.match(tasks_json.name)
    if not m:
        return None
    year = int(m.group("year"))
    parent = tasks_json.parent
    if not (parent / f"pp_{year}.json").is_file():
        return None
    if not (parent / f"pr_{year}.json").is_file():
        return None
    return load_pp_pr_sprawozdanie_split(tasks_json)


def load_pp_pr_sprawozdanie_split(tasks_json: Path) -> tuple[int, int | None, str]:
    """``(year, task_count_fallback | None, sprawozdanie_url)``.

    PP vs PR is decided by **section headings** in the PDF (several CKE wordings across years; see
    ``_SECTION_MARKER_PATTERNS``); ``task_count`` is optional fallback when no section line precedes
    a ``Przykład``.
    """
    m = _PP_PR_JSON_NAME.match(tasks_json.name)
    if not m:
        raise ValueError(
            "PP+PR split requires --tasks-json named pp_{year}.json or pr_{year}.json "
            f"(got {tasks_json.name!r})"
        )
    year = int(m.group("year"))
    parent = tasks_json.parent
    pp_path = parent / f"pp_{year}.json"
    pr_path = parent / f"pr_{year}.json"
    if not pp_path.is_file():
        raise FileNotFoundError(f"Missing {pp_path}")
    if not pr_path.is_file():
        raise FileNotFoundError(f"Missing {pr_path}")
    pp = _TasksJson.model_validate(json.loads(pp_path.read_text(encoding="utf-8")))
    pr = _TasksJson.model_validate(json.loads(pr_path.read_text(encoding="utf-8")))
    if pp.year != year or pr.year != year:
        raise ValueError("pp/pr JSON year mismatch")
    url_pp = pp.pdf_urls.get("sprawozdanie", "")
    url_pr = pr.pdf_urls.get("sprawozdanie", "")
    if not url_pp or url_pp != url_pr:
        raise ValueError("pp and pr JSON must share the same non-empty pdf_urls.sprawozdanie")
    cutoff = int(pp.task_count) if pp.task_count is not None else None
    return year, cutoff, url_pp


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


def _pick_solution_frame_rect(page: Any, band_y0: float, band_y1: float) -> dict[str, Any] | None:
    """Largest stroked table rectangle overlapping the loose vertical band (handwriting frame)."""
    if band_y1 < band_y0:
        band_y0, band_y1 = band_y1, band_y0
    pw = float(page.width)
    ph = float(page.height)
    best: dict[str, Any] | None = None
    best_score = 0.0
    for r in page.rects or []:
        w = float(r.get("width", 0))
        h = float(r.get("height", 0))
        if w < pw * _FRAME_MIN_WIDTH_FRAC or h < _FRAME_MIN_HEIGHT_PT:
            continue
        if h > ph * _FRAME_MAX_HEIGHT_FRAC:
            continue
        top = float(r["top"])
        bottom = float(r["bottom"])
        iv0 = max(top, band_y0)
        iv1 = min(bottom, band_y1)
        overlap_h = iv1 - iv0
        if overlap_h < 24.0:
            continue
        score = overlap_h * w
        if score > best_score:
            best_score = score
            best = r
    return best


def _clip_from_frame_interior_or_none(
    page: Any,
    loose_x0: float,
    loose_y0: float,
    loose_x1: float,
    loose_y1: float,
) -> tuple[float, float, float, float] | None:
    """Interior of the best vector frame overlapping the loose band, or ``None`` if none / unusable."""
    fr = _pick_solution_frame_rect(page, loose_y0, loose_y1)
    if fr is None:
        return None
    ins = _FRAME_INSET_PT
    x0 = max(loose_x0, float(fr["x0"]) + ins)
    x1 = min(loose_x1, float(fr["x1"]) - ins)
    y0 = max(loose_y0, float(fr["top"]) + ins)
    y1 = min(loose_y1, float(fr["bottom"]) - ins)
    if x1 <= x0 + 4.0 or y1 <= y0 + 12.0:
        return None
    return (x0, y0, x1, y1)


def _write_clip_png(
    *,
    doc: fitz.Document,
    p_idx: int,
    clip_x0: float,
    clip_y0: float,
    clip_x1: float,
    clip_y1: float,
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
    clip = fitz.Rect(clip_x0, clip_y0, clip_x1, clip_y1) & fitz_page.rect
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


def _collect_pp_pr_section_markers(pl_pages: list[Any], year: int) -> list[tuple[int, float, str]]:
    """``(page_idx, top, 'pp'|'pr')`` for CKE PP/PR section headings (phrasing set depends on ``year``)."""
    out: list[tuple[int, float, str]] = []
    patterns = _section_marker_patterns_for_year(year)
    for page_idx, page in enumerate(pl_pages):
        for pattern, kind in patterns:
            # Compiled patterns use re.IGNORECASE where needed; pdfplumber disallows case=False with them.
            try:
                raw_hits = page.search(pattern, regex=True, return_chars=False)
            except TypeError:
                raw_hits = page.search(pattern, regex=True)
            for h in raw_hits or []:
                out.append((page_idx, float(h.get("top", 0.0)), kind))
    out.sort(key=lambda t: (t[0], t[1]))
    return out


def _last_pp_pr_section_kind_before_hit(hit: _PrzykladHit, markers: list[tuple[int, float, str]]) -> str | None:
    """``'pp'`` / ``'pr'`` from the latest section heading strictly above this ``Przykład``; ``None`` if none."""
    best: tuple[int, float] | None = None
    best_kind: str | None = None
    for page_idx, top, kind in markers:
        if page_idx < hit.page_idx or (page_idx == hit.page_idx and top < hit.top):
            if best is None or (page_idx, top) > best:
                best = (page_idx, top)
                best_kind = kind
    return best_kind


def _hit_is_pp_level_split(
    hit: _PrzykladHit,
    *,
    markers: list[tuple[int, float, str]],
    fallback_cutoff: int | None,
) -> bool:
    """PP vs PR from section headings, else ``attempt <= fallback_cutoff`` when cutoff is set."""
    section = _last_pp_pr_section_kind_before_hit(hit, markers)
    if section == "pp":
        return True
    if section == "pr":
        return False
    if fallback_cutoff is not None:
        return hit.attempt <= fallback_cutoff
    raise ValueError(
        f"No PP/PR section heading before Przykład {hit.attempt} on PDF page {hit.page_idx + 1}, "
        "and pp JSON has no task_count for fallback."
    )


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
    level_split_cutoff: int | None = None,
    out_dir_pr: Path | None = None,
) -> list[Path]:
    """Write ``solution/*.png`` only; ``manifest.json`` lists ``solutions`` rows (``file`` only).

    When ``out_dir_pr`` is set, one PDF pass writes to two trees (PP under ``out_dir``, PR under
    ``out_dir_pr``).     PP vs PR follows **section headings** in the PDF (for **2015** only the substrings
    **„poziomie podstawowym”** / **„poziomie rozszerzonym”**; other years use the wider pattern set);
    ``level_split_cutoff`` (usually ``pp_*.json`` ``task_count``) is optional fallback when no
    heading precedes a ``Przykład``.
    """
    split_pp_pr = out_dir_pr is not None
    fallback_cutoff = level_split_cutoff if split_pp_pr else None

    pdf_ref = str(pdf_path) if pdf_path is not None else source.sprawozdanie_url
    out_dir.mkdir(parents=True, exist_ok=True)
    solution_dir = out_dir / _SOLUTION_DIR
    solution_dir.mkdir(parents=True, exist_ok=True)
    solution_dir_pr = solution_dir
    if split_pp_pr:
        assert out_dir_pr is not None
        out_dir_pr.mkdir(parents=True, exist_ok=True)
        solution_dir_pr = out_dir_pr / _SOLUTION_DIR
        solution_dir_pr.mkdir(parents=True, exist_ok=True)

    doc, tmp = _open_pdf(pdf_ref)
    written: list[Path] = []
    solution_rows: list[dict[str, object]] = []
    solution_rows_pp: list[dict[str, object]] = []
    solution_rows_pr: list[dict[str, object]] = []
    last_task = "0"

    try:
        pdf_bytes = doc.tobytes()
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf_pb:
            pl_pages = list(pdf_pb.pages)
            hits = _collect_przyklad_hits(pl_pages)
            section_markers = _collect_pp_pr_section_markers(pl_pages, source.year) if split_pp_pr else []
            if split_pp_pr:
                if not section_markers and fallback_cutoff is None:
                    raise ValueError(
                        "PP+PR split: no known PP/PR section headings matched in the PDF "
                        "and no task_count in pp JSON — cannot map Przykład blocks to PP vs PR."
                    )
                if not section_markers and fallback_cutoff is not None:
                    console.print(
                        "[yellow]No PP/PR section headings matched in PDF; "
                        "using pp JSON task_count for PP vs PR.[/yellow]"
                    )
            for i, hit in enumerate(hits):
                next_hit = hits[i + 1] if i + 1 < len(hits) else None
                segment_clips = _segment_vertical_clips(hit, next_hit, pl_pages)

                ctx = _context_text_before(pl_pages, hit.page_idx, hit.top)
                inferred = _infer_task(ctx)
                if inferred is not None:
                    last_task = inferred
                task_raw = last_task
                task_safe = _sanitize_task_number(task_raw)
                if split_pp_pr:
                    is_pp = _hit_is_pp_level_split(
                        hit, markers=section_markers, fallback_cutoff=fallback_cutoff
                    )
                    level_lc = "pp" if is_pp else "pr"
                    level_label = "PP" if is_pp else "PR"
                    active_solution_dir = solution_dir if is_pp else solution_dir_pr
                    manifest_rows = solution_rows_pp if is_pp else solution_rows_pr
                else:
                    level_lc = source.level.strip().lower()
                    level_label = source.level
                    active_solution_dir = solution_dir
                    manifest_rows = solution_rows

                parts_total = len(segment_clips)
                for part_idx, (p_idx, y0, y1) in enumerate(segment_clips, start=1):
                    page = pl_pages[p_idx]
                    page_w = float(page.width)
                    loose_x0, loose_y0, loose_x1, loose_y1 = 0.0, y0, page_w, y1
                    frame_clip = _clip_from_frame_interior_or_none(
                        page, loose_x0, loose_y0, loose_x1, loose_y1
                    )
                    fname = (
                        f"{source.year}__{level_lc}__{task_safe}__{hit.attempt}_{part_idx:02d}.png"
                    )
                    jname = f"{source.year}__{level_lc}__{task_safe}__{hit.attempt}_{part_idx:02d}.json"
                    sol_png_rel = f"{_SOLUTION_DIR}/{fname}"
                    sol_png = active_solution_dir / fname
                    sol_json = active_solution_dir / jname

                    if frame_clip is None:
                        sol_png.unlink(missing_ok=True)
                        sol_json.unlink(missing_ok=True)
                        console.print(f"[dim]skip (no vector frame): {sol_png_rel}[/dim]")
                        continue
                    cx0, cy0, cx1, cy1 = frame_clip
                    clip_pdf = [cx0, cy0, cx1, cy1]
                    text_raw = _extract_text_in_rect(page, cx0, cy0, cx1, cy1)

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
                        "level": level_label,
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
                        p_idx=p_idx,
                        clip_x0=cx0,
                        clip_y0=cy0,
                        clip_x1=cx1,
                        clip_y1=cy1,
                        dpi=dpi,
                        dest_png=sol_png,
                        png_rel=sol_png_rel,
                        force=force,
                        written=written,
                        manifest_rows=manifest_rows,
                        row=row_sol,
                    )

    finally:
        doc.close()
        if tmp is not None:
            tmp.unlink(missing_ok=True)

    if split_pp_pr:
        for label, path, rows in (
            ("PP", out_dir, solution_rows_pp),
            ("PR", out_dir_pr, solution_rows_pr),
        ):
            manifest_path = path / "manifest.json"
            manifest_path.write_text(
                json.dumps(
                    {"year": source.year, "level": label, "solutions": rows},
                    indent=2,
                    ensure_ascii=False,
                )
                + "\n",
                encoding="utf-8",
            )
            console.print(f"[green]manifest[/green] {manifest_path}")
    else:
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
