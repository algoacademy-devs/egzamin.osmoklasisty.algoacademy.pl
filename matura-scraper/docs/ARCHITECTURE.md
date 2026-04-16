# Matura Scraper Architecture

## Purpose

This file is the single high-level reference for the current project state:

- architecture
- major design decisions
- what is already implemented
- what is not implemented yet
- how the pipeline is expected to run

It is intended to be the main coordination document for future work.

## Goal

Build a Python pipeline that turns matura matematyka PDFs into structured JSON tasks with:

- task metadata
- deterministic topic tags
- difficulty ratings derived from CKE completion percentages
- validation and reproducible outputs

Current MVP scope:

- matematyka `PP` and `PR`
- 2015-2025 defined in `sources.json`
- 2023-2025 in `F2023`
- 2015-2022 in `F2015`

## High-Level Flow

```text
manual PDF download
  -> data/raw/matura/
  -> verify_downloads()
  -> extract sprawozdanie
  -> extract zasady
  -> extract arkusz
  -> map CKE codes to tags
  -> transform difficulty %
  -> merge into TaskSet
  -> validate
  -> write data/processed/matura/{level}_{year}.json
```

## Directory Layout

```text
matura-scraper/
├── data/
│   ├── raw/matura/              # manually downloaded PDFs, gitignored
│   ├── processed/matura/        # generated JSON outputs
│   └── mappings/                # committed source/taxonomy/mapping JSON
├── docs/
│   ├── ARCHITECTURE.md          # this file
│   ├── IMPLEMENTATION_STATUS.md
│   ├── DECISIONS.md
│   └── RESEARCH.md
├── src/matura_scraper/
│   ├── schemas.py
│   ├── config.py
│   ├── downloader.py
│   ├── difficulty.py
│   ├── tag_mapper.py
│   ├── validate.py
│   ├── pipeline.py
│   ├── cli.py
│   └── extractors/
│       ├── base.py
│       ├── sprawozdanie.py
│       ├── zasady.py
│       └── arkusz.py
├── tests/
└── .github/workflows/ci.yml
```

## Module Responsibilities

### `src/matura_scraper/schemas.py`

Defines the core data model:

- `MegaTag`
- `SubTag`
- `TaskType`
- `Task`
- `TaskSet`
- raw extractor models:
  - `RawRequirementCode`
  - `RawSprawozdanieTask`
  - `RawAnswer`
  - `RawArkuszTask`

Important model rule:

- `Task` validates that `sub_tag` is legal under the selected `mega_tag`

### `src/matura_scraper/config.py`

Central config and source registry loading:

- root/data paths
- `sources.json` loading
- source lookup by `(year, level)`
- expected raw file path resolution
- output JSON path resolution
- download verification

Key implementation details:

- **Duplicate key detection:** Custom JSON object-pair hook rejects duplicate keys in
  `sources.json`. This catches copy-paste errors in the source registry.
- **LRU cache:** `load_source_registry()` is cached with `maxsize=1`. The registry is loaded
  once and reused for the entire pipeline run.
- **Source key format:** `{level.lower()}_{year}` (e.g., `pp_2025`).
- **Level normalization:** `"ALL"` → `None` (no filter); otherwise forced to uppercase.

### `src/matura_scraper/downloader.py`

HTTP-based PDF downloader.

Responsibilities:

- download missing PDFs from CKE/OKE URLs via `httpx`
- skip already-present files (unless `--force`)
- handle shared files (e.g. same sprawozdanie for PP and PR)
- write temporary `.part` files, rename on success
- report per-file results (downloaded/skipped/failed)

Key implementation details:

- **Temporary files:** Downloads are written to `{target_path}.part`, then renamed on success.
  Incomplete downloads are left as `.part` files for manual cleanup.
- **Shared file handling:** When multiple sources reference the same URL+filename (e.g., PP and
  PR sharing a sprawozdanie PDF), the first source downloads it; subsequent sources detect it's
  already present and skip with `detail="shared file already handled"`.

### `src/matura_scraper/extractors/sprawozdanie.py`

Extracts per-task rows from sprawozdanie PDFs.

Strategy:

- table extraction first
- text fallback second
- supports dotted task numbers like `12.1`
- extracts:
  - task number
  - CKE area
  - requirement text
  - requirement codes
  - completion percentage

### `src/matura_scraper/extractors/zasady.py`

Extracts answer information and scoring rubrics from marking-scheme PDFs.

Strategy:

- split page text into task blocks
- infer task type from answer shape
- returns `RawAnswer` keyed by task number

Task type inference supports:

- `closed_abcd`
- `closed_tf`
- `open`

**Critical requirement:** must preserve the **full scoring rubric text** per task, including
partial credit conditions, edge cases, uwagi, and alternative valid approaches. The full rubric
text is the key input for the killer feature (LLM grading from photos). This is implemented and
flows into final `Task.grading_rubric`.

### `src/matura_scraper/extractors/arkusz.py`

Extracts lightweight task structure from exam PDFs.

Current extracted fields:

- task number
- optional point value
- task-type hints
- short stem excerpt

### `src/matura_scraper/tag_mapper.py`

Deterministic CKE code to tag mapping.

Rules:

- exact match first
- prefix fallback second
- no ML
- if multiple CKE codes exist for one task, pipeline uses the first code that resolves

### `src/matura_scraper/difficulty.py`

Transforms CKE completion rate into a rating.

Formula:

```text
rating = 1500 - 400 * log10(p / (100 - p))
```

with:

- `p` clamped to `[2, 98]`

Interpretation:

- higher solve %
  -> easier task
  -> lower rating

### `src/matura_scraper/pipeline.py`

Main orchestration layer.

Responsibilities:

- call extractors
- combine sprawozdanie + zasady + arkusz
- attach tags
- compute difficulty
- build `TaskSet`
- validate result
- optionally write JSON output

### `src/matura_scraper/validate.py`

Warning-based sanity checking.

Checks include:

- duplicate task ids
- duplicate task numbers
- task count consistency
- total points consistency
- `cke_percent` range
- suspicious rating range
- task sorting

### `src/matura_scraper/assets.py`

Asset path generation for task images (future crop/render layer).

- **Asset root:** `data/assets/matura`
- **Task slug:** Regex `[^0-9A-Za-z]+` → `_`, strip leading/trailing underscores.
  Example: `10.R.3` → `10_R_3`.
- **Directory structure:** `{asset_root}/{level}/{year}/task-{slug}/`
- **File patterns:**
  - `page-{page_number:03d}.png` — full page image (3-digit zero-padded)
  - `crop-{page_number:03d}.png` — cropped task region
  - `manifest.json` — task metadata
- **Page number required:** `_require_page_number()` raises if page_number is None or < 1.
  Tasks without a known page number get no `task_asset`.

### `src/matura_scraper/curriculum.py`

Curriculum requirement extraction from CKE informator/aneks PDFs (separate from task pipeline).

- **Two registries:** `curriculum_sources.json` (PDF sources) and `curriculum_requirements.json`
  (extracted requirements).
- **Stop-line prefixes:** Extraction halts at "ZASADY OCENIANIA", "PRZYKŁADOWE ZADANIA",
  "STRONA " — prevents ingesting example tasks and scoring rubrics.
- **Section parsing:** Roman numeral headers followed by section titles. "Zdający:" suffix
  stripped.
- **Code generation:** `f"{current_section_code}.{current_item_number}"` — e.g., `"V.9"`.

### `src/matura_scraper/cli.py`

User-facing commands:

- `check-downloads` — verify required PDFs exist locally
- `download` — download missing PDFs from CKE/OKE URLs (`--force` to re-download)
- `download-status` — show full download inventory with sizes and paths
- `extract` — run extractors for a single year/level (no merge or output)
- `run` — full pipeline: extract → merge → validate → write JSON (`--all` or `--year`)
- `validate` — run validation on existing JSON output or freshly extracted data
- `stats` — print task counts, difficulty distribution, and tag coverage

## Locked High-Level Decisions

These are the current architectural decisions that code assumes.

1. Raw PDFs are manual inputs.
   Programmatic download is not required for the MVP pipeline to function.

2. Tagging is deterministic.
   Topic classification is based only on CKE requirement codes and static mapping files.

3. One task gets one final `(mega_tag, sub_tag)` pair.
   No multi-tag output in the MVP.

4. Dotted task numbers are first-class identifiers.
   `12.1`, `12.2`, `14.2` are separate tasks.

5. Validation is warning-first.
   The pipeline should report issues instead of crashing on imperfect data whenever possible.

6. `sprawozdanie` is the main source of difficulty and CKE requirement data.

7. `zasady` is the main source of answer-key / answer-shape data.

8. `arkusz` is used as a structural helper.
   It provides points, excerpts, and task-shape hints.

9. Output is JSON under `data/processed/matura/`.

10. MVP scope excludes (see `DECISIONS.md` for full list):

- Glicko engine, user ratings, ranking system
- UI / mentor dashboard / student view
- task selection algorithm
- prerequisite DAG / unlock logic
- próbne tasks without public difficulty %
- OI / OIJ / CF tasks (completely out of scope for this repo)

## Mapping and Source Files

### `data/mappings/sources.json`

Defines:

- supported years
- formula
- expected counts
- expected total points
- URLs
- expected raw filenames

### `data/mappings/cke_to_tags.json`

Defines the deterministic code-to-tag mapping used by `tag_mapper.py`.

### `data/mappings/taxonomy.json`

Defines the allowed mega-tag / sub-tag hierarchy.

## What Is Already Implemented

Implemented and present in the repo:

- project scaffold with `uv`
- runtime dependencies and dev tooling config
- `.gitignore`
- GitHub Actions CI for: `ruff format --check`, `ruff check`, `mypy`, `pytest`
- source registry (`sources.json`) and mapping files (`cke_to_tags.json`, `taxonomy.json`)
- core schemas (Task, TaskSet, raw extractor models)
- extractor base helpers
- `sprawozdanie` extractor (table-first with text fallback, PP/PR section filtering)
- `zasady` extractor (task block splitting, answer type inference, full rubric preservation)
- `arkusz` extractor (task structure, points, excerpts)
- HTTP-based PDF downloader with skip/force logic
- difficulty transform (logit from CKE %)
- deterministic tag mapper (exact match + prefix fallback)
- warning-based validator
- end-to-end pipeline orchestration
- pipeline wiring for explicit sprawozdanie level selection and final `grading_rubric` output
- CLI entrypoint with: download, download-status, check-downloads, extract, run, validate, stats
- 55 raw PDFs on disk (PP+PR 2015-2025)
- 22 processed outputs in `data/processed/matura/` (PP+PR 2015-2025)
- generated CKE inventory: 22 sources, 541 tasks, 191 unique observed codes
- taxonomy/mapping coverage: 25 sub-tags, 191/191 observed codes mapped
- tests for: difficulty, tag mapping, schemas, extractors, downloads, config

## What Is Verified

Verified locally:

- `uv run ruff format --check --no-cache src/ tests/`
- `uv run ruff check --no-cache src/ tests/`
- `uv run python -m mypy --no-incremental src/`
- `uv run pytest`

Current local result:

- `ruff`: passing
- `mypy`: passing (pinned to `>=1.11,<1.12` — 1.20.x segfaults in this environment)
- `pytest`: passing

## Known Remaining Gaps

Current MVP gap:

- no current source/mapping blocker known
- task image/diagram/page-crop assets are not implemented yet; current outputs are text/rubric
  oriented and do not contain the full visual task content needed for geometry-heavy UI rendering

Lower priority / nice-to-have:

- more user-facing `solution_short` extraction; current values may mirror `answer_key`
- plural normalized tags or `tag_refs` for tasks with multiple raw CKE codes
- manual correction workflow for badly parsed PDFs
- richer grouped-task semantics beyond dotted numbering
- analytics/report generation beyond simple CLI stats

## Current Blockers

Raw PDFs for 2015-2025 are present (55 files). The previous Wave 1 code blockers are fixed:

1. Sprawozdanie extractor can extract explicit PP and PR sections from shared F2015 and F2023 PDFs.
2. Zasady extractor preserves full per-task rubric text in `grading_rubric`.
3. `run --all --level ALL` can select both PP and PR sources.

See `IMPLEMENTATION_STATUS.md` for full bug list and next steps.

## Next Practical Steps

1. Design and implement a task image/page-crop asset layer for diagrams and full original task
   rendering.
2. Make `solution_short` more user-facing while keeping `answer_key` as official extracted key.
3. ~~Add plural normalized tags or `tag_refs`~~ — **DONE** (all tasks carry `tag_refs`).
4. ~~Dirty test of killer feature~~ — **DONE** (see `LLM_GRADING_DIRTY_TEST.md`).
5. Implement structured rubric parsing (ClosedFinalAnswer + OpenFinalAnswer) for version-aware
   answer validation. Spec at `docs/superpowers/specs/2026-04-15-data-quality-polish-design.md`
   (repo-root, currently on the `feat/structured-rubric` branch).

Pipeline command:

```bash
uv run matura-scraper run --all --level ALL
```
