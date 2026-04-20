# Matura App — Implementation Plan

**Status (2026-04-21):** Phases 0, 1A, 2, 3-lite are **shipped**. Remaining pre-launch work is
deploy + landing + geometry figure crops + cost-efficiency eval — tracked in the root
[CLAUDE.md](../../CLAUDE.md) "Timeline & priorities" section.

## Goal

A web product that lets Polish matura matematyka students browse CKE tasks, solve them on
paper, photograph solutions, and get AI-powered grading using official CKE rubrics.

This plan originally covered the **pre-MVP single-user phase** (localhost, localStorage, no
auth). That phase is done. The remaining phases are split into pre-launch (must ship before
late April 2026 market window) and post-launch (during/after market window — auth, DB,
dashboard, payments).

## Timeline

**Market window:** May 2026 matura exam season. Students panic-study in the final 2–4 weeks,
so the product must be deployed, phone-usable, and grading reliably **before late April**.

**Pre-launch scope (shipped as of 2026-04-21):** Phase 0 + 1A + 2 + 3-lite.
- Browse tasks, solve on paper, get AI grading feedback.
- Attempt history, last-score badges, per-tag progress.
- Filter by "not attempted" / "attempted", sort by worst score.
- Adaptive next-task suggestion (Elo).

**Pre-launch scope (still open):** deploy (Vercel), landing page, geometry figure crops
(Phase 1B — 49 HIGH-risk blind-graded tasks), cost-efficiency eval pass, E2E verification with
real API keys. See root [CLAUDE.md](../../CLAUDE.md).

**Post-launch product work (during/after market window):** Phases 4–8 (Glicko engine, smart
selection, OAuth + Supabase, mobile wrapper, adaptive learning). Do not block deploy on these.

## Architecture

```
~/matura/
├── matura-scraper/              # existing — produces task JSON + image assets
│   ├── data/processed/matura/   # 22 JSON files, 541 tasks
│   └── data/assets/matura/      # task page PNGs (Phase 1B)
│
└── matura-app/                  # Next.js app consuming scraper output
    ├── src/
    │   ├── app/                  # Next.js App Router
    │   │   ├── page.tsx          # task browser: filter, sort, list
    │   │   ├── task/[id]/
    │   │   │   └── page.tsx      # task detail: view task + PDF + start solving
    │   │   └── solve/[id]/
    │   │       └── page.tsx      # grading flow: upload photo → AI result
    │   ├── lib/
    │   │   ├── tasks.ts          # load + query task data from JSON
    │   │   ├── grading.ts        # Gemini/Claude API call (Phase 2)
    │   │   └── types.ts          # TypeScript types matching scraper Task schema
    │   └── components/
    │       ├── TaskCard.tsx       # task list item
    │       ├── TaskFilters.tsx    # filter/sort controls
    │       ├── PdfViewer.tsx      # embed/link to arkusz PDF page
    │       └── GradingResult.tsx  # display AI grading output (Phase 2)
    ├── data/                     # symlink → ../matura-scraper/data/processed/matura/
    ├── public/
    │   └── assets/               # symlink → ../matura-scraper/data/assets/matura/ (Phase 1B)
    └── results/                  # local JSON store for grading results (Phase 2)
```

### Key architectural decisions

- **Data flows one way:** scraper produces JSON → app consumes it at build time.
- **No backend for Phase 1.** Next.js static generation reads JSON files. Zero API routes needed
  for task browsing.
- **Scraper JSON IS the database** for now. No DB until multi-user.
- **Sibling repos** share data via symlinks or a build-time copy script. This keeps the scraper
  self-contained while the app stays lightweight.

## Data Contract

The app consumes `TaskSet` JSON files from `data/processed/matura/{level}_{year}.json`.

Each file has this shape (see scraper `schemas.py` for canonical definitions):

```typescript
interface TaskSet {
  source: string;           // "matura_pp_2025"
  year: number;
  level: "PP" | "PR";
  formula: "F2015" | "F2023";
  total_points: number;
  task_count: number;
  pdf_urls: {
    arkusz: string;
    zasady: string;
    sprawozdanie: string;
  };
  tasks: Task[];
}

interface Task {
  id: string;               // "matura_pp_2025_01"
  number: string;           // "1", "12.1" (dotted allowed)
  title: string;            // extracted task text excerpt
  task_type: "closed_abcd" | "closed_tf" | "open";
  max_points: number;
  cke_percent: number;      // official solve rate 0-100
  difficulty_rating: number; // logit-transformed, higher = harder

  mega_tag: string;         // "Algebra" | "Funkcje_i_Ciągi" | "Geometria" | "Dyskretna"
  sub_tag: string;          // one of 25 normalized tags
  tag_refs: [string, string][]; // all mapped [mega_tag, sub_tag] pairs

  cke_requirement: string;
  cke_requirement_code: string;
  cke_requirement_codes: string[];
  cke_area: string;

  answer_key: string;       // official answer (may be empty for open tasks)
  solution_short: string;
  grading_rubric: string;   // FULL CKE rubric text — key for AI grading

  arkusz_pdf_page: number;  // 1-indexed page in the arkusz PDF
  pdf_urls: {
    arkusz: string;
    zasady: string;
    sprawozdanie: string;
  };
  task_asset: {             // paths for future image assets
    page_image_path: string;
    crop_path: string;
    // ... other metadata
  };

  source_year: number;
  source_level: string;
  source_formula: string;
}
```

## Phases

---

### Phase 0: Dirty Grading Test (no code, 10 minutes)

**Goal:** Validate that multimodal AI + CKE rubric actually produces useful grading.

**Steps:**

1. Open `data/processed/matura/pp_2025.json`.
2. Find an open task worth 3-5 points (tasks 28-35 have the richest rubrics).
3. Copy the `grading_rubric` field.
4. Solve the task on paper. Intentionally make a partial mistake for more interesting grading.
5. Take a photo of the solution.
6. Go to gemini.google.com or claude.ai.
7. Paste this prompt:

```
You are a matura exam grader. Grade this student's handwritten solution using the official
CKE grading rubric below. Award points according to the rubric's criteria. For each scoring
criterion, state whether the student earned the point and why.

Output format:
- Points awarded: X / Y
- Per-criterion breakdown
- Specific errors found
- What the student did well

OFFICIAL CKE GRADING RUBRIC:
[paste grading_rubric here]
```

8. Upload the photo.
9. Evaluate: Does the grading make sense? Are points awarded correctly? Does it catch errors?

**Done when:** You have a subjective judgment on whether AI grading with CKE rubrics works
well enough to build a product around.

**If grading quality is BAD:** The app plan changes — we'd need to investigate rubric
preprocessing, better prompts, or whether the thesis is viable at all. Do NOT skip this step.

---

### Phase 1A: Task Browser (static Next.js app)

**Goal:** Browse, filter, and sort all 541 matura tasks in a web UI.

**Tech:** Next.js 15, App Router, TypeScript, Tailwind CSS.

**Agent instructions — what to build:**

1. **Scaffold the app:**
   ```bash
   cd ~/matura
   npx create-next-app@latest matura-app --typescript --tailwind --app --src-dir --eslint
   ```

2. **Set up data access** (two options — use the copy script as default):
   - **Copy script (recommended, portable):** Create `scripts/sync-data.sh` that copies JSON
     from the scraper into the app's build directory:
     ```bash
     #!/bin/bash
     cp -r ../matura-scraper/data/processed/matura ./src/data/tasks
     ```
     Add to `package.json`: `"prebuild": "bash scripts/sync-data.sh"`
   - **Symlink (local dev only, fragile):** `ln -s ../../matura-scraper/data/processed/matura ./data`
     — breaks on deploy or if repos move. Fine for quick local iteration but do not rely on it
     as the primary mechanism.

3. **Define TypeScript types** in `src/lib/types.ts`:
   - Match the `Task` and `TaskSet` interfaces from the data contract above.
   - These types are the app's contract with the scraper.

4. **Build the data loader** in `src/lib/tasks.ts`:
   - At build time (in `page.tsx` server components), read all 22 JSON files from the data dir.
   - Parse into typed `TaskSet[]`.
   - Provide helper functions:
     - `getAllTasks(): Task[]` — flat list of all 541 tasks
     - `getTaskById(id: string): Task | undefined`
     - `getUniqueSubTags(): string[]`
     - `getUniqueMegaTags(): string[]`
     - `getYears(): number[]`

5. **Build the task browser page** (`src/app/page.tsx`):
   - Display tasks as a list/table with columns: number, year, level, mega_tag, sub_tag,
     max_points, difficulty_rating, cke_percent, task_type.
   - Client-side filters (React state, no API):
     - By `mega_tag` (dropdown or tabs: Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna)
     - By `sub_tag` (dropdown, filtered to selected mega_tag)
     - By `level` (PP / PR / All)
     - By `year` (dropdown or range)
     - By `task_type` (closed_abcd / closed_tf / open / All)
   - Client-side sorting:
     - By `difficulty_rating` (asc/desc)
     - By `year`
     - By `max_points`
     - By `cke_percent`
   - Each row links to `/task/[id]`.

6. **Build the task detail page** (`src/app/task/[id]/page.tsx`):
   - Show full task info: title, tags, points, difficulty, CKE requirement text.
   - Link to arkusz PDF at the correct page:
     `{task.pdf_urls.arkusz}#page={task.arkusz_pdf_page}`
   - Link to zasady PDF.
   - Show `answer_key` and `solution_short` (collapsible, hidden by default — student shouldn't
     see the answer before solving).
   - Show `grading_rubric` (collapsible, hidden by default).
   - Button: "Solve this task" → links to `/solve/[id]` (placeholder in Phase 1A, built in Phase 2).

7. **Styling:**
   - Tailwind CSS, simple and clean.
   - Mobile-responsive (students will use phones).
   - Dark mode not required for Phase 1A.

**Verification:**
- `npm run build` succeeds (static generation works).
- `npm run dev` → browser shows 541 tasks.
- Filtering by mega_tag returns correct subsets.
- Sorting by difficulty works.
- Task detail page shows correct info and PDF links work.

**Done when:** A local Next.js app lets you browse, filter, sort all 541 tasks and click through
to view task details with working PDF links.

---

### Phase 1B: Task Page Images (scraper-side, parallel — NOT on critical path)

**Goal:** Render arkusz PDF pages as PNGs so the app can show task images inline.

This phase can be done alongside or after Phase 2. It is NOT a blocker — Phase 1A already
provides PDF page links which are enough to view and solve tasks. Images are a UX improvement.

**Tech:** Python, `pdf2image` (uses poppler), runs in the scraper repo.

**Agent instructions — what to build:**

1. **Add a CLI command** to the scraper: `uv run matura-scraper render-assets`
   - For each source in `sources.json`:
     - Open the arkusz PDF.
     - For each task, render `arkusz_pdf_page` as a PNG (full page, 150-200 DPI).
     - Save to the path already defined in `task_asset.page_image_path`.
   - Use `pdf2image.convert_from_path()` with `first_page` / `last_page` to render single pages.
   - Skip if PNG already exists (unless `--force`).

2. **Dependencies:** Add `pdf2image` to the project. Requires system `poppler-utils`.

3. **Output structure** (already defined in task JSON):
   ```
   data/assets/matura/pp/2025/task-1/page-004.png
   data/assets/matura/pp/2025/task-2/page-004.png
   data/assets/matura/pp/2025/task-3/page-005.png
   ...
   ```

4. **Integrate into the app:**
   - Symlink `matura-app/public/assets/ → ../../matura-scraper/data/assets/matura/`
   - In the task detail page, show `<img src="/assets/{task_asset.page_image_path}" />` if
     the image exists.

**Done when:** `render-assets` produces PNGs for all 541 tasks, and the app shows task images
inline on the detail page.

---

### Phase 2: AI Grading Flow

**Goal:** Upload a photo of a solution, get AI grading using the CKE rubric.

**Depends on:** Phase 0 results confirming grading quality is good enough.

**Current state (2026-04-13):** Phase 2 and Phase 3-lite are both implemented. The grading flow
supports dual providers (Gemini preferred via `GEMINI_API_KEY`, OpenAI fallback via
`OPENAI_API_KEY`). Gemini uses a 2-step flow (extract handwriting → grade extracted text).
OpenAI uses single-step structured output via the Responses API. Phase 3-lite features are
complete: localStorage attempt history, score badges in task browser, attempt/not-attempted
filter, worst-score sort, per-tag progress summary on home page, previous attempts on task
detail page. Remaining pre-exam work: end-to-end browser verification with a real API key.

**Agent instructions — what to build:**

1. **API route** (`src/app/api/grade/route.ts`):
   - Accepts multipart form data with `taskId`, `photo`, and optional `studentText`
   - Looks up the task's `grading_rubric`.
   - Calls OpenAI Responses API with structured output.
   - Returns a structured grading result.
   - API key from environment variable `OPENAI_API_KEY`, with optional `OPENAI_MODEL`,
     `OPENAI_BASE_URL`, and `OPENAI_TIMEOUT_MS`.

2. **Grading prompt** (in `src/lib/grading.ts`):
   ```
   You are an official matura exam grader for Polish math exams. Grade the student's
   handwritten solution using ONLY the official CKE grading rubric provided below.

   Rules:
   - Award points strictly according to the rubric criteria.
   - If the rubric specifies partial credit conditions, apply them.
   - If the student's approach differs from the rubric but is mathematically valid,
     check if the rubric allows alternative methods.

   Output as JSON:
   {
     "points_awarded": <number>,
     "max_points": <number>,
     "criteria": [
       {
         "criterion": "<description>",
         "points": <0 or 1>,
         "explanation": "<why awarded or not>"
       }
     ],
     "errors": ["<specific errors found>"],
     "strengths": ["<what student did well>"],
     "summary": "<1-2 sentence overall feedback in Polish>"
   }

   OFFICIAL CKE GRADING RUBRIC:
   {rubric_text}
   ```

3. **Solve page** (`src/app/solve/[id]/page.tsx`):
   - Shows the task (image or PDF link).
   - File upload input for solution photo and optional student text.
   - "Grade" button → calls `/api/grade`.
   - Loading state while API processes.
   - Displays the structured response and stores attempts locally.

4. **Result storage** (local, single-user):
   - Use `localStorage` in the browser for simplicity.
   - Keep per-task attempt history and last score data for future study features.

**Done when:** You can upload a photo, get a structured grading response, and see it displayed
in the UI.

---

### Phase 3-lite: Grading History & Study Focus (pre-exam scope)

**Goal:** Know what you've done, how you did, and what to work on next.

This is scoped to the minimum that makes self-study actually work. No fancy dashboard —
just the data you need to decide "what should I practice next?"

**What to build:**

1. **Persist grading results** (from Phase 2):
   - After each grading, save to `localStorage`:
     `{ taskId, pointsAwarded, maxPoints, timestamp, gradingResponse }`.
   - Simple array of attempts, keyed by task ID.

2. **Task list integration** — on the main browse page (`/`):
   - Show a "last score" badge on tasks you've attempted (e.g., "3/5", colored green/yellow/red).
   - Filter: "Not attempted", "Attempted", "All".
   - Sort: "Worst score first" (so you can re-drill weak tasks).
   - Visual distinction between never-attempted and attempted tasks.

3. **Per-tag summary** — small section on the browse page or a `/progress` page:
   - For each `sub_tag`: tasks attempted / total, average score %.
   - Highlight the 3-5 worst sub_tags so you know where to focus.
   - Nothing fancy — a simple table is enough.

4. **Task detail page** — show previous attempts:
   - List of past gradings for this task (date, score).
   - Click to expand and re-read the AI feedback.

**Storage:** `localStorage` is fine for single-user pre-exam use. No database needed.

**Done when:** You can see at a glance which topics are weak, which tasks you haven't tried,
and re-read past grading feedback.

---

### Phase 3-full: Dashboard & Proper Storage (post-exam, for product)

**Goal:** Full history, analytics, and durable storage for multi-user.

**What to build (later):**

1. SQLite or PostgreSQL migration from localStorage.
2. Proper history page with search/filter.
3. Charts: score progression over time, per-tag trends.
4. Export/import data.

**Do NOT build this before May.**

---

### Future Phases (plan AFTER Phase 3 validates)

These are listed for roadmap visibility. Do NOT plan in detail or implement until earlier
phases prove the concept works.

**Phase 4: Glicko-1 Rating Engine**
- Per-user difficulty rating per `sub_tag`.
- Task difficulty ratings already exist (`difficulty_rating`).
- After each grading: update user's rating for the relevant sub_tag based on
  points_awarded / max_points.
- Show rating progression over time per tag.

**Phase 5: Smart Task Selection**
- Recommend next task based on:
  - User's weakest sub_tags (lowest rating).
  - Tasks near the user's current rating level (not too easy, not too hard).
  - Tags not yet attempted.
- "Practice weakest area" mode.
- "Random task at my level" mode.

**Phase 6: Multi-User & Auth**
- PostgreSQL for persistent storage.
- Auth (NextAuth.js or Clerk).
- Each user gets their own history, ratings, progress.
- Leaderboards (optional).

**Phase 7: Mobile App (Capacitor)**
- Wrap the Next.js app with Capacitor for native mobile distribution.
- Native camera integration instead of file upload.
- Push notifications for study reminders.
- App Store / Google Play distribution.

**Phase 8: Prerequisite DAG & Adaptive Learning**
- Define prerequisite relationships between sub_tags.
- Unlock harder topics when prerequisites are mastered.
- Diagnostic test: quick assessment of all sub_tags to find starting level.
- Personalized learning path.

---

## Quick Reference

**Critical path:** `0 → 1A → 2 → 3-lite` — everything else is parallel or post-exam.

**Pre-exam (now → May 2026):**

| Phase | What | Depends On | Effort |
|-------|------|------------|--------|
| 0 | Dirty grading test | Nothing | 10 min, no code |
| 1A | Task browser | Nothing | Small — static Next.js |
| 2 | AI grading flow | Phase 0 + API key | Medium — API integration |
| 3-lite | Grading history + study focus | Phase 2 | Small-medium |
| 1B | Task page images | Scraper asset rendering | Small — parallel, nice-to-have |

**Post-exam (June+ 2026, product for others):**

| Phase | What | Depends On | Effort |
|-------|------|------------|--------|
| 3-full | Proper dashboard + DB | Phase 3-lite | Medium |
| 4 | Glicko ratings | Phase 3-full | Medium |
| 5 | Task selection | Phase 4 | Medium |
| 6 | Multi-user + auth | Phase 3-full | Large — DB + auth |
| 7 | Mobile app (Capacitor) | Phase 2+ | Medium |
| 8 | Adaptive learning | Phase 4 + 5 | Large — product design |
