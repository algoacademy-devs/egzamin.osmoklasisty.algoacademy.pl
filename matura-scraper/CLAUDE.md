# CLAUDE.md

## What This Project Is

**matura-scraper** is a Python pipeline that turns official Polish matura matematyka PDFs into
structured JSON tasks. Part of the `matura` monorepo (`../` is git root).

- **Root CLAUDE.md:** `../CLAUDE.md` — timeline, priorities, monorepo overview
- **App CLAUDE.md:** `../matura-app/CLAUDE.md` — the Next.js app consuming this data
- **Full app plan:** `docs/APP_PLAN.md` — phased implementation plan

Target: matura matematyka PP + PR, years 2015-2025, official main-session only.

## The Business Context Lives in docs/

The `docs/` directory is NOT optional documentation. It is the working contract of the repository.
Product decisions, schema choices, pipeline behavior, known gaps, and architecture are recorded
there. **You must read the relevant docs before making or reviewing meaningful changes.**

### Required reading (always):

- **[docs/DECISIONS.md](docs/DECISIONS.md)** — locked scope, schema choices, taxonomy approach,
  killer feature direction, what's explicitly NOT in scope. This is the most important file.
- **[docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)** — what works, what's partial,
  what's remaining. Current progress snapshot.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — pipeline flow, module responsibilities,
  directory layout, mapping files, known gaps, next steps.

### Read when relevant to your task:

- **[docs/SPRAWOZDANIE_EXTRACTION.md](docs/SPRAWOZDANIE_EXTRACTION.md)** — how to regenerate
  the 828 PNG student-solution scans (gitignored) from sprawozdania PDFs. Required reading
  before running or modifying anything in `scripts/per_year/` or `extract_sprawozdanie_*`.
- **[docs/EXTRACTION_EDGE_CASES.md](docs/EXTRACTION_EDGE_CASES.md)** — per-extractor quirks:
  regex patterns, fallback chains, magic markers, deduplication, answer classification heuristics.
- **[docs/RESEARCH.md](docs/RESEARCH.md)** — CKE/OKE coverage, curriculum structure, extraction
  strategy, killer feature insight, risks.
- **[docs/TAXONOMY_SEMANTIC_REVIEW.md](docs/TAXONOMY_SEMANTIC_REVIEW.md)** — review of the 25-tag
  taxonomy, distribution, suspicious buckets, recommended future splits.
- **[docs/OUTPUT_SPOTCHECK.md](docs/OUTPUT_SPOTCHECK.md)** — spot-check of processed JSON outputs,
  quality observations.
- **[docs/LLM_GRADING_DIRTY_TEST.md](docs/LLM_GRADING_DIRTY_TEST.md)** — prepared dirty test for
  the killer feature (LLM grading from zasady rubric + student photo).
- **[docs/CKE_CODE_INVENTORY.md](docs/CKE_CODE_INVENTORY.md)** — full inventory of 191 observed
  CKE requirement codes across 541 tasks from 22 sources.
- **[docs/EXPANSION_2005_2014_PLAN.md](docs/EXPANSION_2005_2014_PLAN.md)** — proposed next wave
  for pre-2015 source expansion and `2026` prep. Read this before changing source scope.
- **[docs/WORKPLAN.md](docs/WORKPLAN.md)** — historical wave plan (completed). Useful for
  understanding how the project was built, not for current work.
- **[docs/SWARM_STATUS.md](docs/SWARM_STATUS.md)** — last multi-agent session state and decisions.
- **[docs/APP_PLAN.md](docs/APP_PLAN.md)** — phased implementation plan for the consumer-facing
  app (Next.js task browser, AI grading, progress tracking). This is the next major work stream.

## Killer Feature

The core product insight: CKE zasady oceniania contain per-task grading rubrics with exact point
breakdowns, partial credit conditions, common errors, and alternative solutions. This is a
ready-made prompt for multimodal LLMs.

**Target workflow:** student photo of handwritten solution -> Gemini/Claude -> graded using CKE
zasady as system prompt -> structured feedback with points.

The scraper must produce clean data with **full zasady text** per task. `grading_rubric` on each
`Task` is the key output for this feature.

## Key Decisions (Quick Reference)

These are the most load-bearing decisions. Full details in `docs/DECISIONS.md`.

- **Tagging is deterministic** — CKE codes -> `(mega_tag, sub_tag)` via static lookup, zero ML.
- **Taxonomy was built from data** — 191 observed CKE codes -> 25 sub-tags across 4 mega-tags.
  Never invent taxonomy before collecting all codes.
- **One primary tag pair per task** — `tag_refs` carries all mapped tags for search, but primary
  `(mega_tag, sub_tag)` stays stable for backward compat.
- **Difficulty formula is locked** — `1500 - 400 * log10(percent / (100 - percent))`, clamped
  `[2, 98]`. PP and PR ratings are **not directly comparable** (different test-taking populations).
  Use `source_level` to distinguish.
- **Validation warns, never aborts** — report issues and continue.
- **Task numbers are strings** — support dotted values like `12.1`.
- **Raw PDFs are gitignored** — `data/raw/` is local input, GitHub has derived JSON and metadata.
- **Docs are the contract** — if docs and code disagree, reconcile them, don't assume code is truth.

## What Is NOT in Scraper Scope

Do not build these in this repo:

- Glicko-1 rating engine, user state, ranking per sub_tag
- Prerequisite DAG / unlock logic
- Task selection algorithm (diagnostic/adaptive)
- UI / mentor dashboard / student view
- LLM-based difficulty estimation
- micro_tags (mega + sub is enough for MVP)
- Probne matury
- OI / OIJ / Codeforces (completely separate project)

## Working Conventions

- **Update docs FIRST, then code.** When making changes to the project contract (schema, pipeline
  behavior, scope), record it in the relevant `docs/` file before changing code.
- **Hard decisions go in Markdown immediately.** Do not leave important context only in chat.
- **Python toolchain:** `uv`, `ruff`, `mypy`, `pytest`, `pydantic`, `pdfplumber`.
- **CI checks:** `ruff format --check`, `ruff check`, `mypy`, `pytest`.
- **Run pipeline:** `uv run matura-scraper run --all --level ALL`
- **Run tests:** `uv run pytest`
- **Run lint:** `uv run ruff format --check --no-cache src/ tests/ && uv run ruff check --no-cache src/ tests/`
- **Run types:** `uv run python -m mypy --no-incremental src/`

## Preferred Codex skills

- `modern-python` for packaging, tooling, typing, `uv`, and project-config changes
- `pdf` for PDF extraction, rendering, crop/image work, and layout-sensitive verification
- `property-based-testing` for parser, normalization, and validation logic that benefits from
  broader input coverage

## Pipeline Flow

```
manual PDF download -> data/raw/matura/
  -> verify_downloads
  -> extract sprawozdanie (task metadata, CKE codes, difficulty %)
  -> extract zasady (answer keys + FULL grading rubrics)
  -> extract arkusz (task structure, points, excerpts)
  -> tag_mapper (CKE codes -> mega_tag/sub_tag)
  -> difficulty transform (logit from CKE %)
  -> merge into TaskSet
  -> validate (warning-first)
  -> write data/processed/matura/{level}_{year}.json
```

## Current State (as of 2026-04-21)

- 22 sources (PP+PR 2015-2025), 541 tasks, 191 unique CKE codes, 25 normalized tags
- All 22 processed JSON outputs exist and match expected task/point counts
- `grading_rubric` populated on all tasks
- `tag_refs` carries all mapped requirement tags per task
- `answer_key` + `solution_short` split implemented; unsafe open tasks blanked
- S0/S1 classifier + answer_key fixes from the 2026-04-20 data audit applied in commit `a44578c`
  (ABCD/TF guards, PDF-footer rejection, multi-char PF version rows, 4× hardcoded overrides
  for PR wpisz-cyfrę). See [docs/DATA_AUDIT_2026-04-20.md](docs/DATA_AUDIT_2026-04-20.md) and
  [docs/EXTRACTION_EDGE_CASES.md](docs/EXTRACTION_EDGE_CASES.md)
- `Task.pdf_urls` carries all 3 source URLs (arkusz, zasady, sprawozdanie)
- Asset metadata (`arkusz_pdf_page`, `task_asset`) carried but no PNG rendering yet
  (**open S0 from audit §7**: 49 HIGH-risk geometry tasks graded blind without figure crops —
  on the app-side pre-launch critical path)
- ruff, mypy, pytest all passing (57 tests)
