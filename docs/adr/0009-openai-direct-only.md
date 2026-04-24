# ADR 0009 — OpenAI direct only, no provider abstraction

**Date:** 2026-04-25
**Status:** Accepted `[HUMAN]`
**Supersedes:** [ADR 0003 — Dokploy + OpenRouter](0003-dokploy-openrouter.md) (the OpenRouter half only; Dokploy deploy half remains valid)
**Superseded by:** n/a

## Context

Early April 2026 grading implementation surfaced three separate incident classes via ADR 0008
observability logging:

1. **Model API incompatibilities.** `gpt-5-mini` with `temperature: 0` (set to maximize
   determinism on rubric grading) returns 400 Bad Request — the parameter combination is
   rejected by the OpenAI API contract. Workaround: `temperature: 0.1`. Gemini alternate
   path had its own quirks (different schema, different error codes), requiring dual-path
   testing and maintenance. Dead code accumulated: ~180 lines in `src/lib/grading.ts` for
   `callGeminiGrader`, `buildGeminiPrompt`, Gemini response schema handling, plus the
   `@google/genai` SDK dependency (~1 npm module).

2. **Environment variable entropy.** Two independent deployments had missing `OPENAI_API_KEY`
   in their Dokploy env config while `GEMINI_API_KEY` was set — the system fell back to the
   wrong provider, grading returned 503 with no audit trail pointing at the root cause, and
   the fallback chain masked the operator error for hours.

3. **Founder operational directive on 2026-04-25 (verbatim):**

   > "OPEN ROUTER NIE WPADNIE ABSOLUTNIE NIGDY - polegamy full na gpt 5 mini oraz gpt 5.4 -
   > i nie zamierzamy zmieniać"

   Translation: "OpenRouter will NEVER happen — we rely fully on gpt-5-mini and gpt-5.4 and
   we're not going to change."

   This closed the book on ADR 0003's OpenRouter half. The statement is explicit, permanent,
   and rules out abstraction layers, provider fallback chains, and any infrastructure
   designed to enable provider switching.

## Decision

**All grading calls go directly to OpenAI REST (`https://api.openai.com/v1`) with no
provider abstraction, no fallback chains, and no future-proofing for multi-provider
routing.** Two models in production:

- **Free tier:** `gpt-5-mini` (cost-optimized, entry-level for students)
- **Premium tier:** `gpt-5.4` (highest-quality rubric grading for paid users)

No other models, no Gemini path, no OpenRouter reintroduction, no `ProviderRouter` class.

## Locked rules

1. **No provider abstraction layer.** Dead code from multi-provider days (`GradingProvider`
   enum with multiple values, `ProviderRouter` class, conditional `if (provider ===
   'gemini')` branches) must be removed. `GradingProviderName` in attempt rows and event
   payloads is a single-value type-level union — `"openai"` only.

2. **No fallback chain.** If OpenAI rejects a request, the error surfaces immediately via
   `safeLogEvent('grading.provider_error', ...)` and returns 503 to the client. No silent
   retry against Anthropic / Gemini / Cohere. This is an accepted failure mode per ADR
   0008 observability.

3. **No OpenRouter reintroduction.** `OPENROUTER_API_KEY` env var must never be added to
   the `.env.local` template or Dokploy production config. Setting `OPENAI_BASE_URL` to
   `https://openrouter.ai/api/v1` violates this rule — the base URL is locked to the
   OpenAI canonical endpoint except in local dev for mocking (clearly labeled and guarded
   by `NODE_ENV !== "production"`).

4. **Environment variables (locked).** Dokploy production config must include:
   - `OPENAI_API_KEY` — required. Missing = app refuses to serve `/api/grade` (returns 503).
   - `OPENAI_MODEL_FREE` — optional override, default `gpt-5-mini`
   - `OPENAI_MODEL_PREMIUM` — optional override, default `gpt-5.4`
   - `OPENAI_BASE_URL` — optional, default `https://api.openai.com/v1` (kept only for
     dev/local mock testing; setting to a different provider endpoint in prod is forbidden)
   - `GEMINI_API_KEY` — must be removed from codebase, documentation, and env examples

5. **No Gemini in production or development.** The `@google/genai` SDK, `callGeminiGrader`,
   `buildGeminiPrompt`, and Gemini response schema are permanently deleted. If agent code
   or a future refactor tempts a Gemini reintroduction, point to this rule and ask for an
   explicit override ADR.

6. **Thumbs-down regrade = tier escalation, not provider switching.** When a free-tier
   student submits structured negative feedback ("this grade is wrong"), the system
   regrading the attempt upgrades it from `gpt-5-mini` to `gpt-5.4` on the OpenAI endpoint
   only. No provider change, no fallback.

## Consequences

**Benefits:**

- **~180 lines of dead code removed.** Dual-provider glue in `src/lib/grading.ts` is
  consolidatable to a single code path with explicit OpenAI API calls.
- **One fewer npm dependency** (`@google/genai` deleted, simplifying `package.json`).
- **Event payload clarity.** No `provider` field ambiguity. Every `grading.requested`,
  `grading.succeeded`, `grading.provider_error` event has `provider_name: "openai"` as a
  constant — no branch testing needed, no "which provider was that?" confusion.
- **Operational simplicity.** One API key, one base URL, one model-selection rule. No
  "is the Gemini key set but OpenAI key is missing" diagnosis necessary.
- **Agent workflow protection.** Future Claude Code sessions cannot accidentally propose
  OpenRouter, fallback chains, or multi-provider abstraction — this ADR is the permanent
  lock.

**Accepted costs:**

- **Single-provider dependency.** If OpenAI pricing explodes, rate limits, or has an
  extended outage, we cannot transparently fall back to another provider without regrading
  the entire attempt history (or losing grading tier markers). Users see 503 errors until
  we manually migrate (or a superseding ADR adds multi-provider back).
- **No cheap-model routing optimization.** Cost-efficiency eval runs only on gpt-5-mini and
  gpt-5.4 cost and quality. We cannot test other providers' candidates in the eval harness
  without reintroducing provider abstraction. Best-of-breed model evaluation is locked to
  OpenAI's portfolio.
- **Eval harness scope.** All comparison runs in `npm run eval:grading` are OpenAI-only. If
  the true best model for matura rubrics lives on Anthropic (unlikely, but possible), we
  do not discover it without reopening this decision.

## How to revisit

This ADR should be superseded (not amended) only when **all three** of the following
conditions are met:

1. **OpenAI pricing blowup with no direct alternative.** Recurring monthly grading costs
   exceed a business-acceptable threshold (e.g. >30% of revenue for a premium tier) with no
   price-per-token reduction on the horizon AND no materially cheaper OpenAI-compatible
   model fixes the gap.

2. **Sustained OpenAI outage causing measurable user loss.** A service degradation lasting
   >24 hours with reproducible user-visible grading failures AND evidence that students
   migrated away due to unavailability (e.g. user churn > baseline, support backlog
   spike).

3. **Demonstrably better model on another provider.** An independent eval run on the full
   grading harness shows another LLM (Anthropic Claude, Google Gemini, etc.) beating
   gpt-5.4 by >20 percentage points on human agreement with rubric scores. (Small
   improvements <5pp are expected noise; >20pp is a paradigm shift.)

Until all three are true: **if an agent / engineer proposes OpenRouter, a fallback chain,
or any multi-provider design — point them to this ADR and do not proceed without explicit
`[HUMAN]` override.**

## Implementation pointers

- Grading entry point: [`matura-app/src/lib/grading.ts`](../../matura-app/src/lib/grading.ts) — `callOpenAIGrader`, `buildPrompt`, response parsing.
- Environment setup: `.env.local` (dev), `.env.local.example` (template), Dokploy service config (prod).
- Event logging: [`matura-app/src/lib/events.ts`](../../matura-app/src/lib/events.ts) — `safeLogEvent('grading.provider_error', ...)` for failures.
- Related memory: [`project_infra_direction.md`](../../.claude/projects/-Users-mcjmk-matura-algoacademy-pl/memory/project_infra_direction.md).
