# Portable bundle: CKE *arkusz* image extraction + Next.js injection

Use this **single folder** to copy the pipeline onto another branch or repo. Layout mirrors the monorepo so you can **overlay** paths with your file manager or `cp`/`xcopy`/`rsync`.

**Where is the image component?** See **`FILE_LOCATIONS.md`** (`TaskArkuszStemImage` in `matura-app/src/lib/task-arkusz-image/task-arkusz-stem-image.tsx`). There is no separate `components/` file in the bundle; the page wiring is in **`matura-app/INTEGRATION_TASK_PAGE.md`**.

## What is inside

| Path in bundle | Copy to (repo root) |
|----------------|----------------------|
| `matura-scraper/src/matura_scraper/extract_tasks_from_arkusze/` | `matura-scraper/src/matura_scraper/extract_tasks_from_arkusze/` |
| `matura-scraper/src/matura_scraper/extract_arkusz_images.py` | `matura-scraper/src/matura_scraper/extract_arkusz_images.py` |
| `matura-scraper/docs/extract-arkusz-images.md` | `matura-scraper/docs/extract-arkusz-images.md` |
| `matura-scraper/CLI_ARKUSZ_IMAGES.md` | *(instructions only; merge into `cli.py`)* |
| `matura-scraper/SCRAPER_DEPS.md` | *(read first; other modules you must have)* |
| `matura-app/src/lib/task-arkusz-image/` | `matura-app/src/lib/task-arkusz-image/` (React: **`TaskArkuszStemImage`** in `task-arkusz-stem-image.tsx`) |
| `matura-app/scripts/sync-arkusz-assets.cjs` | `matura-app/scripts/sync-arkusz-assets.cjs` |
| `matura-app/public/matura-arkusz/.gitkeep` | `matura-app/public/matura-arkusz/.gitkeep` |
| `matura-app/INTEGRATION_TASK_PAGE.md` | merge JSX into your `/task` page |
| `matura-app/PACKAGE_JSON.md` | merge `scripts` into `matura-app/package.json` (see warning there: do not wipe other scripts) |
| `FILE_LOCATIONS.md` | quick map: where the **component** and Python live in this folder |

## Order of operations

1. **Scraper**  
   - Copy the `extract_tasks_from_arkusze` package + `extract_arkusz_images.py` + `docs/`.  
   - Confirm `SCRAPER_DEPS.md` (you need `task_figure_clip`, `task_region_crop`, `config.DATA_DIR` on that branch).  
   - Apply **`matura-scraper/CLI_ARKUSZ_IMAGES.md`** to wire `matura-scraper extract-arkusz-images` in `cli.py`.

2. **App**  
   - Copy `matura-app/src/lib/task-arkusz-image/`, `scripts/sync-arkusz-assets.cjs`, `public/matura-arkusz/`.  
   - Merge scripts from `PACKAGE_JSON.md`.  
   - Integrate the task page using `INTEGRATION_TASK_PAGE.md` (or merge from your other branch that already has `task/[id]/page.tsx`).

3. **Run**  
   - Generate PNGs: `extract-arkusz-images` with your task JSON (see `docs/extract-arkusz-images.md`).  
   - Dev: `npm run dev` in `matura-app` (runs sync if `matura-scraper/.../arkusz-images` exists next to the app).

## Extraction one-liner (typical: stem PNGs only)

```bash
cd matura-scraper
# adjust paths; often PP + PR JSON from processed/matura
uv run matura-scraper extract-arkusz-images \
  --tasks-json data/processed/matura/pp_2020.json \
  --skip-embedded-rasters --render-task-pages --force
```

## Sync to Next `public/`

`matura-app/scripts/sync-arkusz-assets.cjs` expects:

`../matura-scraper/data/assets/matura/{pp|pr}/{year}/arkusz-images/*.png` → `matura-app/public/matura-arkusz/{pp|pr}/{year}/`

If your layout differs, edit the `scraperAssets` path in that script.

## Not in this folder

- Full `matura_scraper/cli.py` (merge via `CLI_ARKUSZ_IMAGES.md`).  
- `task_figure_clip.py` / `task_region_crop.py` (shared; see `SCRAPER_DEPS.md`).  
- `pyproject` / `uv.lock` (dependencies should already be in the main scraper project when using full PDF tooling).

## Updating this bundle from mainline

Re-copy the listed paths from a clean checkout, or re-run a short script: mirror `extract_tasks_from_arkusze/*`, `extract_arkusz_images.py`, `matura-app/src/lib/task-arkusz-image/*`, `sync-arkusz-assets.cjs`, and `docs/extract-arkusz-images.md` into `portable-arkusz-pipeline/…`.
