# Decisions

This file is the working log for the MVP. It should stay short and explicit so future agents can
read the current contract without reconstructing the whole conversation.

## Locked scope

- Target subject is `matura matematyka`, with `PP` and `PR` both supported.
- MVP years: `2015-2025`, with official PP/PR main-session sources defined in `sources.json`.
- Proposed pre-2015 expansion (`2005-2014`) and `2026` source-prep work are documented in
  `docs/EXPANSION_2005_2014_PLAN.md`, but they do **not** change the current implemented scope
  until source research confirms usable official PDFs, especially `sprawozdanie`.
- Current pre-2015 finding: the recovered `2012-2014` math report artifacts are **not** plug-in
  compatible with the current pipeline contract. They provide task numbers, skill descriptions, and
  difficulty/ease tables, but not the per-task requirement-code layer the current
  `sprawozdanie -> tag_mapper` flow expects.
- The current implemented path is effectively `code-required`, not just `code-preferred`: the
  extractor drops rows without recognizable requirement codes, the merge step drops tasks without a
  mapped code, and final `Task` objects require a primary `cke_requirement_code` plus
  deterministic `mega_tag/sub_tag`.
- Source scope is official main-session matura arkusze only. Retakes, probne exams, and other
  variants stay out of scope for now.
- Formuły: `F2023` covers 2023-2025, `F2015` covers 2015-2022.
- Input is manual PDF download into `data/raw/matura/`.
- Raw PDFs are local source inputs and are intentionally gitignored. GitHub stores source metadata
  and derived JSON artifacts, not the raw CKE PDF files.
- Curriculum/informator PDFs are a separate local input set under `data/raw/curriculum/`; the
  registry currently contains 7 official CKE/BIP sources selected for the 2015-2025 scope. That is
  enough to work with the official curriculum/informator layer, but it is not a claim that every
  possible curriculum source in the universe is complete.
- Output is pretty-printed JSON in `data/processed/matura/`.
- The pipeline is reusable and ordered as:
  `verify_downloads -> extract_sprawozdanie -> extract_zasady -> tag_mapper -> difficulty -> merge -> validate -> output`.
- Tagging is deterministic and dictionary-based, with no ML fallback.
- Difficulty uses the fixed transform:
  `1500 - 400 * log10(percent / (100 - percent))`, clamped to `[2, 98]`.
- `difficulty_rating` is population-relative. PP and PR ratings are **not directly comparable**
  because the test-taking populations differ: PP is taken by all students (mandatory), PR is
  self-selected strong math students. A 60% solve rate on PP is a much easier task than 60% on PR.
  Consumers must use `source_level` to distinguish when comparing across levels.
- Validation reports warnings and continues instead of aborting normal runs.
- Task numbers are strings and must support dotted values like `12.1` and `14.2`.
- `solution_short` should be meaningful and user-facing when possible, not merely a raw
  `A / B / C / D` key.
- `grading_rubric` stays as the source of truth for detailed CKE scoring and LLM grading.
- Hard product/schema/pipeline decisions should be recorded in Markdown docs immediately, not only
  left in chat, so future agents can recover context from the repo.

## Schema choices

- **Arkusz shared intro blocks** (`TaskSet.arkusz_shared_info`, type `ArkuszSharedInfoBlock`):
  When the CKE arkusz has a line like *Informacja do zadań 8.–10.* with common text/figure
  for several following tasks, the pipeline extracts the heading, body (until the next
  scored *Zadanie* line), and `applies_to_task_numbers` (e.g. `["8","9","10"]`) plus
  `pdf_page`. These are **not** auto-merged into each `Task` — consumers join by number
  when building UI or grading prompts.
- `Task` is the final validated unit.
- `TaskSet` is the final validated bundle for one year+level.
- A task carries one `(mega_tag, sub_tag)` pair in the scraper output.
  Multi-tag support is a backend concern, not scraper scope.
- If multiple CKE codes are present, the first code that maps successfully wins.
- `Task` carries both the selected winning `cke_requirement_code` and all raw
  `cke_requirement_codes` extracted for provenance.
- `tag_refs` includes all mapped normalized tags derived from the observed raw
  `cke_requirement_codes`, while keeping the primary `mega_tag/sub_tag` pair for backward
  compatibility.
- Additive schema change: add `answer_key` for the official extracted answer, keep
  `solution_short` for backward compatibility and display semantics.
- For now `answer_key` may mirror the official extracted key while `solution_short` is improved
  later to become more meaningful for users.
- Current `answer_key` quality is not uniform: closed tasks are much better covered, but many open
  tasks still have requirement/header-like extracted snippets. For grading, use `grading_rubric` as
  the source of truth until open-answer summarization is improved.
- Unsafe open tasks may keep `answer_key` empty instead of inventing a misleading summary.
- Curriculum requirements are a separate official CKE/BIP layer. Use them as an auxiliary broader
  reference for tag normalization and future recommendation work, not as a replacement for the 191
  observed task-level codes extracted from `sprawozdanie`.

### Undocumented schema invariants (codified 2026-04-16)

- **`tag_refs` ordering:** The primary `(mega_tag, sub_tag)` pair must always be the first entry in
  `tag_refs`. Enforced by `Task` model validator. Consuming code can safely use `tag_refs[0]` as
  primary.
- **Tag pair deduplication:** `tag_refs` rejects duplicate `(mega_tag, sub_tag)` pairs. Checked by
  converting to a set and comparing length.
- **Extra fields forbidden:** All Pydantic models use `ConfigDict(extra="forbid", strict=True)`.
  Any unexpected key in source JSON triggers a validation error. The pipeline is strict-by-default.
- **`answer_key` and `solution_short` start identical:** Pipeline sets `solution_short = answer_key`
  at merge time. They may diverge in the future (answer_key = raw extraction, solution_short =
  user-facing), but currently they are the same value.
- **`grading_rubric` is full PDF block text:** Not a summary or processed version. The raw text
  block from the zasady PDF (from task header to next task or document end) is stored verbatim.
  This is intentional — the full rubric is the LLM grading prompt.
- **Max points fallback:** Pipeline prefers `arkusz_task.max_points`, then falls back to
  `sprawozdanie_task.max_points`, then defaults to `1` with a warning. Tasks with missing points
  from both sources get 1 point.
- **Tasks without mapped CKE codes are dropped:** If `tag_mapper.map_first_known_code()` returns
  `None` for a task, the task is skipped from the final `TaskSet` and a warning is emitted. This
  is a critical filtering step — the pipeline is code-required.
- **Task ID format:** `matura_{level}_{year}_{zero_padded_number}[_{dotted_suffix}]`. Task number
  head is left-padded to 2 digits. Dotted suffixes are joined with underscores. Examples:
  `matura_pp_2025_01`, `matura_pp_2025_12_1`.
- **Task sorting:** Tasks are sorted by a numeric tuple key derived from the dotted number string.
  `"12.1"` → `(12, 1)`, `"3"` → `(3,)`. This ensures numeric order, not lexicographic.
- **Title truncation:** If the arkusz excerpt exceeds 80 characters, it's truncated at 77 chars
  with `...` appended. Titles ≤ 80 chars are used as-is.
- **Page number fallback:** If `sprawozdanie_task.pdf_page` is missing, falls back to
  `arkusz_task.pdf_page`. If both are missing, `arkusz_pdf_page` is `None` and no `task_asset`
  is generated.
- **Difficulty clamping is non-optional:** The formula `1500 - 400 * log10(p / (100 - p))`
  divides by zero at p=0 and p=100. Clamping to `[2, 98]` is not a preference — it prevents
  crashes. Python's `round()` uses banker's rounding (round half to even).
- **Per-section duplicate filtering:** In sprawozdanie extraction, the same task number in
  different levels (PP/PR) is allowed. Within the same level section, the first occurrence wins
  and duplicates are skipped.

## Taxonomy approach

**The taxonomy must be built from data, not invented upfront.**

`taxonomy.json` and `cke_to_tags.json` have been rebuilt from the full observed official
2015-2025 PP/PR inventory. Remaining review is semantic/product review, not coverage completion.

Correct flow:
1. Fix extraction to work on all PDFs (PP + PR, all years).
2. Collect ALL CKE requirement codes and descriptions from all sprawozdania.
3. Analyze what topics, patterns, and groupings actually exist in the data.
4. Design taxonomy (mega_tags, sub_tags) to fit the real CKE structure.
5. Create the code-to-tag mapping based on evidence.
6. Run pipeline with the final taxonomy.

The taxonomy should cover both PP and PR, both F2015 and F2023, across the full official
main-session 2015-2025 matura set before it is treated as final. It must handle codes that appear
in PR but not PP (e.g., rachunek różniczkowy, dowody, zaawansowane ciągi).

Use one shared normalized tag layer for search/recommendation even when official requirement
systems change across formulas or years. Keep raw CKE provenance on each task (`source_formula`,
`cke_requirement_code`, `cke_requirement_codes`, `cke_requirement`) so F2015/F2023 unifications are
auditable instead of hidden in the tag name.

The taxonomy should cover observed CKE requirement codes from official sprawozdania first. Do not
attempt to map every curriculum requirement that never appears in the 2015-2025 exam data yet.

### Origin of the 4 mega-tags

The 4 mega-tags (`Algebra`, `Funkcje_i_Ciągi`, `Geometria`, `Dyskretna`) are **not invented**.
They are anchored in the official CKE math informator for the PR level, which explicitly organizes
content into four thematic blocks:

| Official CKE PR block | Mapped mega-tag |
|---|---|
| liczby rzeczywiste, wyrażenia algebraiczne, równania, układy | `Algebra` |
| funkcje, ciągi, **trygonometria**, optymalizacja, rachunek różniczkowy | `Funkcje_i_Ciągi` ✓ |
| planimetria, geometria analityczna, stereometria | `Geometria` ✓ |
| kombinatoryka, prawdopodobieństwo, statystyka | `Dyskretna` ✓ |

Sources: official CKE/BIP informatories registered in `curriculum_sources.json` (F2023 PP+PR,
F2015 PP+PR, plus their annekses). Verified against the PR informator content blocks.

### Trygonometria placement: aligned with CKE (2026-04-18)

Trigonometry sub-tags (`trygonometria`, `równania_trygonometryczne`) are in **Funkcje_i_Ciągi**,
matching the official CKE grouping exactly. The official CKE F2023 PR informator (page 6) puts
sections V, VI, VII, XIII (funkcje, ciągi, trygonometria, rachunek różniczkowy) in one thematic
block, distinct from sections VIII, IX, X (planimetria, geometria analityczna, stereometria).

Affected codes: `6.1`–`6.5` (F2015 PP trig), `R6.2`, `R6.4`, `R6.5`, `R6.6` (F2015 PR trig),
`VII.1`–`VII.6`, `VII.8` (F2023 trig). Total: 16 codes, 38 tasks updated 2026-04-18.

The `Geometria` mega-tag now covers only planimetria/geom_analityczna/stereometria — exactly
matching the official CKE "planimetria, geometria analityczna, stereometria" block.

### "First code wins" for primary tag

When a task has multiple CKE requirement codes, the first successfully mapped code sets the
primary `mega_tag` and `sub_tag`. All mapped codes are stored in `tag_refs`.

Implications:
- 95/541 tasks (17.6%) have more than one CKE code.
- 14 tasks (2.6%) have codes that map to different mega-tags (e.g., `planimetria + optymalizacja`).
- 45 tasks (8.3%) have codes that map to different sub-tags.
- The app filters using `tag_refs.some(...)`, not just the primary tag — so cross-domain tasks
  appear correctly in all relevant filter results.
- The primary `mega_tag/sub_tag` displayed in the UI shows only the first tag. This is acceptable
  for display purposes; it is not a loss for search/filtering.

### OKE qualitative analysis reports

CKE/OKE publish yearly sprawozdania containing not only per-task statistics but also lengthy
qualitative commentary sections: common student errors, what was done well, pedagogical notes.
These sections are in the same PDFs as the quantitative tables but are **not currently extracted**.
The scraper extracts only the quantitative table (cke_percent, requirement codes). Qualitative
commentary extraction would be a separate project — the text is unstructured prose, not tabular.

Note: the CKE zasady rubrics already contain inline "common error" annotations per task (e.g.,
"Jeśli uczeń przyjął trójkąt równoboczny → 0 pkt"). These ARE extracted in `grading_rubric`.
The OKE qualitative sections are a broader pedagogical layer on top of that.

Status as of 2026-04-08:

- Full PP/PR 2015-2025 inventory collected: 22 sources, 541 tasks, 191 unique observed CKE codes,
  0 task-count mismatches.
- Mapping covers 191/191 observed codes across F2015 numeric / `G` / `P` / `R` codes and F2023
  Roman-section codes.
- Normalized taxonomy has 25 sub-tags across 4 mega-tags.
- Raw CKE requirement codes and requirement text are preserved, but this is not the same as a rich
  learner-facing tag system. The 25 normalized tags are a coarse search layer over observed exam
  codes, not a complete curriculum/micro-tag ontology.
- Taxonomy/search follow-up: do not change the 25 tags now. `tag_refs` already captures the
  multiple normalized tags derived from raw `cke_requirement_codes`; later work, if needed, is a
  richer learner-facing micro-tag ontology rather than more ad hoc tag duplication.

## Source registry

- PP and PR years 2015-2025 are defined in `sources.json`.
- Years 2015-2020 are added and downloaded.
- `F2023` covers 2023-2025.
- `F2015` covers 2015-2022.
- Prefer CKE URLs for older PDFs. If CKE has no usable archive URL, official OKE/BIP mirrors are
  acceptable fallbacks and should be called out in the docs/source notes.
- The registry keeps URLs and expected filenames so download checks can print missing inputs clearly.
- Math PR reuses the same yearly `sprawozdanie` PDF as math PP when the official report covers both
  levels in one document.
- For the planned `2005-2014` expansion, only years with usable official `sprawozdanie` should be
  added to `sources.json` unless the pipeline contract is explicitly changed to support
  `arkusz`-only extraction.
- Do not add `2005-2014` years to `sources.json` under the current contract unless we recover
  different official reports with per-task requirement codes or explicitly introduce a separate
  legacy extractor path.
- Current local legacy-report audit shows the recovered `2011-2014` artifacts are not one uniform
  format:
  - `2011-2012` local report artifacts are HTML payloads, not usable PDFs.
  - `2013` real report PDFs expose task number, max points, and ease, but not a structured
    requirement-code layer.
  - `2014` real report PDF exposes task number, area, skill description, and ease, but still not
    explicit requirement codes.
- Because the locally recovered `2011-2014` artifacts are heterogeneous, do not assume one generic
  `F2005` extractor contract exists. Any pre-2015 support must be an explicit legacy-contract
  decision, likely year-specific or era-specific.

## Implementation notes

- `sprawozdanie` extraction should prefer tables and fall back to text parsing.
- `zasady` extraction must preserve the **full scoring rubric text** per task, not just the answer
  letter. The full rubric is critical for the killer feature (see below).
- `arkusz` extraction provides task structure: points, excerpts, task-type hints.
- Current outputs do **not** export rendered task images, diagrams, or page crops. This is an
  important product gap for geometry and any UI that must show the full original task. The current
  baseline already carries `arkusz_pdf_page` plus page-level `task_asset` metadata for future crop
  generation, but not rendered PNG output yet. Page provenance for that layer should come from
  `arkusz` pages, not `sprawozdanie` pages.
- Current task text is an extracted excerpt, not a guaranteed full faithful rendering of the
  original question. Full app rendering needs the image/crop layer.
- Curriculum requirement parsing currently uses page/source filtering so it stops after the actual
  requirement sections instead of ingesting example tasks and scoring rubrics. That keeps the
  extracted dataset honest, but it is still narrower than the full MEN curriculum universe.
- `cke_percent` and `difficulty_rating` are already generated from official sprawozdanie difficulty
  percentages. They are useful initial difficulty priors, not calibrated user-performance ratings.
- The common tag layer is anchored in official CKE requirement codes plus a normalized
  `mega_tag/sub_tag` taxonomy, so it can be reused across both PP and PR.

## Killer feature direction

The core product insight: CKE zasady oceniania are detailed grading rubrics with exact point
breakdowns, partial credit conditions, common error handling, and alternative valid solution
approaches. This is essentially a ready-made prompt for multimodal LLMs.

Target workflow to validate:

```
student photo of handwritten solution
  -> Gemini / Claude (multimodal)
  -> graded using CKE zasady as system prompt
  -> structured feedback with points
```

This needs the scraper to produce clean data with **full zasady text** before it can be tested.
Even a dirty manual test (copy-paste zasady into Gemini + upload photo) would validate the idea.

## Explicitly NOT in scraper MVP

These are future layers. Do not build them in this repo:

- Glicko-1 rating engine, user state, ranking system per sub_tag.
- Prerequisite DAG / unlock logic on tags.
- Task selection algorithm (diagnostic/adaptive modes).
- UI / mentor dashboard / student view.
- LLM-based difficulty estimation for new/authorless tasks.
- `micro_tags` (mega + sub is enough for scraper MVP).
- Probne matury.

## Completely out of scope for this repo

- OI / OIJ / Codeforces tasks — separate project entirely.
