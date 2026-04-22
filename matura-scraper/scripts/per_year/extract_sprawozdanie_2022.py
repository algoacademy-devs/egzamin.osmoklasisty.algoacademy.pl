"""Year-2022 sprawozdanie solution extractor — raster-image-anchored.

2022 layout differs from 2020 in two critical ways:

1. **Solutions are raster PNG images embedded in the PDF**, not framed by vector rectangles.
   Maisho's ``extract_sprawozdanie_solutions`` qualifies frames from ``page.rects`` — in 2022
   only 14 rects pass that threshold (most are chart/table boxes), so 68 of 69 Przykład
   occurrences are skipped. The handwritten scans are in ``page.images`` as raster JPEGs
   sized roughly 300–450pt wide × 150–540pt tall, placed directly below each Przykład
   heading.
2. **PR section uses "Przykład NR." (R = Rozszerzony)** suffix — e.g. "Przykład 1R.",
   "Przykład 14R.", "Przykład 17R.". Maisho's regex ``Przykład(?:em)?\\s+(\\d+)\\s*\\.``
   rejects the "R" between number and period, so zero PR examples are recognized.

Additional 2022-specific quirks:

- **Few "Zadanie N." section headings on Przykład pages.** The 2022 sprawozdanie narrates
  two tasks per level (PP: zad 31 + zad 35; PR: zad 8 + zad 13 + zad 14) across long prose
  flows. Zadanie boundaries are inferred from two explicit line-anchored "Zadanie N."
  headings (PP: p32 y=466 'Zadanie 35.'; PR: p68 y=116 'Zadanie 13.', p75 y=72 'Zadanie 14.')
  plus paragraph-level intro markers on the first page of each section.
- **PP/PR split** follows the "Analiza jakościowa zadań – poziom {podstawowy|rozszerzony}"
  banners at p16 and p58 (same as Maisho's ``_RE_ANALIZA_JAK_PP`` / ``_RE_ANALIZA_JAK_PR``).
  We reuse the label logic but key off the 2022-specific Przykład-number/suffix split.
- **CKE point annotations are narrative-embedded and rare.** Only ~2–3 Przykład in the
  whole PDF have an explicit "Za takie rozwiązania można było uzyskać X punkt(ów)" phrase.
  We record ``cke_points: null`` for the majority.

Output:

- PNG files: ``data/assets/matura/{level}/2022/sprawozdanie/solution/2022__{level}__{task}__{n}_{NN}.png``
  (``level`` in ``pp``/``pr``; ``task`` e.g. ``31``; ``n`` = Przykład index; ``NN`` = continuation
  part 01+).
- ``examples.json`` per level at
  ``data/assets/matura/{level}/2022/sprawozdanie/examples.json`` with stats +
  per-example commentary, PNG paths, confidence.

Idempotent: re-run overwrites PNGs and regenerates manifests; no intermediate state.
"""

from __future__ import annotations

import io
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

import fitz
import pdfplumber

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent  # matura-scraper
SPR_PDF = REPO_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2022.pdf"
ASSET_ROOT = REPO_ROOT / "data" / "assets" / "matura"
TASKS_APP_DIR = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks"

# Known PP/PR Zadanie mapping for 2022 (verified by reading page text):
# - PP section: pages 16..57; Przykład 1..41 split by "Zadanie 35." heading at p32 y=466
#     * Przykład 1..22 -> Zadanie 31 (proof of inequality)
#     * Przykład 23..41 -> Zadanie 35 (quadratic function from partial info)
# - PR section: pages 58..90; Przykład 1R..21R split by Zadanie headings
#     * Przykład 1R..6R -> Zadanie 8 (page 58 narrative names Zadanie 8 as hardest)
#     * Przykład 7R..12R -> Zadanie 13 (heading p68 y=116)
#     * Przykład 13R..21R -> Zadanie 14 (heading p75 y=72)
PP_SECTION_PAGE_RANGE = (15, 57)  # 0-indexed inclusive; page 16..57 in user-facing 1-index
PR_SECTION_PAGE_RANGE = (57, 90)

# Split mapping: (Level, start_przyklad, end_przyklad, task_number)
PP_MAPPING: list[tuple[int, int, str]] = [
    (1, 22, "31"),
    (23, 41, "35"),
]
PR_MAPPING: list[tuple[int, int, str]] = [
    (1, 6, "8"),
    (7, 12, "13"),
    (13, 21, "14"),
]

# Image qualification thresholds (tuned for 2022: handwritten scans are >= ~150pt wide,
# >= ~80pt tall. Smaller are banners, CKE watermark "91x24pt", etc.)
IMG_MIN_WIDTH_PT = 150.0
IMG_MIN_HEIGHT_PT = 80.0
# The image's TOP may be a bit above the heading (typically within 120pt) — CKE sometimes
# places the heading and image together as one layout block where the image PDF object
# extends slightly above the "Przykład N." text. Greedy nearest-heading matching handles
# normal placement; this tolerance catches the "heading embedded in image region" case.
IMG_HEADING_ABOVE_TOLERANCE_PT = 120.0
IMG_INSET_PT = 2.0
PNG_DPI = 160

# Przykład recognition — split PP (no R suffix) and PR (R suffix).
# Pattern matches both "Przykład 14." and "Przykład 14R." and "Przykład 14.R." (CKE has both).
PRZYKLAD_PP_RE = re.compile(r"Przykład\s+(\d+)\.(?!R)")
PRZYKLAD_PR_RE = re.compile(r"Przykład\s+(\d+)\.?R\.?")
# Unified regex to locate on page (for page.search label form).
# search labels we try on the page:
PRZYKLAD_LABEL_CANDIDATES_PP = ["Przykład {n}.", "Przykładem {n}."]
PRZYKLAD_LABEL_CANDIDATES_PR = ["Przykład {n}R.", "Przykład {n}.R.", "Przykładem {n}R."]

# CKE point phrases. These are rare in 2022 but we look for them.
POINT_PHRASES = [
    # Primary: "Za takie rozwiązania można było uzyskać X punkt(ów)"
    (re.compile(r"Za\s+takie\s+rozwi[aą]zani[ea]\s+można\s+by[łl]o\s+(?:uzyska[ćc]|otrzyma[ćc]|przyzna[ćc])\s+(?:tylko\s+)?(\d+)\s+punkt", re.IGNORECASE), "high"),
    # "dwa/trzy punkty... były przyznawane" (Polish spelling-out)
    (re.compile(r"\b(dwa|trzy|cztery|pięć|jeden|zero)\s+punkt[yuaó]*\s+(?:za|były)\s+(?:rozwi[aą]zanie|przyznawane)", re.IGNORECASE), "medium"),
    # "zdający otrzymał X pkt/punktów"
    (re.compile(r"zdaj[aą]cy\s+otrzyma[łl]\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE), "medium"),
    # "oceniono na X pkt"
    (re.compile(r"oceniono\s+na\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE), "medium"),
    # "za X punktów" appearing late in a sentence
    (re.compile(r"za\s+(\d+)\s+(?:pkt|punkt[yuaó]*)\b", re.IGNORECASE), "low"),
]

WORD_TO_INT = {"zero": 0, "jeden": 1, "dwa": 2, "trzy": 3, "cztery": 4, "pięć": 5}


@dataclass
class PrzykladHit:
    level: str  # "pp" or "pr"
    przyklad_n: int
    page_idx: int  # 0-indexed
    top: float
    bottom: float
    label: str  # matched label string, e.g. "Przykład 7R."


@dataclass
class ExampleRecord:
    example_id: str
    task_number: str
    task_id: str
    przyklad_n: int
    level: str
    png_paths: list[str] = field(default_factory=list)
    commentary: str = ""
    cke_points: int | None = None
    cke_max_points: int | None = None
    extraction_confidence: str = "low"
    notes: str = ""


def load_task_numbers(level_lc: str) -> set[str]:
    """Load valid task numbers from matura-app data."""
    path = TASKS_APP_DIR / f"{level_lc}_2022.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {t["number"] for t in data["tasks"]}


def task_max_points(level_lc: str, task_number: str) -> int | None:
    path = TASKS_APP_DIR / f"{level_lc}_2022.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for t in data["tasks"]:
        if t["number"] == task_number:
            return int(t["max_points"])
    return None


def task_number_for(level: str, przyklad_n: int) -> str | None:
    mapping = PP_MAPPING if level == "pp" else PR_MAPPING
    for start, end, task in mapping:
        if start <= przyklad_n <= end:
            return task
    return None


def locate_przyklad_on_page(page, level: str, n: int) -> tuple[float, float, str] | None:
    """Return (top, bottom, label) for the line-start 'Przykład N.' heading on this page.

    CKE sprawozdania reference Przykłady inline in narrative too (e.g. "(Przykład 5. i
    Przykład 6.).") — those references share the same ``page.search`` hits. We must pick
    the standalone line-start occurrence.

    Strategy: for each search hit, check whether any OTHER text lies on the same text row
    (same ``top`` +/- 1.5pt, ``x0`` < hit.x0). If yes, it's inline (skip). Otherwise it's a
    line-start heading (accept).
    """
    candidates = (
        PRZYKLAD_LABEL_CANDIDATES_PR if level == "pr" else PRZYKLAD_LABEL_CANDIDATES_PP
    )
    best: tuple[float, float, str] | None = None
    words = page.extract_words() or []
    for template in candidates:
        label = template.format(n=n)
        hits = page.search(label)
        for h in hits:
            h_top = float(h["top"])
            h_x0 = float(h["x0"])
            # Is there any word to the left on the same row?
            inline = False
            for w in words:
                w_top = float(w.get("top", 0))
                w_x0 = float(w.get("x0", 0))
                if abs(w_top - h_top) < 1.5 and w_x0 < h_x0 - 2.0:
                    inline = True
                    break
            if inline:
                continue
            cand = (h_top, float(h["bottom"]), label)
            if best is None or cand[0] < best[0]:
                best = cand
    return best


def collect_przyklad_hits_for_level(pl_pages, level: str) -> list[PrzykladHit]:
    """Walk all pages in the level's section, collecting Przykład hits in reading order."""
    page_range = PP_SECTION_PAGE_RANGE if level == "pp" else PR_SECTION_PAGE_RANGE
    pat = PRZYKLAD_PP_RE if level == "pp" else PRZYKLAD_PR_RE
    hits: list[PrzykladHit] = []
    seen: set[tuple[int, int]] = set()
    for pi in range(page_range[0], page_range[1]):
        if pi >= len(pl_pages):
            break
        page = pl_pages[pi]
        text = page.extract_text() or ""
        nums_on_page: set[int] = set()
        for m in pat.finditer(text):
            try:
                nums_on_page.add(int(m.group(1)))
            except ValueError:
                continue
        for n in sorted(nums_on_page):
            if (pi, n) in seen:
                continue
            loc = locate_przyklad_on_page(page, level, n)
            if loc is None:
                continue
            top, bottom, label = loc
            hits.append(
                PrzykladHit(
                    level=level,
                    przyklad_n=n,
                    page_idx=pi,
                    top=top,
                    bottom=bottom,
                    label=label,
                )
            )
            seen.add((pi, n))
    # Order by (page, top) for reading flow. Handle continuation: same n on a later page
    # should sort after the first occurrence.
    hits.sort(key=lambda h: (h.page_idx, h.top, h.przyklad_n))
    return hits


def extract_commentary(
    pl_pages,
    hit: PrzykladHit,
    next_hit: PrzykladHit | None,
    section_page_range: tuple[int, int],
) -> str:
    """Text from just after this Przykład heading until the next one (exclusive).

    Spans page boundaries. Strips banners ("Sprawozdanie za rok 2022", "Egzamin
    maturalny – matematyka. Komentarz", "Strona N z 90", bare "Przykład N.").
    """
    pieces: list[str] = []
    p0 = hit.page_idx
    page0 = pl_pages[p0]
    ph0 = float(page0.height)
    if next_hit is not None and next_hit.page_idx == p0:
        y_end = next_hit.top
    else:
        y_end = ph0
    first_piece = _extract_text_slice(page0, 0, hit.bottom + 1.0, float(page0.width), y_end)
    if first_piece:
        pieces.append(first_piece)

    if next_hit is None or next_hit.page_idx == p0:
        return _clean_commentary("\n".join(pieces))

    section_end = section_page_range[1]
    last_page = min(next_hit.page_idx, section_end - 1)
    for p in range(p0 + 1, last_page):
        piece = pl_pages[p].extract_text() or ""
        if piece.strip():
            pieces.append(piece)
    pg = pl_pages[last_page]
    last_piece = _extract_text_slice(pg, 0, 0, float(pg.width), next_hit.top)
    if last_piece:
        pieces.append(last_piece)

    return _clean_commentary("\n".join(pieces))


def extract_preceding_context(
    pl_pages,
    hit: PrzykladHit,
    prev_hit: PrzykladHit | None,
    section_page_range: tuple[int, int],
) -> str:
    """Fallback commentary: text between the previous Przykład's end (or section start)
    and this Przykład's heading.

    Used when the between-hits commentary is empty (CKE stacks multiple Przykład
    directly under shared intro prose). The returned text is the shared intro.
    """
    pieces: list[str] = []
    section_start = section_page_range[0]
    if prev_hit is not None:
        start_page = prev_hit.page_idx
        start_y = prev_hit.bottom + 1.0
    else:
        start_page = section_start
        start_y = 0.0

    p_end = hit.page_idx

    # Starting page slice
    pg_start = pl_pages[start_page]
    if start_page == p_end:
        piece = _extract_text_slice(pg_start, 0, start_y, float(pg_start.width), hit.top)
        if piece:
            pieces.append(piece)
        return _clean_commentary("\n".join(pieces))

    piece = _extract_text_slice(
        pg_start, 0, start_y, float(pg_start.width), float(pg_start.height)
    )
    if piece:
        pieces.append(piece)

    for p in range(start_page + 1, p_end):
        piece = pl_pages[p].extract_text() or ""
        if piece.strip():
            pieces.append(piece)

    pg_end = pl_pages[p_end]
    piece = _extract_text_slice(pg_end, 0, 0, float(pg_end.width), hit.top)
    if piece:
        pieces.append(piece)
    return _clean_commentary("\n".join(pieces))


def _extract_text_slice(page, x0: float, y0: float, x1: float, y1: float) -> str:
    if y1 <= y0 + 0.5:
        return ""
    try:
        cropped = page.crop((x0, y0, x1, y1))
        return (cropped.extract_text() or "").strip()
    except (ValueError, OSError, TypeError):
        return ""


BANNER_RE = re.compile(
    r"(Sprawozdanie\s+za\s+rok\s+20\d{2}"
    r"|Egzamin\s+maturalny\s*[–-]\s*matematyka(?:\.\s*Komentarz)?"
    r"|Strona\s+\d+\s+z\s+\d+"
    r"|^Przykład(?:em)?\s+\d+\.?R?\.?\s*$)",
    re.IGNORECASE | re.MULTILINE,
)


def _clean_commentary(text: str) -> str:
    # Normalize hyphenated line-breaks: "rozwi- \nązania" -> "rozwiązania"
    text = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", text)
    lines = []
    for raw in text.split("\n"):
        line = raw.rstrip()
        if not line.strip():
            lines.append("")
            continue
        if BANNER_RE.fullmatch(line.strip()):
            continue
        lines.append(line)
    # Collapse >=2 blank lines into \n\n for paragraph breaks.
    out = "\n".join(lines)
    out = re.sub(r"\n{3,}", "\n\n", out)
    out = out.strip()
    return out


def qualifying_images_on_page(pl_page) -> list[tuple[float, float, float, float]]:
    """Return qualifying raster-image boxes on a page, sorted top-down."""
    boxes: list[tuple[float, float, float, float]] = []
    seen: set[tuple[float, float, float, float]] = set()
    for im in pl_page.images or []:
        x0 = float(im["x0"])
        x1 = float(im["x1"])
        y0 = float(im["top"])
        y1 = float(im["bottom"])
        w = x1 - x0
        h = y1 - y0
        if w < IMG_MIN_WIDTH_PT or h < IMG_MIN_HEIGHT_PT:
            continue
        key = (round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1))
        if key in seen:
            continue
        seen.add(key)
        boxes.append((x0, y0, x1, y1))
    boxes.sort(key=lambda b: (b[1], b[0]))
    return boxes


def assign_images_to_hits_on_page(
    images: list[tuple[float, float, float, float]],
    page_hits: list[PrzykladHit],
) -> dict[int, list[tuple[float, float, float, float]]]:
    """Assign each image to its owning Przykład by the "heading directly above the image"
    rule.

    Rule:
    - A heading "owns" an image when the heading's top is at most
      ``image.top + IMG_HEADING_ABOVE_TOLERANCE_PT`` (heading is above the image, or the
      image starts slightly before the heading, e.g. CKE embedding the label inside the
      image region).
    - If multiple headings qualify, pick the one with the LARGEST top (nearest to the
      image, i.e. the heading that comes just before the image in reading order).

    Returns ``{przyklad_n: [box, ...]}``.
    """
    result: dict[int, list[tuple[float, float, float, float]]] = {}
    if not page_hits:
        return result
    hits_sorted = sorted(page_hits, key=lambda h: h.top)
    for box in images:
        _x0, y0, _x1, y1 = box
        chosen: PrzykladHit | None = None
        # We want the heading closest to (and at or above) the image's top.
        for hit in hits_sorted:
            if hit.top <= y0 + IMG_HEADING_ABOVE_TOLERANCE_PT:
                chosen = hit
            else:
                break
        if chosen is None:
            continue
        result.setdefault(chosen.przyklad_n, []).append(box)
    return result


def extract_cke_points(commentary: str) -> tuple[int | None, str]:
    """Return (points, confidence) from commentary — best-effort match; None if not found."""
    best_points: int | None = None
    best_conf = "none"
    conf_rank = {"high": 3, "medium": 2, "low": 1, "none": 0}
    for pat, conf in POINT_PHRASES:
        for m in pat.finditer(commentary):
            raw = m.group(1)
            try:
                val = int(raw)
            except ValueError:
                val = WORD_TO_INT.get(raw.lower())
                if val is None:
                    continue
            if conf_rank[conf] > conf_rank[best_conf]:
                best_points = val
                best_conf = conf
            elif conf_rank[conf] == conf_rank[best_conf] and best_points is None:
                best_points = val
    return best_points, best_conf


def crop_image_to_png(
    doc: fitz.Document,
    page_idx: int,
    box: tuple[float, float, float, float],
    dest_png: Path,
) -> tuple[int, int]:
    """Rasterize the clip region and write PNG. Returns (width, height) in pixels."""
    x0, y0, x1, y1 = box
    fitz_page = doc[page_idx]
    clip = fitz.Rect(
        x0 + IMG_INSET_PT,
        y0 + IMG_INSET_PT,
        x1 - IMG_INSET_PT,
        y1 - IMG_INSET_PT,
    ) & fitz_page.rect
    pix = fitz_page.get_pixmap(dpi=PNG_DPI, alpha=False, clip=clip)
    dest_png.parent.mkdir(parents=True, exist_ok=True)
    pix.save(str(dest_png))
    return pix.width, pix.height


def extract_level(
    level_lc: str,
    pl_pages,
    doc: fitz.Document,
    valid_tasks: set[str],
) -> tuple[dict, int, int, int, int]:
    """Run extraction for one level. Returns (manifest_dict, total, png, comm, pts)."""
    hits = collect_przyklad_hits_for_level(pl_pages, level_lc)
    total_przyklad = len(hits)
    png_count = 0
    comm_count = 0
    pts_count = 0
    examples: list[dict] = []
    level_upper = level_lc.upper()

    section_range = PP_SECTION_PAGE_RANGE if level_lc == "pp" else PR_SECTION_PAGE_RANGE

    # Group hits by Przykład number so continuation pages (same n on a later page) merge.
    grouped: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        grouped.setdefault(h.przyklad_n, []).append(h)

    # Process in Przykład-number order (1, 2, 3, ...), selecting the FIRST page as the primary.
    solution_dir = ASSET_ROOT / level_lc / "2022" / "sprawozdanie" / "solution"
    solution_dir.mkdir(parents=True, exist_ok=True)

    sorted_ns = sorted(grouped.keys())

    # Pre-compute image-to-Przykład assignment per page (one pass).
    # page_idx -> {przyklad_n: [boxes...]}
    page_assignments: dict[int, dict[int, list[tuple[float, float, float, float]]]] = {}
    page_hits_by_page: dict[int, list[PrzykladHit]] = {}
    for n, hit_list in grouped.items():
        for h in hit_list:
            page_hits_by_page.setdefault(h.page_idx, []).append(h)
    for pi in range(section_range[0], min(section_range[1], len(pl_pages))):
        page = pl_pages[pi]
        images = qualifying_images_on_page(page)
        if not images:
            continue
        on_page_hits = page_hits_by_page.get(pi, [])
        if on_page_hits:
            page_assignments[pi] = assign_images_to_hits_on_page(images, on_page_hits)
        else:
            # Continuation page with no heading: images belong to the most-recent Przykład.
            page_assignments[pi] = {-1: images}  # sentinel; resolved later

    for idx, n in enumerate(sorted_ns):
        primary = grouped[n][0]
        # Find next Przykład hit in reading order (for commentary end)
        next_hit: PrzykladHit | None = None
        if idx + 1 < len(sorted_ns):
            next_n = sorted_ns[idx + 1]
            next_hit = grouped[next_n][0]
        task_number = task_number_for(level_lc, n)
        if task_number is None or task_number not in valid_tasks:
            examples.append(
                {
                    "example_id": f"2022__{level_lc}__unknown__{n}",
                    "task_number": task_number or "unknown",
                    "task_id": "",
                    "przyklad_n": n,
                    "png_paths": [],
                    "commentary": "",
                    "cke_points": None,
                    "cke_max_points": None,
                    "extraction_confidence": "low",
                    "notes": f"task-number unknown or outside {level_lc}_2022 task set",
                }
            )
            continue
        task_id = f"matura_{level_lc}_2022_{int(task_number):02d}"
        max_pts = task_max_points(level_lc, task_number)

        commentary = extract_commentary(
            pl_pages, primary, next_hit, section_range
        )
        commentary_shared_context = False
        if len(commentary) < 40:
            # Fall back to the preceding-context prose (shared intro for stacked Przykład).
            prev_hit: PrzykladHit | None = None
            if idx > 0:
                prev_n = sorted_ns[idx - 1]
                # Use the LAST page occurrence of previous Przykład so we skip over its full block.
                prev_hit = grouped[prev_n][-1]
            preceding = extract_preceding_context(
                pl_pages, primary, prev_hit, section_range
            )
            if preceding:
                commentary = preceding
                commentary_shared_context = True
        if commentary:
            comm_count += 1
        cke_points, pts_conf = extract_cke_points(commentary)
        if cke_points is not None:
            pts_count += 1

        # Images: collect from (a) primary page assignment[n], (b) grouped[n]'s other
        # pages, (c) continuation pages between primary.page_idx+1 and next_hit.page_idx-1
        # (fully-continuation, no headings there).
        all_png_rel_paths: list[str] = []
        part_idx = 0

        pages_of_this_przyklad = sorted({h.page_idx for h in grouped[n]})

        # Range of pages to walk (primary -> next_hit exclusive).
        end_page = (
            next_hit.page_idx
            if next_hit is not None
            else section_range[1]
        )

        for p_idx in range(primary.page_idx, end_page + 1):
            if p_idx >= len(pl_pages):
                break
            page_assign = page_assignments.get(p_idx, {})
            if -1 in page_assign:
                # Fully-continuation page — attach to this Przykład if previous page was also ours.
                if p_idx > primary.page_idx and all(
                    # any page between primary and this one has no other heading
                    pj not in page_hits_by_page or pj == primary.page_idx or pj in pages_of_this_przyklad
                    for pj in range(primary.page_idx + 1, p_idx + 1)
                ):
                    boxes = page_assign[-1]
                else:
                    boxes = []
            else:
                boxes = page_assign.get(n, [])
            for box in boxes:
                part_idx += 1
                fname = (
                    f"2022__{level_lc}__{task_number}__{n}_{part_idx:02d}.png"
                )
                rel_path = f"solution/{fname}"
                dest_png = solution_dir / fname
                crop_image_to_png(doc, p_idx, box, dest_png)
                all_png_rel_paths.append(rel_path)
                png_count += 1

        confidence = "low"
        notes_parts: list[str] = []
        if all_png_rel_paths and commentary:
            confidence = "high"
        elif all_png_rel_paths:
            confidence = "medium"
            notes_parts.append("commentary empty")
        elif commentary:
            confidence = "low"
            notes_parts.append("no PNG extracted")
        else:
            notes_parts.append("no PNG and no commentary")

        if pts_conf != "none":
            notes_parts.append(f"points={pts_conf}_conf")
        if commentary_shared_context:
            notes_parts.append("commentary is shared context from preceding prose (stacked Przykład)")

        examples.append(
            {
                "example_id": f"2022__{level_lc}__{task_number}__{n}",
                "task_number": task_number,
                "task_id": task_id,
                "przyklad_n": n,
                "png_paths": all_png_rel_paths,
                "commentary": commentary,
                "cke_points": cke_points,
                "cke_max_points": max_pts,
                "extraction_confidence": confidence,
                "notes": "; ".join(notes_parts),
            }
        )

    manifest = {
        "year": 2022,
        "level": level_upper,
        "extraction_method": (
            "2022-specific: raster-image anchor below 'Przykład N.'/'Przykład NR.' "
            "heading; PP/PR split via section banners; commentary = text between hits."
        ),
        "stats": {
            "przyklad_total": total_przyklad,
            "png_extracted": png_count,
            "commentary_extracted": comm_count,
            "points_extracted": pts_count,
        },
        "examples": examples,
    }
    return manifest, total_przyklad, png_count, comm_count, pts_count


def main() -> int:
    if not SPR_PDF.is_file():
        print(f"ERROR: source PDF not found: {SPR_PDF}", file=sys.stderr)
        return 2

    valid_pp = load_task_numbers("pp")
    valid_pr = load_task_numbers("pr")

    print(f"Opening {SPR_PDF}")
    doc = fitz.open(SPR_PDF)
    pdf_bytes = doc.tobytes()
    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            pl_pages = list(pdf.pages)
            print(f"  {len(pl_pages)} pages")

            print("\n=== PP extraction ===")
            pp_manifest, pp_t, pp_p, pp_c, pp_pts = extract_level(
                "pp", pl_pages, doc, valid_pp
            )
            pp_path = ASSET_ROOT / "pp" / "2022" / "sprawozdanie" / "examples.json"
            pp_path.parent.mkdir(parents=True, exist_ok=True)
            pp_path.write_text(
                json.dumps(pp_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(
                f"  PP: przyklad_total={pp_t} png={pp_p} commentary={pp_c} points={pp_pts}"
            )
            print(f"  manifest: {pp_path}")

            print("\n=== PR extraction ===")
            pr_manifest, pr_t, pr_p, pr_c, pr_pts = extract_level(
                "pr", pl_pages, doc, valid_pr
            )
            pr_path = ASSET_ROOT / "pr" / "2022" / "sprawozdanie" / "examples.json"
            pr_path.parent.mkdir(parents=True, exist_ok=True)
            pr_path.write_text(
                json.dumps(pr_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(
                f"  PR: przyklad_total={pr_t} png={pr_p} commentary={pr_c} points={pr_pts}"
            )
            print(f"  manifest: {pr_path}")

            print("\nTotals:")
            print(
                f"  przyklad_total = {pp_t + pr_t}, png_extracted = {pp_p + pr_p}, "
                f"commentary_extracted = {pp_c + pr_c}, points_extracted = {pp_pts + pr_pts}"
            )
    finally:
        doc.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
