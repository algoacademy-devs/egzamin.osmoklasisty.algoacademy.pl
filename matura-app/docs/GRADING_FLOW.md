# AI Grading Flow — Architecture & Edge Cases

## Overview

The grading flow takes a student's photo of a handwritten solution, sends it to an LLM with the
CKE rubric as context, and returns structured feedback with points. This is the killer feature.

## Provider Selection

**Gemini is preferred.** The API route checks for `GEMINI_API_KEY` first; OpenAI is only used
if Gemini is unavailable. Both providers are configured in environment variables.

| Provider | Env var | Default model | Timeout |
|----------|---------|---------------|---------|
| Gemini | `GEMINI_API_KEY` | `gemini-2.5-flash` | 120s (override `GEMINI_TIMEOUT_MS`) |
| OpenAI | `OPENAI_API_KEY` | `gpt-5.4` | 120s (override `OPENAI_TIMEOUT_MS`) |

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

- Max file size: 15 MB (`MAX_PHOTO_BYTES`)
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
