# AI Grading Flow — Architecture & Edge Cases

## Overview

The grading flow takes a student's photo of a handwritten solution, sends it to an LLM with the
CKE rubric as context, and returns structured feedback with points. This is the killer feature.

## Provider Selection

**Gemini is preferred.** The API route checks for `GEMINI_API_KEY` first; OpenAI is only used
if Gemini is unavailable.

| Provider | Env var | Default model | Timeout |
|----------|---------|---------------|---------|
| Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` | 120s (override `GEMINI_TIMEOUT_MS`) |
| OpenAI | `OPENAI_API_KEY` | `gpt-5.4` | 120s (override `OPENAI_TIMEOUT_MS`) |

Both providers use a **single multimodal call** — image + rubric + instructions in one
request, structured JSON back.

> **Migration planned (pre-launch, ADR 0003 Phase 1b):** both direct SDKs will collapse
> behind a single OpenAI-compatible client pointed at OpenRouter (`OPENROUTER_API_KEY`,
> `baseURL: https://openrouter.ai/api/v1`). Current dual-provider wiring is interim.

## Single-Step Grading Call

```
Input:   photo (base64 data URL) + task metadata + CKE rubric + optional student notes
         ↓
         Gemini: inline image + Polish prompt, thinking mode ON, responseSchema enforced
         OR
         OpenAI: Responses API, strict JSON schema, image + English prompt
         ↓
Output:  GradingResult JSON (see schema below)
```

The model is asked to transcribe what it sees in `extracted_solution` first (for student
verification — "did the AI read my handwriting correctly?"), then grade strictly per rubric.
Transcription happens *as part of grading*, not as a separate call.

**Why single-step**:
- One failure mode instead of two (no "good grade blocked by bad OCR" scenarios)
- ~50% less latency, ~50% fewer tokens
- Spatial info (layout, crossed-out work, diagrams) preserved — the grader sees the actual image,
  not a lossy transcription

## Thinking Mode (Gemini)

Gemini 2.5 supports inline reasoning before producing output. Grading is a reasoning task
(trace student work vs rubric, verify arithmetic, decide partial credit), so thinking is enabled.

| Env var | Values | Effect |
|---------|--------|--------|
| `GEMINI_THINKING_BUDGET` | `-1` (default) | Dynamic — model decides how much to think |
| | `0` | Thinking off (fastest, cheapest, lowest quality) |
| | positive int | Fixed token budget for thinking |

Temperature is hardcoded to `0` for both providers — grading should be deterministic.

## Token Usage & Cost Telemetry

Every `GradingResult` now carries `usage?: { input_tokens, output_tokens }` (populated from
Gemini's `usageMetadata` or OpenAI's `usage` field). Persisted into attempts in localStorage so
historical cost analysis is possible.

## Grading Prompt Construction

Gemini uses a Polish-language prompt. OpenAI uses English instructions (Responses API guidance
is English) with Polish output fields. Both prompts cover the same rules:

- Award points strictly according to the rubric (no inventing rubric rules)
- Different-but-equivalent notation/units → award points (math content, not notation)
- Distinguish "correct" from "complete" (missing units / incomplete domain = completeness error,
  not math error)
- `key_mistake`: one sentence, the single most important math error (empty string if none)
- `summary`: max 2 sentences, strength + main problem, no "Uczeń..." preamble
- Unreadable photo or ambiguous rubric → `need_human_review = true`
- All natural-language fields in Polish

The rubric text is used as-is from `task.grading_rubric`. If empty, a placeholder is inserted.

## Structured Output Schema

Both providers enforce the same JSON shape. Required fields:

```typescript
{
  extracted_solution: string,       // model's transcription (for student verification)
  matched_rubric_clause: string,    // which rubric path was chosen (verbatim, or "jedyna ścieżka w rubryce")
  score_rationale: string,          // 1-2 sentences why that path fits
  points_awarded: number,           // 0 to max_points
  max_points: number,
  criteria: Array<{
    criterion: string,
    points: number,                 // sum of criteria.points must equal points_awarded
    explanation: string,
  }>,
  errors: string[],                 // completeness / notation issues
  key_mistake: string,              // single most important math error (empty if none)
  strengths: string[],              // what the student did well
  summary: string,                  // 1-2 sentence overall feedback
  confidence: number,               // 0-1, model's self-assessed confidence
  need_human_review: boolean,
}
```

Gemini: `responseMimeType: "application/json"` + `responseSchema` enforces this.
OpenAI: Responses API `text.format: { type: "json_schema", strict: true }`.

## Multi-Path Rubrics (Sposób I/II/III)

Per the 2026-04-20 audit, **61% of LLM-graded tasks have ≥2 separate point ladders** in their
`grading_rubric` (blocks like "Zasady oceniania (dla sposobu I)" / "(dla sposobu II)", or "ALBO"
variants). Without explicit guidance the model can mix points across paths — e.g. give 2pt from
Sposób I + 1pt from Sposób III = 3/4, even if the student didn't complete any single path.

**Defences in place:**

1. **Prompt rule**: both prompts explicitly instruct the model to pick ONE path matching the
   student's work, grade only by that path's ladder, and never sum points across paths.
2. **`matched_rubric_clause` (required)**: model must name the chosen path verbatim. Visible in UI.
3. **`score_rationale` (required)**: model justifies the path choice. Visible in UI.
4. **Consistency check**: `parseGradingModelOutput` computes `Σ criteria.points`; if it doesn't
   equal `points_awarded`, it force-sets `need_human_review = true` and appends a note to `summary`.

See [GRADING_AUDIT_2026-04-20.md](GRADING_AUDIT_2026-04-20.md) for the full audit, including
the one task with a genuinely incomplete rubric (`pr_2016` zad. 6, 2pt open, rubric has only 196
chars — student will get metadata-only grading).

## Response Normalization

`parseGradingModelOutput()` handles API inconsistencies:

- Accepts three field name variants: `points_awarded`, `pointsAwarded`, `awarded_points`
- `confidence` defaults to `0.5` if missing
- `need_human_review` auto-set to `true` if `confidence < 0.5`
- `points_awarded` capped at `task.max_points` — prevents model over-awarding
- If `criteria` array is empty, a synthetic criterion is created from points and summary
- `extracted_solution` copied from parsed JSON; undefined if empty
- Both snake_case and camelCase field names accepted throughout
- `provider` is now threaded in from the caller (previously hardcoded to `"openai"` — bug fixed)

## Image Handling

- Max file size: **15 MB** (`MAX_PHOTO_BYTES` in `src/lib/file-validation.ts`)
- Accepted types: `image/*`
- **Validated both client-side and server-side**:
  - Client (`solve-task-shell.tsx`): runs at file-select AND before POST; oversized/wrong-type
    files rejected without hitting the API
  - Server (`api/grade/route.ts`): belt-and-suspenders — rejects malformed direct POSTs
- Converted to data URL with base64 encoding for API transmission
- Mobile: `capture="environment"` attribute enables camera on phone file input
- Preview uses `URL.createObjectURL()`, manually revoked on cleanup

## API Route (`/api/grade`)

- Accepts both `multipart/form-data` (file upload) and JSON (data URL)
- `Cache-Control: no-store` on all responses
- Runtime: `nodejs` (not Edge)
- Error format: `{ error: { type, message, details?, required_env? } }`
- Status codes: 503 (no API key), 404 (task not found), 400 (invalid upload), 502 (provider failure)

## Edge Cases

- **Empty rubric:** Placeholder text inserted, grading still attempted
- **Unreadable photo:** Model instructed to set `need_human_review = true`; also auto-triggered
  if `confidence < 0.5`
- **Zero max points:** `extractScore()` returns `null`, attempt silently ignored in stats
- **Over-awarded points:** Capped at `max_points` during normalization
- **Provider timeout:** Both providers default 120s; exceeded → 502 error
- **HEIC uploads:** Accepted by client validation (type starts with `image/`) — server
  converts to data URL as-is; provider compatibility varies (not yet verified end-to-end)

## Eval Harness

Scaffolding lives in `matura-app/evals/grading/`. Purpose: measure whether pipeline changes
(prompt edits, model swaps, scraper rubric changes) actually improve grading — not just
"feels better".

**Layout:**

```
evals/grading/
├── golden.json        # ground-truth entries (task_id + fixture + expected_points + optional fields)
├── fixtures/          # photos (committed — reproducible across machines)
├── runs/              # saved runs (JSON), committed for historical comparison
├── types.ts           # GoldenEntry / Run / RunEntry / metrics types
├── model-pricing.ts   # static token→USD table per model
├── runner.ts          # runs current provider/model config on all entries, saves run
└── compare.ts         # diffs two runs (improved/regressed/unchanged per entry + aggregates)
```

**Commands:**

```bash
npm run eval:grading              # run against current .env.local provider/model
npm run eval:grading:compare      # diff previous vs latest run
npm run eval:grading:compare -- runs/a.json runs/b.json   # specific pair
```

**Metrics reported:**

- Exact match rate (`points_awarded == expected_points`)
- MAE raw (average |got − expected| across entries)
- MAE normalized (`|got − expected| / max_points`, fair across task difficulties)
- Path match rate (for multi-path rubrics: did model pick the right Sposób?)
- Human review flag rate
- Avg latency
- Total tokens + USD cost estimate

**Golden entry format**: see `types.ts`. Required: `id`, `task_id`, `fixture`,
`expected_points`. Optional but useful: `expected_matched_path` (Sposób name for multi-path
tasks), `uncertain` (excludes from aggregate metrics), `notes`.

**Swap provider/model** for a run: change env vars in `.env.local`
(`GEMINI_MODEL=gemini-2.5-pro`, `GEMINI_THINKING_BUDGET=0`, etc.) and re-run. Each run
captures provider/model/thinking_budget in the saved log, so comparisons stay unambiguous.

## What's NOT in the pipeline (yet)

- **Golden set** — scaffolding is in, but entries are collected separately (hand-graded
  solutions with ground-truth points per CKE rubric).
- **OpenRouter migration (pre-launch, CRITICAL per ADR 0003 Phase 1b)** — collapse the
  current direct Gemini SDK + direct OpenAI Responses API dual path behind a single
  OpenAI-compatible client pointed at `https://openrouter.ai/api/v1`. Enables cheap
  model-swap via `OPENROUTER_MODEL` and unified billing once real student volume hits.
- **Re-grade / contest flow** — no way for student to dispute a grade and get a second pass.
- **Multi-part task handling** — tasks with subparts (12.1, 12.2) may share one `grading_rubric`;
  scraper audit pending to confirm whether this causes grading confusion.
