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
- 2026-04-22 — decisions landed after user discussion:
  - Monitoring → Sentry cloud EU (consistent with other AlgoAcademy services)
  - Rate limit → in-memory, single replica, 30 req/h/IP (Redis deferred to multi-replica phase)
  - Kill switch → env flag `GRADING_ENABLED`, restart to flip (simpler, smaller attack surface)
  - Contact channel → escalated to CEO (email vs form vs Linear, SLA level TBD)

## Edge cases / gotchas odkryte podczas pracy

### 🚨 PRE-LAUNCH CRITICAL — X-Forwarded-For behind Traefik

**This is the top-of-list gotcha.** If not handled, rate limit will block every
real user after the first N requests because they all appear to share one IP
(Traefik's, not theirs).

**The trap:** Dokploy fronts the app with Traefik. Without explicit handling,
`req.socket.remoteAddress` in Node.js returns **Traefik's internal IP** for
every request. Our per-IP rate limiter keys on that → all 500 launch-week
users are one bucket → bucket fills in seconds → everyone blocked →
"launched and it doesn't work".

**What to do:**
1. In the Next.js API route (`/api/grade`), read the client IP from
   `X-Forwarded-For`, not from the socket:
   ```ts
   const fwd = req.headers.get('x-forwarded-for') ?? ''
   const clientIp = fwd.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown'
   ```
2. **Only trust the header when the request reached us through Traefik.**
   If `/api/grade` is ever exposed outside Traefik (dev server, direct
   container port), an attacker can spoof `X-Forwarded-For` and bypass
   the limit. Traefik sets the header from the real TCP source, so as long
   as the container is only reachable via Traefik, the header is
   trustworthy.
3. **Test the whole pipeline before launch.** Staging Dokploy + two
   different IPs (your laptop + phone on cellular) hitting the rate-limited
   endpoint — verify each IP has its own bucket, Traefik IP is never the
   bucket key.
4. Log first-request-per-IP briefly during launch week to sanity-check the
   extracted IPs look real (not all identical, not all `127.0.0.1`, not all
   a Traefik private-range address like `10.0.0.x`).

**Why this is CRITICAL:** it's a silent failure mode. The app LOOKS fine
locally (no Traefik). It LOOKS fine when you manually test in prod (one
IP = one bucket, limit not hit). It only breaks under real concurrent
launch-week load. By then the first 50 visitors who panic-shared your
URL are already blocked and have moved on.

### Other gotchas

- GDPR: Polish students = EU data subjects. Sentry + Plausible must be
  configured to respect EU data residency. Anonymised logs must be
  anonymised at write-time, not retrospectively.
- Kill switch should be a flag in env (Dokploy UI) so flipping it is a
  restart, not a redeploy. Alternative: a remote kill switch endpoint, but
  that's extra attack surface.
- `/changelog` is a PUBLIC page → approval-gate applies (CLAUDE.md
  "Public-page approval gate").
- Contact channel: Slack / email / form / Discord — whichever has a
  promised <1h SLA. Pick one and make it visible everywhere, not three
  channels with diffused responsibility.

## Decyzje podjęte w trakcie (inline)
- **Monitoring stack: Sentry cloud EU region.** Chosen over self-hosted
  GlitchTip because (a) AlgoAcademy already uses Sentry elsewhere so ops
  familiarity is free, (b) faster time-to-dashboard, (c) EU region covers
  GDPR for Polish students without extra work. Revisit if Sentry pricing
  becomes painful or compliance team requires self-hosting.
- **Rate limit backend: in-memory, single-replica, 30 req/hour/IP.**
  Chosen over Redis because realistic launch-week peak is ~0.07 req/s to
  `/api/grade` (see `docs/capacity-and-cost-model.md`). Memory footprint
  for counters is negligible (~100KB at 10k unique IPs). Redis migration
  trigger = adding a 2nd replica, not a concrete user count. Trade-off
  accepted: counters reset on container restart, which would only matter
  to an active abuser timing attacks around redeploys — not a realistic
  failure mode.
- **Kill switch: `GRADING_ENABLED` env flag, flipped via Dokploy UI
  (restart required).** Chosen over a remote-endpoint kill switch to keep
  attack surface minimal and avoid shipping authentication for an
  emergency tool.
- **Contact channel: ESCALATED TO CEO (pending decision).** See
  `docs/state/current.md` Open questions. Agent should NOT pick silently;
  this ties to SLA commitment visible on the public landing page, which
  is approval-gated anyway.

## Acceptance criteria
- [ ] **X-Forwarded-For extraction verified on Dokploy staging** — two
      different real IPs get two separate rate-limit buckets; Traefik's
      IP is never the bucket key (see Edge cases § PRE-LAUNCH CRITICAL)
- [ ] Sentry cloud EU region wired in `matura-app`, errors reach dashboard,
      source maps uploaded on build
- [ ] Plausible (or equivalent cookieless analytics) on `/` and `/zadania`
- [ ] Grading call logs: structured JSON per call, anonymised, queryable
      (Dokploy volume / external log service)
- [ ] Visible contact (email or form) on landing + on every result page
      with an SLA written out (exact level — CEO decides)
- [ ] `/api/grade` has a `GRADING_ENABLED` env flag that returns 503 when
      off; documented in `matura-app/docs/GRADING_FLOW.md`
- [ ] Per-IP rate limit on `/api/grade`: in-memory, 30 req/hour/IP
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
- **Contact channel + SLA level** — ESCALATED TO CEO. Question drafted
  in `docs/state/current.md` Open questions. Options: email <1h launch
  week / email <24h always / form+Slack <1h launch week. Dependent:
  landing-page copy needs the SLA wording to be decided.
- Should each of these 7 sub-items become its own task file once the
  bundle task is too coarse? Suggest: split into sub-task files once one
  actually starts, keep the bundle doc as the index.

## Research / sources actually used
- [docs/launch-readiness.md](../../launch-readiness.md) — full operational
  checklist
- [docs/user-feedback-strategy.md](../../user-feedback-strategy.md) —
  contact channel decisions
- [docs/launch-plan.md](../../launch-plan.md)
