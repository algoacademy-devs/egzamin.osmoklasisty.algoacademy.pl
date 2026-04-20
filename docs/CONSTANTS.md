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
| `ASSET_ROOT` | `data/assets/matura` | Base directory for rendered task images |
| Page padding | 3 digits | `001`, `042` — zero-padded page numbers |
| Slug regex `_SLUG_RE` | `[^0-9A-Za-z]+` → `_` | Task number to filesystem-safe slug |

### Extraction markers

See `matura-scraper/docs/EXTRACTION_EDGE_CASES.md` for full list per extractor.

### Manual overrides (`pipeline.py`)

| Constant | Purpose | Affected tasks |
|----------|---------|----------------|
| `_ANSWER_KEY_OVERRIDES` | Hardcoded answer_key fallback when PDF extractor cannot read the global Kartoteka table | 4 PR "wpisz cyfrę" tasks (2015/2016/2017/2018) |

Full context + dated entry in `matura-scraper/docs/EXTRACTION_EDGE_CASES.md` §"Change Log —
Manual Overrides and Extraction Gaps".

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

| Range | Tier label | Color intent |
|-------|------------|-------------|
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

### Grading (`grading.ts`, `file-validation.ts`)

| Constant | Value | Purpose |
|----------|-------|---------|
| `MAX_PHOTO_BYTES` | `15 * 1024 * 1024` (15 MB) | Max upload size (client + server validation, defined in `file-validation.ts`) |
| `GEMINI_DEFAULT_MODEL` | `gemini-2.5-flash` | Preferred grading provider (interim — see OpenRouter migration below) |
| `OPENAI_DEFAULT_MODEL` | `gpt-5.4` | Fallback grading provider (interim — see OpenRouter migration below) |
| `OPENAI_DEFAULT_TIMEOUT_MS` | `120_000` (120s) | Default for both providers (overridable via env) |
| Gemini thinking budget default | `-1` (dynamic) | Override via `GEMINI_THINKING_BUDGET` env (0 = off, positive int = fixed budget) |
| Gemini temperature | `0` | Hardcoded — determinism for grading |
| OpenAI temperature | `0` | Hardcoded — determinism for grading |
| Confidence default | `0.5` | Used when model omits `confidence` |
| Human-review threshold | `< 0.5` | Auto-flips `need_human_review` to true below this |

#### OpenRouter migration (planned, pre-launch, ADR 0003 Phase 1b)

The direct Gemini + OpenAI dual-provider wiring above is interim. Post-migration, a single
OpenAI-compatible client points at OpenRouter and the constants/env vars below apply instead.

| Constant / env var | Default | Purpose |
|--------------------|---------|---------|
| `OPENROUTER_API_KEY` | — (required) | OpenRouter API key; replaces `GEMINI_API_KEY` + `OPENAI_API_KEY` |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | Override for self-hosted proxies or staging |
| `OPENROUTER_MODEL` | TBD by cost-efficiency eval pass | Candidates: `google/gemini-2.5-flash`, `google/gemini-2.5-pro`, `openai/gpt-5-mini`, `anthropic/claude-haiku-4-5` |

Register real values here when the migration PR lands; leaving them prospective per ADR 0003.

### UX (`solve-task-shell.tsx`)

These values are **inline magic numbers**, not named constants — referenced here so changes are
deliberate.

| Value | Location | Purpose |
|-------|----------|---------|
| `5000` ms | `setTimeout(...)` after grading success | Confetti animation length |
| `0.8` | Score-ratio gate before `setShowConfetti(true)` | Minimum normalized score for confetti |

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
