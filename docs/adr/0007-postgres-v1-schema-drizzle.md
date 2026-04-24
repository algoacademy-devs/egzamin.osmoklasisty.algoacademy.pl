# ADR 0006 — Cross-domain shared-cookie auth (matura.algoacademy.pl trusts algoacademy.pl)

**Date:** 2026-04-24
**Status:** Accepted `[HUMAN]`
**Supersedes:** parts of launch-plan.md `[HUMAN]` 2026-04-24 lock
("Anon flow: 3 AI grades/IP lifetime, email-capture modal po 4. submicie")
— the anon→email-capture acquisition funnel is dropped.
**Superseded by:** n/a

## Context

We need persistence for AI grading results (currently localStorage; see
parallel `docs/tasks/active/2026-04-24-postgres-oauth-persistence.md`).
The question of "how do we identify users" surfaced three sequential
designs, all discarded:

1. **Anonymous cookie + email-capture modal** (2026-04-24 launch-plan
   lock): 3 free AI grades/IP lifetime, modal after 4th submit captures
   email. Persistence V1 would be localStorage; users table postponed.
   Killed by CEO request to move attempts to Postgres right away.

2. **Auth.js v5 + Google OAuth in this app** (mid-discussion design):
   we'd own the OAuth flow, `users` + `accounts` + optional `sessions`
   tables, merge-on-signin between anon_cookie user and OAuth user.
   Rejected because:

3. **Cross-domain shared-cookie auth** (this ADR): auth is owned by
   `algoacademy.pl` (the parent product). Login happens there. A shared
   cookie scoped to `.algoacademy.pl` travels to every subdomain
   (matura, db, admin, …). Our app **does not do auth** — it reads
   `user_id` + `name` from the cookie, verifies the cookie's HMAC
   signature, and treats the session as logged-in.

   The user framing (2026-04-24): _"konta będą różne, tylko cookie
   będą na wielu domenach, będzie name i userid i to będzie w cookie
   — resztę mogę założyć jakbym wiedział jakie user id będzie"_.

## Decision

Adopt **cross-domain shared-cookie auth** as the permanent auth model
for `matura-app`. This is a hard architectural lock — future agents must
NOT propose re-introducing local OAuth, Auth.js, magic links, or any
other in-app login flow without first superseding this ADR.

### Hard rules `[HUMAN]`

1. **`matura-app` never performs authentication.** No OAuth flow, no
   magic links, no password forms, no `@auth/drizzle-adapter`. Login
   happens elsewhere (`algoacademy.pl` main); our app is downstream.

2. **The only tokens of identity in this app** are the shared cookie
   (for verified logged-in users) and… nothing else for grading. Anon
   users have no identity in our database at all — see rule 4.

3. **The shared cookie is HMAC-verified on every request** using
   `ALGOACADEMY_AUTH_SECRET` env var. Without verification, anyone can
   spoof any `user_id`. Verification MUST precede any DB write keyed
   on `user_id`. If the cookie fails verification, treat as anonymous.

4. **AI grading is login-gated; manual self-grading is not.** Anonymous
   users can browse tasks and use client-side manual grading (stays in
   localStorage, no DB footprint). Any call to `/api/grade` (the AI
   grading endpoint) without a verified cookie returns 401 and a redirect
   hint to `algoacademy.pl` login. This means there are zero anonymous
   rows in the `users` or `attempts` tables — users only get a DB row
   the first time they hit an authed endpoint.

5. **`users.id` is whatever format the cookie ships.** We do not generate
   user IDs in this app. The column is `TEXT PRIMARY KEY` (not UUID,
   not SERIAL) because the cookie's `user_id` is an opaque string
   controlled by the auth-owning service. If that service changes the
   format (UUID → integer → slug), we do not care — `TEXT` accepts all.

6. **Middleware owns the upsert.** On every request with a verified
   cookie, middleware runs
   `INSERT ... ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name` on
   the `users` table. This is the only write path to `users`. App code
   never creates users directly — it assumes the row already exists when
   `req.userId` is present.

7. **No `accounts` / `sessions` / `verification_tokens` / `email_captures`
   tables.** Auth.js-shaped infrastructure is out of scope here. The
   identity owner is another service; this service is a consumer.

### Schema minimum derived from these rules

```sql
CREATE TABLE users (
  id          TEXT         PRIMARY KEY,  -- from cookie.user_id, opaque string
  name        TEXT,                       -- from cookie.name
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

Three columns. Everything else (email, avatar, team membership, plan)
is someone else's problem — either lives in algoacademy.pl main DB, or
gets pulled into `events.payload` if we need it for analytics.

### Environment variables required

```
DATABASE_URL                  # Postgres connection string, Dokploy-managed
ALGOACADEMY_AUTH_SECRET       # shared HMAC secret with algoacademy.pl auth service
ALGOACADEMY_AUTH_COOKIE_NAME  # cookie name set by that service (default guess:
                              # "algoacademy_session")
```

Without `ALGOACADEMY_AUTH_SECRET`, the middleware MUST fail-closed:
treat every request as anonymous. Never fail-open (treat as
authenticated) — that would be a silent auth bypass.

## Consequences

### Good

- **Zero auth code to maintain.** We don't own OAuth client IDs, redirect
  URIs, refresh token rotation, CSRF cookies. That's algoacademy.pl's
  job. Less attack surface, less code, faster ship.
- **SSO for free.** User logs in once on algoacademy.pl, all subdomain
  apps (matura, db, future products) recognise them without extra clicks.
- **Schema stays tiny.** Three users columns, no accounts table. Easier
  to reason about, faster queries, less migration churn.
- **No merge logic.** Anon→authenticated merge was the ugliest part of
  the previous design. It doesn't exist here because anon users don't
  have DB rows.

### Bad

- **Acquisition funnel becomes harder.** Previous plan was "try 3 free
  AI grades, email-capture, come back logged-in" — no-login drop-off
  was zero. New plan is "click 'Oceń AI', get redirected to
  algoacademy.pl login, come back". Some fraction of panic-studying
  maturzyści at 11pm will bounce at the redirect. This is a KNOWN
  trade-off the user accepted explicitly 2026-04-24.
  **Mitigation:** manual self-grade stays fully functional without
  login. Students still get a useful product without an account.
- **Matura app is now coupled to algoacademy.pl main deployment.** If
  algoacademy.pl auth is down, logging into matura is down. Our `/api/grade`
  starts returning 401s en masse. We need monitoring on this dependency
  (add to `launch-readiness-ops`).
- **Cookie format is a coupling point.** When algoacademy.pl rotates the
  HMAC secret, we must rotate `ALGOACADEMY_AUTH_SECRET` in Dokploy at
  the same deploy, or logins break across all subdomain apps at once.
  Needs a deploy-coordination playbook (post-launch ops concern).

### Neutral

- **Stripe integration.** Subscription management still lives in
  matura-app — the subscription is for *this product*, not for
  algoacademy.pl as a whole. Stripe customer is linked by `user_id`
  from cookie. Subscription state table still needed in V2 (see
  postgres-oauth-persistence spec).
- **Admin panel.** algoacademy.pl team members will be identified by
  their cookie's `user_id`; authorisation for admin-only routes is
  determined by a lookup in a separate `admins` table (just a list of
  `user_id` values with role — added when first admin feature ships).

## Alternatives considered and rejected

### A. Auth.js v5 + Google OAuth in matura-app

Rejected because:
- Double login (Google once for algoacademy.pl, then again for matura)
  is awful UX for a company that owns both properties.
- Two sources of truth about "who is this user" — algoacademy.pl main
  has its own `users`, matura would have another, and we'd need
  reconciliation. Brittle.
- Auth.js + Drizzle adapter + merge-on-signin is ~300 lines of code
  we'd have to maintain. Not our problem if algoacademy.pl already
  owns identity.

### B. Anonymous cookie + email-capture modal (the original 2026-04-24 plan)

Rejected because:
- CEO explicitly moved "persist grading results" into MUST — localStorage
  is insufficient. That forces a `users` table.
- Anonymous users + email-capture + eventual SSO migration = three
  identity shapes to reconcile. Complex.
- With algoacademy.pl SSO right there, skipping it would be odd.

### C. Session introspection endpoint (call algoacademy.pl/api/session/verify per request)

Rejected because:
- One network hop per request ≈ 20-50ms added latency to every page load
  and API call. Students on 2G at 11pm deserve better.
- Unnecessary when HMAC-signed cookies give us same security guarantees
  offline.
- Can be promoted later if we need real-time session revocation (e.g.
  "logout all devices"); not needed pre-launch.

### D. JWT instead of HMAC

Rejected because:
- For our threat model (shared-secret between two services owned by
  same team), HMAC is simpler and equivalent. JWT adds header+payload
  overhead and JSON parsing cost without security benefit.
- HMAC is one hash computation on a short string. Can't be simpler.

## Migration / rollout

### Phase 0 — before this ADR lands in prod

- `algoacademy.pl` main auth service must expose HMAC-signed cookies
  scoped to `.algoacademy.pl`. Format:
  `<base64(user_id)>.<base64(name)>.<hex(hmac_sha256(secret, user_id + ":" + name))>`.
  Exact format is owned by algoacademy.pl and must be documented there;
  this ADR assumes some well-specified format exists.
- Shared secret MUST be distributed to both services' env vars by the
  same out-of-band channel (1Password, Dokploy secrets manager).

### Phase 1 — first landing in matura-app

- Add middleware at `matura-app/src/middleware.ts` that reads the cookie,
  verifies HMAC, upserts into `users`, attaches `req.userId` / `req.userName`.
- `/api/grade` route checks for `req.userId` — if absent, 401 with
  `{ redirect_to: "<algoacademy-login-url>?return_to=<current>" }`.
- UI layer: "Oceń AI" button gated behind logged-in check (server
  component reads session), unauthenticated state shows "Zaloguj się,
  aby ocenić AI" with link to login.

### Phase 2 — operational

- Monitor cookie verification failures: if the rate spikes, it usually
  means algoacademy.pl rotated the secret without our env being
  updated. Log to events table as `auth.verify_failed`.
- Document in deploy playbook: rotating HMAC secret requires
  simultaneous env update across all subdomain apps.

## Enforcement

- This ADR is pointed to from **root `CLAUDE.md` § Auth model** as a
  hard guideline.
- It's also saved to **auto-memory** (`memory/project_auth_model.md`)
  so agents across sessions know about it at session-start.
- Any PR that introduces `next-auth`, `@auth/drizzle-adapter`, OAuth
  client libraries, password forms, or magic-link flows MUST be
  rejected unless it explicitly supersedes this ADR with an accepted
  replacement.

## Open concerns (non-blocking)

- **`ALGOACADEMY_AUTH_SECRET` may not exist yet** on the algoacademy.pl
  side. If so, that service must add HMAC-signing to its cookie issuance
  FIRST, then we roll out here. Coordinate before ship.
- **Cookie name + format** is assumed but not verified with
  algoacademy.pl main. Defaults in this ADR (`algoacademy_session`,
  format `base64.base64.hex`) are placeholders — must confirm with
  whoever owns algoacademy.pl auth before the first real deploy.
- **Cross-subdomain cookie permissions** require `Domain=.algoacademy.pl;
  Path=/; Secure; HttpOnly; SameSite=Lax` on the algoacademy.pl side.
  If `SameSite=Strict`, the cookie won't travel on subdomain-initiated
  requests (e.g. form POSTs). Must verify.

These are owner-concerns for `algoacademy.pl` auth service, not for this
repo. Listed here for audit trail.
