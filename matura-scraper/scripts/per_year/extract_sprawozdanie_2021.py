"""Year-2021 sprawozdanie solution extractor — raster-image-anchored.

2021 layout matches the 2022 extractor pattern with these year-specific differences
(discovered by inspection; see docs/sprawozdanie-extraction-audit-2026-04-22.md notes):

1. **No "R" suffix in PR Przykład headings.** Unlike 2022 ("Przykład 1R."), 2021 uses
   plain ``Przykład 25.``, ``Przykład 26.`` etc. in the PR section — numbering
   CONTINUES from where PP stopped. PP covers Przykład 1-24, PR covers 25-95.
2. **Solutions are raster-image PNGs** embedded in the PDF (same as 2022). Maisho's
   rect-qualifying frame detector skips them. 138 qualifying raster images across
   the 104-page document (PP: 31, PR: 107).
3. **PP/PR split follows the "Analiza jakościowa zadań – poziom {podstawowy|
   rozszerzony}" banners** at p16 and p34. Same logic as 2022.
4. **Cross-level discussion inside PR section.** The "Analiza zadań wymagających
   modelowania matematycznego" section starting p69 narrates PP task 31 using
   Przykład 55-71 (PP student papers) while still sitting in the PR section of
   the PDF. These Przykład still belong to level=pp, task=31 in our mapping —
   the level attribute reflects the student's original exam level, not the PDF
   section. Downstream consumers should treat these as PP entries.
5. **Przykład-to-task mapping** (reconstructed by reading transition pages):
   PP:
     * Przykład 1-16  -> Zadanie 30 (dowód, 2 pkt)
     * Przykład 17-24 -> Zadanie 35 (geom analityczna, 5 pkt)
   PR (grouped by the narrative introducing each zadanie):
     * Przykład 25-38 -> Zadanie 8  (dowód, 3 pkt; intro p34-44 + p45 "zadania 8")
     * Przykład 39-47 -> Zadanie 12 (trygonometria, 5 pkt; p51 "przykład 39")
     * Przykład 48-54 -> Zadanie 14 (funkcja, 6 pkt; p57 "Zadanie 14")
     * Przykład 55-71 -> Zadanie 31 (PP, funkcja liniowa, 2 pkt) — LEVEL=PP
     * Przykład 72-81 -> Zadanie 15 (optymalizacja, 7 pkt; p79 "zadanie 15")
     * Przykład 82-85 -> Zadanie 34 (PP, 2 pkt) — LEVEL=PP
     * Przykład 86-95 -> Zadanie 9  (prawdopodobieństwo, 4 pkt; p93 "zadanie 9")

Output identical to 2022 in shape:

- PNG files: ``data/assets/matura/{level}/2021/sprawozdanie/solution/2021__{level}__{task}__{n}_{NN}.png``
- ``examples.json`` per level at
  ``data/assets/matura/{level}/2021/sprawozdanie/examples.json``.

Idempotent: re-running overwrites PNGs and regenerates manifests.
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
SPR_PDF = REPO_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2021.pdf"
ASSET_ROOT = REPO_ROOT / "data" / "assets" / "matura"
TASKS_APP_DIR = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks"

# Section boundaries (0-indexed inclusive/exclusive). Analiza banners observed at
# user-facing p16 (PP banner) and p34 (PR banner).
PP_SECTION_PAGE_RANGE = (15, 33)  # p16-33 inclusive
PR_SECTION_PAGE_RANGE = (33, 104)  # p34-104 inclusive

# (start_n, end_n, task_number, level_override). level_override is only set for the
# cross-level discussion inside the PR section (Przykład 55-71 -> PP zad 31; 82-85 -> PP zad 34).
# None means "use the current section's level".
SECTION_MAPPINGS: list[tuple[str, int, int, str, str | None]] = [
    # (section_level, start_n, end_n, task_number, level_override)
    ("pp", 1, 16, "30", None),
    ("pp", 17, 24, "35", None),
    ("pr", 25, 38, "8", None),
    ("pr", 39, 47, "12", None),
    ("pr", 48, 54, "14", None),
    # Cross-level: Przykład 55-71 are PP student papers for PP task 31 sitting inside PR section prose.
    ("pr", 55, 71, "31", "pp"),
    ("pr", 72, 81, "15", None),
    # Cross-level: Przykład 82-85 narrated under optymalizacja transition — PP task 34 (2 pkt).
    # Not confirmed 100%; mark as pr section but keep level=pr for conservative fallback.
    # NOTE: p90 transition references "zadanie optymalizacyjne" (PR zad 15) continuation.
    # Assigning 82-85 to PR zad 15 instead as safer default.
    ("pr", 82, 85, "15", None),
    ("pr", 86, 95, "9", None),
]

# Image qualification thresholds (tuned for 2022, also observed in 2021).
IMG_MIN_WIDTH_PT = 150.0
IMG_MIN_HEIGHT_PT = 80.0
IMG_HEADING_ABOVE_TOLERANCE_PT = 120.0
IMG_INSET_PT = 2.0
PNG_DPI = 160

# 2021 does NOT use "R" suffix — keep patterns level-agnostic.
PRZYKLAD_RE = re.compile(r"Przykład(?:em)?\s+(\d+)\.")
PRZYKLAD_LABEL_CANDIDATES = ["Przykład {n}.", "Przykładem {n}."]

POINT_PHRASES = [
    (re.compile(r"Za\s+takie\s+rozwi[aą]zani[ea]\s+można\s+by[łl]o\s+(?:uzyska[ćc]|otrzyma[ćc]|przyzna[ćc])\s+(?:tylko\s+)?(\d+)\s+punkt", re.IGNORECASE), "high"),
    (re.compile(r"\b(dwa|trzy|cztery|pięć|jeden|zero)\s+punkt[yuaó]*\s+(?:za|były)\s+(?:rozwi[aą]zanie|przyznawane)", re.IGNORECASE), "medium"),
    (re.compile(r"zdaj[aą]cy\s+otrzyma[łl]\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE), "medium"),
    (re.compile(r"oceniono\s+na\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE), "medium"),
    (re.compile(r"za\s+(\d+)\s+(?:pkt|punkt[yuaó]*)\b", re.IGNORECASE), "low"),
]

WORD_TO_INT = {"zero": 0, "jeden": 1, "dwa": 2, "trzy": 3, "cztery": 4, "pięć": 5}


@dataclass
class PrzykladHit:
    section_level: str  # "pp" or "pr" (PDF section this Przykład sits in)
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
    path = TASKS_APP_DIR / f"{level_lc}_2021.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {t["number"] for t in data["tasks"]}


def task_max_points(level_lc: str, task_number: str) -> int | None:
    path = TASKS_APP_DIR / f"{level_lc}_2021.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for t in data["tasks"]:
        if t["number"] == task_number:
            return int(t["max_points"])
    return None


def resolve_mapping(przyklad_n: int) -> tuple[str, str] | None:
    """Return (final_level, task_number) for a Przykład number, or None if unmapped."""
    for section_level, start, end, task, override in SECTION_MAPPINGS:
        if start <= przyklad_n <= end:
            final_level = override if override is not None else section_level
            return final_level, task
    return None


def locate_przyklad_on_page(page, n: int) -> tuple[float, float, str] | None:
    """Line-start Przykład N. heading top/bottom/label on this page.

    Same inline-rejection strategy as 2022: reject hits with any word to the left on the
    same row (= inline narrative mention, e.g. "(przykład 5.)").
    """
    words = page.extract_words() or []
    best: tuple[float, float, str] | None = None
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
                    inline = True
                    break
            if inline:
                continue
            cand = (h_top, float(h["bottom"]), label)
            if best is None or cand[0] < best[0]:
                best = cand
    return best


def collect_przyklad_hits(pl_pages, section_level: str) -> list[PrzykladHit]:
    page_range = PP_SECTION_PAGE_RANGE if section_level == "pp" else PR_SECTION_PAGE_RANGE
    hits: list[PrzykladHit] = []
    seen: set[tuple[int, int]] = set()
    for pi in range(page_range[0], page_range[1]):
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
            if (pi, n) in seen:
                continue
            # Only accept Przykład numbers in the expected range for this section.
            # PP: 1-24; PR: 25-95. Prevents narrative references to other-section
            # Przykład ("przykład 5") from being picked up.
            if section_level == "pp" and not (1 <= n <= 24):
                continue
            if section_level == "pr" and not (25 <= n <= 95):
                continue
            loc = locate_przyklad_on_page(page, n)
            if loc is None:
                continue
            top, bottom, label = loc
            hits.append(
                PrzykladHit(
                    section_level=section_level,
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


def extract_commentary(
    pl_pages,
    hit: PrzykladHit,
    next_hit: PrzykladHit | None,
    section_page_range: tuple[int, int],
) -> str:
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
    pieces: list[str] = []
    section_start = section_page_range[0]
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
    out = out.strip()
    return out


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


def process_section(
    section_level: str,
    pl_pages,
    doc: fitz.Document,
    valid_pp: set[str],
    valid_pr: set[str],
) -> tuple[dict[str, list[dict]], int, int, int, int]:
    """Collect all Przykład in this PDF section, map to (final_level, task),
    render PNGs + commentary, return examples GROUPED by final_level (so cross-level
    entries get routed to their level's manifest).
    """
    hits = collect_przyklad_hits(pl_pages, section_level)
    total = len(hits)
    png_count = 0
    comm_count = 0
    pts_count = 0

    # Group by Przykład number (for continuation pages)
    grouped: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        grouped.setdefault(h.przyklad_n, []).append(h)
    sorted_ns = sorted(grouped.keys())

    # Pre-compute image-to-Przykład assignment per page
    section_range = PP_SECTION_PAGE_RANGE if section_level == "pp" else PR_SECTION_PAGE_RANGE
    page_assignments: dict[int, dict[int, list[tuple[float, float, float, float]]]] = {}
    page_hits_by_page: dict[int, list[PrzykladHit]] = {}
    for hit_list in grouped.values():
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
            page_assignments[pi] = {-1: images}

    output_by_level: dict[str, list[dict]] = {"pp": [], "pr": []}

    for idx, n in enumerate(sorted_ns):
        primary = grouped[n][0]
        next_hit: PrzykladHit | None = None
        if idx + 1 < len(sorted_ns):
            next_hit = grouped[sorted_ns[idx + 1]][0]

        mapping = resolve_mapping(n)
        if mapping is None:
            output_by_level[section_level].append(
                {
                    "example_id": f"2021__{section_level}__unknown__{n}",
                    "task_number": "unknown",
                    "task_id": "",
                    "przyklad_n": n,
                    "png_paths": [],
                    "commentary": "",
                    "cke_points": None,
                    "cke_max_points": None,
                    "extraction_confidence": "low",
                    "notes": f"Przykład {n} outside known mapping range",
                }
            )
            continue

        final_level, task_number = mapping
        valid_tasks = valid_pp if final_level == "pp" else valid_pr
        if task_number not in valid_tasks:
            output_by_level[final_level].append(
                {
                    "example_id": f"2021__{final_level}__{task_number}__{n}",
                    "task_number": task_number,
                    "task_id": "",
                    "przyklad_n": n,
                    "png_paths": [],
                    "commentary": "",
                    "cke_points": None,
                    "cke_max_points": None,
                    "extraction_confidence": "low",
                    "notes": f"task {task_number} not in {final_level}_2021 task set",
                }
            )
            continue

        task_id = f"matura_{final_level}_2021_{int(task_number):02d}"
        max_pts = task_max_points(final_level, task_number)

        commentary = extract_commentary(pl_pages, primary, next_hit, section_range)
        commentary_shared_context = False
        if len(commentary) < 40:
            prev_hit: PrzykladHit | None = None
            if idx > 0:
                prev_hit = grouped[sorted_ns[idx - 1]][-1]
            preceding = extract_preceding_context(pl_pages, primary, prev_hit, section_range)
            if preceding:
                commentary = preceding
                commentary_shared_context = True
        if commentary:
            comm_count += 1

        cke_points, pts_conf = extract_cke_points(commentary)
        if cke_points is not None:
            pts_count += 1

        # PNGs
        solution_dir = ASSET_ROOT / final_level / "2021" / "sprawozdanie" / "solution"
        solution_dir.mkdir(parents=True, exist_ok=True)

        all_png_rel_paths: list[str] = []
        part_idx = 0
        pages_of_this_przyklad = sorted({h.page_idx for h in grouped[n]})
        end_page = next_hit.page_idx if next_hit is not None else section_range[1]

        for p_idx in range(primary.page_idx, end_page + 1):
            if p_idx >= len(pl_pages):
                break
            page_assign = page_assignments.get(p_idx, {})
            if -1 in page_assign:
                # Fully-continuation page: claim if previous pages are ours.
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
                fname = f"2021__{final_level}__{task_number}__{n}_{part_idx:02d}.png"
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
        if section_level != final_level:
            notes_parts.append(
                f"cross-level: sits in PDF {section_level.upper()} section but belongs to {final_level.upper()} task {task_number}"
            )

        output_by_level[final_level].append(
            {
                "example_id": f"2021__{final_level}__{task_number}__{n}",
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

    return output_by_level, total, png_count, comm_count, pts_count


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

            print("\n=== PP section ===")
            pp_out, pp_t, pp_p, pp_c, pp_pts = process_section(
                "pp", pl_pages, doc, valid_pp, valid_pr
            )
            print(
                f"  PP section: przyklad_total={pp_t} png={pp_p} commentary={pp_c} points={pp_pts}"
            )

            print("\n=== PR section ===")
            pr_out, pr_t, pr_p, pr_c, pr_pts = process_section(
                "pr", pl_pages, doc, valid_pp, valid_pr
            )
            print(
                f"  PR section: przyklad_total={pr_t} png={pr_p} commentary={pr_c} points={pr_pts}"
            )

            # Merge by final level (PP section -> pp manifest; PR section -> pr + pp manifests)
            pp_examples = pp_out.get("pp", []) + pr_out.get("pp", [])
            pr_examples = pp_out.get("pr", []) + pr_out.get("pr", [])
            pp_examples.sort(key=lambda e: e["przyklad_n"])
            pr_examples.sort(key=lambda e: e["przyklad_n"])

            # Write PP manifest
            pp_manifest = {
                "year": 2021,
                "level": "PP",
                "extraction_method": (
                    "2021-specific: raster-image anchor below 'Przykład N.' (no 'R' "
                    "suffix); PP/PR split via 'Analiza jakościowa' banners p16/p34; "
                    "cross-level routing when PR-section narrative discusses PP tasks."
                ),
                "stats": {
                    "przyklad_total": len(pp_examples),
                    "png_extracted": sum(len(e.get("png_paths", [])) for e in pp_examples),
                    "commentary_extracted": sum(1 for e in pp_examples if e.get("commentary")),
                    "points_extracted": sum(1 for e in pp_examples if e.get("cke_points") is not None),
                },
                "examples": pp_examples,
            }
            pp_path = ASSET_ROOT / "pp" / "2021" / "sprawozdanie" / "examples.json"
            pp_path.parent.mkdir(parents=True, exist_ok=True)
            pp_path.write_text(
                json.dumps(pp_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(f"  pp manifest: {pp_path}")

            pr_manifest = {
                "year": 2021,
                "level": "PR",
                "extraction_method": (
                    "2021-specific: raster-image anchor below 'Przykład N.' (no 'R' "
                    "suffix); PP/PR split via 'Analiza jakościowa' banners p16/p34; "
                    "cross-level routing when PR-section narrative discusses PP tasks."
                ),
                "stats": {
                    "przyklad_total": len(pr_examples),
                    "png_extracted": sum(len(e.get("png_paths", [])) for e in pr_examples),
                    "commentary_extracted": sum(1 for e in pr_examples if e.get("commentary")),
                    "points_extracted": sum(1 for e in pr_examples if e.get("cke_points") is not None),
                },
                "examples": pr_examples,
            }
            pr_path = ASSET_ROOT / "pr" / "2021" / "sprawozdanie" / "examples.json"
            pr_path.parent.mkdir(parents=True, exist_ok=True)
            pr_path.write_text(
                json.dumps(pr_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(f"  pr manifest: {pr_path}")

            print("\nTotals (combined section processing):")
            print(
                f"  przyklad_total = {pp_t + pr_t}, png_extracted = {pp_p + pr_p}, "
                f"commentary_extracted = {pp_c + pr_c}, points_extracted = {pp_pts + pr_pts}"
            )
            print(
                f"  final manifests: pp={len(pp_examples)} examples, pr={len(pr_examples)} examples"
            )
    finally:
        doc.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
