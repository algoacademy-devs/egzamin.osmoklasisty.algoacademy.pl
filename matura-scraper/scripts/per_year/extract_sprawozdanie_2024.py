r"""Year-specific extractor for CKE sprawozdanie 2024.

Why this is 2024-specific (not a reuse of ``extract_sprawozdanie_solutions``):

- The 2020 extractor assumes each handwritten solution sits inside a **vector-stroked
  rectangle frame** drawn on the PDF. 2024 has NO such frames around student solutions
  — CKE 2024 embeds each solution as a **raster image** (~200-400pt wide PNG) directly
  on the page. Maisho's frame-pick code qualifies 11/3857 rects total and emits 0 PNGs.
- 2024 uses TWO Przykład numbering streams: plain ``Przykład N.`` for PP (1-25) and
  ``Przykład NR.`` (where ``R`` = rozszerzony, 1R-45R + 100R-108R) for PR. The 2020 regex
  ``Przykład(?:em)?\s+(\d+)\s*\.`` misses the ``R`` suffix entirely, which is why the
  split heuristic + ``page.search('Przykład N.')`` never finds the PR labels.
- Inline prose references like ``(Przykład 5. i Przykład 6.)`` appear mid-paragraph at
  x0 > 100; only labels at **left margin** (x0 ≈ 70.8) AND rendered in ``Arial-BoldMT``
  introduce a real solution block. Paragraph-wrapped lines like ``Przykład 19. to
  rozwiązanie …`` also sit at x0=70.8 but are typeset in regular ``ArialMT``.
- The CKE logo lives at ``(70.8, 792, 161.4, 816.5)`` on recto pages — small image near
  bottom. Not a solution.
- Student solution images can visually "wrap around" the bold section label — pdfplumber
  reports the image bbox starting ~30pt above the label baseline because the
  rasterized scan mask extends up under the printed label row. Images are assigned to
  their nearest label within a ``[label_top - 35pt, next_label_top - 2pt)`` window,
  not "strictly below label_bottom".
- 2024 commentary text contains **zero** per-Przykład point announcements
  (``otrzymał X pkt`` etc.). ``cke_points`` is always ``null`` for 2024.

Output:

- PNGs rendered at 200 DPI under
  ``data/assets/matura/{pp|pr}/2024/sprawozdanie/solution/2024__{lvl}__{task}__{N}_{NN}.png``
- ``examples.json`` manifest per level under
  ``data/assets/matura/{pp|pr}/2024/sprawozdanie/examples.json``

Run::

    uv run python scripts/per_year/extract_sprawozdanie_2024.py

Idempotent: re-runs overwrite PNGs and manifests in place.
"""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import fitz
import pdfplumber

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

REPO_ROOT = Path(__file__).resolve().parents[2]
PDF_PATH = REPO_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2024.pdf"
ASSETS_ROOT = REPO_ROOT / "data" / "assets" / "matura"
APP_TASKS_PP = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks" / "pp_2024.json"
APP_TASKS_PR = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks" / "pr_2024.json"

YEAR = 2024
DPI = 200
LEFT_MARGIN_X0 = 70.8
LEFT_MARGIN_TOL = 6.0
# A real section label uses a bold font face on this PDF.
LABEL_FONT_MUST_CONTAIN = "Bold"
# CKE 2024 footer logo — appears on most recto pages.
FOOTER_LOGO_MAX_H = 30.0
FOOTER_LOGO_MAX_W = 110.0
FOOTER_LOGO_MIN_TOP_FRAC = 0.90
# Minimum handwriting image size (drop tiny inline math glyph raster images on p28/p52).
MIN_SOLUTION_IMAGE_W = 120.0
MIN_SOLUTION_IMAGE_H = 40.0
# Pdfplumber reports image bboxes that can start slightly above the printed bold label.
IMAGE_ABOVE_LABEL_TOLERANCE_PT = 35.0

# ---------------------------------------------------------------------------
# Patterns
# ---------------------------------------------------------------------------

# ``Przykład 7.``, ``Przykład 12R.``, ``Przykład 108R.`` (allow inflections of "Przykład" too).
PRZYKLAD_RE = re.compile(
    r"Przykład(?:em|y|u|ów)?\s+(\d+)(R)?\s*\.",
)

# Task-inference pattern reused from the 2020 extractor.
CONTEXT_TASK_RE = re.compile(
    r"(?:^|[\s(])(?:Zadanie|W zadaniu|w zadaniu|Do zadania|do zadania|"
    r"Zadania|z zadania|zadaniu)\s+(\d+(?:\.\d+)?)\s*\.",
    re.IGNORECASE | re.MULTILINE,
)


# ---------------------------------------------------------------------------
# Data model
# ---------------------------------------------------------------------------


@dataclass(slots=True)
class PrzykladHit:
    page_idx: int  # 0-based
    przyklad_n: int
    is_pr: bool
    label_top: float  # ``Przykład N.`` baseline top (pdfplumber coords)
    label_bottom: float
    raw_label: str

    @property
    def level(self) -> str:
        return "pr" if self.is_pr else "pp"

    @property
    def key(self) -> tuple[int, float]:
        return (self.page_idx, self.label_top)


@dataclass(slots=True)
class ImageBox:
    page_idx: int
    x0: float
    top: float
    x1: float
    bottom: float

    @property
    def rect(self) -> tuple[float, float, float, float]:
        return (self.x0, self.top, self.x1, self.bottom)


@dataclass(slots=True)
class ExtractedExample:
    przyklad_n: int
    is_pr: bool
    task_number: str
    task_id: str | None  # may be None if task_number not in the tasks JSON
    hit: PrzykladHit
    images: list[ImageBox] = field(default_factory=list)
    commentary: str = ""

    @property
    def level(self) -> str:
        return "pr" if self.is_pr else "pp"

    @property
    def example_id(self) -> str:
        suffix = "R" if self.is_pr else ""
        return f"{YEAR}__{self.level}__{self.task_number}__{self.przyklad_n}{suffix}"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def load_known_task_numbers() -> tuple[set[str], set[str]]:
    """Return ``(pp_tasks, pr_tasks)`` sets of task ``number`` strings present in the app."""

    def _load(path: Path) -> set[str]:
        if not path.is_file():
            return set()
        data = json.loads(path.read_text(encoding="utf-8"))
        return {str(t["number"]) for t in data.get("tasks", [])}

    return _load(APP_TASKS_PP), _load(APP_TASKS_PR)


def is_left_margin(x0: float) -> bool:
    return abs(x0 - LEFT_MARGIN_X0) <= LEFT_MARGIN_TOL


def is_footer_logo(im: dict[str, Any], page_h: float) -> bool:
    """CKE page-number / logo thumbnail at bottom of page."""
    h = float(im.get("height", 0))
    w = float(im.get("width", 0))
    top = float(im.get("top", 0))
    return (
        h <= FOOTER_LOGO_MAX_H
        and w <= FOOTER_LOGO_MAX_W
        and top >= page_h * FOOTER_LOGO_MIN_TOP_FRAC
    )


def is_solution_image(im: dict[str, Any], page_h: float) -> bool:
    """Heuristic: qualifying embedded raster image big enough to contain a student solution."""
    if is_footer_logo(im, page_h):
        return False
    w = float(im.get("width", 0))
    h = float(im.get("height", 0))
    return w >= MIN_SOLUTION_IMAGE_W and h >= MIN_SOLUTION_IMAGE_H


def collect_hits(pages: list[Any]) -> list[PrzykladHit]:
    """All bold-face, left-margin ``Przykład N[R].`` headings across the PDF.

    Typesetting discipline in 2024: real section labels are rendered in
    ``Arial-BoldMT`` at ``x0 ≈ 70.8``. Paragraph-wrapped sentences such as
    ``Przykład 19. to rozwiązanie …`` also start at ``x0 = 70.8`` but in regular
    ``ArialMT`` — those must be rejected.
    """
    hits: list[PrzykladHit] = []
    seen: set[tuple[int, int, bool, int]] = set()  # (page_idx, n, is_pr, top_int)
    for p_idx, pg in enumerate(pages):
        # Walk the words list, grouping consecutive bold words into lines at x0 ≈ 70.8.
        try:
            words = pg.extract_words(extra_attrs=["fontname"]) or []
        except Exception:  # noqa: BLE001
            words = pg.extract_words() or []

        # Group by rounded top (paragraph row) so "Przykład 19." over 2 tokens links up.
        rows: dict[int, list[dict[str, Any]]] = {}
        for w in words:
            top_int = int(round(float(w.get("top", 0.0))))
            rows.setdefault(top_int, []).append(w)

        for top_int, row_words in rows.items():
            row_words.sort(key=lambda w: float(w.get("x0", 0.0)))
            if not row_words:
                continue
            first = row_words[0]
            if not is_left_margin(float(first.get("x0", 0.0))):
                continue
            if first.get("text", "") != "Przykład":
                continue
            # Second token must match "\d+R?."; anything else after that disqualifies
            # (inline sentence) unless it's whitespace handled by extract_words.
            if len(row_words) < 2:
                continue
            second_text = str(row_words[1].get("text", "")).strip()
            m = re.fullmatch(r"(\d+)(R)?\.", second_text)
            if not m:
                continue
            # Bold check: both tokens must contain ``Bold`` in fontname
            font1 = str(first.get("fontname", ""))
            font2 = str(row_words[1].get("fontname", ""))
            if LABEL_FONT_MUST_CONTAIN not in font1 or LABEL_FONT_MUST_CONTAIN not in font2:
                continue
            # Row should contain nothing else (tolerate only footnote markers etc. if close)
            if len(row_words) > 2:
                # Allow a trailing superscript or similar only if small x-gap; reject prose.
                extras = [str(w.get("text", "")) for w in row_words[2:]]
                prose_len = sum(len(e) for e in extras)
                if prose_len > 3:
                    continue

            n = int(m.group(1))
            if not (0 < n < 1000):
                continue
            is_pr = bool(m.group(2))
            top = float(first.get("top", 0.0))
            bottom = float(first.get("bottom", top + 11.0))
            suffix = "R" if is_pr else ""
            label = f"Przykład {n}{suffix}."
            key = (p_idx, n, is_pr, int(round(top)))
            if key in seen:
                continue
            seen.add(key)
            hits.append(
                PrzykladHit(
                    page_idx=p_idx,
                    przyklad_n=n,
                    is_pr=is_pr,
                    label_top=top,
                    label_bottom=bottom,
                    raw_label=label,
                )
            )
    hits.sort(key=lambda h: h.key)
    return hits


def next_hit(hits: list[PrzykladHit], idx: int) -> PrzykladHit | None:
    return hits[idx + 1] if idx + 1 < len(hits) else None


def extract_commentary(pages: list[Any], hit: PrzykladHit, prev: PrzykladHit | None) -> str:
    """Text between previous Przykład's block end and this label's top.

    - If ``prev`` is on the same page: start just below prev label + any image sitting
      between prev and this hit.
    - If ``prev`` is on a prior page: include prev page's tail (below prev block), all
      intervening pages, and current page's top → this label.
    - If ``prev is None`` (first Przykład of the PDF's first section): include only
      current page content above the label to avoid swallowing the entire report intro.
      This intentionally drops the section preamble on prior pages — for the Przykład
      that kicks off a section, the immediate paragraph above the label is the
      examiner comment that matters.

    End bound: this hit's label top (exclusive).
    """
    page = pages[hit.page_idx]
    page_w = float(page.width)
    page_h = float(page.height)

    end_y = max(25.0, hit.label_top - 2.0)

    start_y = 30.0
    if prev is not None and prev.page_idx == hit.page_idx:
        start_y = max(start_y, prev.label_bottom + 2.0)
        for im in page.images:
            if is_footer_logo(im, page_h):
                continue
            top = float(im["top"])
            bottom = float(im["bottom"])
            if top >= prev.label_bottom and bottom <= hit.label_top:
                start_y = max(start_y, bottom + 2.0)

    parts: list[str] = []

    if prev is not None and prev.page_idx < hit.page_idx:
        prev_page = pages[prev.page_idx]
        prev_page_h = float(prev_page.height)
        # Start below prev label bottom, and also below any image sitting below it.
        prev_tail_start = prev.label_bottom + 2.0
        for im in prev_page.images:
            if is_footer_logo(im, prev_page_h):
                continue
            if float(im["top"]) >= prev.label_bottom:
                prev_tail_start = max(prev_tail_start, float(im["bottom"]) + 2.0)
        tail = _safe_crop_text(
            prev_page, 0.0, prev_tail_start, float(prev_page.width), prev_page_h - 20.0
        )
        if tail:
            parts.append(tail)
        for i in range(prev.page_idx + 1, hit.page_idx):
            pg_i = pages[i]
            txt = _safe_crop_text(pg_i, 0.0, 30.0, float(pg_i.width), float(pg_i.height) - 20.0)
            if txt:
                parts.append(txt)

    current = _safe_crop_text(page, 0.0, start_y, page_w, end_y)
    if current:
        parts.append(current)

    raw = "\n\n".join(p.strip() for p in parts if p.strip())
    return _strip_page_banners(raw)


_BANNER_LINES = (
    re.compile(r"^Sprawozdanie za rok 20\d{2}\s*$"),
    re.compile(r"^Egzamin maturalny\s*[–-]\s*matematyka\.?\s*Komentarz\s*$"),
    re.compile(r"^Strona\s+\d+\s+z\s+\d+\s*$", re.IGNORECASE),
)


def _strip_page_banners(text: str) -> str:
    out: list[str] = []
    for line in text.splitlines():
        ln = line.strip()
        if not ln:
            out.append("")
            continue
        if any(p.match(ln) for p in _BANNER_LINES):
            continue
        out.append(line)
    # collapse runs of blank lines
    result: list[str] = []
    for ln in out:
        if not ln.strip() and result and not result[-1].strip():
            continue
        result.append(ln.rstrip())
    return "\n".join(result).strip()


def _safe_crop_text(pg: Any, x0: float, y0: float, x1: float, y1: float) -> str:
    if y1 - y0 < 4.0 or x1 - x0 < 4.0:
        return ""
    try:
        cropped = pg.crop((x0, y0, x1, y1))
        return (cropped.extract_text() or "").strip()
    except (ValueError, OSError, TypeError):
        return ""


def infer_task_number(pages: list[Any], hit: PrzykladHit) -> str | None:
    """Last ``Zadanie X.`` mention strictly before this hit; ``None`` if no match."""
    parts: list[str] = []
    for j in range(hit.page_idx):
        parts.append(pages[j].extract_text() or "")
    # text above hit on current page
    current_pg = pages[hit.page_idx]
    words = current_pg.extract_words() or []
    for w in sorted(words, key=lambda x: (float(x.get("top", 0)), float(x.get("x0", 0)))):
        if float(w.get("top", 0)) < hit.label_top - 1.0:
            parts.append(str(w.get("text", "")))
    joined = "\n".join(parts)
    matches = list(CONTEXT_TASK_RE.finditer(joined))
    if not matches:
        return None
    return matches[-1].group(1)


def collect_images_for_hit(
    pages: list[Any],
    doc: fitz.Document,
    hit: PrzykladHit,
    next_h: PrzykladHit | None,
) -> list[ImageBox]:
    """Embedded images assigned to this Przykład (may span pages).

    Assignment rule: an image is this hit's iff its ``top`` lies in
    ``[hit.label_top - 35pt, next_hit.label_top - 2pt)`` on the same page, OR it
    lives on an intervening / next-hit page above the next hit's label.
    The ``-35pt`` backoff handles CKE rasterizing a scan mask that extends up
    under the printed bold label row.
    """
    images: list[ImageBox] = []

    def _gather(p_idx: int, y_min: float, y_max: float) -> None:
        pg = pages[p_idx]
        page_h = float(pg.height)
        for im in pg.images:
            if not is_solution_image(im, page_h):
                continue
            top = float(im["top"])
            if top < y_min or top >= y_max:
                continue
            images.append(
                ImageBox(
                    page_idx=p_idx,
                    x0=float(im["x0"]),
                    top=top,
                    x1=float(im["x1"]),
                    bottom=float(im["bottom"]),
                )
            )

    page0 = pages[hit.page_idx]
    page0_h = float(page0.height)
    footer_y = page0_h - 20.0
    y_min = hit.label_top - IMAGE_ABOVE_LABEL_TOLERANCE_PT

    if next_h is None:
        _gather(hit.page_idx, y_min, footer_y)
    elif next_h.page_idx == hit.page_idx:
        _gather(hit.page_idx, y_min, next_h.label_top - 2.0)
    else:
        _gather(hit.page_idx, y_min, footer_y)
        for p_idx in range(hit.page_idx + 1, next_h.page_idx):
            pg_h = float(pages[p_idx].height)
            _gather(p_idx, 20.0, pg_h - 20.0)
        _gather(next_h.page_idx, 20.0, next_h.label_top - 2.0)

    images.sort(key=lambda i: (i.page_idx, i.top, i.x0))
    return images


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------


def render_image(
    doc: fitz.Document, img: ImageBox, dest_png: Path
) -> tuple[int, int]:
    """Crop + rasterize the given image bbox at DPI. Returns (w, h) of the PNG."""
    page = doc[img.page_idx]
    clip = fitz.Rect(img.x0, img.top, img.x1, img.bottom) & page.rect
    pix = page.get_pixmap(dpi=DPI, alpha=False, clip=clip)
    dest_png.parent.mkdir(parents=True, exist_ok=True)
    pix.save(str(dest_png))
    return pix.width, pix.height


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------


def main() -> int:
    if not PDF_PATH.is_file():
        print(f"ERROR: PDF not found: {PDF_PATH}", file=sys.stderr)
        return 1

    pp_tasks, pr_tasks = load_known_task_numbers()
    if not pp_tasks or not pr_tasks:
        print(
            "WARN: could not load pp_2024.json and/or pr_2024.json — "
            "task_id validation will be lenient",
            file=sys.stderr,
        )

    doc = fitz.open(str(PDF_PATH))
    try:
        with pdfplumber.open(str(PDF_PATH)) as pdf_pb:
            pages = list(pdf_pb.pages)
            hits = collect_hits(pages)

            examples: list[ExtractedExample] = []
            for i, hit in enumerate(hits):
                prev = hits[i - 1] if i > 0 else None
                nh = next_hit(hits, i)
                task_raw = infer_task_number(pages, hit)

                if task_raw is None:
                    task_raw = "unknown"
                # validate against known task numbers for the level
                known = pr_tasks if hit.is_pr else pp_tasks
                task_id = (
                    f"matura_{hit.level}_{YEAR}_{int(task_raw):02d}"
                    if task_raw != "unknown" and task_raw.isdigit() and task_raw in known
                    else None
                )

                imgs = collect_images_for_hit(pages, doc, hit, nh)
                commentary = extract_commentary(pages, hit, prev)

                examples.append(
                    ExtractedExample(
                        przyklad_n=hit.przyklad_n,
                        is_pr=hit.is_pr,
                        task_number=task_raw,
                        task_id=task_id,
                        hit=hit,
                        images=imgs,
                        commentary=commentary,
                    )
                )

        write_outputs(doc, examples)
    finally:
        doc.close()
    return 0


def _confidence(ex: ExtractedExample) -> str:
    if not ex.images:
        return "low"
    if ex.task_id is None:
        return "medium"
    if not ex.commentary or len(ex.commentary) < 30:
        return "medium"
    return "high"


def write_outputs(doc: fitz.Document, examples: list[ExtractedExample]) -> None:
    # Partition by level
    by_level: dict[str, list[ExtractedExample]] = {"pp": [], "pr": []}
    for ex in examples:
        by_level[ex.level].append(ex)

    totals = {"przyklad_total": len(examples), "png_extracted": 0, "commentary_extracted": 0}

    for level, items in by_level.items():
        if not items:
            continue
        level_root = ASSETS_ROOT / level / str(YEAR) / "sprawozdanie"
        sol_dir = level_root / "solution"
        sol_dir.mkdir(parents=True, exist_ok=True)
        # Idempotent: remove any PNG in the sprawozdanie/solution dir from a prior run.
        # Filenames are regenerated below; stale files from superseded logic are dropped.
        for stale in sol_dir.glob(f"{YEAR}__{level}__*.png"):
            stale.unlink(missing_ok=True)

        manifest_examples: list[dict[str, Any]] = []
        per_level_png = 0
        per_level_comm = 0

        for ex in items:
            png_paths: list[str] = []
            for k, img in enumerate(ex.images, start=1):
                fname = (
                    f"{YEAR}__{level}__{ex.task_number}__{ex.przyklad_n}{'R' if ex.is_pr else ''}"
                    f"_{k:02d}.png"
                )
                dest = sol_dir / fname
                try:
                    render_image(doc, img, dest)
                    png_paths.append(f"solution/{fname}")
                    totals["png_extracted"] += 1
                    per_level_png += 1
                except Exception as exc:  # noqa: BLE001
                    print(f"[warn] render failed for {ex.example_id} part {k}: {exc}")

            if ex.commentary.strip():
                totals["commentary_extracted"] += 1
                per_level_comm += 1

            confidence = _confidence(ex)
            notes_bits: list[str] = []
            if ex.task_id is None:
                notes_bits.append(f"task_number '{ex.task_number}' not in {level}_2024.json")
            if not ex.images:
                notes_bits.append("no embedded image found for this Przykład")
            if ex.is_pr and ex.przyklad_n >= 100:
                notes_bits.append("Problem pod lupą 100R+ series (PR zadanie 2 focus)")

            manifest_examples.append(
                {
                    "example_id": ex.example_id,
                    "task_number": ex.task_number,
                    "task_id": ex.task_id,
                    "przyklad_n": ex.przyklad_n,
                    "is_pr_suffix": ex.is_pr,
                    "png_paths": png_paths,
                    "commentary": ex.commentary,
                    "cke_points": None,
                    "cke_max_points": None,
                    "extraction_confidence": confidence,
                    "notes": "; ".join(notes_bits),
                    "pdf_page": ex.hit.page_idx + 1,
                    "label_top": round(ex.hit.label_top, 2),
                }
            )

        manifest = {
            "year": YEAR,
            "level": level.upper(),
            "extraction_method": (
                "Left-margin Przykład heading (x0≈70.8) + following embedded raster image "
                "(pdfplumber.Page.images) cropped at 200 DPI via PyMuPDF; PR detected via "
                "R-suffix on Przykład label; commentary = text between previous and current "
                "label across page boundaries; cke_points always null (2024 commentary contains "
                "no per-example point announcements)."
            ),
            "stats": {
                "przyklad_total": len(items),
                "png_extracted": per_level_png,
                "commentary_extracted": per_level_comm,
                "points_extracted": 0,
            },
            "examples": manifest_examples,
        }

        out_path = level_root / "examples.json"
        out_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(
            f"[{level}] {len(items)} Przykład  {per_level_png} PNG  "
            f"{per_level_comm} commentary  -> {out_path.relative_to(REPO_ROOT)}"
        )

    print(
        f"\nTOTAL: Przykład={totals['przyklad_total']}  "
        f"PNG={totals['png_extracted']}  commentary={totals['commentary_extracted']}  "
        f"points=0 (none in 2024 text)"
    )


if __name__ == "__main__":
    sys.exit(main())
