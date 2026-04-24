# Where things live in this bundle

| What | File |
|------|------|
| **React image component** (`<img>`, 404 hide) | `matura-app/src/lib/task-arkusz-image/task-arkusz-stem-image.tsx` — export **`TaskArkuszStemImage`** |
| URL helpers | `matura-app/src/lib/task-arkusz-image/paths.ts` |
| Re-exports | `matura-app/src/lib/task-arkusz-image/index.ts` |
| Copy PNGs scraper → `public/` | `matura-app/scripts/sync-arkusz-assets.cjs` |
| PDF → PNG extraction (Python) | `matura-scraper/src/matura_scraper/extract_tasks_from_arkusze/images.py` |
| `extract-arkusz-images` **CLI** wiring | *Not* a single file here — apply **`matura-scraper/CLI_ARKUSZ_IMAGES.md`** to your `cli.py` |
| **Next.js page** that composes the card | *Not* vendored; follow **`matura-app/INTEGRATION_TASK_PAGE.md`** in your `src/app/task/[id]/page.tsx` |

The live app in this repo has the same `task-arkusz-image` code under `matura-app/src/lib/task-arkusz-image/` (outside the `portable-arkusz-pipeline` folder).
