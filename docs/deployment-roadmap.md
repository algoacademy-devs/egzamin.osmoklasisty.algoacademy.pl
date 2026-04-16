# Deployment Roadmap

## Current state

The app runs locally (`npm run dev`). No deployment, no domain, no CI/CD pipeline to production.

## Phase 1: Minimal viable deployment

**Goal:** Get the app live on a public URL with API keys working.

| Step | Tool | Notes |
|------|------|-------|
| Deploy frontend | Vercel | Free tier, auto-deploy from `main`, zero config for Next.js |
| Set env vars | Vercel dashboard | `GEMINI_API_KEY`, `OPENAI_API_KEY` |
| Custom domain | Vercel | Connect custom domain (optional — Vercel gives `*.vercel.app`) |
| Data sync | Build-time | `prebuild` script already copies JSON; works on Vercel |

**Estimated cost:** $0 (Vercel free tier) + API costs (~$0.002-0.01 per grading request with
Gemini Flash).

**Blockers:** None. Can deploy today.

## Phase 2: Auth + database

**Goal:** Multi-user support with persistent data.

| Step | Tool | Notes |
|------|------|-------|
| Auth provider | NextAuth.js + Google OAuth | Minimal config, free |
| Database | Supabase (PostgreSQL) or Neon | Free tier, managed |
| Migrate attempts | localStorage → database | Keep localStorage as offline fallback |
| User model | `users` table with Google ID | Minimal: id, email, name, created_at |
| Attempt model | `attempts` table | task_id, user_id, score, timestamp, result JSON |

**Estimated cost:** $0 (Supabase/Neon free tier).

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

- **Vercel** is the right choice for Next.js — zero-config, free tier, edge network, automatic
  preview deployments on PRs.
- **Supabase** over raw PostgreSQL because it includes auth, realtime, and storage out of the box.
  Neon is a lighter alternative if we only need the database.
- **No Docker/Kubernetes** — unnecessary complexity for this scale. Vercel handles scaling.
- **No separate backend** — Next.js API routes handle everything. Separate backend only if
  grading needs become compute-intensive (unlikely with external LLM providers).
- **Monitoring:** Vercel Analytics (free) + Sentry for error tracking (free tier).
