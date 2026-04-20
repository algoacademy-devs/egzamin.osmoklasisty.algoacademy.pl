# Matura — Monorepo

Adaptive learning platform for Polish matura matematyka exam prep. Single user (the repo owner)
preparing for May 2026 matura. Ship fast, don't over-engineer.

## Agent setup protocol (run this on first session in a fresh checkout)

When the user asks to "start the app", "run dev", "setup", or otherwise wants to work here for
the first time after a fresh `git pull`, the agent should execute these steps autonomously
without asking. Each step is idempotent — safe to re-run.

```bash
# 1) App deps (ALWAYS needed)
cd matura-app && npm install && cd ..

# 2) Sync task JSON from scraper → app (required before dev/build if scraper data changed)
cd matura-app && npm run sync-data && cd ..

# 3) Start dev server on http://localhost:3000
cd matura-app && npm run dev
```

**Only when working on the scraper pipeline** (regenerating JSON from PDFs):

```bash
cd matura-scraper && uv sync
# Download source PDFs (~190MB, one-time; PDFs are gitignored)
SSL_CERT_FILE=$(uv run python -c "import certifi;print(certifi.where())") \
  uv run matura-scraper download --level ALL
# Regenerate all 22 JSON outputs
uv run matura-scraper run --all --level ALL
# Sync regenerated JSON into the app
cd ../matura-app && npm run sync-data
```

**Environment variables** (for AI grading — Phase 2):
- `GEMINI_API_KEY` — preferred provider (`matura-app/.env.local`)
- `OPENAI_API_KEY` — fallback provider (`matura-app/.env.local`)
- Without either, the grading flow will error at runtime but the app still builds & browses.

**Verification before shipping any app change:**
```bash
cd matura-app && npx tsc --noEmit && npm run lint && npm run build
```


## Structure

```
matura/                          ← this repo (git root)
├── matura-scraper/              # Python pipeline: CKE PDFs → structured JSON
│   ├── data/processed/matura/   # 22 JSON files, 541 tasks (PP+PR 2015-2025)
│   ├── data/mappings/           # source registry, taxonomy, CKE code maps
│   ├── docs/                    # THE working contract — decisions, status, plan
│   └── src/matura_scraper/      # pipeline code
│
└── matura-app/                  # Next.js web app consuming scraper output
    ├── src/app/                 # App Router pages
    ├── src/lib/                 # types, data loader, presentation helpers
    ├── src/components/          # React components
    ├── src/data/tasks/          # synced JSON (gitignored, copied from scraper)
    └── scripts/sync-data.sh     # copies scraper JSON → app data dir
```

**Data flows one way:** scraper JSON → `sync-data.sh` → app reads at build time via server components.

## Sub-project CLAUDE.md files

Each sub-project has its own CLAUDE.md. **Read the relevant one before working in that area:**

- **[matura-scraper/CLAUDE.md](matura-scraper/CLAUDE.md)** — pipeline architecture, extractor flow,
  schema decisions, CLI commands, CI checks, current state (541 tasks, 191 CKE codes, 25 tags)
- **[matura-app/CLAUDE.md](matura-app/CLAUDE.md)** — app architecture, tech stack, coding conventions,
  phase plan, what to build next

## Business context docs (in matura-scraper/docs/)

The `docs/` directory is NOT optional documentation. It is the working contract:

- **[docs/DECISIONS.md](matura-scraper/docs/DECISIONS.md)** — locked scope, schema choices, taxonomy,
  what's NOT in scope. **Most important file.**
- **[docs/APP_PLAN.md](matura-scraper/docs/APP_PLAN.md)** — phased implementation plan for the app.
  Phases, architecture, data contract, what to build and in what order.
- **[docs/IMPLEMENTATION_STATUS.md](matura-scraper/docs/IMPLEMENTATION_STATUS.md)** — scraper progress
- **[docs/ARCHITECTURE.md](matura-scraper/docs/ARCHITECTURE.md)** — pipeline flow, modules, directory layout

## Project-level docs (in docs/)

- **[docs/product-vision.md](docs/product-vision.md)** — target audience, revenue model,
  feature roadmap, post-exam product work
- **[docs/deployment-roadmap.md](docs/deployment-roadmap.md)** — Vercel deploy, auth/DB
  migration, teacher dashboard, Stripe integration phases
- **[docs/CONSTANTS.md](docs/CONSTANTS.md)** — all hardcoded values across both codebases
- **[docs/adr/](docs/adr/)** — architectural decision records

## Commits

Do NOT include `Co-Authored-By: Claude` or any AI attribution in commit messages.

## Quick commands

```bash
# Scraper
cd matura-scraper
uv run matura-scraper run --all --level ALL   # regenerate all task JSON
uv run pytest                                  # tests (55 passing)
uv run ruff format --check --no-cache src/ tests/ && uv run ruff check --no-cache src/ tests/
uv run python -m mypy --no-incremental src/    # type check

# App
cd matura-app
npm run sync-data       # copy task JSON from scraper → app
npm run dev             # dev server on localhost:3000
npm run build           # production build (auto-syncs data via prebuild)
npx tsc --noEmit        # type check
npm run lint            # eslint

# App verification (run before finishing any app work)
cd matura-app && npx tsc --noEmit && npm run lint && npm run build
```

## Preferred Codex skills

Use the installed local skills before searching for more.

- **App work:** `next-best-practices`, `vercel-react-best-practices`, `frontend-design`,
  `playwright`, `webapp-testing`, `web-design-guidelines`
- **Scraper work:** `modern-python`, `pdf`, `property-based-testing`
- **API integration:** `openai-docs` when the grading flow uses OpenAI APIs
- **Conditional Next.js work:** `next-cache-components` only if `cacheComponents` is explicitly
  enabled in `matura-app/next.config.ts` (it is not enabled right now)

## Timeline & priorities

- **User's matura matematyka:** May 2026 (~6 weeks from 2026-04-10)
- **Critical path:** Phase 0 → 1A → 2 → 3-lite
- **Phase 0:** Dirty grading test (manual, no code) — validate AI grading works
- **Phase 1A:** Task browser (DONE — browse, filter, sort 541 tasks, detail pages, PDF links)
- **Phase 2:** AI grading flow — DONE. Dual-provider (Gemini preferred, OpenAI fallback),
  photo upload, structured result display, attempt persistence.
- **Phase 3-lite:** Grading history + study focus — DONE. Score badges, attempt filter/sort,
  per-tag progress summary, previous attempts on detail page.
- **Phase 1B:** Task page images (parallel, nice-to-have, NOT on critical path)

## Killer feature

CKE zasady oceniania contain per-task grading rubrics with exact point breakdowns, partial credit
conditions, common errors, and alternative solutions. This is a ready-made prompt for multimodal LLMs.

**Workflow:** student photo of handwritten solution → OpenAI Responses API → graded using
`grading_rubric` as the grading prompt → structured feedback with points.

Every task already has `grading_rubric` populated. The app now has the upload + API call + display
path; remaining work is refinement and the Phase 3-lite history/study layer.

## Key decisions

- **Tagging is deterministic** — CKE codes → `(mega_tag, sub_tag)` via static lookup, zero ML
- **25 sub-tags across 4 mega-tags** — Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna
- **Difficulty formula locked** — logit transform of CKE solve rate, PP/PR not directly comparable
- **No database until multi-user** — JSON files for tasks, localStorage for grading results
- **Polish language** in user-facing text, English in code/comments
- **Mobile-first** — students use phones
