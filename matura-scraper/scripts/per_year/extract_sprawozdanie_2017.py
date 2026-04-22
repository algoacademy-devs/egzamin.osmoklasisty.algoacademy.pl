"""Year-2017 sprawozdanie solution extractor — forks the 2022 raster-image-anchored
approach with 2017-specific layout rules.

2017 layout quirks (verified by reading the PDF manually; see commit message):

1. **Single-stream narrative with mixed PP+PR tasks.** Unlike 2020/2022, the 2017
   sprawozdanie has no "Analiza jakościowa zadań – poziom podstawowy" section
   containing PP examples. A single stream on pages 15–31 discusses BOTH PP tasks
   (28, 34, 29) and PR tasks (8, 9, 12, 15) under the one "Poziom rozszerzony"
   banner on p15. The level of each Przykład must be inferred from its anchor task,
   not from any page-range section split.
2. **Side-by-side Przykład headings.** CKE often lays out two Przykłady on the same
   text row ("Przykład 5. Przykład 6.", "Przykład 21. Przykład 22.", etc), each
   above its own raster image in a left/right column. The 2022 extractor's
   inline-word detection would reject the right-hand heading because "another word
   is to the left on the same row" — in 2017 that "other word" IS the sibling
   Przykład heading. We must accept multi-column headings and assign images by
   horizontal proximity.
3. **Przykład ⇄ Zadanie association is narrative, not layout.** Only ~8 of 32
   Przykładów have a "Zadanie N." heading anywhere near them — most are bound to
   a task only via inline prose ("W przykładzie 8. popełniono błąd..."). The
   2022 mapping table pattern (hand-verified ranges) fits 2017 perfectly. The
   mapping derived from the narrative:
       Zad 28 (PP) → Przykłady  1 – 7
       Zad 34 (PP) → Przykłady  8 – 11
       Zad 29 (PP) → Przykłady 12 – 18
       Zad  8 (PR) → Przykłady 19 – 22
       Zad  9 (PR) → Przykłady 23 – 27
       Zad 12 (PR) → Przykłady 28 – 29
       Zad 15 (PR) → Przykłady 30 – 32

Output follows the 2022 schema: PNGs plus ``examples.json`` per level.

Idempotent: re-run overwrites PNGs and regenerates manifests.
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
SPR_PDF = REPO_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2017.pdf"
ASSET_ROOT = REPO_ROOT / "data" / "assets" / "matura"
TASKS_APP_DIR = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks"

# Single narrative section containing both PP and PR examples.
# 0-indexed inclusive-exclusive; real pages 15..31 → idx 14..31.
NARRATIVE_PAGE_RANGE = (14, 31)

# Mapping: (level, start_przyklad, end_przyklad, task_number)
# Derived from narrative reading of the PDF (see module docstring).
MAPPING: list[tuple[str, int, int, str]] = [
    ("pp", 1, 7, "28"),
    ("pp", 8, 11, "34"),
    ("pp", 12, 18, "29"),
    ("pr", 19, 22, "8"),
    ("pr", 23, 27, "9"),
    ("pr", 28, 29, "12"),
    ("pr", 30, 32, "15"),
]

# Image qualification thresholds. Handwritten scans in 2017 are >= ~90pt × ~90pt.
# Some narrow right-column images are ~100pt wide so keep a lower width threshold.
IMG_MIN_WIDTH_PT = 90.0
IMG_MIN_HEIGHT_PT = 80.0
IMG_HEADING_ABOVE_TOLERANCE_PT = 120.0
IMG_INSET_PT = 2.0
PNG_DPI = 160

# Row-height tolerance when detecting same-row sibling Przykład headings.
SAME_ROW_TOL_PT = 2.5

# Regexes
PRZYKLAD_RE = re.compile(r"Przykład\s+(\d+)\.")
PRZYKLAD_LABEL_CANDIDATES = ["Przykład {n}.", "Przykładem {n}."]

# CKE point phrases — reused from 2022 extractor (same language, same CKE voice).
POINT_PHRASES = [
    (
        re.compile(
            r"Za\s+takie\s+rozwi[aą]zani[ea]\s+można\s+by[łl]o\s+(?:uzyska[ćc]|otrzyma[ćc]|przyzna[ćc])\s+(?:tylko\s+)?(\d+)\s+punkt",
            re.IGNORECASE,
        ),
        "high",
    ),
    (
        re.compile(
            r"\b(dwa|trzy|cztery|pięć|jeden|zero)\s+punkt[yuaó]*\s+(?:za|były)\s+(?:rozwi[aą]zanie|przyznawane)",
            re.IGNORECASE,
        ),
        "medium",
    ),
    (
        re.compile(
            r"zdaj[aą]cy\s+otrzyma[łl]\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE
        ),
        "medium",
    ),
    (
        re.compile(r"oceniono\s+na\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE),
        "medium",
    ),
    (
        re.compile(r"za\s+(\d+)\s+(?:pkt|punkt[yuaó]*)\b", re.IGNORECASE),
        "low",
    ),
]

WORD_TO_INT = {"zero": 0, "jeden": 1, "dwa": 2, "trzy": 3, "cztery": 4, "pięć": 5}


@dataclass
class PrzykladHit:
    level: str  # "pp" or "pr"
    przyklad_n: int
    page_idx: int
    top: float
    bottom: float
    x0: float
    x1: float
    label: str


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
    path = TASKS_APP_DIR / f"{level_lc}_2017.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {t["number"] for t in data["tasks"]}


def task_max_points(level_lc: str, task_number: str) -> int | None:
    path = TASKS_APP_DIR / f"{level_lc}_2017.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for t in data["tasks"]:
        if t["number"] == task_number:
            return int(t["max_points"])
    return None


def task_meta_for(przyklad_n: int) -> tuple[str, str] | None:
    """Return ``(level, task_number)`` for a Przykład index via the hand-verified
    mapping table. Returns ``None`` if n is outside all ranges (should not happen
    for 2017 since all 32 indices are mapped)."""
    for level, start, end, task in MAPPING:
        if start <= przyklad_n <= end:
            return level, task
    return None


def locate_przyklad_on_page(
    page: pdfplumber.page.Page, n: int
) -> list[tuple[float, float, float, float, str]]:
    """Return all (top, bottom, x0, x1, label) line-start occurrences of
    ``Przykład N.`` on this page.

    Differs from 2022 in two ways:
    1. Returns ALL qualifying hits on the page (not just the first), because a
       single page can contain two side-by-side Przykład N. / Przykład N+1.
       headings on the same line.
    2. Treats sibling Przykład headings on the same row as NOT inline — a word
       to the left is "inline prose" only if it does not itself match
       ``Przykład \\d+\\.``.
    """
    candidates: list[tuple[float, float, float, float, str]] = []
    words = page.extract_words() or []
    for template in PRZYKLAD_LABEL_CANDIDATES:
        label = template.format(n=n)
        hits = page.search(label)
        for h in hits:
            h_top = float(h["top"])
            h_x0 = float(h["x0"])
            # CKE 2017 sometimes writes "Przykład 17. (wykorzystanie pochodnej)
            # Przykład 18. (wykorzystanie przesunięcia...)" on one line — the
            # parenthesized annotations sit BETWEEN the two sibling headings.
            # When any other ``Przykład`` word exists on the same row, the
            # row is a heading row, not narrative prose — accept the hit
            # regardless of intervening annotation words.
            row_has_sibling_przyklad = any(
                abs(float(w.get("top", 0)) - h_top) < SAME_ROW_TOL_PT
                and str(w.get("text", "")) == "Przykład"
                and abs(float(w.get("x0", 0)) - h_x0) > 2.0
                for w in words
            )
            inline = False
            if not row_has_sibling_przyklad:
                for w in words:
                    w_top = float(w.get("top", 0))
                    w_x0 = float(w.get("x0", 0))
                    w_text = str(w.get("text", ""))
                    if abs(w_top - h_top) < SAME_ROW_TOL_PT and w_x0 < h_x0 - 2.0:
                        if not re.fullmatch(r"Przykład|Przykładem|\d+\.?", w_text):
                            inline = True
                            break
            if inline:
                continue
            candidates.append(
                (
                    h_top,
                    float(h["bottom"]),
                    h_x0,
                    float(h["x1"]),
                    label,
                )
            )
    # Deduplicate near-identical hits (pdfplumber sometimes returns overlapping ones).
    unique: list[tuple[float, float, float, float, str]] = []
    for cand in candidates:
        if any(
            abs(cand[0] - u[0]) < 1.5 and abs(cand[2] - u[2]) < 2.0 for u in unique
        ):
            continue
        unique.append(cand)
    return unique


def collect_przyklad_hits(pl_pages: list[pdfplumber.page.Page]) -> list[PrzykladHit]:
    """Walk narrative pages 15..31, collecting all Przykład headings in reading
    order. Level is assigned from the mapping table."""
    hits: list[PrzykladHit] = []
    seen: set[tuple[int, int, int]] = set()  # (page_idx, n, int(x0))
    start_page, end_page = NARRATIVE_PAGE_RANGE
    for pi in range(start_page, end_page):
        if pi >= len(pl_pages):
            break
        page = pl_pages[pi]
        text = page.extract_text() or ""
        nums_on_page: set[int] = set()
        for m in PRZYKLAD_RE.finditer(text):
            try:
                nums_on_page.add(int(m.group(1)))
            except ValueError:
                continue
        for n in sorted(nums_on_page):
            meta = task_meta_for(n)
            if meta is None:
                continue
            level, _task = meta
            locs = locate_przyklad_on_page(page, n)
            for top, bottom, x0, x1, label in locs:
                key = (pi, n, int(x0))
                if key in seen:
                    continue
                seen.add(key)
                hits.append(
                    PrzykladHit(
                        level=level,
                        przyklad_n=n,
                        page_idx=pi,
                        top=top,
                        bottom=bottom,
                        x0=x0,
                        x1=x1,
                        label=label,
                    )
                )
    hits.sort(key=lambda h: (h.page_idx, h.top, h.x0, h.przyklad_n))
    return hits


def _extract_text_slice(page, x0: float, y0: float, x1: float, y1: float) -> str:
    if y1 <= y0 + 0.5:
        return ""
    try:
        cropped = page.crop((x0, y0, x1, y1))
        return (cropped.extract_text() or "").strip()
    except (ValueError, OSError, TypeError):
        return ""


BANNER_RE = re.compile(
    r"(Sprawozdanie\s+z\s+egzaminu\s+maturalnego\s+20\d{2}"
    r"|Matematyka\s+\d+"
    r"|\d+\s+Sprawozdanie\s+z\s+egzaminu\s+maturalnego\s+20\d{2}"
    r"|Egzamin\s+maturalny\s*[–-]\s*matematyka(?:\.\s*Komentarz)?"
    r"|Strona\s+\d+\s+z\s+\d+"
    r"|^Przykład(?:em)?\s+\d+\.?\s*$)",
    re.IGNORECASE | re.MULTILINE,
)


def _clean_commentary(text: str) -> str:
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
    out = "\n".join(lines)
    out = re.sub(r"\n{3,}", "\n\n", out)
    return out.strip()


def extract_commentary(
    pl_pages: list[pdfplumber.page.Page],
    hit: PrzykladHit,
    next_hit: PrzykladHit | None,
) -> str:
    """Text from just after this Przykład heading until the next one.

    For 2017 side-by-side headings: when the next heading is on the SAME ROW
    (same page, same top), there is no commentary between them on that row —
    both headings sit above their column-aligned images. In that case we skip
    ahead to the next-next heading that is actually below in reading order.
    """
    pieces: list[str] = []
    p0 = hit.page_idx
    page0 = pl_pages[p0]
    ph0 = float(page0.height)

    # Same-row sibling: no between-heading commentary at the text level.
    if (
        next_hit is not None
        and next_hit.page_idx == p0
        and abs(next_hit.top - hit.top) < SAME_ROW_TOL_PT
    ):
        return ""

    if next_hit is not None and next_hit.page_idx == p0:
        y_end = next_hit.top
    else:
        y_end = ph0

    first_piece = _extract_text_slice(
        page0, 0, hit.bottom + 1.0, float(page0.width), y_end
    )
    if first_piece:
        pieces.append(first_piece)

    if next_hit is None or next_hit.page_idx == p0:
        return _clean_commentary("\n".join(pieces))

    section_end = NARRATIVE_PAGE_RANGE[1]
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
    pl_pages: list[pdfplumber.page.Page],
    hit: PrzykladHit,
    prev_hit: PrzykladHit | None,
) -> str:
    """Shared intro-prose fallback (stacked Przykłady under one intro)."""
    pieces: list[str] = []
    section_start = NARRATIVE_PAGE_RANGE[0]
    if prev_hit is not None:
        start_page = prev_hit.page_idx
        start_y = prev_hit.bottom + 1.0
    else:
        start_page = section_start
        start_y = 0.0

    p_end = hit.page_idx
    pg_start = pl_pages[start_page]
    if start_page == p_end:
        piece = _extract_text_slice(
            pg_start, 0, start_y, float(pg_start.width), hit.top
        )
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


def qualifying_images_on_page(pl_page) -> list[tuple[float, float, float, float]]:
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
    """Assign each image to the Przykład heading most likely to own it.

    Owner selection combines (a) heading-above-image: heading.top must be
    <= image.top + IMG_HEADING_ABOVE_TOLERANCE_PT; (b) horizontal proximity:
    among qualifying headings, prefer the one whose x0 is closest to the image
    center (handles side-by-side two-column layouts). When only one candidate
    survives (a), take it regardless of (b).
    """
    result: dict[int, list[tuple[float, float, float, float]]] = {}
    if not page_hits:
        return result
    hits_sorted = sorted(page_hits, key=lambda h: (h.top, h.x0))
    for box in images:
        img_x0, y0, img_x1, y1 = box
        img_cx = (img_x0 + img_x1) / 2.0

        # Candidate set: headings physically above this image OR whose top is
        # within a small "embedded heading" slack below the image (rare CKE
        # layout where the heading label sits inside the image region).
        above: list[PrzykladHit] = [
            h
            for h in hits_sorted
            if h.top <= y0 + IMG_HEADING_ABOVE_TOLERANCE_PT
        ]
        if not above:
            continue

        # The image's owner is the heading immediately above it in reading
        # order. Prefer headings with ``top <= y0`` (true "above") — pick the
        # one with the largest such top. Only fall back to slightly-below
        # headings when none are strictly above.
        true_above = [h for h in above if h.top <= y0 + 1.0]
        pool = true_above if true_above else above
        nearest_row_top = max(h.top for h in pool)
        row_candidates = [
            h for h in pool if abs(h.top - nearest_row_top) < SAME_ROW_TOL_PT
        ]
        if len(row_candidates) == 1:
            chosen = row_candidates[0]
        else:
            # Side-by-side headings on the same row — pick by horizontal proximity.
            chosen = min(row_candidates, key=lambda h: abs(h.x0 - img_cx))
        result.setdefault(chosen.przyklad_n, []).append(box)
    return result


def extract_cke_points(commentary: str) -> tuple[int | None, str]:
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


def build_manifests(
    hits: list[PrzykladHit],
    pl_pages: list[pdfplumber.page.Page],
    doc: fitz.Document,
    valid_tasks_by_level: dict[str, set[str]],
) -> tuple[dict[str, dict], dict[str, tuple[int, int, int, int]]]:
    """Single pass over all hits producing per-level manifests."""

    # Pre-compute page-level image assignments.
    page_hits_by_page: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        page_hits_by_page.setdefault(h.page_idx, []).append(h)
    page_assignments: dict[
        int, dict[int, list[tuple[float, float, float, float]]]
    ] = {}
    for pi in range(NARRATIVE_PAGE_RANGE[0], NARRATIVE_PAGE_RANGE[1]):
        if pi >= len(pl_pages):
            break
        page = pl_pages[pi]
        images = qualifying_images_on_page(page)
        if not images:
            continue
        on_page_hits = page_hits_by_page.get(pi, [])
        if on_page_hits:
            page_assignments[pi] = assign_images_to_hits_on_page(images, on_page_hits)
        else:
            # Continuation page — images belong to the most-recent heading.
            page_assignments[pi] = {-1: images}

    # Group by Przykład number so the primary is the first occurrence.
    grouped: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        grouped.setdefault(h.przyklad_n, []).append(h)
    sorted_ns = sorted(grouped.keys())

    # Per-level accumulators.
    per_level_examples: dict[str, list[dict]] = {"pp": [], "pr": []}
    per_level_stats: dict[str, list[int]] = {
        "pp": [0, 0, 0, 0],  # [total, png, comm, pts]
        "pr": [0, 0, 0, 0],
    }

    solution_dirs = {
        level: ASSET_ROOT / level / "2017" / "sprawozdanie" / "solution"
        for level in ("pp", "pr")
    }
    for d in solution_dirs.values():
        d.mkdir(parents=True, exist_ok=True)

    for idx, n in enumerate(sorted_ns):
        primary = grouped[n][0]
        level = primary.level

        # Next hit across all levels for commentary boundaries.
        next_hit: PrzykladHit | None = None
        if idx + 1 < len(sorted_ns):
            next_n = sorted_ns[idx + 1]
            next_hit = grouped[next_n][0]

        meta = task_meta_for(n)
        if meta is None:
            continue
        task_level, task_number = meta
        assert task_level == level
        per_level_stats[level][0] += 1

        if task_number not in valid_tasks_by_level[level]:
            per_level_examples[level].append(
                {
                    "example_id": f"2017__{level}__unknown__{n}",
                    "task_number": task_number,
                    "task_id": "",
                    "przyklad_n": n,
                    "png_paths": [],
                    "commentary": "",
                    "cke_points": None,
                    "cke_max_points": None,
                    "extraction_confidence": "low",
                    "notes": f"task-number {task_number} outside {level}_2017 task set",
                }
            )
            continue

        task_id = f"matura_{level}_2017_{int(task_number):02d}"
        max_pts = task_max_points(level, task_number)

        commentary = extract_commentary(pl_pages, primary, next_hit)
        commentary_shared_context = False
        if len(commentary) < 40:
            prev_hit: PrzykladHit | None = None
            if idx > 0:
                prev_n = sorted_ns[idx - 1]
                prev_hit = grouped[prev_n][-1]
            preceding = extract_preceding_context(pl_pages, primary, prev_hit)
            if preceding:
                commentary = preceding
                commentary_shared_context = True
        if commentary:
            per_level_stats[level][2] += 1
        cke_points, pts_conf = extract_cke_points(commentary)
        if cke_points is not None:
            per_level_stats[level][3] += 1

        all_png_rel_paths: list[str] = []
        part_idx = 0
        pages_of_this = sorted({h.page_idx for h in grouped[n]})
        end_page = (
            next_hit.page_idx if next_hit is not None else NARRATIVE_PAGE_RANGE[1]
        )

        for p_idx in range(primary.page_idx, end_page + 1):
            if p_idx >= len(pl_pages):
                break
            page_assign = page_assignments.get(p_idx, {})
            if -1 in page_assign:
                # Continuation page: only consume if all intervening pages belong
                # to THIS Przykład (no other heading in between).
                if p_idx > primary.page_idx and all(
                    pj not in page_hits_by_page
                    or pj == primary.page_idx
                    or pj in pages_of_this
                    for pj in range(primary.page_idx + 1, p_idx + 1)
                ):
                    boxes = page_assign[-1]
                else:
                    boxes = []
            else:
                boxes = page_assign.get(n, [])
            for box in boxes:
                part_idx += 1
                fname = f"2017__{level}__{task_number}__{n}_{part_idx:02d}.png"
                rel_path = f"solution/{fname}"
                dest_png = solution_dirs[level] / fname
                crop_image_to_png(doc, p_idx, box, dest_png)
                all_png_rel_paths.append(rel_path)
                per_level_stats[level][1] += 1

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
            notes_parts.append(
                "commentary is shared context from preceding prose (stacked Przykład)"
            )

        per_level_examples[level].append(
            {
                "example_id": f"2017__{level}__{task_number}__{n}",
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

    manifests: dict[str, dict] = {}
    stats: dict[str, tuple[int, int, int, int]] = {}
    for level in ("pp", "pr"):
        t, p, c, pts = per_level_stats[level]
        manifests[level] = {
            "year": 2017,
            "level": level.upper(),
            "extraction_method": (
                "2017-specific: single-stream narrative (pages 15–31) covering both "
                "PP and PR tasks; Przykład→Zadanie association via hand-verified "
                "narrative mapping table; raster-image anchor with horizontal "
                "proximity to handle side-by-side sibling headings."
            ),
            "stats": {
                "przyklad_total": t,
                "png_extracted": p,
                "commentary_extracted": c,
                "points_extracted": pts,
            },
            "examples": per_level_examples[level],
        }
        stats[level] = (t, p, c, pts)
    return manifests, stats


def main() -> int:
    if not SPR_PDF.is_file():
        print(f"ERROR: source PDF not found: {SPR_PDF}", file=sys.stderr)
        return 2

    valid = {
        "pp": load_task_numbers("pp"),
        "pr": load_task_numbers("pr"),
    }

    print(f"Opening {SPR_PDF}")
    doc = fitz.open(SPR_PDF)
    pdf_bytes = doc.tobytes()
    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            pl_pages = list(pdf.pages)
            print(f"  {len(pl_pages)} pages")

            hits = collect_przyklad_hits(pl_pages)
            print(f"  collected {len(hits)} Przykład hits")

            manifests, stats = build_manifests(hits, pl_pages, doc, valid)

            for level in ("pp", "pr"):
                out_path = ASSET_ROOT / level / "2017" / "sprawozdanie" / "examples.json"
                out_path.parent.mkdir(parents=True, exist_ok=True)
                out_path.write_text(
                    json.dumps(manifests[level], indent=2, ensure_ascii=False) + "\n",
                    encoding="utf-8",
                )
                t, p, c, pts = stats[level]
                print(
                    f"  {level.upper()}: przyklad_total={t} png={p} commentary={c} points={pts}"
                )
                print(f"  manifest: {out_path}")

            tot_t = sum(s[0] for s in stats.values())
            tot_p = sum(s[1] for s in stats.values())
            tot_c = sum(s[2] for s in stats.values())
            tot_pts = sum(s[3] for s in stats.values())
            print("\nTotals:")
            print(
                f"  przyklad_total = {tot_t}, png_extracted = {tot_p}, "
                f"commentary_extracted = {tot_c}, points_extracted = {tot_pts}"
            )
    finally:
        doc.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
