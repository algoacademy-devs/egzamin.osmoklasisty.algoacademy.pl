# Fix — gpt-5-mini rejects `temperature` parameter

**Status:** done (2026-04-24)
**Code touch:** `matura-app/src/lib/grading.ts` only
**Commits:**

- `af805c1` — first pass, stripped `temperature` for entire `gpt-5*` family (conservative default)
- `<pending>` — narrowed to exact-match `gpt-5-mini` per `[HUMAN]` 2026-04-24
  „tylko na tym 5 mini sunac temp, 5.4 zostaw" (gpt-5.4 stays with `temperature: 0` to preserve determinism on premium tier)

## Problem

AI grading returned 502 „Serwis AI jest chwilowo niedostępny" for every
free-tier request. Root cause surfaced through ADR 0008 observability
stack (Postgres `events` table, no Sentry) — one query on
Drizzle Gateway pulled the full error:

```
type:  grading.provider_error
model: gpt-5-mini
error: OpenAI request failed with status 400:
       "Unsupported parameter: 'temperature' is not supported with this model."
```

**Why it happens.** OpenAI reasoning-family models (o1/o3/gpt-5-mini) lock
`temperature` to 1.0 and reject any override. Our `buildGradingRequest()`
was hardcoding `temperature: 0` for all models (legacy from gpt-4o era
where determinism mattered for eval harness).

**UI symptom was misleading** — the 502 + toast implied „AI service is
unavailable / down" (retry-later framing), but OpenAI was healthy; we
were sending an unsupported param. User-facing copy fix is out of scope
for this task.

## Fix

`buildGradingRequest()` in `matura-app/src/lib/grading.ts:439-444`:
conditional spread — omit `temperature` when model is exactly
`gpt-5-mini`, preserve `temperature: 0` for every other model.

```diff
-    temperature: 0,
+    // gpt-5-mini locks temperature to 1.0 — passing 0 returns 400.
+    // Currently-shipping models: gpt-5-mini (free) + gpt-5.4 (premium).
+    // Keep determinism on 5.4; widen this check only when a new 400
+    // proves another model rejects temperature.
+    ...(model === "gpt-5-mini" ? {} : { temperature: 0 }),
```

## Why this shape (and not alternatives)

**Considered A — strip for entire `gpt-5*` family** (the first pass,
commit `af805c1`). Safer in theory: if gpt-5.4 also locks temperature,
zero 502s on first premium call. Rejected after `[HUMAN]` feedback
2026-04-24: gpt-5.4 behavior is *unknown empirically*, and assuming
symmetry across the family loses determinism on the tier that pays for
it. If 5.4 does reject temperature, observability catches it instantly.

**Considered B — current.** Narrow to exact `gpt-5-mini`. Costs: one
possible 502 on first real premium grade call IF gpt-5.4 also locks.
Benefit: premium users get deterministic grading as long as OpenAI
supports it. Learn forward from evidence, not guesswork.

**Considered C — try/retry on 400.** Two-call cost on every request,
extra latency, harder to reason about. Rejected.

**Considered D — swap gpt-5-mini for an older non-reasoning model.**
Defeats `[HUMAN]` 2026-04-25 decision to ship on gpt-5-mini for free
tier. Rejected.

## Observability — what to watch post-fix

Query Drizzle Gateway periodically to catch a surprise:

```sql
SELECT
  created_at,
  payload->>'model'   AS model,
  payload->>'error'   AS error,
  payload->>'user_id' AS user_id
FROM events
WHERE type = 'grading.provider_error'
  AND created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;
```

**Widen conditional if you see** rows with
`error ILIKE '%temperature%'` for models other than gpt-5-mini — that's
the empirical signal to add them to the skip list. The current comment
block in the code documents this.

## Verification

- `npx tsc --noEmit && npm run lint && npm run build` — clean.
- Dev server post-fix: `POST /api/grade` returns 200 on gpt-5-mini path.
- Eval harness (`npm run eval:grading`) not re-run here — the shift
  from `temperature=0` to `temperature=default(1.0)` for gpt-5-mini may
  nudge individual scores, but GPT-5 reasoning models aren't
  deterministic at temperature=0 anyway. Full eval pass belongs in
  the blocked `cost-efficiency-eval` task.
- gpt-5.4 path: **not exercised yet** — no premium users. First real
  call will be the test.

## Out of scope (don't regress)

- Free-tier quota enforcement (`FREE_TIER_GRADE_QUOTA = 30`) —
  separate active task [`free-tier-grade-quota`](../active/2026-04-24-free-tier-grade-quota.md).
- Three-tier middleware (anon grading / `/solve/*` public) — separate
  user-owned WIP in `middleware.ts`, not touched here.
- „Serwis AI niedostępny" toast copy — belongs in UX pass.

## Observability proof-of-concept

Full diagnosis path used **only** ADR 0008 stack:

1. User UI → 502 toast (no info about root cause)
2. `safeLogEvent("grading.provider_error", ...)` fired at
   `matura-app/src/app/api/grade/route.ts:405`
3. Row landed in Postgres `events` table via `logEvent()`
4. User ran a SQL in Drizzle Gateway → saw full `payload` with
   `model`, `error.message`, `request_id`, `user_id`
5. Paste into chat → identified root cause in under 2 minutes

Zero Sentry. Zero external APM. Zero alerting cron. Validates the
„Postgres only, no SaaS" locked in ADR 0008 (`[HUMAN]` 2026-04-25).
