# Swarm Status

> **Historical snapshot (2026-04-09).** Records a specific multi-agent session. Kept for
> context on how the project reached its current state. Do NOT treat the "55 tests passing"
> figure or status claims here as current — as of 2026-04-21 the scraper has 57 tests passing
> and several audit findings from 2026-04-20 have been fixed (see commit `a44578c` and
> [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)).

Date: 2026-04-09

## Goal

Continue `matura-scraper` artifact-quality work after completing the full 2015-2025 source,
taxonomy, and output pipeline.

## Roster

- Coordinator: integration, final verification, docs sync.
- Hubble: implemented plural normalized `tag_refs` while preserving primary `mega_tag/sub_tag`.
- Franklin: implemented a first pure asset/page helper layer without rendering crops yet.
- Bernoulli: implemented the safe open-task `answer_key` / `solution_short` extraction guard.
- Hooke: implemented the arkusz page-provenance audit and partial asset readiness layer.

## Verified Baseline

- 22 official sources.
- 22 processed outputs.
- 541 extracted tasks.
- 191 observed inventory codes.
- 25 normalized tags.
- 7 official curriculum/informator PDFs are now downloaded locally under `data/raw/curriculum/`
  for the 2015-2025 scope; they are gitignored local inputs, not GitHub artifacts.
- Curriculum extraction currently yields 444 requirements from those 7 source PDFs with 0 obvious
  rubric/example markers in `requirement_text`. It is a useful official reference layer, not a
  finished full curriculum ontology, and the current build appears to miss `F2015` requirements.
- `tag_refs` is now part of the final task contract and carries all mapped observed requirement
  tags, while the primary tag pair stays stable.
- `Task` now carries `arkusz_pdf_page` and page-level `task_asset` metadata for future crop/image
  rendering.
- `ruff`, `mypy`, `pytest`, and `cli stats` are clean after regeneration.
- No header-answer regressions remain after the PP 2015-2017 extractor fix and output rewrite.
- Swarm decisions now include an additive `answer_key` field and a stricter expectation that
  `solution_short` should be user-facing when possible, not just a raw letter key. Unsafe open
  tasks may now keep `answer_key` empty rather than inventing a misleading summary.
- Hard decisions should be written into Markdown docs as they are made, so future context does not
  depend on reading the chat transcript.
- Important distinction: the 191 observed codes come from `sprawozdanie` task data; curriculum
  requirement parsing is a separate layer and should not be conflated with those observed codes.
- `tag_refs` expands the search/recommendation surface from the primary tag pair to every mapped
  observed requirement tag on a task, but it is still not a full micro-tag ontology.
- Current scraper outputs do not include rendered per-task image crops/diagram assets. The asset
  scaffold exists, but PNG generation is not implemented yet.
- Future crop/image assets should use `arkusz` page provenance, not `sprawozdanie` page
  provenance.
- Curriculum requirement parsing is intentionally separate from task-level code extraction. The
  191 observed task codes remain the source of truth for task tags; curriculum requirements are an
  auxiliary broader layer for future tag normalization and search.
- Raw PDFs are local inputs under `data/raw/` and intentionally gitignored; GitHub has derived JSON
  and source metadata, not the PDF files themselves.
- `answer_key` / `solution_short` are guarded for open tasks. Unsafe open snippets are blanked
  rather than promoting requirement/header text into the user-facing answer.
- Difficulty is present as `cke_percent` plus `difficulty_rating`, derived from official
  sprawozdanie percentages.

## Next

- [x] Probe whether recovered `2012-2014` math reports are plug-in compatible with the current
  `sprawozdanie` extractor contract.
  - Result: no. The recovered reports provide task/ease tables, but not the current per-task
    requirement-code layer, so the staged integration attempt was reverted.
- [x] Audit the currently recovered local `2011-2014` report artifacts at field level.
  - Result: `2011-2012` local report payloads are HTML, not PDFs.
  - Result: `2013` real report PDFs expose task number, max points, and ease, but not a structured
    area/skill/code layer.
  - Result: `2014` real report PDF exposes task number, area, skill description, and ease for both
    levels, but still no explicit requirement-code layer.
  - Conclusion: the recovered legacy reports are heterogeneous; this is not one clean "old format"
    parser bug.
  - Conclusion: the implemented path is effectively `code-required`, so legacy support is a
    contract decision, not a small extractor tweak.
- [x] Record the proposed `2005-2014` + `2026` expansion wave inside the repo docs.
  - The plan now lives in `docs/EXPANSION_2005_2014_PLAN.md`.
  - The current implemented scope still stays `2015-2025` until source research confirms usable
    official PDFs, especially `sprawozdanie`.
- [x] Complete first-pass Phase 1 research for `2005-2014` + `2026`.
  - Result: the research snapshot now lives in `docs/EXPANSION_2005_2014_RESEARCH.md`.
  - Result: the main blocker is source-contract mismatch, not just URL discovery.
- [x] Final artifact audit after the `answer_key` and `zasady` changes.
  - 22 sources, 22 processed outputs, 541 tasks, 191 inventory codes, 0 unmapped codes, 0 missing
    `tag_refs`, 0 first-tag mismatches, 0 missing `task_asset` where `arkusz_pdf_page` exists.
  - Open tasks may intentionally keep empty `answer_key`; after regeneration 153 of 204 open tasks
    are blank by design, while 0 open tasks are missing `grading_rubric`.
- [x] Rerun lint, type checks, and tests after integration.
  - `ruff` passing, `mypy` passing, full `pytest` = `55 passed`, `cli stats` passing.
- [x] Implement additive `tag_refs` on final tasks so search/recommendations can use every mapped
  CKE requirement code while old primary `mega_tag/sub_tag` fields keep working.
- [x] Add a conservative asset/page helper layer for deterministic future task/page crop paths.
- [x] Audit open-answer extraction and blank unsafe open answers instead of preserving junk.
- [ ] Finish the curriculum requirement extraction audit and decide whether the resulting dataset
  should become a separate mapped recommendation surface.
- [ ] Audit whether current `pdf_page` and arkusz excerpts are enough for page-level or task-level
  image crops.
- [ ] Extend the legacy-report audit to `2008-2010` so we know whether those years resemble the
  weaker `2013` structure, the richer `2014` structure, or something else.
- [ ] Decide whether pre-2015 support needs a separate legacy extractor path, a year-specific
  degraded contract, or should remain out of scope under the current requirement-code-based
  contract.
