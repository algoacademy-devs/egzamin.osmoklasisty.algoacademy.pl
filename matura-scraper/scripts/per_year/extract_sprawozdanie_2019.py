"""Year-2019 sprawozdanie solution extractor — raster-image-anchored.

2019 differs from 2022 (the nearest raster-image-layout sibling) in three critical ways:

1. **No "R" suffix on PR Przykład headings.** Both levels use bare ``Przykład N.`` headings
   with a single continuous 1..56 numbering across PP and PR analysis. There is no
   ``Przykład 14R.`` form.
2. **No "Analiza jakościowa zadań – poziom ..." section banners** — 2019 uses implicit
   prose transitions. The PP/PR split is defined by Przykład-number ranges derived from
   the narrative (which task each Przykład illustrates).
3. **The "Problem 'pod lupą'" section breaks the normal PP→PR flow.** It appears mid-PR
   analysis at page 44 and discusses PP zadanie 33 using Przykłads 45..54, after which
   the PR analysis resumes with Przykłady 55..56 about PR zadanie 11.

Narrative-derived Przykład → task mapping (verified by reading pages 16..55):

- Przykład 1..10  → PP zad 29 (geometric proof about angle ASD)
- Przykład 11..20 → PP zad 28 (inequality proof a²+b² ≥ …)
- Przykład 21..32 → PR zad 9  (geometric proof, triangle similarity)
- Przykład 33..44 → PR zad 14 (trigonometric equation; p37 intros "Przykład 33. i 34.")
- Przykład 45..54 → PP zad 33 (pod-lupą: analytical geometry strategy, perpendicular
                                 bisector endpoint)
- Przykład 55..56 → PR zad 11 (mutual position of circles)

There are 71 qualifying raster images on pages 16..55 (>= 150pt wide, >= 80pt tall) —
typical CKE handwritten-scan size. Maisho's universal extractor emitted 0 PNGs for 2019
because only 6 frames passed its vector-rect threshold, mirroring the 2022 story.

Output:

- PNG files: ``data/assets/matura/{level}/2019/sprawozdanie/solution/2019__{level}__{task}__{n}_{NN}.png``
- ``examples.json`` per level matching 2022 schema (stats + per-example commentary, PNG
  paths, confidence).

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
SPR_PDF = REPO_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2019.pdf"
ASSET_ROOT = REPO_ROOT / "data" / "assets" / "matura"
TASKS_APP_DIR = REPO_ROOT.parent / "matura-app" / "src" / "data" / "tasks"

# Year-2019 Przykład → (level, task_number) mapping. Built from narrative.
# Each entry is (start, end_inclusive, level, task_number).
PRZYKLAD_MAPPING: list[tuple[int, int, str, str]] = [
    (1, 10, "pp", "29"),
    (11, 20, "pp", "28"),
    (21, 32, "pr", "9"),
    (33, 44, "pr", "14"),
    (45, 54, "pp", "33"),
    (55, 56, "pr", "11"),
]

# Full Przykład page range to walk for hits + image assignment.
PRZYKLAD_PAGE_RANGE = (15, 56)  # 0-indexed inclusive end-exclusive; covers p16..p55

# Image qualification thresholds — identical to 2022 (same CKE raster size profile).
IMG_MIN_WIDTH_PT = 150.0
IMG_MIN_HEIGHT_PT = 80.0
IMG_HEADING_ABOVE_TOLERANCE_PT = 120.0
IMG_INSET_PT = 2.0
PNG_DPI = 160

# Przykład heading recognition. Both "Przykład N." and "Przykładem N." appear at line
# starts in 2019 (e.g. p32 "Przykładem 25.").
PRZYKLAD_RE = re.compile(r"Przykład(?:em)?\s+(\d+)\.")
PRZYKLAD_LABEL_CANDIDATES = ["Przykład {n}.", "Przykładem {n}."]

# CKE point phrases — unchanged from 2022 detector (same Polish phrasing).
POINT_PHRASES: list[tuple[re.Pattern[str], str]] = [
    (
        re.compile(
            r"Za\s+takie\s+rozwi[aą]zani[ea]\s+można\s+by[łl]o\s+"
            r"(?:uzyska[ćc]|otrzyma[ćc]|przyzna[ćc])\s+(?:tylko\s+)?(\d+)\s+punkt",
            re.IGNORECASE,
        ),
        "high",
    ),
    (
        re.compile(
            r"\b(dwa|trzy|cztery|pięć|jeden|zero)\s+punkt[yuaó]*\s+"
            r"(?:za|były)\s+(?:rozwi[aą]zanie|przyznawane)",
            re.IGNORECASE,
        ),
        "medium",
    ),
    (
        re.compile(r"zdaj[aą]cy\s+otrzyma[łl]\s+(\d+)\s+(?:pkt|punkt)", re.IGNORECASE),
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
    przyklad_n: int
    page_idx: int  # 0-indexed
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
    path = TASKS_APP_DIR / f"{level_lc}_2019.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {t["number"] for t in data["tasks"]}


def task_max_points(level_lc: str, task_number: str) -> int | None:
    path = TASKS_APP_DIR / f"{level_lc}_2019.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for t in data["tasks"]:
        if t["number"] == task_number:
            return int(t["max_points"])
    return None


def lookup_level_and_task(przyklad_n: int) -> tuple[str, str] | None:
    for start, end, level, task in PRZYKLAD_MAPPING:
        if start <= przyklad_n <= end:
            return level, task
    return None


def locate_przyklad_on_page(page, n: int) -> tuple[float, float, str] | None:
    """Return (top, bottom, label) for the line-start ``Przykład N.`` heading.

    Skips inline narrative references (e.g. "(przykład 21.)" earlier in same row). Picks
    the candidate whose row contains no other word to its left.
    """
    best: tuple[float, float, str] | None = None
    words = page.extract_words() or []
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


def collect_przyklad_hits(pl_pages) -> list[PrzykladHit]:
    hits: list[PrzykladHit] = []
    seen: set[tuple[int, int]] = set()
    start, end = PRZYKLAD_PAGE_RANGE
    for pi in range(start, min(end, len(pl_pages))):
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
            loc = locate_przyklad_on_page(page, n)
            if loc is None:
                continue
            top, bottom, label = loc
            hits.append(
                PrzykladHit(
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
    r"(Sprawozdanie\s+(?:za\s+rok\s+20\d{2}|z\s+egzaminu\s+maturalnego\s+20\d{2})"
    r"|Matematyka\s*\d*"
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

    end_page_exclusive = min(next_hit.page_idx, PRZYKLAD_PAGE_RANGE[1])
    for p in range(p0 + 1, end_page_exclusive):
        piece = pl_pages[p].extract_text() or ""
        if piece.strip():
            pieces.append(piece)
    if next_hit.page_idx < PRZYKLAD_PAGE_RANGE[1]:
        pg = pl_pages[next_hit.page_idx]
        last_piece = _extract_text_slice(pg, 0, 0, float(pg.width), next_hit.top)
        if last_piece:
            pieces.append(last_piece)
    return _clean_commentary("\n".join(pieces))


def extract_preceding_context(
    pl_pages,
    hit: PrzykladHit,
    prev_hit: PrzykladHit | None,
) -> str:
    pieces: list[str] = []
    section_start = PRZYKLAD_PAGE_RANGE[0]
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


def build_level_manifest(
    level_lc: str,
    records: list[ExampleRecord],
) -> dict:
    png_count = sum(len(r.png_paths) for r in records)
    comm_count = sum(1 for r in records if r.commentary)
    pts_count = sum(1 for r in records if r.cke_points is not None)
    return {
        "year": 2019,
        "level": level_lc.upper(),
        "extraction_method": (
            "2019-specific: raster-image anchor below 'Przykład N.' heading; no R-suffix "
            "and no 'Analiza jakościowa' section banners, so PP/PR split derived from "
            "narrative-verified Przykład-number mapping (PP={1..20, 45..54}, "
            "PR={21..44, 55..56}). Commentary = text between consecutive hits."
        ),
        "stats": {
            "przyklad_total": len(records),
            "png_extracted": png_count,
            "commentary_extracted": comm_count,
            "points_extracted": pts_count,
        },
        "examples": [
            {
                "example_id": r.example_id,
                "task_number": r.task_number,
                "task_id": r.task_id,
                "przyklad_n": r.przyklad_n,
                "png_paths": r.png_paths,
                "commentary": r.commentary,
                "cke_points": r.cke_points,
                "cke_max_points": r.cke_max_points,
                "extraction_confidence": r.extraction_confidence,
                "notes": r.notes,
            }
            for r in records
        ],
    }


def extract_all(
    pl_pages,
    doc: fitz.Document,
    valid_tasks_pp: set[str],
    valid_tasks_pr: set[str],
) -> tuple[list[ExampleRecord], list[ExampleRecord]]:
    hits = collect_przyklad_hits(pl_pages)
    # Group by Przykład number (continuation pages share a number).
    grouped: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        grouped.setdefault(h.przyklad_n, []).append(h)
    sorted_ns = sorted(grouped.keys())

    # Pre-compute per-page image assignment.
    page_hits_by_page: dict[int, list[PrzykladHit]] = {}
    for h in hits:
        page_hits_by_page.setdefault(h.page_idx, []).append(h)
    page_assignments: dict[int, dict[int, list[tuple[float, float, float, float]]]] = {}
    for pi in range(PRZYKLAD_PAGE_RANGE[0], min(PRZYKLAD_PAGE_RANGE[1], len(pl_pages))):
        page = pl_pages[pi]
        images = qualifying_images_on_page(page)
        if not images:
            continue
        on_page_hits = page_hits_by_page.get(pi, [])
        if on_page_hits:
            page_assignments[pi] = assign_images_to_hits_on_page(images, on_page_hits)
        else:
            page_assignments[pi] = {-1: images}  # continuation-only sentinel

    pp_records: list[ExampleRecord] = []
    pr_records: list[ExampleRecord] = []

    pp_solution_dir = ASSET_ROOT / "pp" / "2019" / "sprawozdanie" / "solution"
    pr_solution_dir = ASSET_ROOT / "pr" / "2019" / "sprawozdanie" / "solution"
    pp_solution_dir.mkdir(parents=True, exist_ok=True)
    pr_solution_dir.mkdir(parents=True, exist_ok=True)

    for idx, n in enumerate(sorted_ns):
        primary = grouped[n][0]
        next_hit: PrzykladHit | None = None
        if idx + 1 < len(sorted_ns):
            next_hit = grouped[sorted_ns[idx + 1]][0]

        lookup = lookup_level_and_task(n)
        if lookup is None:
            note = f"Przykład {n} outside mapped ranges {PRZYKLAD_MAPPING}"
            rec = ExampleRecord(
                example_id=f"2019__unknown__unknown__{n}",
                task_number="unknown",
                task_id="",
                przyklad_n=n,
                level="unknown",
                extraction_confidence="low",
                notes=note,
            )
            pp_records.append(rec)
            continue
        level_lc, task_number = lookup
        valid_tasks = valid_tasks_pp if level_lc == "pp" else valid_tasks_pr
        solution_dir = pp_solution_dir if level_lc == "pp" else pr_solution_dir
        if task_number not in valid_tasks:
            rec = ExampleRecord(
                example_id=f"2019__{level_lc}__{task_number}__{n}",
                task_number=task_number,
                task_id="",
                przyklad_n=n,
                level=level_lc,
                extraction_confidence="low",
                notes=f"task-number {task_number} not in {level_lc}_2019 task set",
            )
            (pp_records if level_lc == "pp" else pr_records).append(rec)
            continue
        task_id = f"matura_{level_lc}_2019_{int(task_number):02d}"
        max_pts = task_max_points(level_lc, task_number)

        commentary = extract_commentary(pl_pages, primary, next_hit)
        commentary_shared_context = False
        if len(commentary) < 40:
            prev_hit: PrzykladHit | None = None
            if idx > 0:
                prev_hit = grouped[sorted_ns[idx - 1]][-1]
            preceding = extract_preceding_context(pl_pages, primary, prev_hit)
            if preceding:
                commentary = preceding
                commentary_shared_context = True
        cke_points, pts_conf = extract_cke_points(commentary)

        # Images: walk primary page through next_hit.page_idx - 1 (or full section end).
        all_png_rel_paths: list[str] = []
        part_idx = 0
        end_page = next_hit.page_idx if next_hit is not None else PRZYKLAD_PAGE_RANGE[1]
        for p_idx in range(primary.page_idx, end_page + 1):
            if p_idx >= len(pl_pages):
                break
            page_assign = page_assignments.get(p_idx, {})
            if -1 in page_assign:
                # Continuation page: attach to this Przykład only if the page is between
                # primary and next-hit and no foreign heading intervenes.
                if p_idx > primary.page_idx:
                    boxes = page_assign[-1]
                else:
                    boxes = []
            else:
                boxes = page_assign.get(n, [])
            for box in boxes:
                part_idx += 1
                fname = f"2019__{level_lc}__{task_number}__{n}_{part_idx:02d}.png"
                rel_path = f"solution/{fname}"
                dest_png = solution_dir / fname
                crop_image_to_png(doc, p_idx, box, dest_png)
                all_png_rel_paths.append(rel_path)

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

        rec = ExampleRecord(
            example_id=f"2019__{level_lc}__{task_number}__{n}",
            task_number=task_number,
            task_id=task_id,
            przyklad_n=n,
            level=level_lc,
            png_paths=all_png_rel_paths,
            commentary=commentary,
            cke_points=cke_points,
            cke_max_points=max_pts,
            extraction_confidence=confidence,
            notes="; ".join(notes_parts),
        )
        if level_lc == "pp":
            pp_records.append(rec)
        else:
            pr_records.append(rec)
    return pp_records, pr_records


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
            print("\n=== 2019 extraction (single pass, level-split per Przykład) ===")
            pp_records, pr_records = extract_all(pl_pages, doc, valid_pp, valid_pr)
            pp_manifest = build_level_manifest("pp", pp_records)
            pr_manifest = build_level_manifest("pr", pr_records)
            pp_path = ASSET_ROOT / "pp" / "2019" / "sprawozdanie" / "examples.json"
            pr_path = ASSET_ROOT / "pr" / "2019" / "sprawozdanie" / "examples.json"
            pp_path.parent.mkdir(parents=True, exist_ok=True)
            pr_path.parent.mkdir(parents=True, exist_ok=True)
            pp_path.write_text(
                json.dumps(pp_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            pr_path.write_text(
                json.dumps(pr_manifest, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            pp_stats = pp_manifest["stats"]
            pr_stats = pr_manifest["stats"]
            print(
                f"  PP: przyklad_total={pp_stats['przyklad_total']} "
                f"png={pp_stats['png_extracted']} "
                f"commentary={pp_stats['commentary_extracted']} "
                f"points={pp_stats['points_extracted']}"
            )
            print(f"  manifest: {pp_path}")
            print(
                f"  PR: przyklad_total={pr_stats['przyklad_total']} "
                f"png={pr_stats['png_extracted']} "
                f"commentary={pr_stats['commentary_extracted']} "
                f"points={pr_stats['points_extracted']}"
            )
            print(f"  manifest: {pr_path}")
            total_t = pp_stats["przyklad_total"] + pr_stats["przyklad_total"]
            total_p = pp_stats["png_extracted"] + pr_stats["png_extracted"]
            total_c = pp_stats["commentary_extracted"] + pr_stats["commentary_extracted"]
            total_pts = pp_stats["points_extracted"] + pr_stats["points_extracted"]
            print("\nTotals:")
            print(
                f"  przyklad_total = {total_t}, png_extracted = {total_p}, "
                f"commentary_extracted = {total_c}, points_extracted = {total_pts}"
            )
    finally:
        doc.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
