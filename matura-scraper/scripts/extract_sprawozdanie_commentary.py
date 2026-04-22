"""Universal sprawozdanie commentary extractor.

Produces `examples.json` per (year, level) under
``data/assets/matura/<level>/<year>/sprawozdanie/examples.json``.

Commentary-first: captures text between consecutive ``Przykład N.`` headings and
regex-detects CKE point announcements. PNG extraction is **not** attempted here
(format-fragile per year — see `docs/sprawozdanie-extraction-audit-2026-04-22.md`).

Schema per manifest:
    year, level, extraction_method, stats, examples[] with:
        example_id, task_number, task_id, przyklad_n, png_paths,
        commentary, cke_points, cke_max_points, extraction_confidence, notes

Usage:
    uv run python scripts/extract_sprawozdanie_commentary.py            # all years
    uv run python scripts/extract_sprawozdanie_commentary.py 2023 2024  # specific
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pdfplumber

PDFS = Path("data/raw/matura")
OUT = Path("data/assets/matura")
TASKS_DIR = Path("../matura-app/src/data/tasks")

PRZ_RE = re.compile(r"Przykład(?:em)?\s+(\d+)\s*\.")
TASK_RE = re.compile(r"Zadanie\s+(\d+(?:\.\d+)?)\s*\.")
LEVEL_SPLIT_RE = re.compile(
    r"(?:Na poziomie|Analiza\s+[\w\s]+na poziomie|"
    r"Analiza jakościowa[\w\s]+poziom)\s+(podstawowym|rozszerzonym)",
    re.IGNORECASE,
)

POINT_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"otrzyma[łl]\s+(\d+)\s*punkt", re.IGNORECASE), "otrzymal"),
    (re.compile(r"oceni(?:o|a)n(?:o|a)?\s+na\s+(\d+)\s*(?:punkt|pkt)", re.IGNORECASE), "oceniono"),
    (
        re.compile(
            r"za\s+tak(?:ie|ą|ich)\s+rozwi[ąa]zan[iaie]+\s+(?:można\s+było\s+)?otrzyma[ćcl]?\s+"
            r"(?:tylko\s+)?(\d+)\s*(?:punkt|pkt)",
            re.IGNORECASE,
        ),
        "za_takie_rozwiazanie",
    ),
    (re.compile(r"przykład\s+rozwi[ąa]zania\s+(?:na|za)\s+(\d+)\s*(?:punkt|pkt)", re.IGNORECASE), "przyklad_rozw"),
    (re.compile(r"rozwi[ąa]zania?\s+(?:na|za)\s+(\d+)\s*(?:punkt|pkt)", re.IGNORECASE), "rozwiazanie_na"),
    (re.compile(r"\((\d+)\s*pkt\)", re.IGNORECASE), "inline_pkt"),
    (re.compile(r"(\d+)\s*punkt(?:ów|y|u)?\s+(?:za\s+)?rozwi[ąa]zan", re.IGNORECASE), "N_punktow_za_rozw"),
]

# Skip Przykład entries whose commentary is obviously just a title/ToC reference
MIN_COMMENTARY_LEN = 120
# Cap on very long commentary (trim to next section marker)
MAX_COMMENTARY_LEN = 4000


def load_task_numbers(year: int, level: str) -> set[str]:
    """Return the set of task numbers defined in the app's synced task JSON."""
    path = TASKS_DIR / f"{level.lower()}_{year}.json"
    if not path.exists():
        return set()
    data = json.loads(path.read_text())
    return {str(t["number"]) for t in data.get("tasks", [])}


def level_at(pos: int, splits: list[tuple[int, str]]) -> str:
    """Determine PP vs PR based on most-recent preceding level-split heading."""
    current = "PP"
    for sp, lvl in splits:
        if sp > pos:
            break
        current = lvl
    return current


def task_before(pos: int, full_text: str, valid_tasks_pp: set[str], valid_tasks_pr: set[str]) -> str | None:
    """Nearest preceding Zadanie X. — returns number only if it exists in one of the task sets."""
    last = None
    for m in TASK_RE.finditer(full_text[:pos]):
        last = m.group(1)
    if last is None:
        return None
    # Accept if task number exists in either level's task list
    if last in valid_tasks_pp or last in valid_tasks_pr:
        return last
    # Try without leading zero padding
    try:
        n = str(int(last))
        if n in valid_tasks_pp or n in valid_tasks_pr:
            return n
    except ValueError:
        pass
    return None


def extract_points(commentary: str) -> tuple[int | None, str | None]:
    """Return (points, which_pattern_matched) or (None, None)."""
    for pat, label in POINT_PATTERNS:
        m = pat.search(commentary)
        if m:
            try:
                return int(m.group(1)), label
            except (IndexError, ValueError):
                continue
    return None, None


def extract_year(year: int) -> dict[str, int]:
    pdf_path = PDFS / f"sprawozdanie_{year}.pdf"
    if not pdf_path.exists():
        print(f"[{year}] PDF not found at {pdf_path}, skipping")
        return {}

    valid_tasks_pp = load_task_numbers(year, "PP")
    valid_tasks_pr = load_task_numbers(year, "PR")

    # Collect full text preserving positions
    with pdfplumber.open(pdf_path) as pdf:
        pages_text = [(p.extract_text() or "") for p in pdf.pages]

    full_text = "\n".join(pages_text)
    przyk_matches = list(PRZ_RE.finditer(full_text))
    split_matches = [(m.start(), "PP" if "podstawowym" in m.group(1).lower() else "PR") for m in LEVEL_SPLIT_RE.finditer(full_text)]

    examples_by_level: dict[str, list[dict]] = {"PP": [], "PR": []}
    skipped_short = 0
    skipped_no_task = 0

    for i, m in enumerate(przyk_matches):
        try:
            przyk_n = int(m.group(1))
        except ValueError:
            continue
        start = m.end()
        end = przyk_matches[i + 1].start() if i + 1 < len(przyk_matches) else min(len(full_text), start + MAX_COMMENTARY_LEN)
        commentary = full_text[start:end].strip()

        if len(commentary) < MIN_COMMENTARY_LEN:
            skipped_short += 1
            continue

        task = task_before(m.start(), full_text, valid_tasks_pp, valid_tasks_pr)
        if not task:
            skipped_no_task += 1
            continue

        lvl = level_at(m.start(), split_matches)
        # Preserve full extracted text, trim to MAX
        commentary = commentary[:MAX_COMMENTARY_LEN]

        points, which_pattern = extract_points(commentary)

        # Build task_id — numbers in app are zero-padded 2 digits
        task_padded = task.zfill(2) if task.isdigit() else task
        example = {
            "example_id": f"{year}__{lvl.lower()}__{task}__{przyk_n}",
            "task_number": task,
            "task_id": f"matura_{lvl.lower()}_{year}_{task_padded}",
            "przyklad_n": przyk_n,
            "png_paths": [],
            "commentary": commentary,
            "cke_points": points,
            "cke_max_points": None,
            "extraction_confidence": "medium" if points is not None else "low",
            "notes": f"commentary-first extractor; points pattern={which_pattern or 'none'}; no PNG extraction attempted",
        }
        examples_by_level[lvl].append(example)

    stats = {}
    for lvl, exs in examples_by_level.items():
        if not exs:
            continue
        out_dir = OUT / lvl.lower() / str(year) / "sprawozdanie"
        out_dir.mkdir(parents=True, exist_ok=True)
        manifest = {
            "year": year,
            "level": lvl,
            "extraction_method": "commentary-first: capture text between consecutive Przykład headings; regex-detect CKE points",
            "stats": {
                "przyklad_total": len(przyk_matches),
                "png_extracted": 0,
                "commentary_extracted": len(exs),
                "points_extracted": sum(1 for e in exs if e["cke_points"] is not None),
            },
            "examples": exs,
        }
        out_path = out_dir / "examples.json"
        out_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
        stats[lvl] = manifest["stats"]
        pts = manifest["stats"]["points_extracted"]
        print(f"[{year}] {lvl}: {len(exs)} examples, {pts} with CKE points → {out_path}")

    if skipped_short or skipped_no_task:
        print(f"[{year}]   (skipped {skipped_short} too-short + {skipped_no_task} no-task entries of {len(przyk_matches)} total Przykład mentions)")

    return stats


def main() -> None:
    years_arg = sys.argv[1:]
    years = [int(y) for y in years_arg] if years_arg else list(range(2015, 2026))
    summary = {}
    for year in years:
        stats = extract_year(year)
        if stats:
            summary[year] = stats

    # Aggregate report
    print("\n" + "=" * 60)
    print("AGGREGATE SUMMARY")
    print("=" * 60)
    tot_examples = 0
    tot_points = 0
    for year, year_stats in sorted(summary.items()):
        for lvl, s in year_stats.items():
            tot_examples += s["commentary_extracted"]
            tot_points += s["points_extracted"]
            print(f"  {year} {lvl}: {s['commentary_extracted']} examples, {s['points_extracted']} with CKE points ({100*s['points_extracted']/max(1,s['commentary_extracted']):.0f}%)")
    print(f"\nTOTAL: {tot_examples} examples across {len(summary)} years, {tot_points} with CKE-extracted points ({100*tot_points/max(1,tot_examples):.0f}%)")


if __name__ == "__main__":
    main()
