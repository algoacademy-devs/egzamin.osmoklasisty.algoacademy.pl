# Dev mode — auth bypass via hardcoded envs

**Status:** current ([HUMAN] 2026-04-24). Documentation of the already-shipped
dev-mode affordance in `matura-app`. Not a feature request — this describes
what the code does **today**.

> **Why this file exists:** the auth rule in root `CLAUDE.md` is strict —
> "never add in-app login, never create `users` rows for anonymous
> visitors, HMAC-verify before any DB write." That rule is for **production**.
> In local dev the primary app at `algoacademy.pl` usually isn't running, so
> there is no cookie to verify. Without an escape hatch, local dev on
> `matura-app` would be impossible. This file documents the escape hatch, its
> guardrails, and what it does NOT cover.

---

## Rule (read this first, everything else is elaboration)

- **In production** (`NODE_ENV === "production"`), auth always goes through
  the SSO cookie from `algoacademy.pl`. The dev-mode envs are completely
  ignored — even if set. This is a hard guard, not a convention.
- **In dev** (`NODE_ENV !== "production"`), if `DEV_MOCK_USER_EMAIL` is set
  in `matura-app/.env.local`, the app pretends that a fixed mock user is
  logged in. No cookie check, no HTTP round-trip to `algoacademy.pl`, no
  redirect to the login page.
- **In dev with `DEV_MOCK_USER_EMAIL` empty or unset**, the app behaves
  exactly like prod — it will try to call `algoacademy.pl/api/auth/matura-check`
  and redirect unauthenticated requests to the login page. Use this to test
  the real SSO flow locally (requires algoacademy.pl running on `AUTH_URL`).

Agents: **do not** propose extending this mechanism to production, do not
propose removing the `NODE_ENV !== "production"` guard, do not propose
replacing SSO with env-based auth as a "simpler" approach. The SSO model is
locked by [ADR 0006](adr/0006-sso-via-algoacademy-better-auth.md) and is
`[HUMAN]` ground truth.

---

## How it works (code pointers)

Two files implement the bypass, both with the same guard:

- `matura-app/src/lib/auth/get-user.ts` — server-side `getUser()` helper
  called by RSCs, route handlers, server actions. When the guard trips it
  returns a synthetic `MaturaUser` with a fixed UUID and the mock email as
  the display identity.
- `matura-app/src/middleware.ts` — Next.js middleware that gates every
  request. When the guard trips it skips the HTTP cookie check entirely
  and treats the request as logged-in (so private routes render instead
  of redirecting to `/auth/login`).

Both files re-check the guard independently — defense-in-depth. If one
file is mutated and loses the guard, the other still blocks the bypass
from reaching prod. Do not collapse them into a single shared helper
"for DRYness" — the duplication is the safety.

**The synthetic user always has the same shape:**

```ts
{
  id: "00000000-0000-0000-0000-000000000001",  // fixed UUID
  email: DEV_MOCK_USER_EMAIL,                   // whatever you set
  name: <local-part of email before "@">,
  role: "Student",
  imageUrl: null,
}
```

The UUID is fixed on purpose: `users.id` in Postgres is a `UUID` column, so
a string like `"dev-mock"` would fail the insert. A stable UUID means every
dev session maps to the same `users` row — so `attempts`, `subscriptions`,
`events` are consistent across restarts and can be inspected like any other
user's data.

---

## Env vars (dev)

Add to `matura-app/.env.local` (never commit — gitignored):

| Var                     | Required?          | Example                                | Purpose                                                                      |
| ----------------------- | ------------------ | -------------------------------------- | ---------------------------------------------------------------------------- |
| `DEV_MOCK_USER_EMAIL`   | dev-only, optional | `dev@algoacademy.pl`                   | Activates the bypass. Leave blank to test the real SSO flow.                 |
| `AUTH_URL`              | always             | `http://localhost:3000`                | Base URL of the primary app. Defaults to `https://www.algoacademy.pl`.       |
| `MATURA_ORIGIN`         | always             | `http://localhost:3001`                | Absolute origin of matura-app itself (for `redirectTo` on login/logout).     |
| `DATABASE_URL`          | always             | `postgresql://user:pass@host:port/db`  | Postgres. Even the mock user writes here — `users.id` = the fixed UUID.      |
| `GEMINI_API_KEY`        | grading work       | —                                      | AI grading — Gemini preferred.                                               |
| `OPENAI_API_KEY`        | grading work       | —                                      | AI grading — OpenAI fallback.                                                |
| `DISCORD_WEBHOOK_URL`   | feedback work      | —                                      | Feedback + dispute buttons post here. Without it both endpoints 503.         |
| `STRIPE_SECRET_KEY`     | payments work      | —                                      | `/api/payment` is 503 without it.                                            |
| `STRIPE_WEBHOOK_SECRET` | payments work      | —                                      | Signature check on `/api/payment/webhook`.                                   |
| `NEXT_PUBLIC_APP_URL`   | payments work      | `http://localhost:3001`                | Used by `/api/payment` to build Stripe redirect URLs.                        |

Full example template: [`matura-app/.env.local.example`](../matura-app/.env.local.example).

### Recommended dev setup (mock auth on)

```bash
# matura-app/.env.local
DEV_MOCK_USER_EMAIL=dev@algoacademy.pl
AUTH_URL=http://localhost:3000            # or keep prod value; unused when mock active
MATURA_ORIGIN=http://localhost:3001
DATABASE_URL=postgresql://user:pass@db.algoacademy.pl:5432/matura
NEXT_PUBLIC_APP_URL=http://localhost:3001
# GEMINI_API_KEY=... (if working on grading)
# OPENAI_API_KEY=... (if working on grading)
# DISCORD_WEBHOOK_URL=... (if working on feedback / dispute buttons)
# STRIPE_SECRET_KEY=... (if working on payments)
```

### Testing real SSO locally (mock auth off)

1. Run algoacademy.pl primary app on `localhost:3000`.
2. Set `AUTH_URL=http://localhost:3000` in `matura-app/.env.local`.
3. Leave `DEV_MOCK_USER_EMAIL` **unset or empty**.
4. `npm run dev` on matura-app (`localhost:3001`).
5. Log in through algoacademy.pl UI — cookie lands on `.localhost` scope and
   is read by matura-app on every request (same as prod).

---

## What the bypass covers

- `getUser()` — server-side identity for RSCs, route handlers, server actions.
- Middleware route gating — no redirect to `/auth/login`.
- `/api/auth/session` — the client-side check endpoint returns the synthetic
  user via `getUser()`, so client components see "logged in" state too.
- `/api/grade` — the grading route uses `getUser()` to check login; mock user
  is accepted.
- Any future route handler that uses `getUser()` inherits the bypass for free.

## What the bypass does NOT cover

- **Stripe / payments.** `STRIPE_SECRET_KEY` must be a real test-mode key.
  The mock user's UUID is fine for `subscriptions.user_id`, but Stripe
  itself is not mocked — webhooks need a real Stripe dev setup (`stripe
  listen` forwarding to `http://localhost:3001/api/payment/webhook`).
- **Discord webhook.** `DISCORD_WEBHOOK_URL` must be a real URL. The app
  does not mock Discord — without a valid URL the feedback and dispute
  buttons will 503 even in dev.
- **AI grading providers.** `GEMINI_API_KEY` / `OPENAI_API_KEY` must be
  real. No stub provider for grading — if you need to work on the grading
  UI without burning API budget, use the eval harness golden fixtures
  (`matura-app/evals/grading/runs/`) or stub the fetch call at the provider
  adapter layer for your own local branch.
- **Postgres.** Not mocked. Either point `DATABASE_URL` at local Docker
  Postgres or at the shared Dokploy dev DB. `drizzle-kit push` / migrations
  run against whichever DB you point at — be careful.
- **OAuth / password / magic-link flows.** There are none in this app,
  and the mock is NOT a stepping stone toward adding them. Login UI lives
  on `algoacademy.pl`; see [ADR 0006](adr/0006-sso-via-algoacademy-better-auth.md).

---

## Guardrails (why this is safe)

1. **`NODE_ENV !== "production"` gate** — set by Next.js build. `npm run
   build` + `npm start` both set `NODE_ENV=production`, so even on a dev
   machine the production build behaves like prod. `npm run dev` is the
   only path where the bypass activates.
2. **Explicit opt-in** — `DEV_MOCK_USER_EMAIL` must be set. Default is
   empty. A fresh clone does NOT silently run with mock auth — it
   tries real SSO and fails fast (redirect to login on a missing
   cookie) until you set the env.
3. **Dockerfile / Dokploy** — production container builds with
   `NODE_ENV=production`. Leaking `DEV_MOCK_USER_EMAIL` into the Dokploy
   env is defused by the `NODE_ENV` gate. That said: **don't set it in
   Dokploy**. Belt and suspenders.
4. **Fixed UUID** — the mock user writes to one stable row. If that row
   ever ends up in a prod DB dump, it's obvious (UUID `00000000-...-01`
   + dev email). No risk of silently creating hundreds of orphan "dev"
   user rows.
5. **Duplicated guard** — middleware + `getUser()` each check the guard.
   One mutation can't leak.

---

## Limitations & gotchas

- **Cross-tab login state.** The client-side `/api/auth/session` endpoint
  returns the mock user; but anything that reads the `better-auth` cookie
  directly (there shouldn't be any, but if you add one) will see the
  cookie missing. Don't bypass `getUser()` — always go through it.
- **Testing the redirect flow.** To test `/auth/login` redirects locally,
  you MUST unset `DEV_MOCK_USER_EMAIL`. Otherwise the bypass fires and
  middleware never redirects.
- **Multi-user testing.** The bypass gives you one user. To test
  scenarios involving multiple accounts (e.g. subscription transfer,
  teacher-student interaction in future phases), switch to the real-SSO
  dev setup above and create multiple accounts in `algoacademy.pl`.
- **E2E / Playwright.** The staging Dokploy env does NOT have the
  bypass (prod build). Any E2E suite against staging needs real SSO
  session creation. Plain `localhost` Playwright runs can flip on the
  bypass for speed. See [`docs/tasks/active/2026-04-22-e2e-verification.md`](tasks/active/2026-04-22-e2e-verification.md).
- **Seeded data.** If you run with mock auth on a fresh DB, you will
  need to seed the `users` row yourself or accept the first-write insert
  happens on the first request. Drizzle schema + queries should handle
  the upsert but verify before building on top.

---

## Agent rules (short)

- Dev-mode mock auth exists. Do not "reinvent" it by adding env-based
  login flows, NextAuth, hardcoded tokens, etc.
- When writing auth-touching code (RSCs reading user, route handlers,
  new middleware paths), test locally with the mock *and* with real SSO
  (unset the env). Both must work — the mock proves ergonomic dev; real
  SSO proves prod-parity.
- Do not extend the bypass to production under any circumstance. No
  "staging mock user", no "admin override", no "test tenant". If you
  need a capability like that, write an ADR first and wait for
  `[HUMAN]` approval.
- When editing `get-user.ts` or `middleware.ts`, keep the `NODE_ENV !==
  "production"` guard intact and keep it duplicated across both files.
  Do not DRY it into a shared helper.
- When a new env var is added that agents running fresh clones won't have,
  update [`matura-app/.env.local.example`](../matura-app/.env.local.example)
  in the same commit and cross-link from this guide.

---

## Related docs

- [ADR 0006 — SSO via algoacademy.pl better-auth](adr/0006-sso-via-algoacademy-better-auth.md) — the locked auth model
- [ADR 0007 — Postgres V1 schema (Drizzle)](adr/0007-postgres-v1-schema-drizzle.md) — users table, fixed UUID rationale
- [`matura-app/.env.local.example`](../matura-app/.env.local.example) — template for local envs
- Root [CLAUDE.md § Auth model — HARD RULE](../CLAUDE.md#auth-model--hard-rule-see-adr-0006) — production auth rules
