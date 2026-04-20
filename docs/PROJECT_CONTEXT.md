# Project Context — Matura Trainer (algoacademy.pl)

> **Purpose of this doc:** business + killer-feature brief for pitch, onboarding, and
> paste-into-a-new-LLM briefings. Intentionally different audience from the root
> [`../CLAUDE.md`](../CLAUDE.md), which is the agent-facing technical contract. If you need
> *what to build and how*, read `CLAUDE.md`. If you need *what the product is and why it
> matters*, read this.

## What is this?

An adaptive AI-powered practice platform for Polish high school students preparing for the
**matura matematyka** (math matriculation exam) — Poland's equivalent of the A-Level or SAT.
The exam is taken in May each year, with approximately **350,000 candidates per year**.

Two levels:
- **PP** (Podstawowy — Foundation): mandatory for all students.
- **PR** (Rozszerzony — Extended): optional, taken by students aiming for university STEM programs.

---

## The core problem

Students preparing for matura have:

- **10 years of official past exams** (2015–2025) with hundreds of tasks available as PDFs.
- **Official grading rubrics** (*zasady oceniania*) that specify exact point breakdowns, partial
  credit conditions, common errors, and alternative solution paths — published by CKE every year.
- **No feedback loop.** They can solve tasks on paper but get no grading unless they have a tutor.

A private tutor costs **~80–150 PLN/hour** in Poland. Most students can't afford one in exam
crunch time. ABCD-drill apps exist but they don't help with the open-ended tasks that decide
whether a student hits 85% vs 92% — i.e. whether they get into their target university.

---

## The killer insight

The official CKE **zasady oceniania** PDFs contain per-task rubrics like:

> *"1 pkt — za wyznaczenie pochodnej f'(x) = 3x² − 6x; 1 pkt — za znalezienie miejsc zerowych
> pochodnej; Jeśli uczeń przyjął trójkąt równoboczny → 0 pkt za całe zadanie."*

These rubrics are **machine-readable, task-specific, and encode exactly what a human grader
would check**. This is a ready-made system prompt for multimodal LLMs.

**The workflow (shipped, Phase 2):**

```
student handwritten solution (photo)
  → multimodal LLM (Gemini / OpenAI — migrating to OpenRouter pre-launch)
  → graded against official CKE rubric as system prompt
  → structured feedback: points awarded, per-criterion breakdown, errors, strengths
```

This replaces the expensive feedback loop of a human tutor for routine practice. No other
platform uses the CKE rubrics verbatim as grading prompts — everyone else either hand-writes
their own criteria (slower, less accurate) or only grades closed-form answers.

---

## Why it helps a stressed-out final-year student

The product has **two killer features, co-equal**: AI grading (acquisition) and progress
tracking (retention). Grading gets students in the door; tracking keeps them coming back
daily for 4–6 weeks of crunch. Neither works without the other.

### 1. AI grading with official CKE rubrics (acquisition)

1. **Feedback in 30 seconds, at 3am, without a tutor.** Classic korepetycje: 120 PLN/h,
   afternoons only, wait a week for a slot. Here: write, photograph, graded before your tea
   steeps.
2. **The grade is the *same* as the real matura.** Other apps give final answers (4/5, no
   explanation) or generic ChatGPT-style waffle. Here every awarded/withheld point is
   justified by a direct quote from the CKE rubric.
3. **Tags hidden before solving.** The student can't "game the topic" from metadata — same
   conditions as the real exam.
4. **Mobile-first.** Students use phones, photograph paper — no scanning.

### 2. Progress tracking that students actually use (retention)

Every student asks the same question every night of exam crunch: *"What should I practice
tomorrow?"* Progress tracking answers that question concretely, on the home page, without
menu-digging.

5. **Attempt history at a glance.** Every task the student has tried shows a score badge
   (green/yellow/red). Opening the task reveals every prior attempt with the AI's original
   feedback — so "I already tried this and missed the partial-credit step" becomes obvious
   instead of forgotten.
6. **Per-tag progress summary on the home page.** Across the 25 sub-tags, the app surfaces
   *which 3–5 topics are weakest* by average score. No analytics dashboard ceremony — just
   "you're losing points on trygonometria and geometria_analityczna."
7. **Worst-score-first sort + not-attempted filter.** Two direct paths to "what should I
   redo?" and "what haven't I touched yet?" — the two queries that matter in the final
   weeks.
8. **Elo-based next-task suggestion.** The app proposes one task *slightly above* current
   level — zone of proximal development, calibrated by `cke_percent` from real CKE
   populations. Skips the decision fatigue of choosing from 541 tasks.
9. **The habit loop.** Open app → see weak tags on the home page → one tap to the adaptive
   suggestion → solve → grade → score badge updates → repeat. This is the routine that
   takes a passive "study plan" and turns it into daily practice.

Post-launch, progress data moves from localStorage to Postgres (JSONB) so students see the
same progress across devices and can't lose 6 weeks of work by clearing cookies.

---

## What's been built

### Data pipeline (Python — `matura-scraper/`) — **DONE**

Processes official CKE PDFs into structured JSON. 22 sources (PP + PR, 2015–2025), 541 tasks.
Each task carries full verbatim `grading_rubric`, 25-sub-tag deterministic taxonomy, CKE
requirement codes, official solve-rate-derived `difficulty_rating` (logit transform).

### Web app (Next.js — `matura-app/`) — **DONE (pre-launch hardening in progress)**

- **Phase 1A — Task browser:** filter/sort/search 541 tasks, detail pages with PDF links.
- **Phase 2 — AI grading flow:** photo upload → Gemini (preferred) / OpenAI (fallback)
  dual-provider call → structured result. Grading eval harness shipped
  (`npm run eval:grading`).
- **Progress tracking (co-equal killer feature):** localStorage attempt persistence,
  per-tag progress summary on the home page, score badges on tasks, worst-score-first sort,
  not-attempted filter, Elo-based adaptive next-task suggestion, per-task attempt history
  with prior AI feedback. Retention engine — turns the product from a grading endpoint into
  a daily study companion.

### Still open on the pre-launch critical path

- **Self-hosted deploy on Dokploy (Docker, not Vercel).** See ADR 0003.
- **OpenRouter migration** — collapse direct Gemini + OpenAI SDKs behind one OpenAI-compatible
  client.
- **Landing page** with free-try CTA.
- **Geometry figure crops** into the multimodal grading call (49 HIGH-risk tasks currently
  graded blind without the figure — biggest remaining grading-quality gap). See
  `matura-scraper/docs/DATA_AUDIT_2026-04-20.md` §7.
- **Cost-efficiency eval pass** to lock in cheapest-good-enough model.
- **E2E verification** with real API keys on a varied fixture set.

---

## Market window & timing

**May 2026 matura exam season = the market window.** Students panic-study in the final 2–4
weeks. The product has to be live, phone-usable, and grading reliably **before late April
2026** or we miss this cohort entirely. Every delay past then is a year's worth of students
who took the exam without us.

Timing also matters on the supply side: Gemini 2.x production-grade multimodal only landed
~2025; the CKE F2023 curriculum reform just finished its third cycle (three PP+PR years of
new-format data in the corpus). Building this product 18 months ago wasn't possible.

---

## Staged monetization

Revenue is staged to avoid premature pricing experiments and to let word-of-mouth carry the
first cohort.

| Stage | Trigger | Plan |
|---|---|---|
| **Stage 0 — Free, uncapped** | Now → first ~100 active students | Product is fully free: browsing, AI grading, history. Goal is usage, retention signal, eval-set feedback from real students, WOM. No paywall, no login friction beyond magic-link auth once it lands. |
| **Stage 1 — Free tier + paid AI grading** | ~100 active students / signs of demand (repeat use, referrals) | Introduce Stripe + paywall on `/api/grade`. **Free:** browse all 541 tasks, view rubrics, ABCD instant-grading. **Paid:** AI grading of open-ended tasks. Target price: **~19 PLN/month** during exam season, or **~29–49 PLN one-time** exam-access pack. |
| **Stage 2 — Teacher tier** | First 3–5 tutors organically using it | Teacher dashboard: assign tasks, monitor student progress, review grades. **~49 PLN/month per teacher**, each tutor brings 10–30 students → high LTV without outbound sales. |
| **Stage 3 — Post-matematyka expansion** | After matematyka is profitable, not before | Other matura subjects (physics, chemistry). Scope reset — new data, new taxonomy, new rubrics. Not touched until Stage 1 clears break-even. See ADR 0001. |

**Unit economics are forgiving.** Per-grading cost ≈ $0.002–0.01 on Gemini Flash. The first
~1000 students fit in API budget covered by a few paying users. Infrastructure is one Docker
container on Dokploy. Break-even lands on the first paying cohort, not on a funding round.

---

## Market advantages over what exists

| Dimension | 1:1 tutor (~2000 PLN/mo) | Online courses | **Matura Trainer** |
|---|---|---|---|
| **Cost** | 120 PLN/h × ~16h/mo | 300–1500 PLN per course | ~19 PLN/mo target |
| **Grading source** | Teacher interpretation | Generic answer keys | **Verbatim CKE rubrics** |
| **Open-ended task feedback** | Yes, but 1×/week | Rare, mostly ABCD | **On-demand, 24/7, structured** |
| **Adaptivity** | Teacher remembers | Static path | Elo + per-tag, real signal |
| **Task coverage** | What the teacher brings | Selected examples | **All 541 official 2015–2025 tasks** |
| **Difficulty calibration** | "I think it's hard" | Hand-assigned | **Logit from real CKE populations** |
| **PP vs PR** | Tutor must know the split | Often mixed | Explicitly separated, not compared |
| **Transparency** | Zero | Zero | `tag_refs`, `cke_requirement_code`, `source_formula` |

---

## Top insights (why the product is actually defensible)

See [`business-context.md`](business-context.md) §Top insighty for the full 15-item version.
Headline subset:

1. **CKE rubric verbatim = an official grader in the prompt.** No one else gives students
   feedback identical to the real matura. Take this away and the product is a quiz.
2. **Data moat compounds every year.** Each new CKE session extends the corpus for free.
   Competitors would need to replicate 11 years backwards across 4 PDF layouts and 2 exam
   formulas (F2015/F2023).
3. **Zero-marginal-cost architecture.** Next.js + localStorage + pay-per-grading API. 1 user
   ≈ 1000 users on infra cost. Break-even on the first paying customer.
4. **Difficulty calibrated on real populations.** Logit from `cke_percent` — not "easy/medium/hard"
   pulled from thin air. No other PL platform has processed this data.
5. **Timing window 2026–2028.** Gemini 2.x production multimodal (from 2025), F2023 reform
   done, ~350k students/year. Window closes when competitors catch up on the data pipeline.
6. **B2B-ready from day 1.** Teacher dashboard + student assignment → tutors sell it for us.

---

## Non-goals (deliberately)

- Not a general tutoring platform (matura-specific only until Stage 3).
- Not a social network (no student-to-student interaction).
- Not a video course (practice tool only).
- No gamification beyond score badges and progress indicators.
- No content creation — CKE provides all tasks and rubrics.
- No pre-2015 tasks (pipeline needs CKE statistical reports with per-task codes, not
  available in compatible format before 2015).
- No probne matury (school mock exams), only official CKE main-session exams.

---

## One-liner (pitch)

> *"The real CKE examiner can't fit 350,000 students in their calendar. But their rubric can."*

---

## Canonical sources (current state)

This doc is the business/killer-feature brief. For current technical state, always defer to:

- [`../CLAUDE.md`](../CLAUDE.md) — agent-facing project contract, timeline, priorities.
- [`product-vision.md`](product-vision.md) — target audience, revenue roadmap, key product decisions.
- [`business-context.md`](business-context.md) — Polish deep-dive: killer feature, student pain,
  market advantages table, full top-15 insights, Plan wdrożenia.
- [`deployment-roadmap.md`](deployment-roadmap.md) — Dokploy + OpenRouter infra plan.
- [`adr/`](adr/) — architectural decision records (ADR 0003 Dokploy+OpenRouter, ADR 0004
  product-not-solo-prep).
- [`../matura-scraper/docs/IMPLEMENTATION_STATUS.md`](../matura-scraper/docs/IMPLEMENTATION_STATUS.md)
  — scraper current state.
