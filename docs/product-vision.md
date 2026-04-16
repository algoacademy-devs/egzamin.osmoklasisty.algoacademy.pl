# Product Vision — Matura Trainer

## Core idea

Last-4-weeks-before-exam trainer for desperate matura matematyka students who want the highest
possible score with limited time. Structured, AI-graded practice with official CKE rubrics.

## Current state (2026-04-16)

Single-user app. 541 tasks, AI grading via Gemini/OpenAI, adaptive task selection based on Elo,
progress tracking. No auth, no database, no deployment.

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

### Pre-exam (must ship before May 2026)

- [x] Task browser with filtering/sorting
- [x] AI grading (Gemini preferred, OpenAI fallback)
- [x] Attempt history with scores
- [x] Per-tag progress and weakest-topic detection
- [x] Adaptive next-task suggestions (Elo-based)
- [ ] Deploy to production (see deployment-roadmap.md)
- [ ] E2E verification with real API keys

### Post-exam product work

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
