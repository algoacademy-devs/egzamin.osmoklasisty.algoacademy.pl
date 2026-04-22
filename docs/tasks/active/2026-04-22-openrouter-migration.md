---
id: 2026-04-22-openrouter-migration
status: active
priority: P0
created: 2026-04-22
updated: 2026-04-22
blocks: [cost-efficiency-eval, launch]
blocked-by: []
owner: —
---

# OpenRouter migration — one SDK client for all grading calls

## Cel
All grading calls go through a single `openai` SDK instance configured
against `https://openrouter.ai/api/v1` using `OPENROUTER_API_KEY`. The
dual-SDK path (direct Gemini + direct OpenAI fallback) is removed.
Structured output + multimodal input + rubric prompt all work against at
least `google/gemini-2.5-flash` via OpenRouter.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Current `matura-app/src/lib/grading.ts` has two SDK integrations (Google
GenAI + OpenAI), duplicated structured-output plumbing, and diverging
retry/backoff. This blocks the **cost-efficiency eval pass** because each
candidate model is a different integration. OpenRouter collapses that to
a config change. Locked in
[docs/adr/0003-dokploy-openrouter.md](../../adr/0003-dokploy-openrouter.md)
— implementation pending. Can run in parallel with Dokploy but must land
before the eval pass (otherwise we're eval'ing 4 SDKs, not 4 models).

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. `matura-app/src/lib/grading.ts` still has
  dual-provider code. `.env.local` currently expects `GEMINI_API_KEY` +
  `OPENAI_API_KEY`.

## Edge cases / gotchas odkryte podczas pracy
- OpenRouter requires `HTTP-Referer` and `X-Title` headers on requests for
  leaderboard analytics and quota allocation — supported via the SDK's
  `defaultHeaders` option.
- Structured output (JSON schema response format) is NOT supported by
  every OpenRouter-routed model. Gemini 2.5 Flash supports it; check each
  candidate in the eval. For non-supporting models we may need to fall back
  to prompt-engineered JSON with validation.
- Multimodal input shape differs per upstream. OpenRouter normalises most
  of it, but image-part encoding (`image_url` vs. base64) should be tested
  against each candidate.
- Rate limits on OpenRouter are per-key per-model — if we hit 429 during
  the eval harness, that's not an app bug.

## Decyzje podjęte w trakcie (inline)
- (none yet — first decision: how to handle the deprecation of `GEMINI_API_KEY`
  / `OPENAI_API_KEY` env vars. Break hard or keep as fallback for one release?)

## Acceptance criteria
- [ ] `matura-app/src/lib/grading.ts` uses a single `openai` client with
      `baseURL: 'https://openrouter.ai/api/v1'` and `OPENROUTER_API_KEY`
- [ ] Model ID is read from env (`GRADING_MODEL`) with a default
- [ ] Old `@google/genai` import removed; package dependency dropped
- [ ] `matura-app/.env.local.example` updated
- [ ] `matura-app/evals/grading/` fixtures run green against
      `google/gemini-2.5-flash` via OpenRouter
- [ ] Grading response parser still returns the same structured shape to
      the UI (no downstream breakage)

## Next concrete step (if I walked away right now)
1. Read the current `matura-app/src/lib/grading.ts` fully to map its
   surface area (exported functions, types, external callers in
   `src/app/api/grade/`).
2. Create `matura-app/.env.local.example` with the new var names if it
   doesn't exist.
3. Start the migration from the prompt-builder outward — the rubric
   formatting + structured-output schema don't change; only the client
   wrapper does.

## Open questions / needs user input
- `OPENROUTER_API_KEY` provisioned already? If yes, where is it stored
  (1Password / pass / Dokploy env)?
- Default model for launch: `google/gemini-2.5-flash` (cheap, known to
  work) or wait for the eval to pick? The eval needs this migration landed
  first, so we default to 2.5-flash and swap after eval.
- Keep the old `/api/grade` route shape identical, or is this the moment
  to rev it to something easier? Suggest: keep identical, minimise blast
  radius.

## Research / sources actually used
- [docs/adr/0003-dokploy-openrouter.md](../../adr/0003-dokploy-openrouter.md)
- [docs/deployment-roadmap.md](../../deployment-roadmap.md) §Phase 1b
- [matura-app/docs/GRADING_FLOW.md](../../../matura-app/docs/GRADING_FLOW.md)
  (current architecture baseline)
