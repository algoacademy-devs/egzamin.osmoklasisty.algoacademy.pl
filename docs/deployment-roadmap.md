# Deployment Roadmap

## Current state

The app runs locally (`npm run dev`). No deployment, no domain, no CI/CD pipeline to production.

## Target infra (decided 2026-04-21)

- **Hosting:** self-hosted **Dokploy** (Docker-based PaaS), not Vercel. The app ships as a
  Dockerfile and deploys onto a Dokploy instance. This replaces the earlier Vercel-first plan.
- **LLM provider:** **OpenRouter** (unified OpenAI-compatible endpoint at
  `https://openrouter.ai/api/v1`), not direct Gemini/OpenAI SDKs. Current `src/lib/grading.ts`
  dual-provider code is transitional — migration planned but not scheduled yet.
- **Persistence:** still localStorage in the browser for attempts. Identity is now delegated to
  algoacademy.pl (SSO) — see below. Per-account attempt storage is deferred to Phase 3.
- **Auth:** **SSO via algoacademy.pl better-auth** (decided 2026-04-24, see
  [`docs/adr/0006-sso-via-algoacademy-better-auth.md`](adr/0006-sso-via-algoacademy-better-auth.md)).
  Replaces the earlier "NextAuth.js + Google OAuth in matura-app" plan. Session cookie on
  `.algoacademy.pl` is reused; matura-app validates it over HTTP on every request.
- **Payments:** still Stripe (unchanged).

## Phase 1: Minimal viable deployment (Dokploy)

**Goal:** Get the app live on a public URL, containerised, with API keys working.

| Step | Tool | Notes |
|------|------|-------|
| Dockerize the app | Next.js standalone output | `output: "standalone"` in `next.config.ts`, multi-stage Dockerfile (deps → build → runtime) |
| Data sync at build | existing `prebuild` script | `npm run sync-data` copies scraper JSON into the image before `next build` |
| Deploy | Dokploy | Connect GitHub repo, point at the Dockerfile, auto-deploy from `main` |
| Set env vars | Dokploy dashboard | Current: `GEMINI_API_KEY`, `OPENAI_API_KEY`. After migration: `OPENROUTER_API_KEY` (+ optional `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`) |
| Custom domain | Dokploy + DNS | Point `matura.algoacademy.pl` at the Dokploy instance |
| TLS | Traefik (built into Dokploy) | Automatic Let's Encrypt |

**Estimated cost:** hosting flat (existing Dokploy server) + API costs. After OpenRouter
migration, per-grading cost depends on the model picked by the cost-efficiency eval pass
(likely `google/gemini-2.5-flash` ~$0.002–0.01 / request at comparable accuracy).

**Blockers:** Dockerfile doesn't exist yet. Dokploy target server readiness unknown.

## Phase 1b: OpenRouter migration

**Goal:** Collapse the Gemini + OpenAI dual-provider path in `src/lib/grading.ts` behind a
single OpenAI-compatible client pointed at OpenRouter.

| Step | Notes |
|------|-------|
| Add client | Reuse the `openai` SDK with `baseURL: "https://openrouter.ai/api/v1"` and `apiKey: process.env.OPENROUTER_API_KEY` |
| Pick default model | Determined by the cost-efficiency eval pass (`npm run eval:grading`) — candidates: `google/gemini-2.5-flash`, `google/gemini-2.5-pro`, `openai/gpt-5-mini`, `anthropic/claude-haiku-4-5` |
| Preserve structured output | OpenRouter supports OpenAI-style `response_format: { type: "json_schema", ... }` for the models that do; fall back to prompt-level JSON instructions for those that don't |
| Multimodal | Required for geometry figure crops — confirm chosen model supports image input |
| Delete dual-provider code | Remove the Gemini 2-step extract-then-grade flow once OpenRouter grade responses look at-parity on the eval set |

**Can be done in parallel with Phase 1.** Not a blocker for initial deploy (the dual-provider
code works today), but reduces infra surface before scaling.

## Phase 2: Auth (SSO via algoacademy.pl)

**Goal:** Replace the hardcoded-users stub with real identity. No own database yet.

Delegates identity to algoacademy.pl's production better-auth via a shared session cookie
on `.algoacademy.pl`. See [`docs/adr/0006-sso-via-algoacademy-better-auth.md`](adr/0006-sso-via-algoacademy-better-auth.md)
for the full rationale and consequences.

| Step | Notes |
|------|-------|
| Session validation | Middleware + `getUser()` forward the incoming `Cookie` header to `GET https://www.algoacademy.pl/api/auth/matura-check` |
| Login UI | Hosted on algoacademy.pl; middleware bounces anonymous visitors to `/auth/login?redirectTo=<matura>` |
| Logout | `<a href>` to algoacademy.pl's `/auth/logout?redirectTo=https://matura.algoacademy.pl/` |
| Env | New `AUTH_URL`, `MATURA_ORIGIN`, optional `DEV_MOCK_USER_EMAIL`. See `matura-app/.env.local.example`. |
| Dev port | Dev server moves to `3001` so both apps can run side-by-side locally |
| Access control | None beyond "is logged in" — `matura:access` permission is a future hook, not shipped here |

## Phase 3: Per-account attempt storage

**Goal:** Attempts persist across devices and feed the teacher dashboard (Phase 4).

Follows Phase 2 SSO — matura-app needs its own storage for attempts, but user identity is
still owned by algoacademy.pl.

| Step | Tool | Notes |
|------|------|-------|
| Database | **Postgres** — self-hosted on Dokploy OR managed (Neon / Supabase). Decision deferred. | Any Postgres works; providers aren't locked in. Tasks stay as JSON files (scraper-synced at build time) — DB is only for attempt data. |
| Migrate attempts | localStorage → Postgres `attempts.result` JSONB column | Keep localStorage as offline fallback. `result` stays as JSON-shaped payload (JSONB), not flattened into columns — grading response schema evolves per provider/model, flattening would cause migration churn. |
| Attempt model | `attempts` table | `id`, `algoacademy_user_id` (string, from SSO payload), `task_id`, `points_awarded`, `max_points`, `created_at`, `result` (JSONB). Index on `(algoacademy_user_id, task_id)` + `(algoacademy_user_id, created_at)`. |

## Phase 4: Teacher dashboard

**Goal:** Tutors can monitor student progress.

| Step | Notes |
|------|-------|
| Role model | `role` field on user: `student` or `teacher` |
| Teacher-student linking | Invite code or email-based |
| Dashboard page | `/teacher` — per-student progress, weakest topics, assignment |
| Assignment model | Teacher assigns specific tasks or tags to a student |

## Phase 5: Payments

**Goal:** Revenue from student/teacher subscriptions.

| Step | Tool | Notes |
|------|------|-------|
| Payment provider | Stripe | Checkout Sessions for one-time, Customer Portal for subs |
| Pricing tiers | Free (browse) / Paid (grading) / Teacher (dashboard) |
| Access control | Middleware checks subscription status before `/api/grade` |
| Webhook | Stripe webhook → update user subscription status |

## Infrastructure decisions

- **Dokploy over Vercel** — owning the host beats Vercel's bandwidth + seat pricing once the
  product has users, and keeps us free of platform-specific features. Cost of Docker complexity
  is accepted in exchange.
- **OpenRouter over direct SDKs** — one API key, one billing surface, model-swap without code
  changes. Matters the moment the cost-efficiency eval tells us a different model is cheaper
  at the same accuracy.
- **Postgres, provider deferred** — any Postgres (Neon / Supabase / self-hosted on Dokploy) works. Decision deferred until auth lands. Tasks stay as JSON files; only user/attempt data lives in the DB.
- **JSONB for grading results, not flat columns** — the grading response shape evolves per provider/model; JSONB preserves it without a migration every time the prompt changes. Index only the handful of fields we filter/sort on (`user_id`, `task_id`, `points_awarded`, `created_at`).
- **No Kubernetes** — Dokploy handles single-host Docker orchestration; K8s would be overkill.
- **No separate backend** — Next.js API routes handle everything. Only revisit if grading
  becomes compute-intensive (unlikely with external LLM providers).
- **Monitoring:** Sentry (free tier) for errors. Dokploy provides container logs + metrics;
  swap in Grafana/Prometheus or Axiom if deeper observability is needed.
