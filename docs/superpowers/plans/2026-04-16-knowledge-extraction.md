# Knowledge Extraction & Documentation Polish

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract every important decision, edge case, algorithm, and constant from both codebases into durable markdown files so the repo is self-documenting — someone cloning it understands everything without reading source code.

**Architecture:** Deep-read each source module, cross-reference against existing docs, write the delta. Scraper gets extraction-edge-case and constants docs; app gets grading-flow, algorithms, and state-management docs. Root gets product-vision and deployment-roadmap docs. Each task updates one document and commits.

**Tech Stack:** Markdown, git

---

### Task 1: Update DECISIONS.md with undocumented schema & pipeline decisions

**Files:**
- Modify: `matura-scraper/docs/DECISIONS.md` (append new sections after line 68)

The agent analysis found 13 decisions embedded in code but not in DECISIONS.md. Add them.

- [ ] **Step 1: Append undocumented schema decisions to DECISIONS.md**

Add the following after the current "Schema choices" section (after line 68, before "## Taxonomy approach"):

```markdown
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
```

- [ ] **Step 2: Verify the edit**

Run: `head -120 matura-scraper/docs/DECISIONS.md | tail -60`
Expected: The new "Undocumented schema invariants" section is visible after "Schema choices".

- [ ] **Step 3: Commit**

```bash
git add matura-scraper/docs/DECISIONS.md
git commit -m "docs(scraper): codify 13 undocumented schema & pipeline decisions in DECISIONS.md"
```

---

### Task 2: Create EXTRACTION_EDGE_CASES.md for per-extractor quirks

**Files:**
- Create: `matura-scraper/docs/EXTRACTION_EDGE_CASES.md`

This is the most critical missing doc — all the PDF extraction tricks, fallbacks, magic markers, and heuristics buried in extractor code.

- [ ] **Step 1: Write the edge cases document**

Create `matura-scraper/docs/EXTRACTION_EDGE_CASES.md` with:

```markdown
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
```

- [ ] **Step 2: Add reference in scraper CLAUDE.md**

In `matura-scraper/CLAUDE.md`, add to the "Read when relevant" section:

```markdown
- **[docs/EXTRACTION_EDGE_CASES.md](docs/EXTRACTION_EDGE_CASES.md)** — per-extractor quirks:
  regex patterns, fallback chains, magic markers, deduplication, answer classification heuristics.
```

- [ ] **Step 3: Commit**

```bash
git add matura-scraper/docs/EXTRACTION_EDGE_CASES.md matura-scraper/CLAUDE.md
git commit -m "docs(scraper): add EXTRACTION_EDGE_CASES.md — per-extractor quirks compendium"
```

---

### Task 3: Create CONSTANTS.md — all hardcoded values across both codebases

**Files:**
- Create: `docs/CONSTANTS.md`

Single reference for every magic number, threshold, key, and marker across both codebases.

- [ ] **Step 1: Write the constants document**

Create `docs/CONSTANTS.md` with:

```markdown
# Hardcoded Constants & Magic Values

Single reference for every significant constant across both codebases. If you're changing a
threshold, check here first to understand what it controls.

## Scraper Constants

### Difficulty formula (`difficulty.py`)

| Constant | Value | Purpose |
|----------|-------|---------|
| Center rating | `1500` | Rating at 50% solve rate |
| Coefficient | `-400` | Slope of the logit transform |
| Clamp low | `2.0` | Min percent (prevents log(0)) |
| Clamp high | `98.0` | Max percent (prevents division by zero) |
| Log base | `10` | `math.log10` |

### Pipeline (`pipeline.py`)

| Constant | Value | Purpose |
|----------|-------|---------|
| Title max length | `80` chars | Truncation threshold for task titles |
| Title truncated length | `77` chars + `...` | What titles are cut to |
| Default max points | `1` | Fallback when both extractors miss points |

### Validation (`validate.py`)

| Constant | Value | Purpose |
|----------|-------|---------|
| Rating low warning | `800` | Difficulty ratings below this trigger warning |
| Rating high warning | `2400` | Difficulty ratings above this trigger warning |
| CKE percent range | `[0, 100]` | Valid range for solve rates |

### Assets (`assets.py`)

| Constant | Value | Purpose |
|----------|-------|---------|
| Asset root | `data/assets/matura` | Base directory for rendered task images |
| Page padding | 3 digits | `001`, `042` — zero-padded page numbers |
| Slug regex | `[^0-9A-Za-z]+` → `_` | Task number to filesystem-safe slug |

### Extraction markers

See `EXTRACTION_EDGE_CASES.md` for full list per extractor.

---

## App Constants

### Task browser (`task-browser.tsx`)

| Constant | Value | Purpose |
|----------|-------|---------|
| `TASKS_PER_PAGE` | `24` | Pagination size |
| `RATING_MIN` | `800` | Difficulty slider minimum |
| `RATING_MAX` | `2200` | Difficulty slider maximum |
| `RATING_STEP` | `50` | Difficulty slider granularity |

### Difficulty tiers (`task-presentation.ts`)

| Range | Tier | Color intent |
|-------|------|-------------|
| < 1200 | newbie | Easiest |
| 1200-1399 | pupil | Easy |
| 1400-1599 | specialist | Medium |
| 1600-1899 | expert | Hard |
| 1900-1999 | candidate master | Very hard |
| 2000+ | master | Hardest |

Inspired by Codeforces rating tiers. Scale is 800-2200, not 0-100.

### Elo rating system (`ratings.ts`)

| Constant | Value | Purpose |
|----------|-------|---------|
| `ELO_K_FACTOR` | `40` | Rating volatility per attempt |
| `ELO_START_RATING` | `1500` | Initial student rating |

Formula: `newRating = oldRating + K * (actualScore - expectedScore)`
where `expectedScore = 1 / (1 + 10^((taskDifficulty - studentRating) / 400))`

### Task selection (`task-selection.ts`)

| Constant | Value | Purpose |
|----------|-------|---------|
| `WEAK_TAG_COUNT` | `5` | Number of weakest sub_tags to consider |
| `SUGGESTION_COUNT` | `4` | Number of diverse task suggestions |
| `ELO_START_RATING` | `1500` | Fallback rating for unrated sub_tags |

### Grading (`grading.ts`)

| Constant | Value | Purpose |
|----------|-------|---------|
| `MAX_PHOTO_BYTES` | `15 MB` | Max upload size |
| Default Gemini model | `gemini-2.5-flash` | Preferred grading provider |
| Default OpenAI model | `gpt-5.4` | Fallback grading provider |
| Timeout | `120s` | Both providers |
| Confidence threshold | `0.5` | Below this → `need_human_review = true` |

### UX (`solve-task-shell.tsx`)

| Constant | Value | Purpose |
|----------|-------|---------|
| `CONFETTI_DURATION` | `5000 ms` | Celebration animation length |
| `CONFETTI_THRESHOLD` | `80%` | Minimum score for confetti |

### Score colors (used across components)

| Range | Color |
|-------|-------|
| < 40% | Rose/red |
| 40-60% | Orange |
| 60-80% | Yellow |
| 80%+ | Emerald/green |
| No attempt | Gray |

### localStorage keys

| Key | Purpose | Format |
|-----|---------|--------|
| `matura:grading-attempts:v1` | All grading attempts | JSON array |
| `matura:target-level` | Level filter for next-task | `"PP"`, `"PR"`, or missing |
| `matura:confetti-enabled` | Confetti toggle | `"false"` or missing (=true) |

Custom event: `matura:grading-attempts-updated` dispatched after every write for cross-tab sync.
```

- [ ] **Step 2: Commit**

```bash
git add docs/CONSTANTS.md
git commit -m "docs: add CONSTANTS.md — all hardcoded values across both codebases"
```

---

### Task 4: Create app GRADING_FLOW.md — detailed AI grading architecture

**Files:**
- Create: `matura-app/docs/GRADING_FLOW.md`

The grading flow is the killer feature and its internals are only in code. Document everything.

- [ ] **Step 1: Write the grading flow document**

Create `matura-app/docs/GRADING_FLOW.md` with:

```markdown
# AI Grading Flow — Architecture & Edge Cases

## Overview

The grading flow takes a student's photo of a handwritten solution, sends it to an LLM with the
CKE rubric as context, and returns structured feedback with points. This is the killer feature.

## Provider Selection

**Gemini is preferred.** The API route checks for `GEMINI_API_KEY` first; OpenAI is only used
if Gemini is unavailable. Both providers are configured in environment variables.

| Provider | Env var | Default model | Timeout |
|----------|---------|---------------|---------|
| Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` | 120s |
| OpenAI | `OPENAI_API_KEY` | `gpt-5.4` | 120s |

## Two-Step Gemini Flow

Gemini uses a **two-step process** because its structured output doesn't work well directly on
images:

### Step 1: Extract (OCR + transcription)

```
Input: student photo (base64 data URL)
Prompt: Polish-language instructions to transcribe handwritten math solution
Output: plain text transcription of student's work
```

If Gemini returns no text, the flow fails with:
`"Gemini nie zwróciło transkrypcji rozwiązania."`

### Step 2: Grade (rubric application)

```
Input: transcribed text + CKE grading rubric + task metadata
Prompt: Grade strictly according to rubric, output JSON
Output: structured GradingResult JSON
```

The two-step split means the model can focus on OCR quality first, then grading accuracy second.

## OpenAI Flow

OpenAI handles both extraction and grading in a single call. The image and rubric are sent
together with `strict: true` JSON schema enforcement.

## Grading Prompt Construction

All prompts are in Polish. Key system instructions:

- "All natural-language fields must be in Polish"
- Award points strictly according to rubric
- If student uses a different but valid method, award credit only if rubric allows it
- If photo is unreadable, set `need_human_review = true`

The rubric text is used as-is from `task.grading_rubric`. If empty, defaults to:
`"Brak rubryki w danych wejściowych."`

## Structured Output Schema

Both providers enforce JSON schema compliance. Required fields:

```typescript
{
  points_awarded: number,   // 0 to max_points
  max_points: number,
  criteria: Array<{
    name: string,
    points: number,
    max_points: number,
    feedback: string
  }>,
  errors: string[],         // common mistakes found
  strengths: string[],      // what student did well
  summary: string,          // overall feedback paragraph
  confidence: number,       // 0-1, model's self-assessed confidence
  need_human_review: boolean
}
```

## Response Normalization

`parseGradingModelOutput()` handles API inconsistencies:

- Accepts **three field name variants**: `points_awarded`, `pointsAwarded`, `awarded_points`
- `confidence` defaults to `0.5` if missing
- `need_human_review` auto-set to `true` if `confidence < 0.5`
- `points_awarded` capped at `task.max_points` — prevents model from over-awarding
- If `criteria` array is empty, a synthetic criterion is created from points and summary
- Both snake_case and camelCase field names are accepted throughout

## Image Handling

- Max file size: 15 MB
- Accepted types: `image/*`
- Converted to data URL with base64 encoding for API transmission
- Mobile: `capture="environment"` attribute enables camera on phone file input
- Preview uses `URL.createObjectURL()`, manually revoked on cleanup

## API Route (`/api/grade`)

- Accepts both `multipart/form-data` (file upload) and JSON (data URL)
- `Cache-Control: no-store` on all responses
- Runtime: `nodejs` (not Edge)
- Error format: `{ error: { type, message, details?, required_env? } }`
- Status codes: 503 (no API key), 404 (task not found), 502 (provider failure)

## Edge Cases

- **Empty rubric:** Defaults to placeholder text, grading still attempted
- **Unreadable photo:** Model instructed to set `need_human_review = true`; also auto-triggered
  if confidence < 0.5
- **Zero max points:** `extractScore()` returns `null`, attempt is silently ignored in stats
- **Over-awarded points:** Capped at `max_points` during normalization
- **Provider timeout:** Both providers have 120s timeout; exceeded → 502 error
```

- [ ] **Step 2: Commit**

```bash
mkdir -p matura-app/docs
git add matura-app/docs/GRADING_FLOW.md
git commit -m "docs(app): add GRADING_FLOW.md — AI grading architecture & edge cases"
```

---

### Task 5: Create app ALGORITHMS.md — Elo, task selection, progress tracking

**Files:**
- Create: `matura-app/docs/ALGORITHMS.md`

The adaptive learning algorithms are the product's brain. Document them.

- [ ] **Step 1: Write the algorithms document**

Create `matura-app/docs/ALGORITHMS.md` with:

```markdown
# Algorithms — Elo Rating, Task Selection, Progress Tracking

## Elo Rating System

**Source:** `src/lib/ratings.ts`

Standard Elo formula adapted for task difficulty matching.

### Parameters

- **K-factor:** 40 (high volatility — small number of attempts means each one matters)
- **Start rating:** 1500 (matches difficulty formula center point)
- **Scale factor:** 400 (standard Elo denominator)

### Formula

```
expectedScore = 1 / (1 + 10^((taskDifficulty - studentRating) / 400))
actualScore = points_awarded / points_max
newRating = oldRating + K * (actualScore - expectedScore)
```

### Per-tag tracking

Elo is computed **per sub_tag**, not globally. Each of the 25 sub_tags has an independent rating.
This enables identifying weak topics for targeted practice.

### Chronological processing

Attempts are sorted by timestamp before Elo computation, not by storage order. This ensures
consistent ratings regardless of when attempts are synced or reloaded.

### History

Every attempt appends an entry to a `history` array: `{ timestamp, rating }`. History is never
pruned — it grows indefinitely with attempts. Used for future progress charts.

### Average rating

Simpler alternative metric: `sum(points_awarded) / sum(points_max) * 100`. Used alongside Elo
in progress views.

---

## Task Selection Algorithm

**Source:** `src/lib/task-selection.ts`

### Single next task (`selectNextTask`)

Strategy: find weakest topic, then best-difficulty unattempted task in that topic.

1. **Find weakest sub_tags:** Sort all 25 sub_tags by Elo (ascending). Take bottom 5
   (`WEAK_TAG_COUNT`). Tiebreaker: least recently practiced.
2. **Within weakest tag, prefer unattempted:** Filter tasks in chosen sub_tag to unattempted
   only. Pick the one closest to student's current Elo for that sub_tag (difficulty matching).
3. **All attempted? Retry worst:** If every task in the sub_tag has been attempted, sort by
   best score and pick the worst-scored task for retry.
4. **Fallback chain:**
   - No unattempted in weakest 5 sub_tags → any unattempted task (any sub_tag)
   - Everything attempted → worst overall score across all tasks

### Multiple suggestions (`selectNextTasks`)

Returns up to 4 (`SUGGESTION_COUNT`) diverse tasks, one per different sub_tag. Same logic as
single selection but ensures tag diversity across suggestions.

### Cold start

When no attempts exist, all sub_tags are at `ELO_START_RATING = 1500`. First 5 are picked
arbitrarily. Tasks closest to difficulty 1500 are selected — these are medium-difficulty tasks,
a reasonable starting point.

---

## Progress Tracking

**Source:** `src/components/progress/progress-summary.tsx`, `progress-tracker.tsx`

### Progress summary (home page)

- Reads ALL attempts, finds latest attempt per task, extracts score
- "Worst topics" = sub_tags with lowest average percent score among attempted
- Shows max 5 worst topics, rest hidden under collapsible
- Returns `null` (hidden) if no attempts exist

### Progress tracker (grid view)

Two views:

- **Exam view:** Groups tasks by source year and level. Interactive grid of score badges.
  Task numbers sorted by `parseFloat()` for numeric order.
- **Topic view:** Groups by mega_tag → sub_tag. Shows Elo and average percent per topic.
  Weakest sub_tag (lowest Elo) is highlighted.

### Score badge colors

| Score range | Color |
|-------------|-------|
| < 40% | Rose/red |
| 40-60% | Orange |
| 60-80% | Yellow |
| 80%+ | Emerald/green |
| No attempt | Gray |

---

## State Management

### Attempt persistence

- **Storage:** `localStorage` key `matura:grading-attempts:v1`
- **Sync:** Custom event `matura:grading-attempts-updated` dispatched after every write.
  Both native `StorageEvent` and custom event listeners are used for cross-tab sync.
- **Server snapshot:** Always returns empty array (prevents hydration mismatch with
  `useSyncExternalStore`)
- **No expiration:** Attempts grow indefinitely until user clears localStorage
- **ID generation:** `crypto.randomUUID()` with fallback to `${taskId}-${Date.now()}` for
  browsers without crypto support

### Other localStorage keys

- `matura:target-level` — level filter for next-task button ("PP", "PR", or missing = all)
- `matura:confetti-enabled` — confetti toggle ("false" string = off, missing = on)

---

## Performance Notes

- Grid views render ALL cells (no virtualization). 541 tasks could be slow in TopicView.
- Only task browser has pagination (24 per page).
- Elo/average ratings are recomputed on every render — no memoization.
- Image previews use `URL.createObjectURL()`, manually revoked on cleanup.
```

- [ ] **Step 2: Commit**

```bash
git add matura-app/docs/ALGORITHMS.md
git commit -m "docs(app): add ALGORITHMS.md — Elo rating, task selection, progress tracking"
```

---

### Task 6: Update app CLAUDE.md — add missing details

**Files:**
- Modify: `matura-app/CLAUDE.md` (add references to new docs, add build details)

- [ ] **Step 1: Add doc references and build details to app CLAUDE.md**

After the "Monorepo context" section (line 28), add:

```markdown
## Detailed docs (in matura-app/docs/)

- **[docs/GRADING_FLOW.md](docs/GRADING_FLOW.md)** — AI grading architecture: two-step Gemini
  flow, OpenAI fallback, prompt construction, response normalization, edge cases
- **[docs/ALGORITHMS.md](docs/ALGORITHMS.md)** — Elo rating system, adaptive task selection,
  progress tracking, state management, localStorage schema
```

After the "What Remains" section (line 166), add:

```markdown
## Build & Static Generation

- `dynamicParams = false` on task and solve routes → 404 for unknown task IDs
- 541 tasks x 2 routes (detail + solve) = 1082 static pages + home + 404
- `npm run sync-data` copies JSON from scraper before build (prebuild hook)
- Task data cached in memory via `tasks.ts` singleton — loaded once, never invalidates
- Next.js runtime: `nodejs` (not Edge) for grading API route

## Key Edge Cases

- **Task browser filters against `tag_refs`** (all tags), not just primary `mega_tag`/`sub_tag`.
  Tasks with multiple tags appear in multiple filter results.
- **Search normalizes with `toLocaleLowerCase("pl-PL")`** — handles Polish characters correctly.
- **`extractScore()` returns `null` for zero `max_points`** — these attempts are silently
  excluded from statistics.
- **Truncated titles** (ending with `...`) show a hint to open the PDF for the full task text.
- **File input uses `capture="environment"`** — enables camera on mobile devices.
```

- [ ] **Step 2: Commit**

```bash
git add matura-app/CLAUDE.md
git commit -m "docs(app): add doc references, build details, and edge cases to CLAUDE.md"
```

---

### Task 7: Create product vision and deployment roadmap

**Files:**
- Create: `docs/product-vision.md`
- Create: `docs/deployment-roadmap.md`

These exist only in chat. Write them down.

- [ ] **Step 1: Write the product vision document**

Create `docs/product-vision.md` with:

```markdown
# Product Vision — Matura Trainer

## Core idea

Last-4-weeks-before-exam trainer for desperate matura matematyka students who want the highest
possible score with limited time. Structured, AI-graded practice with official CKE rubrics.

## Current state (2026-04-16)

Single-user app. 541 tasks, AI grading via Gemini/OpenAI, adaptive task selection based on Elo,
progress tracking. No auth, no database, no deployment.

## Target audience

1. **Primary:** Students preparing for matura matematyka (PP or PR), especially in the final
   weeks before the exam. Time-pressured, need structured practice, can't afford a tutor.
2. **Secondary:** Korepetycje teachers (tutors) who want to track student progress and assign
   targeted practice.

## Revenue model (future)

Options to explore:
- One-time purchase for exam access (~29-49 PLN)
- Monthly subscription during exam season (~19 PLN/mo)
- Freemium: browse tasks free, pay for AI grading
- Teacher tier: dashboard + student management

## Feature roadmap

### Pre-exam (must ship before May 2026)

- [x] Task browser with filtering/sorting
- [x] AI grading (Gemini preferred, OpenAI fallback)
- [x] Attempt history with scores
- [x] Per-tag progress and weakest-topic detection
- [x] Adaptive next-task suggestions (Elo-based)
- [ ] Deploy to production (see deployment-roadmap.md)
- [ ] E2E verification with real API keys

### Post-exam product work

- [ ] **Google OAuth** — student and teacher login
- [ ] **Database migration** — PostgreSQL on Supabase/Neon for multi-user state
- [ ] **Teacher dashboard** — see student progress, assign tasks, review grades
- [ ] **PP/PR separation** — filter recommendations by student's exam goal
- [ ] **Grade dispute** — regrade with better model or manual score override
- [ ] **Stripe integration** — one-time or subscription payments
- [ ] **Mobile optimization** — PWA or native wrapper
- [ ] **Multi-subject** — physics, chemistry (out of scope until math is profitable)

## Non-goals

- Not a general tutoring platform (matura-specific only)
- Not a social network (no student-to-student interaction)
- Not a content creation tool (CKE provides all content)
- No gamification beyond score badges and confetti
- No video content (this is a practice tool, not a course)

## Key product decisions

- **Tags hidden before solving** — never show topic/tags to students before they submit. This
  prevents "gaming" the system by identifying the topic from tags instead of solving from the
  task text. (Confirmed user preference.)
- **PP/PR not directly comparable** — difficulty ratings use different test-taking populations.
  Future: filter recommendations by student's declared exam goal.
- **No database until multi-user** — localStorage is sufficient for single-user MVP. Migration
  to PostgreSQL happens when auth lands.
- **Polish language throughout** — all user-facing text in Polish. Code/comments in English.
- **Mobile-first** — students use phones. Camera capture for solution photos.
```

- [ ] **Step 2: Write the deployment roadmap**

Create `docs/deployment-roadmap.md` with:

```markdown
# Deployment Roadmap

## Current state

The app runs locally (`npm run dev`). No deployment, no domain, no CI/CD pipeline to production.

## Phase 1: Minimal viable deployment

**Goal:** Get the app live on a public URL with API keys working.

| Step | Tool | Notes |
|------|------|-------|
| Deploy frontend | Vercel | Free tier, auto-deploy from `main`, zero config for Next.js |
| Set env vars | Vercel dashboard | `GEMINI_API_KEY`, `OPENAI_API_KEY` |
| Custom domain | Vercel | Connect custom domain (optional — Vercel gives `*.vercel.app`) |
| Data sync | Build-time | `prebuild` script already copies JSON; works on Vercel |

**Estimated cost:** $0 (Vercel free tier) + API costs (~$0.002-0.01 per grading request with
Gemini Flash).

**Blockers:** None. Can deploy today.

## Phase 2: Auth + database

**Goal:** Multi-user support with persistent data.

| Step | Tool | Notes |
|------|------|-------|
| Auth provider | NextAuth.js + Google OAuth | Minimal config, free |
| Database | Supabase (PostgreSQL) or Neon | Free tier, managed |
| Migrate attempts | localStorage → database | Keep localStorage as offline fallback |
| User model | `users` table with Google ID | Minimal: id, email, name, created_at |
| Attempt model | `attempts` table | task_id, user_id, score, timestamp, result JSON |

**Estimated cost:** $0 (Supabase/Neon free tier).

## Phase 3: Teacher dashboard

**Goal:** Tutors can monitor student progress.

| Step | Notes |
|------|-------|
| Role model | `role` field on user: `student` or `teacher` |
| Teacher-student linking | Invite code or email-based |
| Dashboard page | `/teacher` — per-student progress, weakest topics, assignment |
| Assignment model | Teacher assigns specific tasks or tags to a student |

## Phase 4: Payments

**Goal:** Revenue from student/teacher subscriptions.

| Step | Tool | Notes |
|------|------|-------|
| Payment provider | Stripe | Checkout Sessions for one-time, Customer Portal for subs |
| Pricing tiers | Free (browse) / Paid (grading) / Teacher (dashboard) |
| Access control | Middleware checks subscription status before `/api/grade` |
| Webhook | Stripe webhook → update user subscription status |

## Infrastructure decisions

- **Vercel** is the right choice for Next.js — zero-config, free tier, edge network, automatic
  preview deployments on PRs.
- **Supabase** over raw PostgreSQL because it includes auth, realtime, and storage out of the box.
  Neon is a lighter alternative if we only need the database.
- **No Docker/Kubernetes** — unnecessary complexity for this scale. Vercel handles scaling.
- **No separate backend** — Next.js API routes handle everything. Separate backend only if
  grading needs become compute-intensive (unlikely with external LLM providers).
- **Monitoring:** Vercel Analytics (free) + Sentry for error tracking (free tier).
```

- [ ] **Step 3: Commit**

```bash
git add docs/product-vision.md docs/deployment-roadmap.md
git commit -m "docs: add product vision and deployment roadmap"
```

---

### Task 8: Update ARCHITECTURE.md with missing module details

**Files:**
- Modify: `matura-scraper/docs/ARCHITECTURE.md`

The existing ARCHITECTURE.md is good but missing details on config validation, downloader
internals, and the asset path system.

- [ ] **Step 1: Add missing module details**

After the existing `### src/matura_scraper/downloader.py` section (line 121), expand it:

```markdown
Key implementation details:

- **Temporary files:** Downloads are written to `{target_path}.part`, then renamed on success.
  Incomplete downloads are left as `.part` files for manual cleanup.
- **Shared file handling:** When multiple sources reference the same URL+filename (e.g., PP and
  PR sharing a sprawozdanie PDF), the first source downloads it; subsequent sources detect it's
  already present and skip with `detail="shared file already handled"`.
```

After the existing `### src/matura_scraper/config.py` section (line 108), expand it:

```markdown
Key implementation details:

- **Duplicate key detection:** Custom JSON object-pair hook rejects duplicate keys in
  `sources.json`. This catches copy-paste errors in the source registry.
- **LRU cache:** `load_source_registry()` is cached with `maxsize=1`. The registry is loaded
  once and reused for the entire pipeline run.
- **Source key format:** `{level.lower()}_{year}` (e.g., `pp_2025`).
- **Level normalization:** `"ALL"` → `None` (no filter); otherwise forced to uppercase.
```

After the existing `### src/matura_scraper/validate.py` section (line 227), add a new section:

```markdown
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
```

- [ ] **Step 2: Update the "CLI commands" section**

The existing CLI section (line 237) is missing `download` and `download-status`. Replace:

```markdown
### `src/matura_scraper/cli.py`

User-facing commands:

- `check-downloads` — verify required PDFs exist locally
- `download` — download missing PDFs from CKE/OKE URLs (`--force` to re-download)
- `download-status` — show full download inventory with sizes and paths
- `extract` — run extractors for a single year/level (no merge or output)
- `run` — full pipeline: extract → merge → validate → write JSON (`--all` or `--year`)
- `validate` — run validation on existing JSON output or freshly extracted data
- `stats` — print task counts, difficulty distribution, and tag coverage
```

- [ ] **Step 3: Commit**

```bash
git add matura-scraper/docs/ARCHITECTURE.md
git commit -m "docs(scraper): expand ARCHITECTURE.md with module internals and missing commands"
```

---

### Task 9: Cross-reference audit and stale-info cleanup

**Files:**
- Modify: `matura-scraper/docs/ARCHITECTURE.md` (stale "Next Practical Steps")
- Modify: `matura-scraper/docs/IMPLEMENTATION_STATUS.md` (date and status accuracy)
- Modify: `matura-scraper/CLAUDE.md` (add EXTRACTION_EDGE_CASES to index)

- [ ] **Step 1: Fix stale "Next Practical Steps" in ARCHITECTURE.md**

The "Next Practical Steps" section (line 367) lists items 3 and 4 as TODO but they are done:
- Item 3 ("Add plural normalized tags or `tag_refs`") — DONE
- Item 4 ("Dirty test of killer feature") — DONE (LLM_GRADING_DIRTY_TEST.md exists)

Update the section to reflect current state:

```markdown
## Next Practical Steps

1. Design and implement a task image/page-crop asset layer for diagrams and full original task
   rendering.
2. Make `solution_short` more user-facing while keeping `answer_key` as official extracted key.
3. ~~Add plural normalized tags or `tag_refs`~~ — **DONE** (all tasks carry `tag_refs`).
4. ~~Dirty test of killer feature~~ — **DONE** (see `LLM_GRADING_DIRTY_TEST.md`).
5. Implement structured rubric parsing (ClosedFinalAnswer + OpenFinalAnswer) for version-aware
   answer validation. See `docs/superpowers/specs/2026-04-15-data-quality-polish-design.md`.
```

- [ ] **Step 2: Update IMPLEMENTATION_STATUS.md date**

Change the progress snapshot date from `2026-04-09` to `2026-04-16` and add a line noting the
app phases that are now done:

```markdown
## Progress Snapshot — 2026-04-16
```

Add after the existing status items:

```markdown
- **App Phase 1A (task browser): DONE.**
- **App Phase 2 (AI grading): DONE.** Gemini preferred, OpenAI fallback. Two-step flow.
- **App Phase 3-lite (history + progress): DONE.** Attempt tracking, Elo, task selection.
- **Data-quality polish: PLANNED.** Structured rubric parsing spec and 15-task plan committed
  on `feat/structured-rubric` branch. Not yet implemented.
- **Project hygiene: IN PROGRESS.** CONTRIBUTING.md, .gitignore expansion, CI workflow, ADRs,
  documentation extraction on `chore/project-hygiene` branch.
```

- [ ] **Step 3: Commit**

```bash
git add matura-scraper/docs/ARCHITECTURE.md matura-scraper/docs/IMPLEMENTATION_STATUS.md
git commit -m "docs(scraper): fix stale items in ARCHITECTURE.md, update IMPLEMENTATION_STATUS date"
```

---

### Task 10: Add new docs to CLAUDE.md indexes

**Files:**
- Modify: `CLAUDE.md` (root — add references to new docs)
- Modify: `matura-app/CLAUDE.md` (add doc references already planned in Task 6)

- [ ] **Step 1: Add root CLAUDE.md references**

After the "Business context docs" section, add:

```markdown
## Project-level docs (in docs/)

- **[docs/product-vision.md](docs/product-vision.md)** — target audience, revenue model,
  feature roadmap, post-exam product work
- **[docs/deployment-roadmap.md](docs/deployment-roadmap.md)** — Vercel deploy, auth/DB
  migration, teacher dashboard, Stripe integration phases
- **[docs/CONSTANTS.md](docs/CONSTANTS.md)** — all hardcoded values across both codebases
- **[docs/adr/](docs/adr/)** — architectural decision records
```

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: add references to new project-level docs in root CLAUDE.md"
```

---

### Task 11: Final verification — read all docs, check for contradictions

- [ ] **Step 1: Read every doc file and check for internal contradictions**

Read all of these files and verify:
- No two docs claim different values for the same constant
- No "TODO" items that are actually done
- All file paths referenced actually exist
- Cross-references between docs are bidirectional

Files to check:
```
CLAUDE.md
CONTRIBUTING.md
docs/CONSTANTS.md
docs/product-vision.md
docs/deployment-roadmap.md
docs/adr/0001-abandoned-multi-subject.md
docs/adr/0002-project-hygiene.md
matura-scraper/CLAUDE.md
matura-scraper/docs/DECISIONS.md
matura-scraper/docs/ARCHITECTURE.md
matura-scraper/docs/IMPLEMENTATION_STATUS.md
matura-scraper/docs/EXTRACTION_EDGE_CASES.md
matura-app/CLAUDE.md
matura-app/docs/GRADING_FLOW.md
matura-app/docs/ALGORITHMS.md
```

- [ ] **Step 2: Fix any contradictions found**

If any contradictions are found, fix them in the relevant file and commit:

```bash
git add -A
git commit -m "docs: fix contradictions found during cross-reference audit"
```

- [ ] **Step 3: Run git log to verify commit chain**

```bash
git log --oneline -15
```

Expected: 10-11 documentation commits in sequence on `chore/project-hygiene`.

Plan complete and saved to `docs/superpowers/plans/2026-04-16-knowledge-extraction.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?