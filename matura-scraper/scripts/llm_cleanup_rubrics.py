#!/usr/bin/env python3
"""Cleanup pipeline for grading rubrics → cleaned-rubrics-v2.json.

Generates the override map used by `matura-app/src/components/solve/self-grade-form.tsx`
and `matura-app/src/app/task/[id]/page.tsx`. The override stores the *cleaned*
"Zasady oceniania" section only (no Wymagania / Uwagi / Przykładowe rozwiązanie),
with PDF column-layout artifacts reconstructed (subscripts, fractions, binomials).

Original `data/tasks/*.json` files are NEVER mutated — they remain the source of
truth for the AI grading prompt (`/api/grade`).

================================================================================
Workflow (as executed in the 2026-04-26/27 self-grade work):
================================================================================

Step 1 — Dump per-batch input files (this script does this for you):

    cd matura-scraper && uv run python scripts/llm_cleanup_rubrics.py dump

    Splits 222 multipoint open tasks across 8 batches by arkusz, writes each to
    /tmp/cleanup-batch-N-input.json.

Step 2 — LLM cleanup (NOT done by this script — externally driven):

    Dispatch Claude Code subagents (Sonnet 4.6 worked well in the 2026-04-26 run)
    in parallel — one per batch. Each subagent reads its input file and writes
    /tmp/cleanup-batch-N-output.json. The system prompt is in LLM_SYSTEM_PROMPT
    below.

    No API integration here on purpose: keeps API keys out of checked-in code,
    and Claude Code subagents (or Anthropic SDK / OpenAI SDK with your own key)
    run unattended without needing this script to know about them.

Step 3 — Merge + normalize (this script does this):

    cd matura-scraper && uv run python scripts/llm_cleanup_rubrics.py merge

    Merges all /tmp/cleanup-batch-*-output.json into
    matura-app/src/data/cleaned-rubrics-v2.json, drops empty entries, sorts
    tier blocks max-pkt-first (single-tier only — multi-etap preserved).

Step 4 — Audit pass:

    cd matura-scraper && uv run python scripts/llm_cleanup_rubrics.py audit

    Lists tasks that still have old format remnants, duplicate tiers, leaked
    Uwagi/Sposób blocks, etc. Manually re-run LLM on outliers if needed.
"""

import argparse
import glob
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
TASKS_GLOB = str(REPO_ROOT / "matura-app" / "src" / "data" / "tasks" / "*.json")
OUTPUT_PATH = REPO_ROOT / "matura-app" / "src" / "data" / "cleaned-rubrics-v2.json"

# Splits that worked well empirically — 2-6 arkusze per batch keeps subagent
# wallclock under the 10-min API stream timeout.
BATCHES = {
    1: ["pp_2015", "pp_2016", "pp_2017", "pp_2018", "pp_2019", "pp_2020"],
    2: ["pp_2021", "pp_2022", "pp_2023"],
    3: ["pp_2024", "pp_2025"],
    4: ["pr_2015", "pr_2016"],
    5: ["pr_2017", "pr_2018"],
    6: ["pr_2019", "pr_2020"],
    7: ["pr_2021", "pr_2022"],
    8: ["pr_2023", "pr_2024", "pr_2025"],
}

LLM_SYSTEM_PROMPT = """Clean CKE grading rubrics from PDF column-extraction
artifacts into clean Polish text with Unicode math notation.

Rules:
1. Extract ONLY "Zasady oceniania" / "Schemat oceniania" / "Schemat punktowania"
   section. DROP: Zadanie header, Wymagania egzaminacyjne, Uwagi/Uwaga/Kryteria
   uwzględniające, Przykładowe rozwiązanie / Sposób I/II/III, page footers.
2. Tier format (blank line between tiers, ALBO uppercase):
   N pkt – opis...
   ALBO
   – alternatywa...
3. Math reconstruction (interpret broken column layout):
   - Math bold `𝑥`/`𝑊` → `x`/`W`
   - Broken superscript `x2`/`x3` → `x²`/`x³`
   - Parallel fractions `9\\n54\\n...\\n25\\n150` → `9/25` (or `54/150`)
   - Binomial `(4)\\n2` → `(4 nad 2)`
   - `lim\\nn→∞\\nf(n)` → `lim_{n→∞} f(n)`
   - `Σ\\ni=1\\nn\\nx_i` → `Σ_{i=1}^{n} x_i`
   - Subscripts: `a₁`/`a₂` for digits ≤9, `a_{15}` for larger
4. Polish wording verbatim — don't rephrase. Just fix layout + math.
5. Empty section / metadata-only → output `""`. Don't hallucinate.
6. Multi-method tasks (multiple "Zasady oceniania (dla sposobu I/II/III)"):
   take FIRST block only (sposób I i II = most common methods).
7. Tier completeness (CRITICAL — no etap headers allowed):
   - NEVER output etap/section headers ("Pierwszy etap", "Drugi etap", etc.).
     ALWAYS use "N pkt – opis" tier format, even for multi-step tasks.
   - For every distinct score level in original rubric (N p., N pkt,
     "otrzymuje N punkt"), output exactly one "N pkt – ..." block.
     Exception: Uwagi/notes inside parenthetical conditions
     ("jeśli zdający X, otrzymuje N punktów" = a note, not a tier).
   - Always include a "0 pkt – ..." tier when max_points >= 2.
   - Self-check before returning: count "N pkt –" lines in your output;
     if max_points >= 3 and tier count < 3, reconsider — you missed lower tiers.
"""


def dump_batches() -> None:
    """Step 1: dump per-batch input JSONs to /tmp."""
    raw_by_arkusz: dict[str, dict[str, dict]] = defaultdict(dict)
    for f in sorted(glob.glob(TASKS_GLOB)):
        arkusz = Path(f).stem
        data = json.loads(Path(f).read_text())
        for t in data["tasks"]:
            if t["max_points"] < 2 or t["task_type"] != "open":
                continue
            raw_by_arkusz[arkusz][t["id"]] = {
                "arkusz": arkusz,
                "number": t["number"],
                "max_points": t["max_points"],
                "rubric": t.get("grading_rubric", ""),
            }

    for batch_n, arkusz_list in BATCHES.items():
        batch: dict[str, dict] = {}
        for ark in arkusz_list:
            batch.update(raw_by_arkusz.get(ark, {}))
        path = Path(f"/tmp/cleanup-batch-{batch_n}-input.json")
        path.write_text(
            json.dumps(batch, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        chars = sum(len(t["rubric"]) for t in batch.values())
        print(f"Batch {batch_n}: {len(batch):2d} tasks, {chars // 1024:3d} KB → {path}")


_ETAP_LINESTART = re.compile(
    r"^(Pierwszy|Drugi|Trzeci|Czwarty|Piąty|Szósty)\s+etap",
    re.IGNORECASE | re.MULTILINE,
)


def _reorder_max_first(text: str) -> str:
    """Sort tier blocks descending by points — but ONLY for single-tier rubrics.
    Multi-etap rubrics preserve etap-by-etap order (semantics carry meaning)."""
    if _ETAP_LINESTART.search(text):
        return text
    lines = text.split("\n")
    blocks: list[tuple[int, list[str]]] = []
    cur_pts: int | None = None
    cur_body: list[str] = []
    for ln in lines:
        m = re.match(r"^(\d+)\s*pkt\s*[–\-]", ln)
        if m:
            if cur_pts is not None:
                blocks.append((cur_pts, cur_body))
            cur_pts = int(m.group(1))
            cur_body = [ln]
        else:
            cur_body.append(ln)
    if cur_pts is not None:
        blocks.append((cur_pts, cur_body))
    if len(blocks) < 2:
        return text
    blocks.sort(key=lambda x: -x[0])
    out: list[str] = []
    for _, body in blocks:
        out.extend(body)
        if out and out[-1].strip():
            out.append("")
    while out and not out[-1].strip():
        out.pop()
    return "\n".join(out)


def merge_outputs() -> None:
    """Step 3: merge per-batch outputs → cleaned-rubrics-v2.json."""
    merged: dict[str, str] = {}
    for f in sorted(glob.glob("/tmp/cleanup-batch-*-output.json")):
        try:
            data = json.loads(Path(f).read_text())
            merged.update(data)
            print(f"  ✓ {Path(f).name}: +{len(data)}")
        except json.JSONDecodeError as e:
            print(f"  ✗ {Path(f).name}: SKIP ({e})", file=sys.stderr)

    non_empty = {
        k: _reorder_max_first(v) for k, v in merged.items() if v.strip()
    }
    OUTPUT_PATH.write_text(
        json.dumps(non_empty, ensure_ascii=False, indent=2, sort_keys=True),
        encoding="utf-8",
    )
    print(f"\nWrote {len(non_empty)} non-empty cleaned rubrics → {OUTPUT_PATH}")


def audit() -> None:
    """Step 4: report tasks that need follow-up."""
    if not OUTPUT_PATH.exists():
        print(f"No output yet at {OUTPUT_PATH}. Run merge first.", file=sys.stderr)
        return
    data = json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))
    issues: dict[str, list[str]] = defaultdict(list)
    for tid, text in data.items():
        # Old "Zdający otrzymuje ........ N p." remnants
        if re.search(
            r"Zdając[ya]\s+(?:otrzymuje|może otrzymać)\s*\.{2,}", text
        ):
            issues["old_zdajacy_format"].append(tid)
        # Old "Rozwiązanie pełne / Pokonanie zasadniczych trudności ........ N p."
        if re.search(
            r"(?:Rozwiązanie\s+(?:zadania\s+)?(?:pełne|prawie\s+pełne)|"
            r"Pokonanie\s+(?:zasadniczych\s+)?trudności)[^.]*?\.{2,}",
            text,
        ):
            issues["old_rozwiazanie_format"].append(tid)
        # Leaked Uwagi
        if re.search(r"^Uwag[ai]", text, re.MULTILINE | re.IGNORECASE):
            issues["uwagi_leakage"].append(tid)
        # Leaked alternative method markers
        if re.search(r"\(dla\s+sposobu\b", text, re.IGNORECASE):
            issues["sposob_marker_leakage"].append(tid)
        # Etap headers in cleaned output (forbidden — must use tier format)
        if _ETAP_LINESTART.search(text):
            issues["etap_headers_in_cleaned"].append(tid)
        # Duplicate tiers (multi-method scoring not deduped)
        tiers = [
            int(m.group(1))
            for m in re.finditer(r"^(\d+)\s*pkt\s*[–\-]", text, re.MULTILINE)
        ]
        if len(tiers) != len(set(tiers)):
            issues["duplicate_tiers"].append(f"{tid} (tiers={tiers})")

    print(f"=== AUDIT — {OUTPUT_PATH.name} ({len(data)} entries) ===\n")
    if not issues:
        print("✓ All clean.")
        return
    for kind, ids in sorted(issues.items()):
        print(f"❌ {kind}: {len(ids)}")
        for x in ids[:5]:
            print(f"    {x}")
        if len(ids) > 5:
            print(f"    ... ({len(ids) - 5} more)")
        print()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "step",
        choices=["dump", "merge", "audit"],
        help="`dump` to prepare batch inputs, `merge` to consolidate outputs, "
        "`audit` to find tasks needing follow-up.",
    )
    args = parser.parse_args()
    if args.step == "dump":
        dump_batches()
    elif args.step == "merge":
        merge_outputs()
    else:
        audit()


if __name__ == "__main__":
    main()
