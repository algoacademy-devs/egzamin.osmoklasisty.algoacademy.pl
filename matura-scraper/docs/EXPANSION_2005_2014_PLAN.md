# 2005-2014 Expansion Plan

Status: proposed follow-up work, not implemented.

This document records the next planned source-expansion wave so it lives in the repo contract
instead of only in chat or external plan files.

Current first-pass findings live in `docs/EXPANSION_2005_2014_RESEARCH.md`.

## Goal

Extend `matura-scraper` from the current official main-session `2015-2025` coverage back to
`2005-2014` (the start of the "nowa matura"), and prepare for adding `2026` once official PDFs are
published.

Current implemented scope remains `2015-2025` until this plan is researched and executed.

## Why This Is Gated

- The scraper architecture is formula-agnostic. `formula` is metadata flowing from `sources.json`
  into final JSON, so the main expected code change is adding `F2005` plus source registry entries.
- The real blocker is source availability and extractor compatibility, especially
  `sprawozdanie` PDFs for `2005-2014`.
- The pipeline currently depends on `sprawozdanie` for task inventory, CKE requirement codes, and
  difficulty percentages.
- Older PDFs may use different layouts or CKE code systems than the current `2015-2025` sources.

## Guardrails

- Keep the current locked implemented scope at `2015-2025` until research confirms official usable
  sources.
- Prefer official `CKE` archive URLs. If `CKE` does not provide a usable older PDF URL, official
  `OKE` or `BIP` mirrors are acceptable fallbacks and should be explicitly documented.
- Start with one provisional old-formula label: `F2005` for all `2005-2014`.
- Do not split `F2005` into more formula labels unless source research shows that the official CKE
  requirement-code system actually changes in a way that matters to the pipeline.
- Do not make `sprawozdanie` optional in the pipeline as part of this wave unless there is a
  deliberate contract change.
- Only add years to `sources.json` if they have usable official `sprawozdanie`. Years without it
  should be documented as missing, not partially integrated.

## Planned Phases

### Phase 1: Research Official URLs

For each year `2005-2014`, find and verify:

- `arkusz` for `PP`
- `arkusz` for `PR`
- `zasady` for `PP`
- `zasady` for `PR`
- shared yearly `sprawozdanie`

Key research targets:

- `https://cke.gov.pl/egzamin-maturalny/`
- `https://cke.gov.pl/images/_EGZAMIN_MATURALNY/`
- likely pre-2015 archive roots under
  `https://cke.gov.pl/images/_EGZAMIN_MATURALNY/Arkusze_egzaminacyjne/{YEAR}/`
- likely result-report roots under
  `https://cke.gov.pl/images/_EGZAMIN_MATURALNY/Informacje_o_wynikach/{YEAR}/`
- official `OKE` mirrors only when `CKE` does not expose a usable URL

For every discovered URL:

- verify accessibility with HTTP status checks
- note whether a browser-like `User-Agent` is needed
- record the final canonical URL chosen for the source registry

### Phase 2: Record Exam Structure

For each year `2005-2014`, record:

- `PP` expected task count
- `PR` expected task count
- `PP` expected total points
- `PR` expected total points
- any structural notes that may matter to the extractors

### Phase 3: Schema and Source Registry

If Phase 1 finds viable official sources:

- add `F2005` to `SourceFormula`
- add `2005-2014` `PP` and `PR` source entries to `data/mappings/sources.json`
- keep yearly shared `sprawozdanie` filenames consistent with the current registry pattern

If a year is missing usable official `sprawozdanie`:

- do not add it to `sources.json` in this wave
- document the gap in `docs/DECISIONS.md` and `docs/IMPLEMENTATION_STATUS.md`

### Phase 4: Download and Extraction Audit

After registry updates:

- download the new PDFs
- run extraction on a small set of representative old years first, such as `2014`, `2010`, and
  `2005`
- classify failures as one of:
  - missing/unstable source URL
  - `sprawozdanie` layout issue
  - `zasady` layout issue
  - `arkusz` layout issue
  - unmapped legacy CKE codes

### Phase 5: Mapping and Doc Sync

If pre-2015 `sprawozdanie` introduces new official CKE codes:

- map them into the existing normalized taxonomy first
- add new sub-tags only if the code genuinely does not fit the current 25-tag layer

Then update all scope/count docs to reflect the new implemented baseline.

## 2026 Handling

`2026` is prep-only until official PDFs exist.

- Before the May 2026 exam, only check whether the `CKE` archive structure for `2026` appears to be
  in place.
- Do not add `2026` sources before official `arkusz` and `zasady` PDFs are published.
- Expect no `sprawozdanie` until later in the year, likely after the exam-report publication cycle.

## Expected Files To Change When This Plan Starts

- `src/matura_scraper/schemas.py`
- `data/mappings/sources.json`
- `data/mappings/cke_to_tags.json` if older codes differ
- `docs/DECISIONS.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/ARCHITECTURE.md`
- `CLAUDE.md`

Potential extractor touchpoints, only if old PDFs break current parsing:

- `src/matura_scraper/extractors/sprawozdanie.py`
- `src/matura_scraper/extractors/zasady.py`
- `src/matura_scraper/extractors/arkusz.py`
