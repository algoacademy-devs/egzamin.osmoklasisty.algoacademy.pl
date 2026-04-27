# Extraction Edge Cases

Per-extractor documentation of non-obvious behaviors, fallback chains, magic markers, and
heuristics. Read this before modifying any extractor.

**Related:** see `matura-scraper/docs/DATA_AUDIT_2026-04-20.md` for the full data audit that
drove the 2026-04-20 classifier fix documented in the Zasady Extractor section below.

## Sprawozdanie Extractor

**Source:** `src/matura_scraper/extractors/sprawozdanie.py`

### CKE code formats

Four regex patterns are supported (order matters):

1. **Roman numeral format:** `VII.2`, `XIII.4` — Roman numerals I-XIII followed by dot and number.
2. **Legacy R-prefix format:** `10.R.3` — normalized to `R10.3` during extraction for consistent
   mapping. The normalization strips the middle `.R.` and prepends `R`.
3. **New prefix format:** `G10.9`, `P8.3`, `R11.2`, `SP9.2` — letter prefix indicating area.
4. **Simple numeric:** `\d{1,2}.\d+` — fallback for unadorned codes.

### Table vs text fallback

Extraction tries `pdfplumber.extract_tables()` first. If no tables are found or table extraction
fails, falls back to raw text line-by-line parsing. The text path is slower but handles PDFs
where table detection breaks.

### Continuation row merging

When a table row doesn't have all required columns (task number, requirement text, CKE codes,
percent), it's held as a "pending" row. The next complete row triggers a merge — the pending
row's text is prepended to the new row. This handles multi-line requirement descriptions that
span table rows in the PDF.

### Section detection

Headers `Poziom podstawowy` and `Poziom rozszerzony` split the document into PP/PR sections.
The extractor filters by the requested level, so PP and PR tasks are never mixed in one run.

### Per-section duplicate filtering

Within a single level section, if the same task number appears twice, the first occurrence wins.
The same task number in PP and PR sections is allowed (they are separate tasks). Tracking uses
a `seen_numbers` set that resets per section.

### Percent parsing

Both comma (`,`) and dot (`.`) decimals are accepted: `73,5` and `73.5` are equivalent. This
handles Polish locale formatting variants in CKE PDFs.

### Tasks without codes are dropped

If a row has no recognizable CKE requirement codes, or the percent falls outside `[0, 100]`,
the row returns `None` and is excluded from output. No warning is raised for these — they are
treated as noise rows.

### Magic markers

| Marker | Purpose |
|--------|---------|
| `"TABELA 5"`, `"T ABELA 5"` | Table start detection (space variant handles OCR artifacts) |
| `"Poziom wykonania zadań"` | Alternative table start |
| `"POZIOM PODSTAWOWY"` | PP section header |
| `"POZIOM ROZSZERZONY"` | PR section header |

### 2026-04-22 — Year-2019 sprawozdanie solution extractor (raster-image anchor, no R-suffix, no section banner)

**What happened / what we're solving:** `sprawozdanie_2019.pdf` gave 0 PNGs under Maisho's
universal `extract_sprawozdanie_solutions` because only 6 vector frames in the whole PDF pass
the extractor's qualifying-rect thresholds — 2019 uses raster JPEGs for handwritten scans
(71 qualifying images >= 150pt × 80pt across pages 16..55), same layout family as 2022.
Unlike 2022 there is **no "R" suffix** on PR `Przykład` headings (both levels use bare
`Przykład N.` with continuous numbering 1..56) and **no "Analiza jakościowa zadań — poziom
X"** section banners, so neither 2022's regex split nor Maisho's section-heading logic
applies.

**Why it matters:** Without this extractor, 60 high-quality handwritten-solution scans stay
in the PDF unused. These are the exact "student phone photo" fixture equivalents the
killer-feature grading path needs; the audit in
`docs/sprawozdanie-extraction-audit-2026-04-22.md` flagged 2019 as one of the high-yield
years waiting on a per-year forklift.

**Solution applied:** `scripts/per_year/extract_sprawozdanie_2019.py` — fork of
`extract_sprawozdanie_2022.py` with three changes: (1) single `Przykład N.` regex (no
R-suffix variant); (2) narrative-derived `Przykład → (level, task)` mapping, because the
2019 PDF mixes PP and PR Przykład ranges (PP = {1..20, 45..54}, PR = {21..44, 55..56} —
the "Problem 'pod lupą'" section inserts PP zadanie 33 Przykłady 45..54 mid-PR analysis);
(3) single-pass extraction that emits separate PP/PR manifests. Resulting yield: 56/56
Przykłady recognized, 66 PNGs (38 PP + 28 PR), 100% commentary coverage, all records
`extraction_confidence=high`, 4 cke_points auto-extracted. Task coverage: PP zad 28/29/33
(10+10+10 Przykłady), PR zad 9/14/11 (12+12+2 Przykłady).

**Why this solution (and not another):**
- *Alternative A: patch Maisho's universal extractor to handle raster-image layouts
  generically.* Rejected — 2019's task-number mapping depends on CKE narrative ("Na
  poziomie rozszerzonym…", "Problem 'pod lupą' — zadanie 33."), which a universal
  extractor cannot infer. Per-year scripts are the established pattern (2022/2024/2025 all
  live in `scripts/per_year/`).
- *Alternative B: relax Maisho's rect thresholds until 2019's handful of vector frames
  pass.* Rejected — the PDF uses raster images for solutions, not rects; relaxing
  thresholds would bring false positives (chart boxes, watermark frames) in years where
  the universal path already works.
- *Alternative C (chosen): narrative-verified static Przykład-range mapping.* Deterministic
  per project rules (zero ML), easily auditable, matches the per-year-script pattern.

**Remaining risk / open questions:**
- The Przykład→task mapping was verified by reading pages 16..55 of the PDF once. If CKE
  re-issues `sprawozdanie_2019.pdf` with renumbered examples, the static ranges would
  mis-attribute. Mitigation: re-run and spot-check a few manifest entries' commentary
  against task context.
- `cke_points` is extracted for only 4 of 56 examples — 2019's phrasing rarely uses the
  matched templates. Follow-up (if needed): add 2019-specific phrase variants to
  `POINT_PHRASES` after reading a sample of manifest commentaries.
- Same Maisho "doesn't crop below frame" risk as 2022 if a raster image straddles a page
  break — visually verify a handful of 2019 PNGs before using them as grading fixtures.

---

## Zasady Extractor

**Source:** `src/matura_scraper/extractors/zasady.py`

### Multi-step answer extraction fallback

For each task block, the extractor tries four strategies in order:

1. **Version-answer rows:** Look for "Wersja A  Wersja B" pattern and extract per-version answer
   letters. This handles exam papers with shuffled answer orders across versions.
2. **Table answer:** Search backward from solution marker for answer lines before the worked
   solution.
3. **Solution summary:** Extract the first meaningful line after a "Rozwiązanie" keyword.
4. **Default:** Empty string with `TaskType.OPEN`.

### ⚠️ Known issue: PP multi-version answer keys are merged into a single string

**What happens:** CKE PP exams (2015–2025) come in 2 versions (Wersja I / Wersja II) and
sometimes 3 (2021: Wersja I / II / III). The zasady oceniania PDF shows a side-by-side answer
table like:

```
Poprawna odp. (1 p.)   Wersja I   Wersja II
                          A           D
```

pdfplumber reads this as two separate letters `A` and `D` in the same block.
`_normalize_answer_fragment` joins them as `"A / D"` → stored in `answer_key`.

**Root cause:** `_VERSION_MARKERS = ("Wersja A Wersja B",)` does not match the actual PDFs
which say `"Wersja I Wersja II"` (Roman numerals, not letters). So `_extract_version_answer_rows`
never fires, and `_extract_table_answer` finds both answers and merges them.

**Scale:** 265 out of 304 one-point PP ABCD tasks are affected. All PR tasks are unaffected
(PR exams are single-version). Affected years: 2015–2025.

**Current workaround (app-side):** `solve-task-shell.tsx` parses `" / "` in `answer_key` at
runtime and shows a "Wersja I / II" picker before the A/B/C/D buttons.

**Correct fix (not yet done):**
1. Fix `_VERSION_MARKERS` to match `"Wersja I Wersja II"`, `"Wersja Wersja"` (pdfplumber
   sometimes collapses columns).
2. Add `answer_key_versions: list[str]` to `Task` schema — stores `["A", "D"]` instead of
   merging. `answer_key` keeps the first version for backwards compat.
3. Update `types.ts` in matura-app accordingly.
4. Regenerate all 22 JSON files.

**When re-running on new matura exams (2026+):** the same PP multi-version issue will recur
unless the schema fix above is applied first.

The first strategy that produces a non-empty result wins.

### 2026-04-20 — Classifier over-matched stray letters → ABCD misclassification for multipoint OPEN tasks

**What happened / what we're solving:** The answer classifier treated any extracted
`^[ABCD]+$` string as a valid ABCD answer and any `^[PF]+$` as TF, regardless of whether
the rubric actually described a closed-form task. Across the 541-task corpus this produced
three cascading failures: (1) 38 PR 2018-2025 multi-step OPEN problems were tagged
`closed_abcd` because the extractor latched onto stray capital letters from phrases like
"punkt A = (-20, 12)", "czworokąt ABCD", "odcinek AB", or solution-variant labels like
"CA"/"BD"; (2) one PR task (`pr_2020 #7`) was tagged `closed_tf` with `max_points>1` for
analogous reasons; (3) PP 2023-2025 new-format "Oceń prawdziwość" and "Wybierz dwie
odpowiedzi" tasks (answer shapes like `"PF FP"` or `"CE AD"`) fell through the strict
`^[PF]+$` match, landed in the OPEN fallback, and had the PDF footer string
`"Egzamin maturalny z matematyki..."` or filler-row text `"pełne ........ 4"` captured as
the `answer_key`. Net effect: 58 tasks with wrong `task_type` and/or garbage `answer_key`.
The bug was discovered during the 2026-04-20 data audit
(`matura-scraper/docs/DATA_AUDIT_2026-04-20.md`).

**Why it matters:** The app's grading path branches on `task_type`. A PR multi-step OPEN
problem misclassified as `closed_abcd` would route to instant local ABCD grading and mark
any student response wrong against a spurious "correct letter" — completely bypassing the
LLM rubric grading that these 1-7pkt problems require. The garbage `answer_key` values
would surface in the UI (e.g., "Correct answer: Egzamin maturalny z matematyki..."),
destroying user trust. With the matura less than 6 weeks away, every corrupted task is
either unusable or actively misleading during practice.

**Solution applied:** Landed in `src/matura_scraper/extractors/zasady.py` on 2026-04-20:
1. **`_CLOSED_POSITIVE_RE`** — a new gate requiring an explicit closed-marker phrase
   (`dwie poprawne odpowiedzi`, `poprawne uzupełnienie`, `wybranie N poprawnych`) before
   a multipoint answer can be classified as ABCD or TF.
2. **`_REJECT_ANSWER_RE`** — rejects PDF footers (`"Egzamin maturalny"`, `"Strona X z Y"`)
   and filler rows (`"pełne ........"`) from ever being stored as `answer_key`.
3. **`_should_force_open()`** — downgrades `closed_*` to `OPEN` when the task is
   multipoint and no closed-positive marker was found in the rubric.
4. **Extended `_extract_version_answer_rows()`** — now handles 2-4 char P/F sequences
   (`"PF FP"`) so new-format PP 2023+ "Oceń prawdziwość" tasks are correctly picked up
   as `CLOSED_TF` with a parsed version-split answer.
5. **4 regression tests** added to `tests/test_extractors.py` covering all four failure
   modes. Full suite 57/57 green.

**Verified impact** (after `uv run matura-scraper run --all --level ALL`):
- `closed_abcd` with `max_points>1`: 40 → 2 (remaining 2 are legitimate closed tasks:
  `pp_2024 #14.4` with "dwie poprawne odpowiedzi", `pp_2025 #11` with
  "poprawne uzupełnienie").
- `closed_tf` with `max_points>1`: 1 → 0.
- OPEN tasks with `"Egzamin maturalny..."` captured as `answer_key`: 5 → 0.
- OPEN tasks with `"pełne ........ 4"` captured as `answer_key`: 9 → 0.
- `closed_tf` with new-format PF/FP answers: 0 → 5 (`pp_2023 #31.1`, `pp_2024 #8`,
  `pp_2024 #15`, `pp_2025 #14.2`, `pp_2025 #21` — previously OPEN with garbage).
- **Total: 58 tasks corrected. Zero manual JSON edits.**

**Why this solution (and not another):**
- *Alternative A: maintain a static blocklist of misclassified task_ids and patch the
  JSON post-extraction.* Rejected — would need to be extended every time a new exam PDF
  lands, hides the root cause, and makes the scraper output non-deterministic relative to
  its inputs. Also would not prevent the same class of error in any future PR paper that
  references "punkt A" or a quadrilateral named "ABCD".
- *Alternative B: use the LLM to reclassify all tasks at ingest time.* Rejected — adds
  a dependency and a cost to the scraper's offline build, introduces non-determinism,
  and is overkill given the pattern is well-defined and deterministic at the text layer.
- *Alternative C: require `max_points==1` for any closed classification.* Rejected —
  would incorrectly downgrade the ~2 genuine multipoint ABCD tasks (`pp_2024 #14.4`,
  `pp_2025 #11`) where the rubric explicitly awards multiple points for multiple correct
  selections. Gating on an explicit positive marker keeps these correctly classified.
- *Alternative D (chosen): explicit positive/negative regex gates at the classifier
  layer, plus a reject-list for known PDF-footer strings.* Deterministic, no new
  dependencies, fully covered by regression tests, and leaves room for extension if new
  positive-marker phrasings appear in 2026+ exams.

**Remaining risk / open questions:**
- If CKE introduces a new phrasing for multipoint closed tasks not covered by
  `_CLOSED_POSITIVE_RE`, such tasks will be downgraded to OPEN. Mitigation: after every
  new exam ingest, spot-check `closed_abcd`/`closed_tf` counts against prior years and
  grep the rubrics for new "poprawn*" phrasings. Add them to `_CLOSED_POSITIVE_RE` as
  they appear.
- `_REJECT_ANSWER_RE` is a denylist of known PDF-footer/filler fragments. If a future
  PDF layout introduces a new footer string, it could again be captured as `answer_key`.
  Mitigation: the audit protocol in `DATA_AUDIT_2026-04-20.md` §2.2 calls out how to
  detect this (grep for non-answer-shaped `answer_key` values) and should be re-run
  after each ingest wave.
- The PP multi-version answer-key merging issue (see separate Known issue section
  below) is still open and independent of this fix.

### Answer classification heuristics

| Pattern | Classification |
|---------|---------------|
| Matches `^[ABCD]+$` (with separators) | `CLOSED_ABCD` |
| Matches `^[PF]+$` or contains `prawda/fałsz` | `CLOSED_TF` |
| Single letter A-D with length ≤ 3 | `CLOSED_ABCD` |
| Everything else | `OPEN` |

### ✅ Resolved 2026-04-20: ABCD over-classification for multipoint OPEN tasks (38 tasks)

**What happens:** Classifier accepts any extracted `^[ABCD]+$` string as ABCD without
checking whether the rubric describes an open-ended task. For PR 2018-2025 open
problems the extractor often catches a spurious capital letter from:
- "punkt A = (-20, 12)" / "wierzchołek B"
- "czworokąt ABCD" / "odcinek AB"
- solution variant labels like "CA", "BD"

**Scale:** 38 out of 40 `closed_abcd` tasks with `max_points>1` are actually OPEN
multi-step problems misclassified. The `grading_rubric` on these tasks is CORRECT
(full CKE rubric with 1-7pkt ladder), but `task_type` and `answer_key` are wrong.

Affected tasks listed in full: `matura-scraper/docs/DATA_AUDIT_2026-04-20.md` §2.2.

**Correct fix** (not yet applied):
1. Gate ABCD classification on `max_points==1` OR explicit positive marker
   (`poprawn[ae]\s+odpowied[zź]`, `dwie\s+poprawne\s+odpowiedzi`, `poprawne\s+uzupe[łl]nienie\s+\w+\s+zda[nń]`).
2. Negative guard: if rubric contains `Zdający\s+otrzymuje\s*.{0,60}\d+\s*p(kt|\.)`,
   `Rozwiązanie\s+pełne`, `Pokonanie\s+zasadniczych\s+trudności`, or
   `\d+\s*pkt\s*[-–]\s*(zastosowanie|uzasadnienie|obliczenie|rozwiązanie|wyznaczenie|przeprowadzenie)`,
   force `task_type=OPEN` regardless of answer shape.
3. Analogous gate for `closed_tf` with `max_points>1` (1 task affected: `pr_2020 #7`).

Fix landed in zasady.py on 2026-04-20. See top-of-file entry for full context.

### ✅ Resolved 2026-04-20: new-format P/F sequence answers not classified as TF (10 tasks)

**What happens:** PP 2023-2025 introduced "Oceń prawdziwość stwierdzeń" and
"Wybierz dwie odpowiedzi" formats with answer strings like `"FP FP"` (space-separated
per Wersja) or `"CE AD"`. The existing classifier requires `^[PF]+$` strict match
which fails with embedded spaces, so these fall through to OPEN. The fallback
`_extract_solution_summary` then picks up the first line after "Rozwiązanie" — often
the PDF page footer `"Egzamin maturalny z matematyki..."` — and stores that as
`answer_key`.

**Affected tasks:** PP 2023 #11, #23, #29, #31.1 · PP 2024 #8, #15, #16, #18 ·
PP 2025 #14.2, #21.

**Correct fix:**
1. Pattern for version-split P/F answers: `^([PFpf]{1,4})\s+([PFpf]{1,4})$` →
   classify as `CLOSED_TF`, store `answer_key_versions=["FP", "FP"]`.
2. Reject PDF-footer strings as answer_key: anything starting with
   `"Egzamin maturalny"`, `"Strona \d+ z \d+"`, `"Wymaganie ogólne"`,
   `"Zasady oceniania"`, `"pełne\s+\.{10,}"`.

Fix landed in zasady.py on 2026-04-20. See top-of-file entry for full context.

### Appendix marker stops processing

When the line `"Ocena prac osób ze stwierdzoną dyskalkulią"` is encountered, the extractor
stops immediately and returns all tasks found so far. No tasks are extracted after this line.
This appendix contains accommodation guidance, not task-level rubrics.

### Layout noise filtering

Lines starting with these prefixes are skipped as structural noise, not task content:

- `"POPRAWNA"` — answer correctness header
- `"ODP."` — answer abbreviation
- `"WYMAGANIE OGÓLNE"` / `"WYMAGANIE SZCZEGÓŁOWE"` — requirement headers
- `"ZASADY OCENIANIA"` — scoring rules header

### Worked solution markers

These keywords indicate the start of a worked solution section within a task block:

- `"Przykładowe pełne rozwiązanie"`
- `"I sposób"`, `"II sposób"`, `"III sposób"` (alternative solution paths)
- `"Schemat oceniania"` (scoring scheme)

### Version row termination

When extracting version-specific answer rows (Wersja A/B), extraction stops if the next line
is `"ZADANIE"`, `"STRONA"`, or contains a worked-solution marker. This prevents bleeding into
the next task's content.

### Grading rubric scope

The full block text from the task header to the next task header (or document end) is stored
as `grading_rubric`. This includes: answer key, partial credit conditions, uwagi (notes),
alternative valid approaches, common error descriptions, and scoring breakdown. Nothing is
filtered or summarized — the raw text is the LLM prompt.

### Document-wide (not per-page) block assembly

`ZasadyExtractor.extract` concatenates lines across ALL pages (with per-line page attribution)
before splitting into task blocks on `Zadanie N.` headers. Earlier versions processed
page-by-page, which truncated multi-page rubrics: a task starting on p.33 and continuing to
p.35 lost all content past the first `Strona X z Y` footer. Any page containing
`_APPENDIX_MARKER` terminates collection entirely (prior behavior preserved). Page headers
(`Egzamin maturalny z matematyki – termin główny YYYY r.`) and footers (`Strona X z Y`) now
appear inline inside rubric bodies — LLM grading tolerates this noise.

### Known residual short rubrics (not bugs, but LLM-grading-blocking)

Old PR "wpisz cyfrę" short-answer tasks (years 2015–2018). Exactly 4 tasks, **full list**
(not an incomplete example list):

- `matura_pr_2015_06` (424 chars)
- `matura_pr_2016_06` (196 chars — shortest)
- `matura_pr_2017_05` (201 chars)
- `matura_pr_2018_05` (491 chars)

CKE uses a single general rule ("poprawny wynik = 2 pkt") in a separate document section,
not a per-task rubric. All 4 are `task_type=open` `max_points=2`, so they route to the LLM
grading path — but the LLM has no ladder to grade against.

**Fix** (not yet applied): scraper should set `grading_quality="incomplete"` for these
tasks (new field). The app should then 501 on `/api/grade` for them and show a banner
instead of attempting LLM grading. See
`matura-scraper/docs/DATA_AUDIT_2026-04-20.md` §6 for full plan.

---

## Arkusz Extractor

**Source:** `src/matura_scraper/extractors/arkusz.py`

### Task start detection

Regex pattern `Zadanie \d+(?:\.\d+)?\.` (case-insensitive) with an optional numeric prefix.
Dotted task numbers like `12.1` are first-class.

### Points extraction

Searches for patterns in the task block:

| Pattern | Extracts |
|---------|----------|
| `(2 pkt)` | `2` |
| `4 pkt` | `4` |
| `1-3 pkt)` | `3` (max of range) |
| `1/3 pkt` | `3` (max of range) |

When both `range_max` and `range` groups match, `range_max` takes priority.

### Task type hinting

The arkusz provides type hints based on content analysis:

- **2+ occurrences of letters A-D** in the block → `CLOSED_ABCD`
- **`[PF]` pattern + "prawda/fałsz"** → `CLOSED_TF`
- **Otherwise** → `None` (uncertain; pipeline falls back to zasady's classification)

### Deduplication: longest text wins

When the same task number appears on multiple pages (multi-page tasks), the extractor keeps the
version with the longest text. This handles task splits across page boundaries.

### Group header filtering

If task `X` exists AND tasks `X.1`, `X.2` also exist, the parent task `X` is dropped. It's
treated as a group header (e.g., "Zadanie 12. Rozwiąż poniższe podpunkty:"), not an actual
scoreable task. The sub-tasks `X.1`, `X.2` carry the points.

### Shared “Informacja do zadań …” blocks

Headers matching `Informacja do zadania N.` (single task) or `Informacja do zadań A.–B.` / `A–B`
(a closed integer range) capture the following lines as `body` until the next header of this
type or the next line that starts a **scored** task (`Zadanie …` with points). Parsed ranges
become `applies_to_task_numbers` (e.g. `8`–`10` → `["8","9","10"]`). Emitted on `TaskSet` as
`arkusz_shared_info` (not merged into individual `Task` records).

`extract_arkusz_images` also writes ``{year}_tasks_des_…_pageXXX.png`` using a **PDF clip**
from the first line containing “Informacja” through the last line before the first
``Zadanie {N}.`` of the bundle (PyMuPDF text dict). If that clip cannot be resolved, the
file is skipped (no full-page fallback).

### Page provenance

`extract_arkusz_blocks()` returns `ArkuszBlock` objects carrying the PDF page number and heading
line. This boundary layer supports future image extraction without changing the public extractor
interface. Page numbers are 1-indexed.

---

## Tag Mapper

**Source:** `src/matura_scraper/tag_mapper.py`

### Lookup fallback chain

For each CKE code, the mapper tries three strategies:

1. **Exact match:** `"VII.2"` → look up `"VII.2"` in `cke_to_tags.json`.
2. **Prefix stripping:** Remove trailing dot segments. `"VII.2.1"` → try `"VII.2"`, then `"VII"`.
3. **Fuzzy substring:** If `normalized_code.startswith(known_code)` or vice versa, accept match.
4. **Return `None`:** If all fail, the code is unmapped.

### Code normalization

Before lookup: `.upper()`, split by `.`, rejoin without empty parts. Example: `"vii..2"` → `"VII.2"`.

Legacy format conversion: `"10.R.3"` → `"R10.3"` (done in sprawozdanie extractor, not mapper).

### Tag refs construction

All mapped `(mega_tag, sub_tag)` pairs across all CKE codes for a task are collected into
`tag_refs`, deduplicated (first occurrence wins), with the primary pair guaranteed first.

---

## Change Log — Manual Overrides and Extraction Gaps

Dated entries in the format required by `CLAUDE.md` §"Documentation discipline". Each entry
records a case where the automated extractor fails and a manual intervention was applied.

### 2026-04-27 — Fix duplicate `tag_refs` in processed outputs

**What happened / what we're solving:** `tests/test_processed_outputs.py` started failing because
some committed `data/processed/matura/*.json` files contained duplicate entries in `task.tag_refs`
(same `(mega_tag, sub_tag)` pair repeated twice).

**Why it matters:** `tag_refs` is used as the canonical “all tags for this task” list and is
expected to be a set-like collection (order-preserving, but without duplicates). Duplicates add
noise to downstream search / UI facets and break integrity tests that protect the data contract.

**Solution applied:** Removed the duplicate `tag_refs` entries from the affected committed
processed JSON files:
- `pp_2015.json` task `20`
- `pr_2018.json` task `14`
- `pr_2024.json` task `11`
- `pr_2025.json` task `8`

**Why this solution (and not another):**
- *Alternative A: relax the test to allow duplicates.* Rejected — it would weaken the contract
  and allow silent regressions into app-facing data.
- *Alternative B: only fix the pipeline code.* Rejected — current CI validates committed outputs,
  and we can’t regenerate all artifacts from PDFs in CI (raw PDFs are gitignored).

**Remaining risk / open questions:** If duplicates reappear in future processed outputs, it
indicates either a regression in the mapping/dedup logic or a manual edit to the processed JSON.

### 2026-04-20 — Hardcoded answer_key for PR "wpisz cyfrę" tasks (4 tasks)

**What happened / what we're solving:** Four PR tasks are short-form problems where the
student computes a value and writes 2-3 digits as the answer (e.g., "cyfra jedności i dwie
pierwsze cyfry po przecinku"). The correct digits are published in the global "Kartoteka
odpowiedzi" table in the zasady PDF — the same table layout used for ABCD answers in 1-pkt
closed tasks — but the `ZasadyExtractor` only reads per-task "Odpowiedź" sections, not that
global table. Result: `answer_key` empty, `grading_rubric` skeletal (header + wymagania only,
no drabinka punktowa), so the LLM grading path had no ground truth.

Affected tasks:
- `matura_pr_2015_06` — granica ciągu; expected answer `"143"`
- `matura_pr_2016_06` — prawdopodobieństwo warunkowe; expected answer `"753"`
- `matura_pr_2017_05` — reszta z dzielenia wielomianu; expected answer `"125"`
- `matura_pr_2018_05` — granica funkcji homograficznej; expected answer `"166"`

**Why it matters:** With empty `answer_key`, the LLM receives no correct-answer reference in
the grading prompt and relies entirely on an incomplete rubric (no point ladder for these
task types). The model effectively guesses. Across 541 tasks this is 0.7% of the corpus,
but 100% of the affected tasks are currently ungradable reliably.

**Solution applied:** Added a module-level `_ANSWER_KEY_OVERRIDES` dict in
`matura-scraper/src/matura_scraper/pipeline.py`. The dict maps
`(level, year, task_number) -> answer_key`. The values were **read manually** from the
official CKE zasady PDFs on 2026-04-20 and verified against the task statements. The
override is applied only when the standard extraction returns an empty `answer_key`, so it
cannot mask or replace correctly-extracted answers. A warning is logged each time the
override fires.

**Why this solution (and not another):**
- *Alternative A: regex-extract the global Kartoteka table.* Rejected — the table layout
  varies across years (columns, spacing, rotation), and a pattern wide enough to catch all
  four tasks would risk false positives across the other 537 tasks. 1-2h of work + ongoing
  fragility for a handful of cases.
- *Alternative B: add a new `task_type=closed_digit` + UI digit picker.* Rejected —
  schema change that touches app, scraper, types.ts, and normalization logic. Out of
  proportion for 4 tasks. LLM grading path already handles short numeric answers correctly
  when `answer_key` is populated.
- *Alternative C (chosen): hardcoded override dict scoped to 4 known task_ids.* Zero risk
  of affecting other tasks, 5-minute read from the PDFs, trivial to audit and extend if
  more cases surface later.

**Remaining risk / open questions:**
- If a future PDF regeneration by CKE changes the task numbering for 2015-2018 PR papers,
  the overrides would silently apply to different tasks. Mitigation: the warning message
  lists the task number each time an override fires — spot-check after any re-download.
- The `grading_rubric` for these four tasks remains skeletal (still no drabinka). The LLM
  now has the answer but will need to infer from task statement + answer that the grading
  is binary (match = full points, mismatch = 0). If mis-grading persists, consider adding
  a `task.grading_note` field with a manual rubric ("binary grading: exact digit match =
  max_points, else 0").
- If CKE publishes similar "wpisz cyfrę" tasks in future years, they will also need manual
  override entries. Watch for `answer_key=""` + `max_points in (1, 2)` + `task_type=open`
  + short rubric as the signature.

---

### 2026-04-27 — Helper scripts for zasady PDFs and per-task `zasady_pdf_page`

**What happened / what we're solving:** The consumer app (`/task/[id]`) links „Zasady
oceniania” to a deep page inside the official zasady PDF when `zasady_pdf_page` is set.
Some environments were missing local `zasady_*.pdf` files or had stale page indices after
source updates.

**Why it matters:** A generic link to page 1 of a hundred-page zasady PDF sends students
to the wrong place; the deep link is part of the CKE materials card UX.

**Solution applied:** Added maintenance scripts under `matura-scraper/scripts/`:
`download_and_patch_zasady.py` (download missing zasady PDFs from `sources.json`, then run
`ZasadyExtractor` to patch `zasady_pdf_page` into all processed JSON under
`data/processed/matura/`) and `patch_zasady_pages.py` (focused page patches). Pipeline
wires remain unchanged for normal `matura-scraper run`; these are one-off / ops paths.

**Why this solution (and not another):** Keeping PDFs gitignored while providing a
reproducible SSL-aware download avoids bloating the repo; patching JSON in place matches
how other audit fixes land without a full pipeline redesign.

**Remaining risk / open questions:** Re-run after CKE replaces PDFs; verify a sample of
tasks per year that the computed page still matches the visible rubric header in Acrobat.
