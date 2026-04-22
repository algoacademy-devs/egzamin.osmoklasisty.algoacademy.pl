"""Year-2015 sprawozdanie solution extractor — raster-image-anchored.

2015 layout is fundamentally different from 2022 and 2020:

1. **Single continuous Przykład numbering (1..26) spans BOTH levels** — CKE did not use
   the "NR." suffix for PR (introduced in 2018-ish). Instead, PP and PR analysis are
   *interleaved* in the same narrative flow:

   - p14 opens with a brief discussion of PR high-scoring tasks (Zad 1, 3, 5, 6) and
     ends with Przykład 1 as an exemplar of PR Zad 6.
   - p15 begins the UMIEJĘTNOŚCI SPRAWIAJĄCE TRUDNOŚCI section, which analyzes PP
     difficulties first (Zad 27 proof, Zad 34, Zad 28).
   - p21 transitions into PR analysis with "Wyniki matury z matematyki na poziomie
     rozszerzonym..." for Zad 15, 13, 14.
   - p26 returns to PP Zad 31 (word problem).
   - p29 returns to PR Zad 16 (optimization).

2. **No "Analiza jakościowa" banner** (that banner starts 2016+). Levels must be
   inferred from Zadanie-N context + narrative markers.

3. **Solutions are raster PNG images** below each "Przykład N." heading (same model
   as 2022). Widths 100-400pt, heights 80-500pt.

4. **Legacy "formuła do roku 2014" section** (p33-p42) is for the OLD matura formula
   and is OUT OF SCOPE — our task sets are 2015-new-formula only.

Hardcoded Przykład → (level, task_number) mapping (derived from narrative walk
through p14-p30, verified against task lists in matura-app):

    PRZ 1       -> PR Zad 6   (high-score exemplar)
    PRZ 2..7    -> PP Zad 27  (algebra proof)
    PRZ 8..10   -> PP Zad 34  (strategy)
    PRZ 11..13  -> PP Zad 28  (word problem, fractions)
    PRZ 14..16  -> PR Zad 15  (polynomial with arithmetic sequence of roots)
    PRZ 17      -> PR Zad 13  (quadratic with root condition)
    PRZ 18..19  -> PR Zad 14  (stereometry, dihedral angle)
    PRZ 20..24  -> PP Zad 31  (word problem, system of equations)
    PRZ 25..26  -> PR Zad 16  (optimization with derivatives)

Output:

- PNG files: ``data/assets/matura/{level}/2015/sprawozdanie/solution/2015__{level}__{task}__{n}_{NN}.png``
- ``examples.json`` per level at ``data/assets/matura/{level}/2015/sprawozdanie/examples.json``
  with stats + per-example commentary, PNG paths, confidence.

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
SPR_PDF = REPO_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2015.pdf"
ASSET_ROOT = REPO_ROOT / "data" / "assets" / "matura"
TASKS_APP_DIR = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks"

YEAR = 2015

# Range of pages to scan for Przykłady — narrative analysis body only, excluding the
# legacy "formuła do roku 2014" tail.
PRZYKLAD_SCAN_PAGE_RANGE = (13, 32)  # 0-indexed inclusive end-exclusive; pages 14..32

# Przykład -> (level, task_number). Derived manually from narrative walk (see docstring).
PRZYKLAD_MAPPING: dict[int, tuple[str, str]] = {
    1: ("pr", "6"),
    2: ("pp", "27"),
    3: ("pp", "27"),
    4: ("pp", "27"),
    5: ("pp", "27"),
    6: ("pp", "27"),
    7: ("pp", "27"),
    8: ("pp", "34"),
    9: ("pp", "34"),
    10: ("pp", "34"),
    11: ("pp", "28"),
    12: ("pp", "28"),
    13: ("pp", "28"),
    14: ("pr", "15"),
    15: ("pr", "15"),
    16: ("pr", "15"),
    17: ("pr", "13"),
    18: ("pr", "14"),
    19: ("pr", "14"),
    20: ("pp", "31"),
    21: ("pp", "31"),
    22: ("pp", "31"),
    23: ("pp", "31"),
    24: ("pp", "31"),
    25: ("pr", "16"),
    26: ("pr", "16"),
}

# Image qualification thresholds — 2015 raster scans are typically >=100pt wide, >=60pt tall.
# Smaller images are usually pagination banners or inline-math fragments.
IMG_MIN_WIDTH_PT = 150.0
IMG_MIN_HEIGHT_PT = 80.0
IMG_HEADING_ABOVE_TOLERANCE_PT = 120.0
IMG_INSET_PT = 2.0
PNG_DPI = 160

PRZYKLAD_RE = re.compile(r"Przy[kj]ład\s+(\d+)\.")
PRZYKLAD_LABEL_CANDIDATES = ["Przykład {n}.", "Przykladem {n}."]

# CKE point phrases — rare in 2015, same phrasing as other years when present.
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
    (re.compile(r"zdaj[aą]cy\s+otrzyma[łl]\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE), "medium"),
    (re.compile(r"oceniono\s+na\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE), "medium"),
    (re.compile(r"maksymalnie\s+(\d+)\s+punkt", re.IGNORECASE), "medium"),
    (re.compile(r"za\s+(\d+)\s+(?:pkt|punkt[yuaó]*)\b", re.IGNORECASE), "low"),
]

WORD_TO_INT = {"zero": 0, "jeden": 1, "dwa": 2, "trzy": 3, "cztery": 4, "pięć": 5}


@dataclass
class PrzykladHit:
    level: str
    przyklad_n: int
    page_idx: int
    top: float
    bottom: float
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
    path = TASKS_APP_DIR / f"{level_lc}_{YEAR}.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {t["number"] for t in data["tasks"]}


def task_max_points(level_lc: str, task_number: str) -> int | None:
    path = TASKS_APP_DIR / f"{level_lc}_{YEAR}.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for t in data["tasks"]:
        if t["number"] == task_number:
            return int(t["max_points"])
    return None


def locate_przyklad_on_page(page, n: int) -> list[tuple[float, float, str]]:
    """Return list of (top, bottom, label) for line-start 'Przykład N.' headings.

    Rejects inline prose mentions ("ten rodzaj błędu ilustruje przykład 14.") by checking
    that no non-"Przykład" word sits directly to the left on the same visual row. 2015
    uses a two-column layout where Przykład 3 and Przykład 4 (or 5/6) sit on the same
    row — we accept those as genuine headings.

    Returns all qualifying hits (usually 0-1, but two-column layouts can yield 2).
    """
    out: list[tuple[float, float, str]] = []
    words = page.extract_words() or []
    # Digit-only tokens like "3.", "11." that come immediately after a left-column
    # "Przykład" word are part of that sibling heading — not prose. Allow them too.
    digit_dot_re = re.compile(r"^\d+\.?$")
    for template in PRZYKLAD_LABEL_CANDIDATES:
        label = template.format(n=n)
        hits = page.search(label)
        for h in hits:
            h_top = float(h["top"])
            h_x0 = float(h["x0"])
            inline = False
            for w in words:
                w_top = float(w.get("top", 0))
                w_x0 = float(w.get("x0", 0))
                if abs(w_top - h_top) < 1.5 and w_x0 < h_x0 - 2.0:
                    w_text = str(w.get("text", ""))
                    # Skip sibling Przykład heading tokens.
                    if "Przykład" in w_text or "Przykladem" in w_text:
                        continue
                    if digit_dot_re.match(w_text):
                        continue
                    inline = True
                    break
            if inline:
                continue
            out.append((h_top, float(h["bottom"]), label))
    return out


def collect_przyklad_hits(pl_pages) -> list[PrzykladHit]:
    """Walk the narrative page range, collecting Przykład hits in reading order."""
    hits: list[PrzykladHit] = []
    seen: set[tuple[int, int]] = set()
    for pi in range(PRZYKLAD_SCAN_PAGE_RANGE[0], min(PRZYKLAD_SCAN_PAGE_RANGE[1], len(pl_pages))):
        page = pl_pages[pi]
        text = page.extract_text() or ""
        nums_on_page: set[int] = set()
        for m in PRZYKLAD_RE.finditer(text):
            try:
                n = int(m.group(1))
            except ValueError:
                continue
            if n not in PRZYKLAD_MAPPING:
                continue
            nums_on_page.add(n)
        for n in sorted(nums_on_page):
            if (pi, n) in seen:
                continue
            locs = locate_przyklad_on_page(page, n)
            if not locs:
                continue
            # For two-column 'Przykład M. / Przykład N.' co-row layouts we still want
            # only ONE heading for M (the left-column one) and one for N (right) —
            # they come in separately via their own candidates. Keep the topmost.
            locs.sort()
            top, bottom, label = locs[0]
            level, _ = PRZYKLAD_MAPPING[n]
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
    hits.sort(key=lambda h: (h.page_idx, h.top, h.przyklad_n))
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
    r"(\d*\s*Sprawozdanie\s+z\s+egzaminu\s+maturalnego\s+20\d{2}"
    r"|Matematyka\s+\d+"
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
    pl_pages,
    hit: PrzykladHit,
    next_hit: PrzykladHit | None,
) -> str:
    """Text from just after this Przykład heading until the next one (exclusive)."""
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

    section_end = PRZYKLAD_SCAN_PAGE_RANGE[1]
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
) -> str:
    """Fallback commentary: text between previous Przykład's end (or section start) and
    this Przykład's heading. Used when between-hits commentary is empty."""
    pieces: list[str] = []
    section_start = PRZYKLAD_SCAN_PAGE_RANGE[0]
    if prev_hit is not None:
        start_page = prev_hit.page_idx
        start_y = prev_hit.bottom + 1.0
    else:
        start_page = section_start
        start_y = 0.0

    p_end = hit.page_idx
    pg_start = pl_pages[start_page]
    if start_page == p_end:
        piece = _extract_text_slice(pg_start, 0, start_y, float(pg_start.width), hit.top)
        if piece:
            pieces.append(piece)
        return _clean_commentary("\n".join(pieces))

    piece = _extract_text_slice(pg_start, 0, start_y, float(pg_start.width), float(pg_start.height))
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
    """Assign each image to its owning Przykład: nearest heading above (largest top <=
    image.top + tolerance)."""
    result: dict[int, list[tuple[float, float, float, float]]] = {}
    if not page_hits:
        return result
    hits_sorted = sorted(page_hits, key=lambda h: h.top)
    for box in images:
        _x0, y0, _x1, y1 = box
        chosen: PrzykladHit | None = None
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
    clip = (
        fitz.Rect(
            x0 + IMG_INSET_PT,
            y0 + IMG_INSET_PT,
            x1 - IMG_INSET_PT,
            y1 - IMG_INSET_PT,
        )
        & fitz_page.rect
    )
    pix = fitz_page.get_pixmap(dpi=PNG_DPI, alpha=False, clip=clip)
    dest_png.parent.mkdir(parents=True, exist_ok=True)
    pix.save(str(dest_png))
    return pix.width, pix.height


def extract_all(
    pl_pages,
    doc: fitz.Document,
    valid_pp: set[str],
    valid_pr: set[str],
) -> tuple[dict, dict, int, int, int, int]:
    """Run extraction. Returns (pp_manifest, pr_manifest, total_przyklad, png, commentary, pts)."""
    hits = collect_przyklad_hits(pl_pages)
    total_przyklad = len(hits)

    # Group hits by Przykład number (continuation pages share same n).
    grouped: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        grouped.setdefault(h.przyklad_n, []).append(h)

    sorted_ns = sorted(grouped.keys())

    # Pre-compute image-to-Przykład assignment per page (one pass).
    page_assignments: dict[int, dict[int, list[tuple[float, float, float, float]]]] = {}
    page_hits_by_page: dict[int, list[PrzykladHit]] = {}
    for n, hit_list in grouped.items():
        for h in hit_list:
            page_hits_by_page.setdefault(h.page_idx, []).append(h)
    for pi in range(PRZYKLAD_SCAN_PAGE_RANGE[0], min(PRZYKLAD_SCAN_PAGE_RANGE[1], len(pl_pages))):
        page = pl_pages[pi]
        images = qualifying_images_on_page(page)
        if not images:
            continue
        on_page_hits = page_hits_by_page.get(pi, [])
        if on_page_hits:
            page_assignments[pi] = assign_images_to_hits_on_page(images, on_page_hits)
        else:
            page_assignments[pi] = {-1: images}  # continuation sentinel

    # Ensure solution dirs exist.
    for lvl in ("pp", "pr"):
        (ASSET_ROOT / lvl / str(YEAR) / "sprawozdanie" / "solution").mkdir(
            parents=True, exist_ok=True
        )

    examples_per_level: dict[str, list[dict]] = {"pp": [], "pr": []}
    png_count = 0
    comm_count = 0
    pts_count = 0

    for idx, n in enumerate(sorted_ns):
        primary = grouped[n][0]
        level_lc, task_number = PRZYKLAD_MAPPING[n]
        valid_tasks = valid_pp if level_lc == "pp" else valid_pr

        # Next hit in reading order (for commentary end) — regardless of level.
        next_hit: PrzykladHit | None = None
        if idx + 1 < len(sorted_ns):
            next_hit = grouped[sorted_ns[idx + 1]][0]

        if task_number not in valid_tasks:
            examples_per_level[level_lc].append(
                {
                    "example_id": f"{YEAR}__{level_lc}__unknown__{n}",
                    "task_number": task_number,
                    "task_id": "",
                    "przyklad_n": n,
                    "png_paths": [],
                    "commentary": "",
                    "cke_points": None,
                    "cke_max_points": None,
                    "extraction_confidence": "low",
                    "notes": f"task-number {task_number} not in {level_lc}_{YEAR} task set",
                }
            )
            continue

        task_id = f"matura_{level_lc}_{YEAR}_{int(task_number):02d}"
        max_pts = task_max_points(level_lc, task_number)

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
            comm_count += 1
        cke_points, pts_conf = extract_cke_points(commentary)
        if cke_points is not None:
            pts_count += 1

        # Solution dir for this level.
        solution_dir = ASSET_ROOT / level_lc / str(YEAR) / "sprawozdanie" / "solution"

        # Images: collect from primary page (assigned to n) + continuation pages (same n).
        all_png_rel_paths: list[str] = []
        part_idx = 0

        pages_of_this_przyklad = sorted({h.page_idx for h in grouped[n]})
        end_page = next_hit.page_idx if next_hit is not None else PRZYKLAD_SCAN_PAGE_RANGE[1]

        for p_idx in range(primary.page_idx, end_page + 1):
            if p_idx >= len(pl_pages):
                break
            page_assign = page_assignments.get(p_idx, {})
            if -1 in page_assign:
                if p_idx > primary.page_idx and all(
                    pj not in page_hits_by_page
                    or pj == primary.page_idx
                    or pj in pages_of_this_przyklad
                    for pj in range(primary.page_idx + 1, p_idx + 1)
                ):
                    boxes = page_assign[-1]
                else:
                    boxes = []
            else:
                boxes = page_assign.get(n, [])
            for box in boxes:
                part_idx += 1
                fname = f"{YEAR}__{level_lc}__{task_number}__{n}_{part_idx:02d}.png"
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
            notes_parts.append(
                "commentary is shared context from preceding prose (stacked Przykład)"
            )

        examples_per_level[level_lc].append(
            {
                "example_id": f"{YEAR}__{level_lc}__{task_number}__{n}",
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

    pp_manifest = {
        "year": YEAR,
        "level": "PP",
        "extraction_method": (
            f"{YEAR}-specific: continuous Przykład numbering (no NR. suffix); PP/PR "
            "interleaved in narrative — mapping hardcoded from narrative walk; "
            "raster images anchored below 'Przykład N.' heading."
        ),
        "stats": {
            "przyklad_total": sum(1 for n in PRZYKLAD_MAPPING if PRZYKLAD_MAPPING[n][0] == "pp"),
            "przyklad_extracted": len(examples_per_level["pp"]),
            "png_extracted": sum(len(e["png_paths"]) for e in examples_per_level["pp"]),
            "commentary_extracted": sum(1 for e in examples_per_level["pp"] if e["commentary"]),
            "points_extracted": sum(
                1 for e in examples_per_level["pp"] if e["cke_points"] is not None
            ),
        },
        "examples": examples_per_level["pp"],
    }
    pr_manifest = {
        "year": YEAR,
        "level": "PR",
        "extraction_method": pp_manifest["extraction_method"],
        "stats": {
            "przyklad_total": sum(1 for n in PRZYKLAD_MAPPING if PRZYKLAD_MAPPING[n][0] == "pr"),
            "przyklad_extracted": len(examples_per_level["pr"]),
            "png_extracted": sum(len(e["png_paths"]) for e in examples_per_level["pr"]),
            "commentary_extracted": sum(1 for e in examples_per_level["pr"] if e["commentary"]),
            "points_extracted": sum(
                1 for e in examples_per_level["pr"] if e["cke_points"] is not None
            ),
        },
        "examples": examples_per_level["pr"],
    }
    return pp_manifest, pr_manifest, total_przyklad, png_count, comm_count, pts_count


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

            pp_manifest, pr_manifest, total_p, png, comm, pts = extract_all(
                pl_pages, doc, valid_pp, valid_pr
            )

            pp_path = ASSET_ROOT / "pp" / str(YEAR) / "sprawozdanie" / "examples.json"
            pp_path.parent.mkdir(parents=True, exist_ok=True)
            pp_path.write_text(
                json.dumps(pp_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(f"  PP manifest: {pp_path}")
            print(f"  PP stats: {pp_manifest['stats']}")

            pr_path = ASSET_ROOT / "pr" / str(YEAR) / "sprawozdanie" / "examples.json"
            pr_path.parent.mkdir(parents=True, exist_ok=True)
            pr_path.write_text(
                json.dumps(pr_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(f"  PR manifest: {pr_path}")
            print(f"  PR stats: {pr_manifest['stats']}")

            print(f"\nTotals: przyklad={total_p} png={png} commentary={comm} points={pts}")
    finally:
        doc.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
