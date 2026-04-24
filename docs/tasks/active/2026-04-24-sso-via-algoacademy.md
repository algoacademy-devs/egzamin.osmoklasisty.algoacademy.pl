---
id: 2026-04-24-sso-via-algoacademy
status: active
priority: P1
created: 2026-04-24
updated: 2026-04-24 17:30
blocks: []
blocked-by: [algoacademy.pl PR feat/sso-trust-matura-subdomain]
owner: —
---

# Replace hardcoded login with SSO via algoacademy.pl

## Cel
Logged-in users on algoacademy.pl are automatically logged in on
matura.algoacademy.pl. The hardcoded 3-user stub is gone; matura-app has no
own user table and no own login UI. Redirect + logout flow works end-to-end
across both subdomains.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Two reasons compound into a P1. (a) The May 2026 market window leaves no time
to build a second auth stack inside matura-app — the `NextAuth.js + Google
OAuth + Neon/Supabase` Phase-2 plan would eat the remaining budget and ship a
product with two distinct accounts that would later need reconciliation.
(b) algoacademy.pl already has production better-auth with a
`.algoacademy.pl` cookie ready for cross-subdomain use — delegating identity
is free compared to rebuilding it. Shipping this now avoids dual-account
cleanup later and unblocks the launch CTA "zaloguj się kontem algoacademy".

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-24 17:30 — branch cut from origin/main as `feat/sso-via-algoacademy`
- 2026-04-24 17:40 — added `src/lib/auth/get-user.ts` (React-cached, `cookie: 'no-store'`, DEV_MOCK_USER_EMAIL escape hatch)
- 2026-04-24 17:45 — added `src/lib/auth/auth-urls.ts` (buildLoginUrl + buildLogoutUrl)
- 2026-04-24 17:50 — rewrote `src/middleware.ts`: cookie short-circuit → `GET ${AUTH_URL}/api/auth/matura-check`
- 2026-04-24 17:55 — deleted `src/app/login/`, migrated `layout.tsx`, `profil/page.tsx`, `components/shell/sidebar.tsx` to SSO helpers
- 2026-04-24 18:00 — landing `/` link "Zaloguj się" now points at `buildLoginUrl()`
- 2026-04-24 18:05 — dev port moved to 3001, `.env.local.example` added, `CLAUDE.md` pointer to ADR 0006

## Edge cases / gotchas odkryte podczas pracy

- **Sibling PR must ship first.** Matura-app calls `/api/auth/matura-check` and `/auth/logout`
  on algoacademy.pl — endpoints that land in `feat/sso-trust-matura-subdomain`. Merging matura
  before algoacademy.pl deploys means production 404s on every request.
- **`router.push` does not do cross-origin navigation.** On algoacademy.pl side, `LoginForm`
  had to switch to `window.location.assign` when the validated `redirectTo` is external. That
  fix is part of the sibling PR, but it's worth remembering — `router.push(external)` silently
  no-ops in Next.js App Router.
- **`Domain=.algoacademy.pl` cookie attribute is ignored on `localhost`.** Local-dev integration
  testing needs `AUTH_URL=http://localhost:3000` (algoacademy.pl) and `MATURA_ORIGIN=http://localhost:3001`
  (matura-app). The browser treats `localhost:3000` and `localhost:3001` as the same host, so
  the cookie is shared de facto. Production uses the real domain where the attribute applies.
- **`better-auth` cookie names start with `better-auth`.** Middleware's short-circuit
  (`cookieHeader.includes("better-auth")`) relies on that prefix. If better-auth ever renames
  its cookies (minor version bump), the check silently stops short-circuiting — we'd just pay
  the HTTP round-trip for anonymous traffic. Not a correctness bug, but a perf regression.
- **Logout `Set-Cookie` forwarding.** Algoacademy.pl's `/auth/logout` calls
  `auth.api.signOut({ asResponse: true })` and copies the Set-Cookie headers onto a 303
  redirect. This is the only reliable way to delete the cookie AND redirect in one hop — the
  `nextCookies()` plugin's auto-forwarding doesn't fire for raw `NextResponse.redirect`.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` chose "separate DBs + validate over HTTP" over "share algoacademy.pl's Postgres".
  Reason given: lower blast radius, cleaner ownership, keeps matura deployment decoupled. The
  ~10-30 ms per-request round-trip is accepted.
- `[HUMAN]` chose "login UI only on algoacademy.pl" over "mirror UI on matura". One sign-in
  surface, no UI drift.
- `[AGENT]` chose `/api/auth/matura-check` as a dedicated endpoint over reusing the
  generic `/api/auth/get-session`. Keeps matura's JSON contract stable even if better-auth
  session shape evolves, and gives a natural hook for a future `matura:access` permission.
  Pending user confirmation.
- `[AGENT]` added `DEV_MOCK_USER_EMAIL` env var as a dev-only escape hatch. Not used in
  production builds (`NODE_ENV` check). Keeps the "run matura locally without algoacademy.pl"
  flow alive; otherwise every dev session needs two running apps + a seeded DB. Pending user
  confirmation.
- `[AGENT]` kept attempt history in localStorage. Migrating to DB is out of scope here and
  scheduled for Phase 3 of the deployment roadmap.

## Acceptance criteria

- [ ] PR `feat/sso-trust-matura-subdomain` on algoacademy.pl is merged and deployed to prod.
- [ ] `AUTH_URL=https://www.algoacademy.pl` is set in Dokploy env for matura-app.
- [ ] Anonymous visit to `https://matura.algoacademy.pl/zadania` redirects to
      `https://www.algoacademy.pl/auth/login?redirectTo=…`.
- [ ] After login with a real algoacademy.pl account, browser lands back on the original
      matura URL and the sidebar shows the signed-in email.
- [ ] "Wyloguj" on matura clears the cookie and lands on matura's public landing.
- [ ] Open-redirect attempt `?redirectTo=https://evil.example/` on algoacademy.pl login
      falls back to `/app`, not the attacker.
- [ ] `npx tsc --noEmit && npm run lint && npm run build` pass in matura-app.
- [ ] Doc entries: ADR 0006 landed; deployment-roadmap Phase 2 rewritten; CLAUDE.md pointer
      added.

## Next concrete step (if I walked away right now)

Wait for `feat/sso-trust-matura-subdomain` (algoacademy.pl) to merge + deploy. Then open PR on
this branch with a link to the sibling PR in the description. Before merge: set
`AUTH_URL=https://www.algoacademy.pl` in Dokploy env for matura-app. After merge: smoke-test
anonymous redirect, login round-trip, logout, and the open-redirect rejection on the live
site. If anything 5xx's on `matura-check`, check algoacademy.pl rate limiter — better-auth
`rateLimit` is set to 100/10s in-memory; a burst of matura middleware requests per user is
well under that, but worth confirming under load.

## Open questions / needs user input

- Should the dedicated `matura-check` endpoint or the generic `get-session` endpoint be the
  long-term contract? Current choice (`matura-check`) is an agent call and can be reverted
  for one line in matura's `get-user.ts` + middleware.

## Research / sources actually used

- `docs/adr/0006-sso-via-algoacademy-better-auth.md` (this PR)
- Plan file: `/Users/radoslaw.mysliwiec/.claude/plans/chcia-bym-zrobi-tak-e-lazy-raccoon.md`
- algoacademy.pl `src/backend/modules/auth/better-auth/index.ts` (already configures
  `COOKIE_DOMAIN=.algoacademy.pl`, cookieCache 5 min, Drizzle adapter)
- better-auth docs (shipped in `node_modules/better-auth`): `trustedOrigins`, `nextCookies`
  plugin behavior, `signOut({ asResponse: true })` return shape.
