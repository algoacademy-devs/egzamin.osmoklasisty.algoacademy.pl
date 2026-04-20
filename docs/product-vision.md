# Product Vision — Matura Trainer

## Core idea

Last-4-weeks-before-exam trainer for desperate matura matematyka students who want the highest
possible score with limited time. Two co-equal killer features:

1. **AI grading with official CKE rubrics** (acquisition) — feedback identical to the real
   matura, 30 seconds per solution, without a tutor.
2. **Progress tracking that students actually use** (retention) — per-tag weaknesses, attempt
   history, score badges, adaptive next-task suggestion, all surfaced on the home page so the
   nightly question *"what should I practice tomorrow?"* has a direct answer.

Neither feature works without the other: grading is what makes them try it; tracking is what
makes them come back every day of exam crunch.

## Current state (2026-04-21)

**Product built for matura students** — not a solo prep tool. Currently runs locally
(localhost, localStorage, no auth) because the user-facing launch hasn't happened yet;
"single-user" describes today's infra, not the target audience. 541 tasks, AI grading via
Gemini/OpenAI (with eval harness + S0/S1 extractor fixes from the 2026-04-20 data audit),
adaptive task selection based on Elo, per-tag progress tracking.

**Not yet shipped (on the pre-launch critical path):** Vercel deploy, landing page, geometry
figure crops into multimodal grading, cost-efficiency eval pass, E2E verification with real
API keys. See root [CLAUDE.md](../CLAUDE.md) "Timeline & priorities" for the full punch list.

## Target audience

1. **Primary:** Students preparing for matura matematyka (PP or PR), especially in the final
   weeks before the exam. Time-pressured, need structured practice, can't afford a tutor.
2. **Secondary:** Korepetycje teachers (tutors) who want to track student progress and assign
   targeted practice.

## Revenue model (future)

Options to explore:
- One-time purchase for exam access (~29-49 PLN)
- Monthly subscription during exam season (~19 PLN/mo)
- Freemium: browse tasks free, pay for AI grading
- Teacher tier: dashboard + student management

## Feature roadmap

### Pre-launch (must ship before the May 2026 market window — students panic-study from late April)

- [x] Task browser with filtering/sorting
- [x] AI grading (Gemini preferred, OpenAI fallback)
- [x] Attempt history with scores
- [x] Per-tag progress and weakest-topic detection
- [x] Adaptive next-task suggestions (Elo-based)
- [x] S0/S1 data-audit extractor fixes (commit `a44578c`)
- [x] Grading eval harness (`npm run eval:grading`)
- [ ] Self-hosted deploy on Dokploy (Docker, not Vercel) — see deployment-roadmap.md Phase 1
- [ ] OpenRouter migration for LLM calls (deployment-roadmap.md Phase 1b)
- [ ] Landing page with free-try CTA (copy drafted in commit `8beb85c`)
- [ ] Geometry figure crops into multimodal grading call (Phase 1B — 49 HIGH-risk tasks)
- [ ] Cost-efficiency eval pass across OpenRouter-routed candidates
- [ ] E2E verification with real API keys on a varied fixture set
- [ ] Day-0 operational essentials (monitoring, contact channel, kill switch + rate limit,
      staging, changelog) — see [launch-readiness.md](launch-readiness.md)

### Post-launch product work (during / after market window)

- [ ] **Google OAuth** — student and teacher login
- [ ] **Database migration** — PostgreSQL on Supabase/Neon for multi-user state
- [ ] **Teacher dashboard** — see student progress, assign tasks, review grades
- [ ] **PP/PR separation** — filter recommendations by student's exam goal
- [ ] **Grade dispute** — regrade with better model or manual score override
- [ ] **Stripe integration** — one-time or subscription payments
- [ ] **Mobile optimization** — PWA or native wrapper
- [ ] **Multi-subject** — physics, chemistry (out of scope until math is profitable)

## Non-goals

- Not a general tutoring platform (matura-specific only)
- Not a social network (no student-to-student interaction)
- Not a content creation tool (CKE provides all content)
- No gamification beyond score badges and confetti
- No video content (this is a practice tool, not a course)

## Key product decisions

- **Tags hidden before solving** — never show topic/tags to students before they submit. This
  prevents "gaming" the system by identifying the topic from tags instead of solving from the
  task text. (Confirmed user preference.)
- **PP/PR not directly comparable** — difficulty ratings use different test-taking populations.
  Future: filter recommendations by student's declared exam goal.
- **No database until multi-user** — localStorage is sufficient for single-user MVP. Migration
  to PostgreSQL happens when auth lands.
- **Polish language throughout** — all user-facing text in Polish. Code/comments in English.
- **Mobile-first** — students use phones. Camera capture for solution photos.
