@AGENTS.md

# Matura App

## What This Is

Next.js web app for matura matematyka exam prep. Part of the `matura` monorepo.
Consumes structured JSON task data produced by the sibling `matura-scraper/` directory.
Students browse tasks, solve on paper, photograph solutions, and get AI-powered grading
using official CKE rubrics.

**Current phase (2026-04-21):** Phase 1A (task browser), Phase 2 (AI grading flow, dual-provider),
and Phase 3-lite (attempt history + per-tag progress + adaptive next-task) are all shipped. A
grading eval harness (`npm run eval:grading`) is in place. Pre-launch work remaining: deploy,
landing page, geometry figure crops (Phase 1B — 49 HIGH-risk blind-graded tasks), cost-efficiency
eval pass, E2E verification with real keys. See root [CLAUDE.md](../CLAUDE.md) for priorities.

## Monorepo context

```
matura/                          ← git root
├── matura-scraper/              # Python pipeline (upstream data source)
│   └── data/processed/matura/   # 22 JSON files, 541 tasks
└── matura-app/                  # THIS directory — Next.js frontend
    └── src/data/tasks/          # synced copies (gitignored)
```

- **Root CLAUDE.md:** `../CLAUDE.md` — timeline, priorities, business context
- **Scraper CLAUDE.md:** `../matura-scraper/CLAUDE.md` — pipeline, schema, data contract
- **Full plan:** `../matura-scraper/docs/APP_PLAN.md` — all phases in detail
- **Data contract:** `src/lib/types.ts` mirrors `../matura-scraper/src/matura_scraper/schemas.py`

## Detailed docs (in matura-app/docs/)

- **[docs/GRADING_FLOW.md](docs/GRADING_FLOW.md)** — AI grading architecture: single-step
  multimodal call (Gemini preferred, OpenAI fallback), thinking mode, token usage, prompt
  construction, response normalization, edge cases
- **[docs/ALGORITHMS.md](docs/ALGORITHMS.md)** — Elo rating system, adaptive task selection,
  progress tracking, state management, localStorage schema
- **[docs/superpowers/specs/2026-04-16-pass-d-visual-system-design.md](docs/superpowers/specs/2026-04-16-pass-d-visual-system-design.md)**
  — Visual system: tokens (cream + serif headings + restrained terracotta), atom patterns,
  hard anti-AI-slop rules. **Read before any UI work.**

## Visual system (Pass D)

Tokens live in `src/app/globals.css` (`@theme` block). Use them via Tailwind utility classes:
`bg-ground`, `bg-surface`, `text-ink`, `text-ink-muted`, `text-ink-subtle`, `border-border`,
`bg-chip`, `text-accent`, `font-serif`, `rounded-sm`, `rounded-pill`, etc.

**Hard rules** (full list in spec):

- No gradients, no decorative shadows (use borders), no rainbow tag colors
- Max 2 radii per view (`rounded-sm` + `rounded-pill`)
- Numbers always `tabular-nums`
- Accent (terracotta) only on primary CTA + progress bar fills — never decorative
- Serif (`font-serif`) only for math task content, page headings (h1/h2), and large score numbers
- Emoji rare and intentional (celebration moments only) — default is none

When migrating an existing component to the new system, kill any `bg-stone-*`, `bg-zinc-*`,
`shadow-xl`, `bg-gradient-*`, `rounded-2xl/3xl`, `tracking-[0.22em]` eyebrows, and amber/blue
"tip" boxes.

## Commands

```bash
npm run sync-data    # copy task JSON from scraper (run after scraper changes)
npm run dev          # dev server on localhost:3000
npm run build        # production build (auto-syncs data first)
npm run lint         # eslint
npx tsc --noEmit     # type check

# Grading evals (measure prompt/model changes against golden truth)
npm run eval:grading              # run current provider on evals/grading/golden.json
npm run eval:grading:compare      # diff previous vs latest run in evals/grading/runs/
```

**Always verify before finishing work:**

```bash
npx tsc --noEmit && npm run lint && npm run build
```

## Tech Stack

- Next.js 16, App Router, React 19
- TypeScript (strict mode + noUncheckedIndexedAccess)
- Tailwind CSS v4
- No UI component library — just Tailwind utility classes
- No state management library — React state + URL params for filters
- No database — localStorage for grading results, JSON files for task data
- **Stripe** (`stripe` on npm) — optional voluntary support checkout: server route
  `src/app/api/payment/route.ts` creates a Checkout Session (PLN) and returns `{ url }`.
  See **Payments (Stripe)** below for env and contract.
- No own database — localStorage for grading results, JSON files for task data
- **Auth: SSO via algoacademy.pl better-auth.** Identity and session are owned by the primary
  app; matura-app validates the `.algoacademy.pl` cookie over HTTP on every request. See
  [`docs/adr/0006-sso-via-algoacademy-better-auth.md`](../docs/adr/0006-sso-via-algoacademy-better-auth.md).
  Login UI, logout, password reset all live on algoacademy.pl. Env: `AUTH_URL`,
  `MATURA_ORIGIN`, dev-only `DEV_MOCK_USER_EMAIL`.
- **Dev-mode auth bypass** — when `NODE_ENV !== "production"` AND
  `DEV_MOCK_USER_EMAIL` is set, `getUser()` + middleware skip the SSO round-trip
  and treat the request as a fixed mock user. Full guide:
  [`../docs/dev-mode-guide.md`](../docs/dev-mode-guide.md). **Do not** reinvent
  this with NextAuth / tokens / passwords — the mock already exists. **Do not**
  remove the `NODE_ENV` guard from `get-user.ts` or `middleware.ts` — it's
  duplicated on purpose.

## Preferred Codex skills

- `next-best-practices` for App Router, route handlers, server/client boundaries, metadata, and
  build/debug work
- `vercel-react-best-practices` for React 19 component patterns and performance-sensitive changes
- `frontend-design` for meaningful UI work; do not ship generic Tailwind layouts
- `playwright` or `webapp-testing` for browser verification; prefer `webapp-testing` when a local
  dev server needs to be started and managed inside the workflow
- `web-design-guidelines` for accessibility and UI-review passes
- `openai-docs` only if the grading flow is implemented with OpenAI APIs
- `next-cache-components` only after enabling `cacheComponents` in `next.config.ts`. It is
  currently off.

## Payments (Stripe)

- **Route:** `POST /api/payment` — JSON body: optional `product` (key in server-side catalog, default
  `default`), optional `return_url` (same-origin path or full URL for Stripe success/cancel redirects).
- **Response:** `200` → `{ url }` (Stripe Checkout); errors → `{ error: { type, message, required_env? } }`.
- **Server env:** `STRIPE_SECRET_KEY` (required for the route to work).
- **Public origin** (for building redirect URLs): `NEXT_PUBLIC_APP_URL` or `NEXT_PUBLIC_API_URL` (no
  trailing slash), or `https://$VERCEL_URL` on Vercel. Self-hosted: set one of the public URL vars
  explicitly — without it the route returns 503 `app_url_not_configured`.
- **UI:** `BetterModelSupportCard` (solve flow, after **photo** grading only) calls the route; see
  JSDoc in `src/app/api/payment/route.ts` for full contract.

## Commits

Do NOT include `Co-Authored-By: Claude` or any AI attribution in commit messages.

## Data Shape (key fields for UI)

Every task has:

| Field               | Type                                     | UI use                                                                |
| ------------------- | ---------------------------------------- | --------------------------------------------------------------------- |
| `id`                | `string`                                 | Unique key, URL param: `"matura_pp_2025_01"`                          |
| `number`            | `string`                                 | Display: `"1"`, `"12.1"` (dotted allowed)                             |
| `source_year`       | `number`                                 | Filter/display: 2015-2025                                             |
| `source_level`      | `"PP" \| "PR"`                           | Filter: basic vs extended                                             |
| `task_type`         | `"closed_abcd" \| "closed_tf" \| "open"` | Filter/display                                                        |
| `max_points`        | `number`                                 | Display/sort                                                          |
| `mega_tag`          | `string`                                 | Filter: 4 categories (Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna) |
| `sub_tag`           | `string`                                 | Filter: 25 topic tags                                                 |
| `difficulty_rating` | `number`                                 | Sort: higher = harder (~800-2200)                                     |
| `cke_percent`       | `number`                                 | Sort/display: official solve rate 0-100                               |
| `grading_rubric`    | `string`                                 | AI grading input (Phase 2) — full CKE rubric text                     |
| `answer_key`        | `string`                                 | Reveal after solving (may be empty for open tasks)                    |
| `pdf_urls.arkusz`   | `string`                                 | Link to exam PDF                                                      |
| `arkusz_pdf_page`   | `number`                                 | Page in exam PDF (1-indexed)                                          |

Full types in `src/lib/types.ts`. There are 541 tasks across 22 files (PP+PR 2015-2025).

## Coding Conventions

- **Server components by default.** Only add `"use client"` for interactive parts (filters,
  sorting, modals). Data loading happens in server components.
- **Path alias:** Use `@/` for imports from `src/` (e.g., `import { Task } from "@/lib/types"`).
- **Polish language** in user-facing text (labels, headings, descriptions). Code/comments in English.
- **Mobile-first responsive.** Students use phones. Test at 375px width.
- **No premature abstraction.** Don't create component libraries, design systems, or utility
  wrappers. Build what's needed for the current page.
- **Filters via URL search params** where possible — shareable/bookmarkable, survives refresh.

## Current File Structure

```
src/
├── app/
│   ├── layout.tsx              # root layout
│   ├── page.tsx                # home: progress summary + task browser
│   ├── api/grade/
│   │   └── route.ts            # POST grading endpoint (Phase 2)
│   ├── api/payment/
│   │   └── route.ts            # POST Stripe Checkout — voluntary support (returns checkout URL)
│   ├── task/[id]/
│   │   └── page.tsx            # task detail + previous attempts
│   └── solve/[id]/
│       └── page.tsx            # grading flow entry point
├── components/
│   ├── task-browser/
│   │   └── task-browser.tsx    # client: filters, sorting, pagination, attempt badges
│   ├── task-detail/
│   │   ├── task-detail-actions.tsx  # client: nav buttons
│   │   └── task-attempts.tsx   # client: previous attempts (useSyncExternalStore)
│   ├── solve/
│   │   └── solve-task-shell.tsx # client: photo upload, grade display, attempt save
│   └── progress/
│       └── progress-summary.tsx # client: per-tag stats, worst topics
├── lib/
│   ├── types.ts                # TypeScript data contract (mirrors scraper schema)
│   ├── tasks.ts                # data loader with filtering/query helpers
│   ├── task-presentation.ts    # display labels, difficulty tiers, formatting
│   ├── grading.ts              # AI grading: prompt, Gemini/OpenAI calls, parsing
│   └── attempts.ts             # localStorage attempt persistence + cross-tab sync
├── data/
│   └── tasks/                  # synced JSON files (gitignored)
scripts/
└── sync-data.sh                # data sync script
```

## What's Done (Phase 1A)

- Task browser with full filtering (mega_tag, sub_tag, level, year, task_type, difficulty band)
- Client-side sorting (year, difficulty, solve rate, points) with direction toggle
- Pagination (24 per page)
- Sub-tag search
- Filter state persisted in URL search params
- Responsive: mobile card view + desktop table view
- Task detail page with all metadata, PDF links, collapsible answer/rubric, and study guidance
- Solve page with photo upload, optional student text, AI grading, and localStorage history
- Static generation: 1086 pages (541 tasks × 2 routes + home + 404)

## What's Done (Phase 2 + Phase 3-lite)

- API route (`src/app/api/grade/route.ts`): multipart/JSON, Gemini (preferred) + OpenAI fallback
- Grading logic (`src/lib/grading.ts`): dual-provider, 2-step Gemini (extract → grade), structured output
- Solve page (`src/components/solve/solve-task-shell.tsx`): photo upload, optional text, result display
- Attempt persistence (`src/lib/attempts.ts`): localStorage with cross-tab sync, custom events
- Progress summary (`src/components/progress/progress-summary.tsx`): per-tag stats on home page
- Task attempts (`src/components/task-detail/task-attempts.tsx`): history on task detail page
- Task browser: attempt badges, "attempted/not attempted" filter, "worst score" sort

## What Remains (pre-launch, before May 2026 market window)

- **Self-hosted deploy on Dokploy** (Docker, not Vercel). Needs a Dockerfile using Next.js
  standalone output. See [../docs/deployment-roadmap.md](../docs/deployment-roadmap.md)
  Phase 1. Nothing else matters if students can't reach the app.
- **OpenRouter migration** — collapse the current direct-Gemini + direct-OpenAI dual path
  in `src/lib/grading.ts` behind a single OpenAI-compatible client at
  `https://openrouter.ai/api/v1` (env: `OPENROUTER_API_KEY`). Deployment roadmap Phase 1b.
- **Landing page** with free-try CTA into the browser (copy drafted in commit `8beb85c`).
- **Phase 1B — CRITICAL, pilne**: Task page images rendered from PDFs, attached to the
  multimodal grading call. 49 geometry tasks (32% of geometry corpus) have critical figure
  dependency — LLM grades blind without the figure crop. Trust-killer for real students on
  day 1. See
  [../matura-scraper/docs/DATA_AUDIT_2026-04-20.md](../matura-scraper/docs/DATA_AUDIT_2026-04-20.md) §7.
- **Cost-efficiency eval pass** across OpenRouter-routed candidates
  (`google/gemini-2.5-flash`, `google/gemini-2.5-pro`, `openai/gpt-5-mini`,
  `anthropic/claude-haiku-4-5`) via `npm run eval:grading` to pick the cheapest model holding
  ≥90% human-agreement (real volume = real API bills).
- **E2E browser verification** of the grading flow with a real API key on a varied fixture
  set (geometry + figure, multi-step PR algebra, 1-pt ABCD, PR wpisz-cyfrę with incomplete
  rubric).

## Build & Static Generation

- `dynamicParams = false` on task and solve routes → 404 for unknown task IDs
- 541 tasks × 2 routes (`/task/[id]`, `/solve/[id]`) plus home and 404 — see "What's Done"
  for the static page total
- `npm run sync-data` copies JSON from scraper before build (prebuild hook)
- Task data cached in memory via `tasks.ts` singleton — loaded once, never invalidates
- Next.js runtime: `nodejs` (not Edge) for grading API route

## Key Edge Cases

- **Task browser filters against `tag_refs`** (all tags), not just primary `mega_tag`/`sub_tag`.
  Tasks with multiple tags appear in multiple filter results.
- **Search normalizes with `toLocaleLowerCase("pl-PL")`** — handles Polish characters correctly.
- **`extractScore()` returns `null` for zero `max_points`** — these attempts are silently
  excluded from statistics.
- **Truncated titles** (ending with `...`) show a hint to open the PDF for the full task text.
- **File input uses `capture="environment"`** — enables camera on mobile devices.
