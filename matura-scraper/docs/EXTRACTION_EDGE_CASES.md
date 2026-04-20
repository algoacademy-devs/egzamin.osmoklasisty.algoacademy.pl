# Extraction Edge Cases

Per-extractor documentation of non-obvious behaviors, fallback chains, magic markers, and
heuristics. Read this before modifying any extractor.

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

### Answer classification heuristics

| Pattern | Classification |
|---------|---------------|
| Matches `^[ABCD]+$` (with separators) | `CLOSED_ABCD` |
| Matches `^[PF]+$` or contains `prawda/fałsz` | `CLOSED_TF` |
| Single letter A-D with length ≤ 3 | `CLOSED_ABCD` |
| Everything else | `OPEN` |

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

### Known residual short rubrics (not bugs)

Old PR "wpisz cyfrę" short-answer tasks (years 2015–2018, e.g. `matura_pr_2015_06`,
`matura_pr_2016_06`, `matura_pr_2017_05`, `matura_pr_2018_05`) have no per-task scoring
scheme in the source PDF — CKE uses a single general rule ("poprawny wynik = 2 pkt") in a
separate document section. Rubrics for these tasks are ~150–500 chars by design.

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
