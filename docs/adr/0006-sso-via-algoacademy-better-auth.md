# ADR 0006 — Single sign-on via algoacademy.pl better-auth

**Date:** 2026-04-24
**Status:** Accepted (planned, ships as PR `feat/sso-via-algoacademy` + sibling `feat/sso-trust-matura-subdomain` on algoacademy.pl)
**Supersedes:** partial — supersedes the "NextAuth.js + Google OAuth" + "Postgres (Neon / Supabase) deferred" language in `docs/deployment-roadmap.md` Phase 2 and the hardcoded 3-user stub in `matura-app/src/app/login/actions.ts`
**Superseded by:** n/a

## Context

Matura-app ships for the May 2026 window as a satellite of `algoacademy.pl`. Until now the
"auth" was a placeholder — three hardcoded credentials in a server action, a single
`user` cookie, no database. The deployment roadmap (Phase 2) earmarked a separate
NextAuth.js + Postgres stack for matura, with provider choice deferred.

Meanwhile algoacademy.pl already runs a production auth surface: `better-auth@1.6.5`
with PostgreSQL/Drizzle, Google/GitHub/Discord OAuth, email-password, password reset,
roles, permissions, rate limiting, and a session cookie already configured with
`Domain=.algoacademy.pl` — i.e. already reachable from any subdomain of algoacademy.pl.

Building a second auth stack inside matura-app would mean: a second database, a second
set of OAuth callback URLs, duplicated password-reset email plumbing, a second login
UI, and users ending up with two distinct identities that eventually have to be
reconciled. The market window (May 2026) makes that cost unacceptable.

## Decision

Matura-app does **not** own any user or session state. Identity is delegated to
algoacademy.pl in full, over HTTP:

- **Session cookie:** the existing `.algoacademy.pl` cookie set by algoacademy.pl's
  better-auth is reused as-is. The browser sends it automatically to this subdomain.
- **Login / logout UI:** hosted on algoacademy.pl. Matura-app only builds links to
  `https://www.algoacademy.pl/auth/login?redirectTo=<matura URL>` (unauthenticated
  middleware bounces there) and `https://www.algoacademy.pl/auth/logout?redirectTo=
  https://matura.algoacademy.pl/` (sidebar + profile).
- **Session validation:** `src/middleware.ts` and server components (via
  `src/lib/auth/get-user.ts`) forward the incoming `Cookie` header to
  `GET ${AUTH_URL}/api/auth/matura-check` on every request. 200 → allow, anything
  else → redirect to login. `cache()` from React dedupes within a render; no
  server-side persistent cache (v1).
- **No per-matura permission gating (yet).** Any logged-in algoacademy.pl account
  has access. The hook point is a single line in middleware and `getUser()`; adding a
  `matura:access` permission later is an incremental change, not a redesign.
- **Attempt history stays in localStorage.** Per-account server-side history is out
  of scope here — that is Phase 3 of the deployment roadmap.

Two companion endpoints land on algoacademy.pl:

- `GET /api/auth/matura-check` — returns `{ user: { id, email, name, role, imageUrl } }`
  on 200, empty 401. `Cache-Control: private, max-age=60`.
- `GET /auth/logout?redirectTo=…` — calls `auth.api.signOut()`, copies the
  Set-Cookie headers onto a 303 redirect to the (validated) target.

A `resolveRedirect()` helper on algoacademy.pl gates all cross-origin `redirectTo`
values against `^([a-z0-9-]+\.)?algoacademy\.pl$` (+ localhost in dev), so adding the
subdomain to the allowlist is not an open-redirect vector. The better-auth
`trustedOrigins` list also lists `https://matura.algoacademy.pl` for CORS + OAuth
callback safety.

## Why this solution (and not another)

- **Not "share the Postgres cluster, read user rows directly from matura"** —
  considered, rejected. It tightly couples the deployment topology (both apps need
  credentials and network reach to the same DB), doubles the surface where a schema
  change can break either app, and bypasses better-auth's session validation logic
  (e.g. revocation, cookie caching). The HTTP round-trip costs ~10-30 ms on the
  same VPS and keeps matura fully ignorant of storage.
- **Not "run a second better-auth instance in matura-app synced over webhooks/CDC"**
  — considered, rejected. Multiplies infra (second DB, second set of provider
  secrets), introduces replication lag between sign-ups and logins, and the only
  upside (matura works while algoacademy.pl is down) is not worth the complexity
  at this stage.
- **Not "matura hosts its own login UI, calls the same better-auth backend"** —
  duplicates UI maintenance and makes password reset / OAuth callback URLs diverge
  over time. Single sign-in surface is the better UX (one look, one domain bar).
- **Not "add a `matura:access` permission from day one"** — no monetization hooked
  up yet; gating would add friction without revenue benefit. Hook point left open
  in middleware + `getUser()`.

## Consequences

**In this repo (matura-app):**

- New: `src/lib/auth/get-user.ts` (SSO-aware `getUser()`), `src/lib/auth/auth-urls.ts`
  (login + logout link builders).
- Rewritten: `src/middleware.ts` — cookie presence short-circuit → HTTP check.
- Deleted: `src/app/login/` (page + actions). Any `cookies().get("user")` caller
  migrated to `getUser()`: `src/app/layout.tsx`, `src/app/profil/page.tsx`,
  `src/components/shell/sidebar.tsx`.
- Env: new `AUTH_URL`, `MATURA_ORIGIN`, optional `DEV_MOCK_USER_EMAIL` (dev-only
  escape hatch). Captured in a new `matura-app/.env.local.example`.
- Dev port moved from 3000 → 3001 so matura-app and algoacademy.pl can run
  side-by-side locally for integration testing.

**In algoacademy.pl (sibling PR `feat/sso-trust-matura-subdomain`):**

- `trustedOrigins` added to `better-auth` config.
- New helper `src/app/auth/_helpers/resolve-redirect.ts` that validates
  cross-subdomain `redirectTo` params; wired into `LoginForm`, `RegisterForm`,
  `OAuthLoginButtons`, `OAuthRegisterButtons`.
- New endpoints: `src/app/api/auth/matura-check/route.ts` (session JSON),
  `src/app/auth/logout/route.ts` (sign-out + redirect).

**Rollout order:** the algoacademy.pl PR ships first (harmless standalone); matura
PR ships only after the new endpoints are live in production, and only after
`AUTH_URL=https://www.algoacademy.pl` is set in Dokploy.

## Remaining risk / open questions

- **Hard availability coupling.** If algoacademy.pl is down (or returns 5xx from
  `matura-check`), matura-app middleware fails closed and redirects everyone to
  login. That is a deliberate choice — but it means every algoacademy.pl outage is
  a matura-app outage. Acceptable for this scale; revisit if matura gains
  independent SLAs.
- **Round-trip latency.** One HTTPS call per non-cached request. Expected
  ~10-30 ms on the same VPS, but on cross-region deploys this could become a
  real cost. If so, options are: (a) short TTL local cache keyed by cookie
  signature, (b) switch matura-app to also verify the better-auth JWT locally
  (would add a shared secret env var to matura-app), (c) move `matura-check` to
  an edge function.
- **No `matura:access` permission.** Intentional for v1; the hook is in place
  but not wired. Add it when monetization lands, or sooner if abuse appears.
- **Dev ergonomics.** Running matura-app locally without algoacademy.pl requires
  `DEV_MOCK_USER_EMAIL`. The alternative would be spinning up the primary app
  locally (bun + Postgres). The mock env var is the pragmatic default until
  Docker Compose wires both apps together.
- **Cookie domain in local dev.** `Domain=` attribute is ignored on `localhost`,
  so cross-port cookie sharing between `localhost:3000` and `localhost:3001` only
  works because the browser treats them as the same host. Production and staging
  use the real `.algoacademy.pl` domain where the attribute applies normally.
