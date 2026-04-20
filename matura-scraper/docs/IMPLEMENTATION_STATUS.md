# Implementation Status

## Goal

Build the MVP `matura-scraper` pipeline for matura matematyka `PP` and `PR`:

- verify and download PDF inputs
- extract `sprawozdanie` task metadata, CKE requirement codes, and difficulty percentages
- extract `zasady` answer keys plus full scoring rubrics
- map CKE codes to deterministic tags
- transform difficulty percentages into Glicko-scale ratings
- merge into validated JSON
- expose CLI commands for run/extract/validate/stats

The scraper feeds a future adaptive learning platform, but is self-contained. The killer feature
to validate next is CKE `zasady oceniania` as LLM grading prompts.

## Progress Snapshot — 2026-04-21

**Since 2026-04-16:** data audit completed
([DATA_AUDIT_2026-04-20.md](DATA_AUDIT_2026-04-20.md)); S0/S1 extractor bugs resolved in commit
`a44578c` (classifier guards for misclassified OPEN, PDF-footer rejection, multi-char PF
version rows, 4× hardcoded answer_key overrides for PR wpisz-cyfrę); tests now 57 passing.
Remaining S0 from the audit: geometry figure dependency (§7) — unresolved, on pre-launch
critical path. See root [CLAUDE.md](../../CLAUDE.md) for full pre-launch punch list.

- **Source registry: DONE.**
  `sources.json` covers official main-session matura matematyka PP/PR for 2015-2025: 22 sources.
- **Pre-2015 / 2026 expansion: RESEARCHED, NOT IMPLEMENTED.**
  The proposed source-expansion wave is documented in `docs/EXPANSION_2005_2014_PLAN.md`, and the
  current research snapshot lives in `docs/EXPANSION_2005_2014_RESEARCH.md`. The implemented
  registry baseline still remains `2015-2025`.
- **Pre-2015 implementation probe: BLOCKED BY SOURCE-CONTRACT MISMATCH.**
  A staged probe against recovered `2012-2014` report artifacts was attempted and reverted. The old
  reports provide task numbers and ease tables, but not the per-task requirement-code layer used by
  the current `sprawozdanie` extractor and deterministic tag mapping flow. Under the current
  contract, these years are not ready for `sources.json`.
- **Local legacy-report audit: DONE FOR `2011-2014`.**
  Field-level inspection of the currently recovered local artifacts shows:
  - `2011-2012`: local report payloads are HTML, not usable PDFs
  - `2013`: real level-specific report PDFs, but the structured task table exposes only task
    number, max points, and ease
  - `2014`: real combined PP/PR report PDF, with per-task area, skill description, and ease, but
    still no explicit requirement-code layer
  This means the blocker is not a single parser bug. The recovered `2011-2014` reports are
  heterogeneous and do not imply one clean generic `F2005` extraction contract.
- **Current contract shape: CODE-REQUIRED.**
  The implemented path still assumes recognizable requirement codes on every extracted task. That
  assumption is enforced by extractor behavior, pipeline merge behavior, final task fields, and the
  processed-output tests. Any pre-2015 no-code support would therefore be a data-contract change,
  not just a parser extension.
- **Raw PDFs: DONE.**
  `data/raw/matura/` currently contains the local raw PDF inputs. These files are intentionally
  gitignored and are not pushed to GitHub.
- **Curriculum PDFs: SCOPED BUT SEPARATE.**
  `data/raw/curriculum/` currently contains 7 official CKE/BIP informator/aneks PDFs selected for
  the 2015-2025 scope. This is the official curriculum/informator layer for the project, but it is
  not a claim that every possible curriculum source has been exhausted.
  The extraction/parser scaffold exists and the build now uses page/source filtering so it stops
  after curriculum sections instead of reading entire documents linearly. The current JSON contains
  444 extracted requirements with 0 obvious rubric/example markers in `requirement_text`, but the
  dataset still needs a semantic quality audit before it should be treated as a stable mapped
  layer. Current known coverage gap: the present build appears to yield no parsed `F2015`
  requirements, so the curriculum layer is cleaner but not yet fully complete.
- **Sprawozdanie inventory: DONE.**
  `cke_code_inventory.json` was generated from 22 sources: 541 extracted tasks, 191 unique observed
  CKE codes, and 0 task-count mismatches.
- **Observed codes vs curriculum requirements: DISTINCT.**
  The 191 observed CKE codes come from official exam `sprawozdanie` data. They are the task-level
  requirements we actually saw in 2015-2025 papers. They are not the same thing as the broader
  curriculum/informator requirement layer.
- **Mapping/taxonomy observed-code coverage: DONE.**
  `taxonomy.json` has 25 normalized sub-tags and `cke_to_tags.json` maps 191/191 observed codes.
- **`tag_refs`: DONE.**
  Final `Task` objects retain every mapped observed requirement tag in `tag_refs` while keeping the
  primary `mega_tag/sub_tag` stable for backward compatibility and simple filtering.
- **Processed outputs: DONE.**
  `data/processed/matura/` contains all 22 PP/PR JSON outputs for 2015-2025. Task counts and total
  point counts match `sources.json`.
- **Provenance: DONE.**
  Final `Task` keeps both the selected `cke_requirement_code` and all raw
  `cke_requirement_codes`.
- **Answer key provenance: DONE.**
  Final `Task` now has additive `answer_key` for the official extracted key while keeping
  `solution_short` for display-oriented short answers.
- **Open-answer short extraction: PARTIAL.**
  Closed-task answer keys are much stronger after the old PP/PR fixes. Unsafe open answers are now
  blanked instead of promoting requirement/header junk into `answer_key`. After regeneration, 153 of
  204 open tasks intentionally have empty `answer_key`, while all 204 still keep `grading_rubric`.
- **Task image/diagram assets: PARTIAL.**
  The pipeline now carries `arkusz_pdf_page` and page-level `task_asset` metadata for future crop
  and image rendering. It still does not export rendered PNGs, diagrams, or page crops. Page
  provenance for any future crop/image layer should come from `arkusz` pages, not `sprawozdanie`
  pages.
- **App Phase 1A (task browser): DONE.**
- **App Phase 2 (AI grading): DONE.** Gemini preferred, OpenAI fallback. Two-step flow.
- **App Phase 3-lite (history + progress): DONE.** Attempt tracking, Elo, task selection.
- **Data-quality polish: PLANNED.** Structured rubric parsing spec and 15-task plan committed
  on `feat/structured-rubric` branch. Not yet implemented.
- **Project hygiene: IN PROGRESS.** CONTRIBUTING.md, .gitignore expansion, CI workflow, ADRs,
  documentation extraction on `chore/project-hygiene` branch.

## Locked Decisions

- Python project uses `uv`, `ruff`, `mypy`, `pytest`, `pydantic`, and `pdfplumber`.
- Validation is warning-first: report issues, do not crash normal runs.
- Difficulty transform: `1500 - 400 * log10(percent / (100 - percent))`, clamped to `[2, 98]`.
- Difficulty fields are derived from official CKE/sprawozdanie task percentages, not from real user
  performance yet.
- Task numbers are strings and support dotted values like `12.1`.
- One primary `(mega_tag, sub_tag)` pair remains on each task for backward compatibility.
- `tag_refs` carries all mapped observed normalized tags derived from raw `cke_requirement_codes`.
- If multiple CKE codes are present, the first match still wins for the primary tag pair, while all
  raw codes remain in `cke_requirement_codes`.
- Tagging is pure lookup, zero ML.
- Raw PDFs in `data/raw/matura/`, gitignored.
- Downloader skips existing files and re-downloads with `--force`.

## Current State

### What works

- CLI commands: download, download-status, check-downloads, extract, run, validate, stats.
- Extractors for `sprawozdanie`, `zasady`, and `arkusz`.
- `sprawozdanie` extraction works for all official 2015-2025 PP/PR sources with explicit level.
- `zasady` extraction preserves full per-task grading rubric text in `grading_rubric`.
- Pipeline carries `grading_rubric`, selected `cke_requirement_code`, and all
  `cke_requirement_codes` into final `Task` objects.
- All observed CKE codes from the generated inventory map through `tag_mapper`.
- All 22 processed JSON outputs exist and match expected task/point counts.

### Current checks

- Ruff: passing.
- Mypy: passing.
- Full pytest after the current wave: `55 passed`.
- `uv run python3 -m matura_scraper.cli stats`: passing.

## Remaining Work

1. Render the task image/crop layer from the existing arkusz provenance.
2. Make `solution_short` more user-facing; it currently may mirror `answer_key` until option/open
   answer summarization improves.
3. Run the dirty killer-feature test: full `zasady` rubric text + student photo into a multimodal
   model.
4. Decide whether to build a richer learner-facing micro-tag/curriculum ontology beyond the 25
   normalized observed-code tags.
5. Finish the curriculum requirement extraction audit and decide whether the resulting dataset
   should become a separate mapped recommendation surface.
6. Extend the legacy-report audit to `2008-2010` so we know whether those years resemble the
   richer `2014` shape, the weaker `2013` shape, or something else entirely.
7. Decide whether to design a separate legacy `sprawozdanie` path for pre-2015 reports that lack
   the current requirement-code layer, or to keep `2005-2014` out of the scraper contract.
8. If a legacy path is pursued, define its output contract explicitly before any `sources.json`
   additions. The current `Task` contract, tests, and processed-output checks assume requirement
   codes and code-derived tags on every task.
