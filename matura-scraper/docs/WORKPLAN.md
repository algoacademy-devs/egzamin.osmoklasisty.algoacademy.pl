# Master Plan: matura-scraper MVP completion

> **Historical — all waves complete.** This file records how the scraper was built, not a live
> plan. "Done when:" markers below describe the completion criteria of each wave *at the time*;
> every wave has since been executed. For current state see
> [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md); for current priorities see the root
> [`../../CLAUDE.md`](../../CLAUDE.md) "Timeline & priorities" section.

## Context

Original problem statement: scraper pipeline worked for PP 2025, but PR extraction was broken,
zasady lost critical rubric text, CLI couldn't run both levels, 2015-2020 was missing, and the
taxonomy had been built prematurely.

Current progress update:

- Source registry covers PP/PR official main-session 2015-2025: 22 sources.
- Raw PDFs are downloaded: 55 PDFs in `data/raw/matura/`.
- Curriculum/informator PDFs are tracked separately under `data/raw/curriculum/` with 7 official
  CKE/BIP sources selected for the 2015-2025 scope. That layer is local and gitignored, and it is
  a scoped registry rather than a claim that every possible curriculum source has been exhausted.
  The parser scaffold exists, and the generated curriculum requirement dataset currently contains
  444 extracted requirements with 0 obvious rubric/example markers in `requirement_text`. It still
  needs semantic quality audit before it should be treated as a recommendation surface, and the
  current build appears to miss `F2015` requirements.
- Full observed CKE inventory is collected: 541 tasks, 191 unique observed codes, 0 task-count
  mismatches.
- Taxonomy/mapping is applied for observed-code coverage: 25 sub-tags and 191/191 observed codes
  mapped.
- `tag_refs` is implemented as the additive search/recommendation layer: it preserves every mapped
  observed requirement tag from a task's raw `cke_requirement_codes`, while keeping the primary
  `(mega_tag, sub_tag)` stable.
- Full rubric preservation, explicit PP/PR extraction, `run --all --level ALL`, and final
  `cke_requirement_codes` provenance are implemented.
- `arkusz_pdf_page` and page-level `task_asset` metadata are already carried for future crop/image
  rendering, but PNG generation is still a future step.
- Curriculum extraction uses page/source filtering as the performance guardrail in this branch;
  `pdfplumber` remains the implementation dependency here, while `pypdf` was only investigated and
  not adopted in the current environment.
- All 22 processed outputs exist and match expected task/point counts.
- Remaining work is validation/spot-checking and product-level semantic taxonomy review, not source
  discovery or mapping coverage.

**Core methodology fix:** taxonomy must be built from collected CKE data, not invented upfront.
That has now been done for observed official 2015-2025 PP/PR codes.

## Correct Order of Operations

```
1. Fix extraction  →  2. Collect all CKE codes  →  3. Design taxonomy  →  4. Run pipeline
      (code)              (data gathering)          (analysis + mapping)     (produce JSONs)

Current follow-up wave:
- curriculum/informator requirement registry and extraction audit
- additive `tag_refs`
- asset/page provenance for future crops
- open-answer extraction safety
```

## Architecture of Parallel Work

```
COORDINATOR (main agent)
│
├─ WAVE 1 ──── all start simultaneously ──────────────────────
│  │
│  ├─ Agent A: Schema changes (schemas.py)
│  │   └─ Add grading_rubric to RawAnswer + Task
│  │
│  ├─ Agent B: Sprawozdanie PR extraction (sprawozdanie.py)
│  │   └─ Handle PP+PR sections in shared PDF
│  │
│  ├─ Agent C: Zasady full rubric (zasady.py)
│  │   └─ Stop truncating, extract full rubric text
│  │
│  ├─ Agent D: CLI fix (cli.py)
│  │   └─ Fix run --all level filtering
│  │
│  └─ Agent E: Research 2015-2020 URLs (read-only)
│      └─ Find CKE/OKE URLs for all years
│
├─ SYNC 1 ── Coordinator merges, verifies extraction works ───
│
├─ WAVE 2 ──── data collection ───────────────────────────────
│  │
│  ├─ Agent F: Pipeline wiring (pipeline.py)
│  │   └─ Wire grading_rubric + sprawozdanie level param
│  │
│  ├─ Agent G: Collect ALL CKE codes PP 2015-2025
│  │   └─ Extract codes+descriptions from all PP sprawozdania
│  │
│  ├─ Agent H: Collect ALL CKE codes PR 2015-2025
│  │   └─ Extract codes+descriptions from all PR sprawozdania
│  │
│  └─ Agent I: Sources 2015-2020 + download
│      └─ Add to sources.json, download PDFs
│
├─ SYNC 2 ── Coordinator merges, produces CKE code report ────
│
├─ WAVE 3 ──── taxonomy design (needs human review) ──────────
│  │
│  └─ Agent J: Design taxonomy from collected data
│      └─ Analyze all codes → propose mega_tags, sub_tags, mapping
│      └─ Output: new taxonomy.json + cke_to_tags.json + schemas.py enums
│      └─ REQUIRES USER REVIEW before proceeding
│
├─ SYNC 3 ── User reviews taxonomy, coordinator applies ──────
│
├─ WAVE 4 ──── full pipeline runs ────────────────────────────
│  │
│  ├─ Agent K: Pipeline run PP+PR 2021-2025
│  │   └─ Run all, review warnings, fix gaps
│  │
│  └─ Agent L: Pipeline run 2015-2020
│      └─ Run all, review warnings, document failures
│
├─ SYNC 4 ── Coordinator merges results ──────────────────────
│
└─ WAVE 5 ──── polish ───────────────────────────────────────
   │
   ├─ Agent M: Tests
   │   └─ Update + add tests for all changes
   │
   └─ Agent N: Final validation
       └─ ruff, mypy, pytest, spot-check outputs


Total: 14 agents across 5 waves. Max 5 parallel in Wave 1.
```

---

## Wave 1: Fix Extraction (5 agents in parallel)

### Agent A — Schema: `grading_rubric` field

**Files owned:** `src/matura_scraper/schemas.py`

**Tasks:**
1. Add `grading_rubric: str = ""` to `RawAnswer` model (after `source_text`)
2. Add `grading_rubric: str = ""` to `Task` model (after `solution_short`)
3. No other changes — field has default so nothing breaks

**Verification:** `uv run python -c "from matura_scraper.schemas import Task, RawAnswer; print('OK')"`

**Done when:** Both models accept `grading_rubric`, existing code unchanged.

---

### Agent B — Sprawozdanie: PP+PR extraction from shared PDF

**Files owned:** `src/matura_scraper/extractors/sprawozdanie.py`

**Context:**
- 2025 sprawozdanie: 87 pages. PP task table ~pages 4-11, PR ~pages 12-16.
- Bug: `in_task_section` flag + `break` on empty page (line 114-115) exits after PP.
- `extract()` takes only `pdf_path`, no way to specify level.

**Tasks:**
1. Add optional `level: str | None = None` parameter to `extract()`
   - `None` = extract all tasks (backwards compatible)
   - `"PP"` = only "Poziom podstawowy" section
   - `"PR"` = only "Poziom rozszerzony" section
2. Detect section boundaries via "Poziom podstawowy" / "Poziom rozszerzony" headers
3. Remove `break` on empty page — track sections, allow multiple table regions
4. Dedup by task number within each section
5. Update module-level `extract_sprawozdanie()` to pass through `level`

**Key constraint:** PP 2025 must still return 35 tasks.

**Verification:**
```python
from matura_scraper.extractors.sprawozdanie import extract_sprawozdanie
from pathlib import Path
pp = extract_sprawozdanie(Path("data/raw/matura/sprawozdanie_2025.pdf"), level="PP")
pr = extract_sprawozdanie(Path("data/raw/matura/sprawozdanie_2025.pdf"), level="PR")
print(f"PP: {len(pp)} tasks, PR: {len(pr)} tasks")
```

**Done when:** PP=35 tasks, PR>0 tasks with valid CKE codes and percentages.

---

### Agent C — Zasady: preserve full scoring rubric

**Files owned:** `src/matura_scraper/extractors/zasady.py`

**Context:**
- `_trim_section()` cuts at "Przykładowe pełne rozwiązanie" etc. — discards grading criteria.
- `RawAnswer` will have `grading_rubric: str` field (from Agent A).

**Tasks:**
1. In `ZasadyExtractor._extract_from_text()` (line 163-181):
   - Keep `answer_text = _extract_answer(body)` for short answer
   - Store full `body` as `grading_rubric` on `RawAnswer`
2. `RawAnswer` construction (line 174): add `grading_rubric=body`
3. Do NOT change `_extract_answer()` or `_trim_section()` — they still produce short answer
4. `extract_zasady()` public API unchanged (returns `dict[str, str]` of answers)

**Verification:**
```python
from matura_scraper.extractors.zasady import ZasadyExtractor
from pathlib import Path
answers = ZasadyExtractor().extract(Path("data/raw/matura/zasady_pp_2025.pdf"))
for num, ans in list(answers.items())[:3]:
    print(f"Task {num}: answer={ans.answer[:30]!r}, rubric_len={len(ans.grading_rubric)}")
```

**Done when:** `grading_rubric` has full block text, `answer` still has short answer.

---

### Agent D — CLI: fix `run --all` level filtering

**Files owned:** `src/matura_scraper/cli.py`

**Context:**
- `_handle_run()` line 155: `source.level == level` hardcoded, ignores "ALL"
- `config.py` `_select_sources()` handles "ALL" correctly

**Tasks:**
1. Fix `_handle_run()` to support `--level ALL`:
   ```python
   if run_all:
       sources = [s for _, s in list_sources()]
       if level.upper() != "ALL":
           sources = [s for s in sources if s.level == level.upper()]
   ```
2. Keep default `--level PP` for backwards compatibility
3. `--all --level ALL` processes everything

**Verification:** `uv run matura-scraper run --all --level ALL 2>&1 | head -20`

**Done when:** Both PP and PR sources attempted when `--level ALL`.

---

### Agent E — Research: 2015-2020 URLs (read-only)

**Files owned:** none (research only)

**Tasks:**
1. For each year 2015-2020, find URLs for:
   - arkusz PP + PR, zasady PP + PR, sprawozdanie
2. CKE URL patterns: `EMAP-P0-100-{YYMM}.pdf` / `EMAP-R0-100-{YYMM}.pdf`
   Base: `https://cke.gov.pl/images/_EGZAMIN_MATURALNY_OD_2015/Arkusze_egzaminacyjne/{YEAR}/`
3. Find expected task counts and total points
4. Verify URLs accessible (HTTP 200)

**Output:** JSON entries ready for `sources.json`.

**Done when:** Verified URLs for all 12 entries (6 years × 2 levels).

---

## Wave 2: Data Collection (4 agents, after Wave 1 sync)

### Agent F — Pipeline: wire grading_rubric + level param

**Files owned:** `src/matura_scraper/pipeline.py`

**Depends on:** Agent A (schema), Agent B (sprawozdanie level), Agent C (zasady rubric)

**Tasks:**
1. Add `grading_rubrics: dict[str, str]` to `ExtractionBundle`
2. In `extract()`: pass `level=source.level` to sprawozdanie extractor
3. In `extract()`: collect `grading_rubric` from zasady results
4. In `merge()`: pass `grading_rubric` to `Task()` constructor

**Done when:** PP 2025 pipeline produces JSON with `grading_rubric` fields.

---

### Agent G — Collect ALL CKE codes: PP (all years)

**Files owned:** none (read-only data collection, output to stdout)

**Depends on:** Agent B (extraction works for PP)

**Tasks:**
1. For each year 2015-2025 (where sprawozdanie exists):
   ```python
   tasks = extract_sprawozdanie(path, level="PP")
   ```
2. For each task, collect:
   - CKE requirement codes (e.g., "I.4", "VII.2")
   - Full CKE requirement description text
   - CKE area (I/II/III/IV)
   - Task number and year (for context)
3. Output: complete deduplicated list of all PP CKE codes with descriptions
4. Note: which codes appear in F2015 vs F2023

**Output format:**
```
Code: I.4
Description: "stosuje związek pierwiastkowania z potęgowaniem..."
Years seen: 2021, 2022, 2023, 2024, 2025
Formula: F2015, F2023
```

**Done when:** Complete inventory of all PP CKE codes across all available years.

---

### Agent H — Collect ALL CKE codes: PR (all years)

**Files owned:** none (read-only data collection, output to stdout)

**Depends on:** Agent B (extraction works for PR)

**Tasks:**
1. Same as Agent G but for PR:
   ```python
   tasks = extract_sprawozdanie(path, level="PR")
   ```
2. Collect all codes, descriptions, areas
3. **Especially note codes that do NOT appear in PP** — these represent
   PR-only topics (rachunek różniczkowy, dowody, zaawansowane ciągi, etc.)

**Output:** Complete inventory of all PR CKE codes, flagging PR-only codes.

**Done when:** Complete inventory of all PR CKE codes across all available years.

---

### Agent I — Sources 2015-2020 + download PDFs

**Files owned:** `data/mappings/sources.json`, `data/raw/matura/` (new files)

**Depends on:** Agent E (research URLs)

**Tasks:**
1. Add 12 entries to `sources.json` (2015-2020 × PP + PR)
2. Download all PDFs: `uv run matura-scraper download --level ALL`
3. Verify: `uv run matura-scraper check-downloads --level ALL`

**Done when:** `sources.json` has 22 entries, all 2015-2020 PDFs downloaded.

---

## SYNC 2: CKE Code Report

**Coordinator responsibility:**

After Agents G + H complete, merge their outputs into a single **CKE Code Inventory Report**:

```markdown
## All CKE Codes Found

### PP-only codes (appear in PP but not PR)
- ...

### PR-only codes (appear in PR but not PP)
- ... (especially: rachunek różniczkowy, advanced topics)

### Shared codes (appear in both PP and PR)
- ...

### F2015-only codes (appear in 2015-2022 but not 2023-2025)
- ...

### F2023-only codes
- ...

## Statistics
- Total unique codes: N
- PP codes: N
- PR codes: N
- Codes in current cke_to_tags.json: 53
- Missing codes: N
```

This report is the input for taxonomy design.

---

## Wave 3: Taxonomy Design (1 agent + user review)

### Agent J — Design taxonomy from collected data

**Files owned:** `data/mappings/taxonomy.json`, `data/mappings/cke_to_tags.json`,
`src/matura_scraper/schemas.py` (MegaTag, SubTag, VALID_TAG_PAIRS enums)

**Depends on:** SYNC 2 CKE Code Report

**Tasks:**
1. Analyze the CKE code inventory:
   - How do codes cluster by topic?
   - What are the natural groupings?
   - Which official CKE categories (I-XIII+ for F2023, different for F2015?) exist?
2. Propose mega_tags (4-6 top-level categories)
3. Propose sub_tags (15-25 subcategories) that cover ALL found codes
4. Ensure every code from the inventory maps to exactly one (mega_tag, sub_tag)
5. Write:
   - New `taxonomy.json`
   - New `cke_to_tags.json` (complete mapping for ALL codes)
   - Updated `MegaTag` and `SubTag` enums in `schemas.py`
   - Updated `VALID_TAG_PAIRS` in `schemas.py`

**Key principle:** Taxonomy must fit the data. If CKE has a requirement area for
"rachunek różniczkowy" then we need a sub_tag for it. Don't force data into
pre-existing categories.

**Output:** Proposed taxonomy + mapping for user review.

**⚠️ REQUIRES USER REVIEW** before Wave 4. User confirms or adjusts the taxonomy.

**Done when:** User has approved the taxonomy.

---

## Wave 4: Full Pipeline Runs (2 agents, after taxonomy approved)

### Agent K — Pipeline run: PP+PR 2021-2025

**Files owned:** `data/processed/matura/` (output files)

**Tasks:**
1. Run: `uv run matura-scraper run --all --level ALL`
2. Should produce 10 JSON files
3. Review warnings:
   - "no tag mapping" = missing code in `cke_to_tags.json`
   - Task count mismatches
   - Missing answers / rubrics
4. Fix any remaining mapping gaps in `cke_to_tags.json`

**Done when:** 10 JSON files exist, all tasks tagged, warnings acceptable.

---

### Agent L — Pipeline run: 2015-2020

**Files owned:** `data/processed/matura/` (new output files)

**Depends on:** Agent I (PDFs downloaded), Agent K (pipeline verified)

**Tasks:**
1. Run per year to isolate failures:
   ```bash
   for year in 2020 2019 2018 2017 2016 2015; do
     uv run matura-scraper run --year $year --level PP
     uv run matura-scraper run --year $year --level PR
   done
   ```
2. Document failures (older PDF layouts may break extractors)
3. Fix extraction issues where possible

**Done when:** As many JSON files as possible, failures documented.

---

## Wave 5: Polish (2 agents, after Wave 4 sync)

### Agent M — Tests

**Files owned:** `tests/`

**Tasks:**
1. Update zasady tests: verify `grading_rubric` populated
2. Add sprawozdanie test: level="PP" and level="PR" on multi-section fake PDF
3. Add CLI test: `run --all` processes both PP and PR
4. Add pipeline test: `grading_rubric` flows to final Task
5. Ensure all existing tests pass with updated taxonomy enums

**Done when:** `uv run pytest` passes.

---

### Agent N — Final validation

**Files owned:** none (read-only)

**Tasks:**
1. `uv run ruff format --check --no-cache src/ tests/`
2. `uv run ruff check --no-cache src/ tests/`
3. `uv run python -m mypy --no-incremental src/`
4. `uv run pytest`
5. Spot-check JSON outputs: task counts, tags, rubrics, ratings
6. Update `docs/IMPLEMENTATION_STATUS.md` with final state

**Done when:** All checks green, docs updated.

---

## File Ownership Matrix

| File | Wave | Agents |
|------|------|--------|
| schemas.py | 1→3 | A (add field), J (rebuild enums) |
| sprawozdanie.py | 1 | B |
| zasady.py | 1 | C |
| cli.py | 1 | D |
| pipeline.py | 2 | F |
| taxonomy.json | 3 | J |
| cke_to_tags.json | 3 | J (rebuild), K (fix gaps) |
| sources.json | 2 | I |
| tests/ | 5 | M |
| data/processed/ | 4 | K, L |
| data/raw/ | 2 | I |

No overlaps within the same wave. schemas.py is touched in Wave 1 (add field) and
Wave 3 (rebuild enums) — different waves, no conflict.

---

## Definition of Done (entire plan)

- [x] Extraction works for PP + PR across all years
- [x] Complete CKE code inventory collected from all sprawozdania
- [x] Taxonomy designed from real data and covers all observed codes
- [x] `grading_rubric` populated with full zasady text
- [x] `run --all --level ALL` processes all sources
- [x] JSON outputs for PP+PR 2015-2025
- [x] 2015-2020 in sources.json, JSONs produced
- [x] ruff + mypy + pytest all pass
  - Verified 2026-04-08: `ruff` passing, `mypy` passing, focused `pytest` = `42 passed`.
- [x] docs updated with final state
  - `DECISIONS.md`, `IMPLEMENTATION_STATUS.md`, `SWARM_STATUS.md`, and `AGENTS.md` now record the
    latest schema/output decisions and known gaps.

## Post-Plan Follow-Up

The historical five-wave scraper completion plan is done. The next work is product-readiness and
curriculum audit, not basic source/taxonomy completion:

- [ ] Render per-task image/page-crop assets from the existing arkusz page provenance.
- [ ] Make `solution_short` more user-facing; unsafe open tasks may now be blank, but closed-task
  summarization still has room to improve.
- [ ] Run the dirty multimodal grading test with `grading_rubric` + a student solution photo.
- [ ] Finish the curriculum requirement extraction audit and decide whether that layer should become
  a broader recommendation surface than the 191 observed task codes.
