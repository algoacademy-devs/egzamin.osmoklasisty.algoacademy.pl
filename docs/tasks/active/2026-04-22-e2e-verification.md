---
id: 2026-04-22-e2e-verification
status: active
priority: P1
created: 2026-04-22
updated: 2026-04-22
blocks: [launch]
blocked-by: [dokploy-dockerfile, openrouter-migration]
owner: —
---

# End-to-end verification with real API keys on varied fixtures

## Cel
The critical path (landing → task browse → task open → photo upload → grading
→ result display) runs green on Dokploy staging using real
`OPENROUTER_API_KEY` against a varied fixture set (mix of PP/PR levels,
difficulty buckets, and at least 3 geometry tasks with figures). Recorded
as a Playwright spec so regressions are caught.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Eval harness validates grading quality in isolation. E2E validates that
**the critical path works for a real user** on a real host with real keys.
Covers: does the route survive EXIF rotation of phone photos? does the
multimodal payload exceed API body size limits? does Traefik rewrite
anything unexpected? are env vars actually injected into the container?
Without this test, the first launch day IS the test.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. Nothing wired yet. Dokploy staging
  doesn't exist yet (see `dokploy-dockerfile` task). Playwright already
  in `matura-app` (verify).

## Edge cases / gotchas odkryte podczas pracy
- Phone photos arrive rotated (EXIF). The preprocessing pipeline added in
  commit `6a66c2c` should handle this — verify in E2E, don't trust.
- Image file size limit on Dokploy / Traefik front: check Traefik default
  body size (1 MiB default on some installs). Larger phone photos may be
  silently rejected at the proxy level.
- OpenRouter per-key rate limits — running a noisy E2E on the real key
  during the day may hit them. Consider a separate staging key.
- Chromium vs. WebKit (iOS): test at least one flow on Mobile Safari
  emulation because iOS handles camera upload differently.

## Decyzje podjęte w trakcie (inline)
- (none yet)

## Acceptance criteria
- [ ] Playwright spec at `matura-app/tests/e2e/critical-path.spec.ts`
      (or equivalent) covers: landing → `/zadania` → pick task → upload
      photo → receive graded response → verify score badge renders
- [ ] Spec parameterised over 3+ fixtures: one ABCD-1pt, one open-ended
      algebra, one geometry task with a figure
- [ ] Spec runs against Dokploy staging URL (not just localhost)
- [ ] Run is recorded (Playwright trace + screenshot) and checked into
      `docs/e2e-verification/<date>/` for historical comparison
- [ ] CI path exists to run the spec on a PR to main (optional smoke,
      not blocking)

## Next concrete step (if I walked away right now)
1. Check whether `matura-app/playwright.config.ts` and any existing
   `tests/e2e/*.spec.ts` already exist.
2. Draft the spec against localhost first so the test logic is right
   before pointing at staging.
3. Provision a separate `OPENROUTER_API_KEY_STAGING` so noisy E2E doesn't
   eat the prod key budget.

## Open questions / needs user input
- Do we already have a staging Dokploy env, or do we provision it as part
  of `dokploy-dockerfile`?
- Where do test photos live — committed to the repo, or pulled from a
  bucket at test time? Small commits are fine; large PNGs bloat clone size.
- Is CI smoke on every PR acceptable in terms of API cost (each run costs
  a few cents), or do we gate behind a manual dispatch?

## Research / sources actually used
- [docs/launch-readiness.md](../../launch-readiness.md)
- [matura-app/docs/GRADING_FLOW.md](../../../matura-app/docs/GRADING_FLOW.md)
