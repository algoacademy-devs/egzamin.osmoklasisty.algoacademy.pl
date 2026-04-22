"""2025 sprawozdanie extractor — Przykład handwritten-solution crops + examiner commentary.

Year-specific script.  Unlike 2018/2020 (which have vector rect frames around handwriting),
the 2025 PDF embeds student-solution scans as **raster images** (``page.images``).  Maisho's
``extract_sprawozdanie_solutions`` qualifies frames only from ``page.rects`` and therefore emits
1 PNG for 2025 despite 61 Przykład mentions — this extractor plugs that gap without mutating
her module.

Approach:

1. Enumerate ``Przykład N.`` (PP) and ``Przykład NR.`` (PR) heading occurrences on every page,
   keeping only those at the left margin (``x0 ≈ 71``) — inline references in commentary sit at
   other x positions.  Also detect combined headings (``Przykład 18R i 19R.``) and expand them.
2. For each heading, locate the **first non-footer image** whose top is within a short vertical
   gap below the heading's bottom.  The crop is the image rectangle (with a small inset removed
   if needed), rendered at 200 DPI via PyMuPDF.
3. Commentary for each Przykład runs from the bottom of its image to the top of the next
   Przykład heading (or end of the section).  Multi-page commentary is concatenated.  Text is
   preserved as-extracted (Polish + math ligatures intact).
4. Task number inferred via nearest-preceding ``Zadanie/W zadaniu/zadaniu X.`` (Maisho's regex,
   cumulative across pages).  Resolved against ``matura-app/src/data/tasks/{pp,pr}_2025.json``;
   unresolved task numbers still get an entry with ``task_id: null``.
5. Per-Przykład ``cke_points`` / ``cke_max_points`` are **not** reliably announced in 2025
   commentary (free-form phrasing like "uzyskiwali 2 punkty"); we emit them when a confident
   regex match is present and otherwise leave ``null``.

Outputs (gitignored tree):

- ``data/assets/matura/{pp,pr}/2025/sprawozdanie/solution/2025__{level}__{task}__{n}_01.png``
- ``data/assets/matura/{pp,pr}/2025/sprawozdanie/examples.json`` (one per level)

Idempotent: existing PNGs are re-rendered on every run (cheap; keeps output deterministic).
"""

from __future__ import annotations

import io
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import fitz
import pdfplumber

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

SCRIPT_DIR = Path(__file__).resolve().parent
SCRAPER_ROOT = SCRIPT_DIR.parent.parent  # matura-scraper/
REPO_ROOT = SCRAPER_ROOT.parent  # monorepo root
PDF_PATH = SCRAPER_ROOT / "data" / "raw" / "matura" / "sprawozdanie_2025.pdf"
PP_TASKS_JSON = REPO_ROOT / "matura-app" / "src" / "data" / "tasks" / "pp_2025.json"
PR_TASKS_JSON = REPO_ROOT / "matura-app" / "src" / "data" / "tasks" / "pr_2025.json"
ASSETS_ROOT = SCRAPER_ROOT / "data" / "assets" / "matura"

YEAR = 2025
RENDER_DPI = 200

# ---------------------------------------------------------------------------
# Regexes
# ---------------------------------------------------------------------------

# Heading patterns (as they appear in the PDF text).
# Combined PR headings: "Przykład 18R i 19R.", "Przykład 18R, 19R i 20R."
_RE_HEADING_COMBINED = re.compile(
    r"Przykład\s+(\d+)R(?:\s*[i,]\s*\d+R)+\s*\.",
)
_RE_HEADING_SINGLE = re.compile(r"Przykład\s+(\d+)(R?)\s*\.")

# Nearest-preceding task context (matches Maisho's extractor).
_CONTEXT_TASK_RE = re.compile(
    r"(?:^|[\s(])(?:Zadanie|W zadaniu|w zadaniu|Do zadania|do zadania|"
    r"Zadania|z zadania|zadaniu)\s+(\d+(?:\.\d+)?)\s*\.",
    re.IGNORECASE | re.MULTILINE,
)

# Point-extraction patterns.  The 2025 CKE corpus announces per-Przykład points in free-form
# prose rather than a structured "Oceniono na X pkt.".  We only match two high-confidence forms:
#   "uzyskiwali N punkt(y/ów)" or "otrzymał N pkt"
# within a tight context window; anything else stays `null`.
_PT_RE_UZYSKAL = re.compile(
    r"(?:uzyska[łl]i?|otrzyma[łl]i?|uzyska[łl]o?|otrzyma[łl]o?)\s+"
    r"(?:maksymalnie\s+)?(\d+)\s+punkt(?:y|ów|)",
    re.IGNORECASE,
)

# ---------------------------------------------------------------------------
# Constants derived from 2025 PDF inspection
# ---------------------------------------------------------------------------

# Footer logo image size, filtered out.  Occurs 45× in this PDF at (71, ~774, 91×31).
_FOOTER_IMG_MAX_W = 100
_FOOTER_IMG_MAX_H = 40

# Heading line x0.  PP section and PR section both use x0≈71 for standalone headings;
# inline "Przykład N." references in commentary appear at other x positions.
_HEADING_MARGIN_X0 = 71.0
_HEADING_MARGIN_TOLERANCE = 4.0

# Max vertical gap between heading bottom and image top for the image to "belong" to the heading.
# Observed gap in 2025 is ~2pt; allow up to 40pt for safety.
_HEADING_TO_IMAGE_GAP_MAX = 40.0

# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------


@dataclass(slots=True)
class PrzykladAnchor:
    """One Przykład heading occurrence on a specific page.

    ``combined_with`` lists the other Przykład numbers sharing the same heading line
    (e.g. ``[19]`` when this anchor is for Przykład 18R under "Przykład 18R i 19R.").
    """

    przyklad_n: int
    level: str  # "pp" or "pr"
    page_idx: int  # 0-based
    heading_top: float
    heading_bottom: float
    combined_with: list[int] = field(default_factory=list)


@dataclass(slots=True)
class ExtractedExample:
    example_id: str
    task_number: str | None
    task_id: str | None
    przyklad_n: int
    level: str  # "PP" or "PR"
    png_paths: list[str]  # relative to sprawozdanie/ dir
    commentary: str
    cke_points: int | None
    cke_max_points: int | None
    extraction_confidence: str  # "high" | "medium" | "low"
    notes: str


# ---------------------------------------------------------------------------
# Heading discovery
# ---------------------------------------------------------------------------


def _is_main_image(img: dict[str, Any]) -> bool:
    """Drop footer logo (``~91×31`` at page bottom) and other tiny decorations."""
    w = float(img.get("width", 0))
    h = float(img.get("height", 0))
    return not (w <= _FOOTER_IMG_MAX_W and h <= _FOOTER_IMG_MAX_H)


def _heading_search_with_x0_filter(
    page: Any, label: str
) -> list[dict[str, float]]:
    """Return heading hits where x0 is at the left margin (standalone heading)."""
    out: list[dict[str, float]] = []
    for hit in page.search(label) or []:
        x0 = float(hit["x0"])
        if abs(x0 - _HEADING_MARGIN_X0) <= _HEADING_MARGIN_TOLERANCE:
            out.append(hit)
    return out


def _collect_heading_anchors(pl_pages: list[Any]) -> list[PrzykladAnchor]:
    """Walk every page; find left-margin Przykład headings, expand combined ones.

    Headings are deduped by ``(page_idx, heading_top, przyklad_n)``.  Combined headings
    (``Przykład 18R i 19R.``) emit one anchor per listed Przykład, all sharing the same
    heading-top coordinates; the first anchor in the combined group carries ``combined_with``.
    """
    anchors: list[PrzykladAnchor] = []
    seen: set[tuple[int, int, int]] = set()  # (page_idx, top_rounded, przyklad_n)

    for page_idx, page in enumerate(pl_pages):
        text = page.extract_text() or ""

        # 1) Combined headings first — they shadow the single-number search.
        for m in _RE_HEADING_COMBINED.finditer(text):
            raw = m.group(0)
            # Find the combined heading's position via pdfplumber search.
            # We search the exact slice (up to some safe length) and filter by x0.
            hits = _heading_search_with_x0_filter(page, raw)
            if not hits:
                # Fallback: search just the first two tokens (e.g. "Przykład 18R") to anchor.
                short = f"Przykład {m.group(1)}R"
                hits = _heading_search_with_x0_filter(page, short)
            if not hits:
                continue
            h = hits[0]
            top = float(h["top"])
            bottom = float(h["bottom"])

            # Enumerate the Przykład numbers inside the combined phrase.
            combined_nums = [
                int(n) for n in re.findall(r"(\d+)R", raw)
            ]
            if not combined_nums:
                continue

            primary = combined_nums[0]
            for n in combined_nums:
                key = (page_idx, round(top), n)
                if key in seen:
                    continue
                seen.add(key)
                anchors.append(
                    PrzykladAnchor(
                        przyklad_n=n,
                        level="pr",  # combined headings observed only in PR
                        page_idx=page_idx,
                        heading_top=top,
                        heading_bottom=bottom,
                        combined_with=[
                            other for other in combined_nums if other != n
                        ]
                        if n == primary
                        else [],
                    )
                )

        # 2) Single headings — "Przykład 1." or "Przykład 14R.".
        for m in _RE_HEADING_SINGLE.finditer(text):
            n = int(m.group(1))
            suffix = m.group(2)  # "" or "R"
            # Skip if this number is already captured as part of a combined heading at same top.
            label_full = f"Przykład {n}{suffix}."
            hits = _heading_search_with_x0_filter(page, label_full)
            if not hits:
                continue
            # pdfplumber search matches substrings — e.g. "Przykład 1." matches "Przykład 11.".
            # Guard: only keep a hit if the character immediately after "N" is not a digit.
            for h in hits:
                top = float(h["top"])
                bottom = float(h["bottom"])
                # Also filter: single-number heading must not be inside a combined heading
                # at (roughly) the same top on this page.
                collision = any(
                    a.page_idx == page_idx
                    and abs(a.heading_top - top) < 2.0
                    and a.przyklad_n != n
                    for a in anchors
                )
                if collision and suffix == "R":
                    # Likely the combined heading's secondary number — already captured.
                    continue

                key = (page_idx, round(top), n)
                if key in seen:
                    continue

                # Validate: this must be a STANDALONE heading — the line should contain only
                # "Przykład N." (or "Przykład NR.") with no continuation text.  Inline mentions
                # like "Przykład 3R. przedstawia poprawne rozwiązanie..." also start at x0=71
                # but have follow-on words on the same row.
                words = page.extract_words() or []
                line_words = [
                    ww
                    for ww in words
                    if abs(float(ww["top"]) - top) < 2.0
                ]
                line_words.sort(key=lambda ww: float(ww["x0"]))
                # Build the line text from words, separated by a single space.
                line_text = " ".join(w["text"] for w in line_words).strip()
                # Allowed shapes:
                #   "Przykład N."      (single)
                #   "Przykład NR."     (single PR)
                # Combined headings ("Przykład 18R i 19R.") are handled separately above.
                expected = f"Przykład {n}{suffix}."
                if line_text != expected:
                    continue

                seen.add(key)
                anchors.append(
                    PrzykladAnchor(
                        przyklad_n=n,
                        level="pr" if suffix == "R" else "pp",
                        page_idx=page_idx,
                        heading_top=top,
                        heading_bottom=bottom,
                    )
                )

    anchors.sort(key=lambda a: (a.page_idx, a.heading_top))
    return anchors


# ---------------------------------------------------------------------------
# Image-to-heading association
# ---------------------------------------------------------------------------


def _find_solution_images_for_anchor(
    pl_pages: list[Any],
    anchor: PrzykladAnchor,
    next_anchor: PrzykladAnchor | None,
) -> list[tuple[int, float, float, float, float]]:
    """Return list of (page_idx, x0, top, x1, bottom) for the images that are this Przykład's solution.

    The first image below the heading (on the same page) is always claimed.  If the anchor is a
    "combined" heading pointing to multiple Przykłady AND multiple images are side-by-side at
    the same top, all are claimed as one composite (the caller may choose to render them as a
    single composite crop).

    Continuation onto subsequent pages happens implicitly: if the next anchor is on a later page
    and there are images between them on intermediate pages, those are included.
    """
    claimed: list[tuple[int, float, float, float, float]] = []
    page = pl_pages[anchor.page_idx]

    images = [img for img in page.images if _is_main_image(img)]
    # Sort by (top, x0) so we scan top→bottom.
    images.sort(key=lambda i: (float(i["top"]), float(i["x0"])))

    # Bound on same page: either next anchor's top or end of page.
    if next_anchor is not None and next_anchor.page_idx == anchor.page_idx:
        page_bound_top = next_anchor.heading_top
    else:
        page_bound_top = float(page.height)

    # Find images whose top is:
    #   - greater than anchor.heading_bottom - 2 (allow tiny negative gap for rounding)
    #   - less than page_bound_top - 2
    for img in images:
        img_top = float(img["top"])
        img_bottom = img_top + float(img["height"])
        if img_top < anchor.heading_bottom - 2.0:
            continue
        if img_top > page_bound_top - 2.0:
            break
        # Heuristic tighter bound: first image claimed must be close to the heading.
        if not claimed and img_top - anchor.heading_bottom > _HEADING_TO_IMAGE_GAP_MAX:
            # Heading has no image on this page (text-only commentary block); bail.
            return []
        claimed.append(
            (
                anchor.page_idx,
                float(img["x0"]),
                img_top,
                float(img["x0"]) + float(img["width"]),
                img_bottom,
            )
        )
        # For single-Przykład anchors, stop after the first claimed image.  The rest belong
        # to subsequent Przykłady on the same page.
        if not anchor.combined_with:
            break

    # Continuation across pages: if next_anchor is on a later page, also grab main images
    # from intermediate pages (and partial main images on next_anchor's page before its top).
    if next_anchor is None:
        return claimed
    if next_anchor.page_idx == anchor.page_idx:
        return claimed

    # Intermediate pages: all main images.
    for p_idx in range(anchor.page_idx + 1, next_anchor.page_idx):
        page_p = pl_pages[p_idx]
        for img in page_p.images:
            if not _is_main_image(img):
                continue
            claimed.append(
                (
                    p_idx,
                    float(img["x0"]),
                    float(img["top"]),
                    float(img["x0"]) + float(img["width"]),
                    float(img["top"]) + float(img["height"]),
                )
            )

    # Final page (next anchor's page): main images above next anchor's heading top.
    page_p = pl_pages[next_anchor.page_idx]
    for img in page_p.images:
        if not _is_main_image(img):
            continue
        img_top = float(img["top"])
        if img_top >= next_anchor.heading_top - 2.0:
            continue
        claimed.append(
            (
                next_anchor.page_idx,
                float(img["x0"]),
                img_top,
                float(img["x0"]) + float(img["width"]),
                img_top + float(img["height"]),
            )
        )

    return claimed


# ---------------------------------------------------------------------------
# Commentary extraction
# ---------------------------------------------------------------------------


# Recurring banner/footer lines we strip from commentary chunks.
_BANNER_LINES = {
    "Sprawozdanie za rok 2025",
    "Egzamin maturalny – matematyka. Komentarz",
}
_FOOTER_RE = re.compile(r"^Strona\s+\d+\s*z\s*\d+\s*$")


def _strip_banners(text: str) -> str:
    """Remove well-known page banner and footer lines that pdfplumber re-emits per page."""
    out_lines: list[str] = []
    for line in text.splitlines():
        s = line.strip()
        if not s:
            out_lines.append(line)
            continue
        if s in _BANNER_LINES:
            continue
        if _FOOTER_RE.match(s):
            continue
        out_lines.append(line)
    # Collapse 3+ consecutive newlines to 2.
    cleaned = "\n".join(out_lines)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def _extract_commentary_text(
    pl_pages: list[Any],
    anchor: PrzykladAnchor,
    next_anchor: PrzykladAnchor | None,
    images_claimed: list[tuple[int, float, float, float, float]],
) -> str:
    """Plain commentary text from the bottom of the LAST claimed image to the next heading.

    Falls back to text between heading bottom and next heading top if no image was claimed.
    Strips per-page banners ("Sprawozdanie za rok 2025", "Egzamin maturalny – matematyka.
    Komentarz") and footer ("Strona N z 87") so the surviving prose is actually examiner text.
    """
    # Body band excludes the 50pt header strip and 30pt footer strip on every page.
    HEADER_STRIP_PT = 56.0
    FOOTER_STRIP_PT = 30.0

    if not images_claimed:
        # Text-only block (no image found).  Capture from heading bottom to next heading.
        start_page = anchor.page_idx
        start_y = anchor.heading_bottom + 2.0
    else:
        last_pg, _, _, _, last_bottom = images_claimed[-1]
        start_page = last_pg
        start_y = last_bottom + 2.0

    if next_anchor is None:
        end_page = len(pl_pages) - 1
        end_y = float(pl_pages[end_page].height) - FOOTER_STRIP_PT
    else:
        end_page = next_anchor.page_idx
        end_y = next_anchor.heading_top - 2.0

    chunks: list[str] = []
    for p_idx in range(start_page, end_page + 1):
        page = pl_pages[p_idx]
        ph = float(page.height)
        pw = float(page.width)
        y0 = start_y if p_idx == start_page else HEADER_STRIP_PT
        y1 = end_y if p_idx == end_page else ph - FOOTER_STRIP_PT
        if y1 <= y0 + 4.0:
            continue
        try:
            cropped = page.crop((0, y0, pw, y1))
            text = (cropped.extract_text() or "").strip()
        except (ValueError, OSError, TypeError):
            text = ""
        text = _strip_banners(text)
        if text:
            chunks.append(text)

    return "\n\n".join(chunks).strip()


# ---------------------------------------------------------------------------
# Task-number inference
# ---------------------------------------------------------------------------


def _build_task_timeline(pl_pages: list[Any]) -> list[tuple[int, float, str]]:
    """Yield ``(page_idx, top, task_number)`` for every ``Zadanie/W zadaniu/…  X.`` mention.

    Kept in reading order so we can binary-search the last one before any anchor.
    """
    out: list[tuple[int, float, str]] = []
    for page_idx, page in enumerate(pl_pages):
        text = page.extract_text() or ""
        words = page.extract_words() or []
        # Build a simple offset→(top) map by reconstructing from words (approximate).
        # For robustness, re-scan with regex on per-line text.
        # Use page.search for exact phrasings from the regex — faster and positional.
        # We scan each matched phrase separately.
        for m in _CONTEXT_TASK_RE.finditer(text):
            # Get a rough y-coordinate for this match by locating the numeric token.
            num = m.group(1)
            # Find a word with text like f"{num}." or starting with f"{num}."
            for w in words:
                wt = w.get("text", "")
                if wt.startswith(f"{num}."):
                    out.append((page_idx, float(w["top"]), num))
                    break
    out.sort(key=lambda t: (t[0], t[1]))
    return out


def _last_task_before(
    anchor: PrzykladAnchor,
    timeline: list[tuple[int, float, str]],
) -> str | None:
    best: tuple[int, float] | None = None
    best_task: str | None = None
    for page_idx, top, task in timeline:
        if page_idx < anchor.page_idx or (
            page_idx == anchor.page_idx and top < anchor.heading_top
        ):
            cand = (page_idx, top)
            if best is None or cand > best:
                best = cand
                best_task = task
    return best_task


# ---------------------------------------------------------------------------
# Point-extraction (best-effort)
# ---------------------------------------------------------------------------


def _extract_cke_points(commentary: str) -> int | None:
    """Try to find a confident "uzyskał N punktów" inside this Przykład's commentary."""
    m = _PT_RE_UZYSKAL.search(commentary)
    if m:
        try:
            n = int(m.group(1))
            if 0 <= n <= 10:
                return n
        except ValueError:
            return None
    return None


# ---------------------------------------------------------------------------
# Task-id resolution against app JSON
# ---------------------------------------------------------------------------


def _load_task_numbers() -> tuple[set[str], set[str]]:
    """Return (pp_task_numbers, pr_task_numbers) as raw strings, incl. dotted like '12.1'."""
    pp = json.loads(PP_TASKS_JSON.read_text(encoding="utf-8"))
    pr = json.loads(PR_TASKS_JSON.read_text(encoding="utf-8"))
    pp_nums = {str(t["number"]) for t in pp["tasks"]}
    pr_nums = {str(t["number"]) for t in pr["tasks"]}
    return pp_nums, pr_nums


def _resolve_task_id(level: str, task_number: str | None, pp_nums: set[str], pr_nums: set[str]) -> str | None:
    """Map (level, 'N' or 'N.M') to matura_id — only if the base number is a real task.

    In 2025 some tasks are split ('12.1', '12.2', '12.3').  The sprawozdanie commentary
    references only the top-level number ('12').  For extraction, pick the base task number if
    it exists; otherwise `None`.  Callers treat null as "task_id unknown".
    """
    if not task_number:
        return None
    numbers = pp_nums if level == "pp" else pr_nums
    # Direct hit ('9' → 'matura_pp_2025_9' needs zero-padding).
    # The tasks JSON stores id as 'matura_pp_2025_09' (two-digit base).
    if task_number in numbers:
        base = task_number.split(".")[0]
        # Build canonical id — zero-padded base, dotted suffix preserved.
        pad = base.zfill(2)
        if "." in task_number:
            return f"matura_{level}_{YEAR}_{pad}.{task_number.split('.')[1]}"
        return f"matura_{level}_{YEAR}_{pad}"
    # If "9" isn't in numbers but "9.1" is, we still anchor to "9".
    base = task_number.split(".")[0]
    matching = [n for n in numbers if n.split(".")[0] == base]
    if matching:
        pad = base.zfill(2)
        return f"matura_{level}_{YEAR}_{pad}"
    return None


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------


def _render_crop(
    doc: fitz.Document,
    page_idx: int,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    dest_png: Path,
) -> tuple[int, int]:
    """Render (x0,y0,x1,y1) on page ``page_idx`` to PNG at 200 DPI; return (w, h)."""
    fitz_page = doc[page_idx]
    clip = fitz.Rect(x0, y0, x1, y1) & fitz_page.rect
    pix = fitz_page.get_pixmap(dpi=RENDER_DPI, alpha=False, clip=clip)
    dest_png.parent.mkdir(parents=True, exist_ok=True)
    pix.save(str(dest_png))
    return pix.width, pix.height


def _render_composite(
    doc: fitz.Document,
    images_claimed: list[tuple[int, float, float, float, float]],
    dest_png: Path,
) -> list[tuple[int, int]]:
    """Emit ONE PNG per (page, image) tuple.  Multi-image Przykłady get multiple PNG parts."""
    sizes: list[tuple[int, int]] = []
    if len(images_claimed) == 1:
        pg, x0, y0, x1, y1 = images_claimed[0]
        w, h = _render_crop(doc, pg, x0, y0, x1, y1, dest_png)
        sizes.append((w, h))
        return sizes

    # Multi-image (combined heading or multi-page): emit one PNG per image with _NN suffix.
    stem = dest_png.stem  # e.g. "2025__pr__4__18_01"  — strip "_01"
    if stem.endswith("_01"):
        stem = stem[:-3]
    parent = dest_png.parent
    for idx, (pg, x0, y0, x1, y1) in enumerate(images_claimed, start=1):
        part_path = parent / f"{stem}_{idx:02d}.png"
        w, h = _render_crop(doc, pg, x0, y0, x1, y1, part_path)
        sizes.append((w, h))
    return sizes


def _png_paths_for(
    anchor: PrzykladAnchor,
    task_number: str | None,
    images_claimed: list[tuple[int, float, float, float, float]],
    base_dir: Path,
) -> list[Path]:
    """File paths to write — one per image."""
    level = anchor.level
    task_safe = (task_number or "unknown").replace(".", "_")
    stem = f"{YEAR}__{level}__{task_safe}__{anchor.przyklad_n}"
    if len(images_claimed) <= 1:
        return [base_dir / "solution" / f"{stem}_01.png"]
    return [base_dir / "solution" / f"{stem}_{i:02d}.png" for i in range(1, len(images_claimed) + 1)]


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------


def main() -> int:
    if not PDF_PATH.is_file():
        raise SystemExit(f"PDF not found: {PDF_PATH}")
    pp_nums, pr_nums = _load_task_numbers()

    pp_assets_root = ASSETS_ROOT / "pp" / str(YEAR) / "sprawozdanie"
    pr_assets_root = ASSETS_ROOT / "pr" / str(YEAR) / "sprawozdanie"
    (pp_assets_root / "solution").mkdir(parents=True, exist_ok=True)
    (pr_assets_root / "solution").mkdir(parents=True, exist_ok=True)

    doc = fitz.open(PDF_PATH)
    try:
        pdf_bytes = doc.tobytes()
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf_pb:
            pl_pages = list(pdf_pb.pages)

            anchors = _collect_heading_anchors(pl_pages)
            print(f"Collected {len(anchors)} Przykład anchors")
            task_timeline = _build_task_timeline(pl_pages)
            print(f"Collected {len(task_timeline)} task references")

            pp_examples: list[ExtractedExample] = []
            pr_examples: list[ExtractedExample] = []

            for i, anchor in enumerate(anchors):
                # Find next anchor in the SAME level.  Commentary extraction terminates at next
                # heading regardless of level; images claim terminates at next heading too
                # (conservatively using absolute next anchor).
                next_anchor = anchors[i + 1] if i + 1 < len(anchors) else None

                images_claimed = _find_solution_images_for_anchor(
                    pl_pages, anchor, next_anchor
                )
                commentary = _extract_commentary_text(
                    pl_pages, anchor, next_anchor, images_claimed
                )
                commentary = commentary.strip()

                task_number = _last_task_before(anchor, task_timeline)
                task_id = _resolve_task_id(anchor.level, task_number, pp_nums, pr_nums)

                level_label = anchor.level.upper()
                base_dir = (
                    pp_assets_root if anchor.level == "pp" else pr_assets_root
                )
                task_safe = (task_number or "unknown").replace(".", "_")
                example_id = f"{YEAR}__{anchor.level}__{task_safe}__{anchor.przyklad_n}"

                # Figure out PNG paths
                png_files = _png_paths_for(anchor, task_number, images_claimed, base_dir)

                notes_parts: list[str] = []
                if anchor.combined_with:
                    notes_parts.append(
                        f"combined heading with Przykład(y): {anchor.combined_with}"
                    )
                # Render PNGs
                png_relative_paths: list[str] = []
                if images_claimed:
                    sizes = _render_composite(
                        doc, images_claimed, png_files[0]
                    )
                    _ = sizes  # sizes recorded implicitly; could be added to JSON later
                    # Record relative paths
                    if len(images_claimed) == 1:
                        png_relative_paths = [f"solution/{png_files[0].name}"]
                    else:
                        # Generated paths will match the pattern in _render_composite
                        stem = png_files[0].stem[:-3]  # strip "_01"
                        for idx in range(1, len(images_claimed) + 1):
                            png_relative_paths.append(
                                f"solution/{stem}_{idx:02d}.png"
                            )
                else:
                    notes_parts.append("no image found below heading — commentary-only")

                confidence = "high"
                if not images_claimed:
                    confidence = "low"
                elif len(images_claimed) > 1 and not anchor.combined_with:
                    # Multi-part continuation across pages — medium certainty.
                    confidence = "medium"
                if not task_number:
                    confidence = "low"
                    notes_parts.append("task_number unresolved")

                cke_points = _extract_cke_points(commentary)

                ex = ExtractedExample(
                    example_id=example_id,
                    task_number=task_number,
                    task_id=task_id,
                    przyklad_n=anchor.przyklad_n,
                    level=level_label,
                    png_paths=png_relative_paths,
                    commentary=commentary,
                    cke_points=cke_points,
                    cke_max_points=None,
                    extraction_confidence=confidence,
                    notes="; ".join(notes_parts),
                )
                if anchor.level == "pp":
                    pp_examples.append(ex)
                else:
                    pr_examples.append(ex)

            # Write manifests
            for level_lc, level_label, examples, base in (
                ("pp", "PP", pp_examples, pp_assets_root),
                ("pr", "PR", pr_examples, pr_assets_root),
            ):
                stats = {
                    "przyklad_total": len(examples),
                    "png_extracted": sum(1 for e in examples if e.png_paths),
                    "commentary_extracted": sum(
                        1 for e in examples if e.commentary.strip()
                    ),
                    "points_extracted": sum(
                        1 for e in examples if e.cke_points is not None
                    ),
                }
                manifest = {
                    "year": YEAR,
                    "level": level_label,
                    "extraction_method": (
                        "raster-image-below-heading (2025-specific: CKE embeds "
                        "student-solution scans as PDF images, not vector rect frames)"
                    ),
                    "stats": stats,
                    "examples": [
                        {
                            "example_id": e.example_id,
                            "task_number": e.task_number,
                            "task_id": e.task_id,
                            "przyklad_n": e.przyklad_n,
                            "png_paths": e.png_paths,
                            "commentary": e.commentary,
                            "cke_points": e.cke_points,
                            "cke_max_points": e.cke_max_points,
                            "extraction_confidence": e.extraction_confidence,
                            "notes": e.notes,
                        }
                        for e in examples
                    ],
                }
                out_path = base / "examples.json"
                out_path.write_text(
                    json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
                print(
                    f"[{level_label}] {stats} → {out_path.relative_to(SCRAPER_ROOT)}"
                )

    finally:
        doc.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
