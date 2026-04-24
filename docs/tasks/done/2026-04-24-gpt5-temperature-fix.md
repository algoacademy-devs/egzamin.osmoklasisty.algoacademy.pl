# Fix — gpt-5-mini rejects `temperature` parameter

**Status:** done (2026-04-24)
**Commit scope:** `matura-app/src/lib/grading.ts`

## Problem

AI grading returns 502 „Serwis AI jest chwilowo niedostępny" for every
request on free tier. Root cause surfaced via Postgres `events` table
(`grading.provider_error` event, per ADR 0008 observability stack):

```
OpenAI request failed with status 400:
"Unsupported parameter: 'temperature' is not supported with this model."
```

GPT-5 family (`gpt-5-mini` free-tier default, `gpt-5.4` premium default)
lock `temperature` to 1.0 and reject any override. Our request payload
was hardcoded `temperature: 0`.

## Fix

`buildGradingRequest()` in `matura-app/src/lib/grading.ts:439`: conditional
spread — omit `temperature` when `model.startsWith("gpt-5")`, preserve
`temperature: 0` for older models (future-proofing in case we ever route
to `gpt-4o` or similar).

```diff
-    temperature: 0,
+    ...(model.startsWith("gpt-5") ? {} : { temperature: 0 }),
```

## Why this (not alternatives)

- **Unconditional removal:** cleaner, but loses determinism on
  potential-future non-GPT-5 models. Conditional spread is same-line
  count with zero behavioral change for other paths.
- **Try/retry on 400:** heavier (extra call on every gpt-5 request),
  harder to reason about.
- **Swap to older model:** defeats `[HUMAN]` 2026-04-25 decision to
  ship on gpt-5-mini.

## Verification

- Dev log post-fix: `POST /api/grade` returns 200, provider_error event
  no longer fires for temperature reason.
- `npx tsc --noEmit && npm run lint` — clean.
- Eval harness not re-run; temperature=0→1.0 shift may nudge scores
  but GPT-5 reasoning models are inherently non-deterministic anyway.
  Full eval pass deferred until `cost-efficiency-eval` task.

## Observability proof-of-concept

Bug identified end-to-end via ADR 0008 stack alone: `safeLogEvent()` →
Postgres `events` → Drizzle Gateway SQL query → exact error message +
model + request_id. Zero Sentry, zero Slack alerts. Validates the
„Postgres only" decision from 2026-04-25.
