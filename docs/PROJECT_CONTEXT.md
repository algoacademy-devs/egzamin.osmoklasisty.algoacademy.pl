# Project Context — Matura Trainer (algoacademy.pl)

## What is this?

An adaptive AI-powered practice platform for Polish high school students preparing for the
**matura matematyka** (math matriculation exam) — Poland's equivalent of the A-Level or SAT.
The exam is taken in May each year, with approximately 350,000 students per year.

The system has two levels:
- **PP** (Podstawowy — Foundation): mandatory for all students
- **PR** (Rozszerzony — Extended): optional, taken by students aiming for university STEM programs

---

## The Core Problem

Students preparing for matura have:
- 10 years of official past exams (2015–2025) with hundreds of tasks
- Official grading rubrics (called *zasady oceniania*) that specify exact point breakdowns,
  partial credit conditions, common errors, and alternative solution paths
- **No feedback loop**: they can solve tasks on paper but get no grading unless they have a tutor

A private tutor costs ~80–150 PLN/hour. Most students can't afford one in exam crunch time.

---

## The Killer Insight

The official CKE (Central Examination Board) **zasady oceniania** PDFs contain per-task rubrics like:

> "1 pkt — za wyznaczenie pochodnej f'(x) = 3x² - 6x; 1 pkt — za znalezienie miejsc zerowych pochodnej;
> Jeśli uczeń przyjął trójkąt równoboczny → 0 pkt za całe zadanie"

These rubrics are machine-readable, task-specific, and encode exactly what a human grader would check.
This is a **ready-made system prompt for multimodal LLMs**.

**The workflow:**
```
student handwritten solution (photo)
  → multimodal LLM (Gemini / GPT-4o)
  → graded against official CKE rubric
  → structured feedback: points awarded, per-criterion breakdown, errors, strengths
```

This replaces the expensive feedback loop of a human tutor for routine practice.

---

## What's Been Built

### Data Pipeline (Python — `matura-scraper/`)

A Python pipeline that processes official CKE PDF documents into structured JSON:

- **Sources:** 22 official PDF sets (PP + PR, 2015–2025)
  - *Arkusz* — the actual exam paper (tasks, points)
  - *Zasady oceniania* — grading rubrics
  - *Sprawozdanie* — statistical report with official per-task solve rates
- **Output:** 541 tasks in structured JSON, with:
  - Task text excerpt, type (closed ABCD / true-false / open), max points
  - Official solve rate (`cke_percent`), difficulty rating (logit-transformed)
  - Full grading rubric text (`grading_rubric`) — verbatim from zasady PDFs
  - Normalized topic tags: 4 mega-tags × 25 sub-tags
  - Direct PDF URLs with page numbers for every source document

**Pipeline is complete.** All 541 tasks are processed, tagged, and have grading rubrics.

### Web App (Next.js — `matura-app/`)

A Next.js 15 / TypeScript / Tailwind app consuming the scraper JSON:

**Implemented (as of 2026-04-18):**
- Task browser: filter by topic, level (PP/PR), year, task type; sort by difficulty/year/score
- Task detail pages with PDF links at exact page numbers
- AI grading flow: photo upload → Gemini (primary) / OpenAI (fallback) → structured result
- Dual-provider grading: Gemini uses 2-step (OCR → grade), OpenAI uses single-step structured output
- Attempt history in localStorage: score badges, "worst score first" sort, "not attempted" filter
- Per-tag progress summary: shows weakest topics across 25 sub-tags
- Adaptive next-task suggestions (Elo-based)

**Not yet built:**
- Production deployment (Vercel — no blockers, can deploy today)
- Task page images (PNG renders from PDF pages — nice-to-have)
- Multi-user auth + database (post-exam, for monetization)

---

## Data Model

Each task is a JSON object:

```typescript
interface Task {
  id: string;                  // "matura_pp_2025_01"
  number: string;              // "1", "12.1"
  title: string;               // truncated task text excerpt (≤80 chars)
  task_type: "closed_abcd" | "closed_tf" | "open";
  max_points: number;
  cke_percent: number;         // official CKE solve rate (0–100%)
  difficulty_rating: number;   // logit transform: 1500 - 400*log10(p/(100-p))

  mega_tag: string;            // "Algebra" | "Funkcje_i_Ciągi" | "Geometria" | "Dyskretna"
  sub_tag: string;             // one of 25 normalized sub-tags
  tag_refs: [string, string][]; // all mapped [mega_tag, sub_tag] pairs (tasks can span topics)

  cke_requirement_code: string;  // official CKE curriculum code (e.g., "IV.1", "R6.3")
  cke_requirement: string;       // full CKE requirement description
  source_formula: "F2015" | "F2023"; // which curriculum formula applies

  grading_rubric: string;      // FULL verbatim text from zasady PDF — key for AI grading
  answer_key: string;          // official answer (may be empty for open tasks)
  solution_short: string;      // user-facing answer summary

  arkusz_pdf_page: number;     // 1-indexed page in the exam paper PDF
  pdf_urls: {
    arkusz: string;            // exam paper PDF (CKE official URL)
    zasady: string;            // grading rubric PDF
    sprawozdanie: string;      // statistical report PDF
  };

  source_year: number;         // 2015–2025
  source_level: "PP" | "PR";
}
```

---

## Taxonomy

4 mega-tags anchored in official CKE curriculum structure:

| Mega-tag | Topics covered | Sub-tags |
|---|---|---|
| `Algebra` | Real numbers, algebraic expressions, equations, systems | 7 sub-tags |
| `Funkcje_i_Ciągi` | Functions, sequences, trigonometry, optimization, calculus | 8 sub-tags |
| `Geometria` | Planimetry, analytic geometry, solid geometry | 6 sub-tags |
| `Dyskretna` | Combinatorics, probability, statistics | 4 sub-tags |

Tagging is **fully deterministic**: CKE requirement codes → `(mega_tag, sub_tag)` via static lookup.
No ML involved. 191 unique CKE codes observed across 541 tasks, all mapped.

---

## Difficulty System

- **Source:** Official CKE solve rates from statistical reports (e.g., "62% of students solved this")
- **Transform:** `1500 - 400 × log10(p / (100 − p))`, clamped to `[2, 98]`
  (logit transform centered so 50% solve rate = 1500)
- **Important:** PP and PR difficulty ratings are **not comparable** — different test populations
  (PP is mandatory for all, PR is self-selected strong math students)

---

## Current Status (2026-04-18)

| Layer | Status |
|---|---|
| Data pipeline | ✅ Complete — 541 tasks, 22 sources, all grading rubrics |
| Task browser | ✅ Complete — filter, sort, detail pages, PDF links |
| AI grading | ✅ Complete — Gemini + OpenAI, structured output, attempt history |
| Progress tracking | ✅ Complete — per-tag summary, score badges, adaptive suggestions |
| Production deploy | ⏳ Not done — Vercel, no blockers |
| Task images | ⏳ Not done — PNG render from PDF pages, nice-to-have |
| Multi-user / auth | 🔮 Post-exam — Google OAuth + Supabase |

---

## Tech Stack

| Layer | Tech |
|---|---|
| Data pipeline | Python 3.12, pdfplumber, pydantic, uv, ruff, mypy |
| Web app | Next.js 15 (App Router), TypeScript, Tailwind CSS |
| AI grading | Google Gemini Flash (primary), OpenAI GPT-4o (fallback) |
| Data storage | JSON files (tasks), localStorage (user attempts) |
| Hosting (planned) | Vercel (frontend), Supabase (future DB) |

---

## Product Vision & Roadmap

### Pre-exam (now → May 2026) — DONE except deployment
- Browse all 541 official matura tasks
- AI grading with official CKE rubrics
- Track progress: per-topic scores, attempt history, weak-area detection

### Post-exam product (June 2026+)
1. **Deploy** to production on Vercel
2. **Auth** — Google OAuth via NextAuth.js
3. **Database** — migrate localStorage → PostgreSQL (Supabase)
4. **Teacher dashboard** — tutors monitor student progress, assign tasks
5. **Payments** — freemium (browse free, AI grading paid ~19–29 PLN/month)
6. **Mobile** — Capacitor wrapper for native camera on iOS/Android
7. **Adaptive learning** — Glicko-1 skill ratings per topic, smart next-task selection
8. **Prerequisite DAG** — unlock harder topics when fundamentals are mastered

### Revenue model (planned)
- Freemium: browse tasks free, pay for AI grading
- Monthly subscription during exam season (~19 PLN/month)
- Teacher tier: dashboard + student management (~49 PLN/month)
- Target: ~350,000 matura matematyka candidates per year in Poland

---

## Key Design Decisions

1. **Tags hidden before solving** — students never see topic tags before submitting. Prevents
   gaming the system by identifying topic from metadata instead of solving the actual math.

2. **No database until multi-user** — localStorage is sufficient for single-user MVP. Avoids
   premature infrastructure complexity.

3. **Polish language throughout** — all user-facing text in Polish. Code/comments in English.

4. **Mobile-first** — students use phones. Camera capture is the primary grading input.

5. **Data flows one way** — scraper produces JSON → app reads at build time. No API between them.

6. **Deterministic tagging, no ML** — taxonomy is anchored in official CKE curriculum codes.
   Reproducible, auditable, requires no training data.

7. **Full rubric verbatim** — `grading_rubric` stores the raw zasady text block, not a summary.
   The raw text is the LLM prompt. Preprocessing would risk losing grading criteria.

---

## Non-Goals

- Not a general tutoring platform (matura-specific only, single subject for now)
- Not a social network (no student–student interaction)
- Not a video course (practice tool only — tasks + grading)
- No gamification beyond score badges and progress indicators
- No content creation — CKE provides all tasks and rubrics
- No pre-2015 tasks (pipeline requires CKE statistical reports with per-task codes, not available before 2015 in compatible format)
- No probne matury (practice/mock exams from schools), only official CKE main-session exams
