# Deployment Roadmap

## Current state

The app runs locally (`npm run dev`). No deployment, no domain, no CI/CD pipeline to production.

## Target infra (decided 2026-04-21)

- **Hosting:** self-hosted **Dokploy** (Docker-based PaaS), not Vercel. The app ships as a
  Dockerfile and deploys onto a Dokploy instance. This replaces the earlier Vercel-first plan.
- **LLM provider:** **OpenRouter** (unified OpenAI-compatible endpoint at
  `https://openrouter.ai/api/v1`), not direct Gemini/OpenAI SDKs. Current `src/lib/grading.ts`
  dual-provider code is transitional — migration planned but not scheduled yet.
- **Persistence:** still localStorage in the browser until auth lands. When it does, Postgres
  (Supabase or Neon) or a Postgres container co-hosted on Dokploy — decision deferred.
- **Auth:** still NextAuth.js + Google OAuth (unchanged).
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

## Phase 2: Auth + database

**Goal:** Multi-user support with persistent data.

| Step | Tool | Notes |
|------|------|-------|
| Auth provider | NextAuth.js + Google OAuth | Minimal config |
| Database | **Postgres** — self-hosted on Dokploy OR managed (Neon / Supabase). Decision deferred. | Any Postgres works; providers aren't locked in. Tasks stay as JSON files (scraper-synced at build time) — DB is only for user/attempt data. |
| Migrate attempts | localStorage → Postgres `attempts.result` JSONB column | Keep localStorage as offline fallback. `result` stays as JSON-shaped payload (JSONB), not flattened into columns — grading response schema evolves per provider/model, flattening would cause migration churn. |
| User model | `users` table with Google/magic-link ID | Minimal: `id`, `email`, `name`, `created_at`. |
| Attempt model | `attempts` table | `id`, `user_id`, `task_id`, `points_awarded`, `max_points`, `created_at`, `result` (JSONB). Index on `(user_id, task_id)` + `(user_id, created_at)`. |

## Phase 3: Teacher dashboard

**Goal:** Tutors can monitor student progress.

| Step | Notes |
|------|-------|
| Role model | `role` field on user: `student` or `teacher` |
| Teacher-student linking | Invite code or email-based |
| Dashboard page | `/teacher` — per-student progress, weakest topics, assignment |
| Assignment model | Teacher assigns specific tasks or tags to a student |

## Phase 4: Payments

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
