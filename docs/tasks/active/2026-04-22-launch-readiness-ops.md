---
id: 2026-04-22-launch-readiness-ops
status: active
priority: P0
created: 2026-04-22
updated: 2026-04-22
blocks: [launch]
blocked-by: []
owner: —
---

# Launch-readiness ops bundle — monitoring + contact + kill switch + rate limit + staging + changelog

## Cel
The operational essentials for a survivable launch are in place:
- Sentry active for client + server errors in `matura-app`
- Plausible analytics on `/` and `/zadania`
- Anonymised grading-call logs (model, latency, cost, verdict, no user PII)
  persisted somewhere queryable
- Visible contact channel on the site with a <1h response promise
- Kill switch for `/api/grade` (flag + deploy mechanism to disable grading
  without a new deploy)
- Per-IP rate limit on `/api/grade`
- Staging Dokploy environment separate from prod
- Public `/changelog` page readable without auth

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Without these, post-launch firefighting becomes un-survivable. See
[docs/launch-readiness.md](../../launch-readiness.md) — these are
pre-launch blockers, not "nice to have". First prod incident without
monitoring = blind debugging. Grading API without rate limit = abuse surface
+ runaway bill. No contact channel = users silently drop off when something
breaks (we don't even know they hit a problem). No staging = every test
ships to real users.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. None of the 7 sub-items started.

## Edge cases / gotchas odkryte podczas pracy
- GDPR: Polish students = EU data subjects. Sentry + Plausible must be
  configured to respect EU data residency. Anonymised logs must be
  anonymised at write-time, not retrospectively.
- Rate limit must be per-IP, but behind Traefik the app sees Traefik's IP
  unless `X-Forwarded-For` is properly propagated and trusted.
- Kill switch should be a flag in env (Dokploy UI) so flipping it is a
  restart, not a redeploy. Alternative: a remote kill switch endpoint, but
  that's extra attack surface.
- `/changelog` is a PUBLIC page → approval-gate applies (CLAUDE.md
  "Public-page approval gate").
- Contact channel: Slack / email / form / Discord — whichever has a
  promised <1h SLA. Pick one and make it visible everywhere, not three
  channels with diffused responsibility.

## Decyzje podjęte w trakcie (inline)
- (none yet — first decision: which error-tracker, Sentry vs. GlitchTip
  self-hosted. Default Sentry cloud EU region.)

## Acceptance criteria
- [ ] Sentry (or equivalent) wired in `matura-app`, errors reach dashboard,
      source maps uploaded on build
- [ ] Plausible (or equivalent cookieless analytics) on `/` and `/zadania`
- [ ] Grading call logs: structured JSON per call, anonymised, queryable
      (Dokploy volume / external log service)
- [ ] Visible contact (email or form) on landing + on every result page
      with <1h SLA written out
- [ ] `/api/grade` has a `GRADING_ENABLED` env flag that returns 503 when
      off; documented
- [ ] Per-IP rate limit on `/api/grade` (sane default, e.g. 30 req / hour)
- [ ] Dokploy staging project + DNS + TLS
- [ ] `/changelog` page exists and is publicly readable (copy approved
      by user per public-page approval gate)

## Next concrete step (if I walked away right now)
This is 7 sub-items — don't batch, do them in this order:
1. Staging Dokploy — prerequisite for testing any of the rest without
   risk. Blocks on `dokploy-dockerfile`.
2. Sentry + source maps — fastest win, catches issues during remaining
   work.
3. Rate limit + kill switch on `/api/grade` — cheap to add, highest
   downside if skipped.
4. Plausible, grading logs, contact, changelog — parallel after (1)-(3).

## Open questions / needs user input
- Monitoring stack preference: Sentry (cloud, EU) vs. GlitchTip
  (self-hosted on the same Dokploy host). Default Sentry.
- Contact channel: email `kontakt@matura.algoacademy.pl` vs. a form vs.
  Linear public portal. What commits to <1h SLA during launch week?
- Rate limit: Redis-backed (needs a Redis add-on in Dokploy) or in-memory
  (resets on restart, not robust across replicas). We're single-replica
  for now so in-memory is fine — document the limitation.
- Should each of these 7 sub-items become its own task file once the
  bundle task is too coarse? Suggest: split into sub-task files once one
  actually starts, keep the bundle doc as the index.

## Research / sources actually used
- [docs/launch-readiness.md](../../launch-readiness.md) — full operational
  checklist
- [docs/user-feedback-strategy.md](../../user-feedback-strategy.md) —
  contact channel decisions
- [docs/launch-plan.md](../../launch-plan.md)
