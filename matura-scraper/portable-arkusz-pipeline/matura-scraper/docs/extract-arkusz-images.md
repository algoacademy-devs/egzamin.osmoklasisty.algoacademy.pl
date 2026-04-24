# Extracting arkusz images and rendered task crops

This document describes the `extract-arkusz-images` subcommand: it reads a **task set JSON** (with `arkusz_pdf_page` per task), opens the **arkusz PDF**, and writes images to disk (embedded rasters from the PDF, optional rendered page PNGs, optional figure-only assets, and a `manifest.json`).

**Two kinds of image files (default):** by default, the tool also exports **PDF-embedded rasters** (`get_images`) as `{year}_tasks_1-2-3_img00.png` (or `page1` when there is no task on that page). CKE often embeds many small tiles (e.g. table cells) on a page, which can clutter the output folder. If you only want **one stem PNG per task** like `{year}_task34_page024.png`, pass **`--skip-embedded-rasters`** together with **`--render-task-pages`** (and `--render-task-figures` only if you want separate diagram crops).

## Prerequisites

- Dependencies installed (from the `matura-scraper` directory):

  ```bash
  uv sync
  ```

  Or install the package in editable mode with your preferred tool so the `matura-scraper` console script is on your `PATH`.

- The task JSON must include `pdf_urls.arkusz` (HTTP URL or local path) unless you pass `--pdf`.

- For **local** PDF paths, the file must exist where the JSON points, or use `--pdf` to override.

## How to run

From the **`matura-scraper`** repository root (where `pyproject.toml` lives):

```bash
uv run matura-scraper extract-arkusz-images --tasks-json PATH/TO/tasks.json [options]
```

If you run without `uv`, ensure the package is importable (e.g. after `pip install -e .`) and use the same entry point, or:

```bash
cd matura-scraper
PYTHONPATH=src python -m matura_scraper.cli extract-arkusz-images --tasks-json PATH/TO/tasks.json [options]
```

On **PowerShell** (Windows):

```powershell
cd path\to\matura-scraper
$env:PYTHONPATH = "src"
python -m matura_scraper.cli extract-arkusz-images --tasks-json "..\matura-app\src\data\tasks\pr_2020.json" --render-task-pages
```

### Typical examples

**Per-task stem PNGs only** (no `*_imgNN.png` embedded rasters or page-1 logo exports):

```bash
uv run matura-scraper extract-arkusz-images \
  --tasks-json ../matura-app/src/data/tasks/pp_2020.json \
  --render-task-pages \
  --skip-embedded-rasters
```

**Whole task content on the page render** (stem: heading through figure and answer choices; handwriting grid removed when detected). This is the default crop when you enable page rendering:

```bash
uv run matura-scraper extract-arkusz-images \
  --tasks-json ../matura-app/src/data/tasks/pr_2020.json \
  --render-task-pages \
  --task-page-crop content
```

**Diagram-only crop** for those same page PNGs (same heuristics as separate figure files; falls back to the stem if no diagram region is found):

```bash
uv run matura-scraper extract-arkusz-images \
  --tasks-json ../matura-app/src/data/tasks/pr_2020.json \
  --render-task-pages \
  --task-page-crop figure
```

**Full PDF page** (no crop), either of:

```bash
uv run matura-scraper extract-arkusz-images ... --render-task-pages --task-page-crop full
# or shorthand:
uv run matura-scraper extract-arkusz-images ... --render-task-pages --full-page-render
```

**Separate diagram files** (`{year}_task{n}_figure.{ext}`) in addition to anything above:

```bash
uv run matura-scraper extract-arkusz-images ... --render-task-figures
```

**Overwrite existing outputs:**

```bash
... --force
```

## Where output goes

Unless you pass **`--out-dir`**, files are written under:

```text
matura-scraper/data/assets/matura/<level_lowercase>/<year>/arkusz-images/
```

The **`<level_lowercase>`** and **`<year>`** come from the task JSON (`level` and `year`). For example, for `level: "PR"` and `year: 2020`:

```text
matura-scraper/data/assets/matura/pr/2020/arkusz-images/
```

With **`--out-dir D:\exports\foo`**, everything below (including `manifest.json`) is written to that folder.

## What gets written

| Kind | When | Filename pattern (examples) |
|------|------|-------------------------------|
| Embedded images from the PDF | Always (per page / xref) | `{year}_task7_img00.png`, `{year}_tasks_1-2_img01.jpeg`, … |
| Rendered task page | `--render-task-pages` | `{year}_task7_page006.png` (page index from `arkusz_pdf_page`) |
| Diagram-only asset | `--render-task-figures` | `{year}_task7_figure.png` (or source image extension) |
| Manifest | Always | `manifest.json` (lists files, pages, crop mode, clip boxes where applicable) |

**Note:** `--task-page-crop` only affects the **`_page*.png`** outputs from `--render-task-pages`. It does not change `--render-task-figures` outputs.

## Options reference

| Option | Description |
|--------|-------------|
| `--tasks-json` | **Required.** Path to task set JSON (e.g. `matura-app/src/data/tasks/pr_2020.json`). |
| `--out-dir` | Output directory (default: `data/assets/matura/<level>/<year>/arkusz-images`). |
| `--pdf` | Override path to the arkusz PDF (otherwise `pdf_urls.arkusz` from JSON). |
| `--force` | Overwrite existing files instead of skipping. |
| `--render-task-pages` | Rasterize each task’s arkusz page to PNG (includes vector diagrams). |
| `--dpi` | DPI for rendered PNGs (default: `160`). |
| `--task-page-crop` | With `--render-task-pages`: `content` (stem), `figure` (diagram-focused), or `full` (whole page). Default: `content`. |
| `--full-page-render` | Same as `--task-page-crop full`; wins if both are set. |
| `--render-task-figures` | Write `{year}_task<n>_figure.*` diagram crops. |

## Sprawozdanie: handwritten „Przykład N.” solution PNGs

From `pdf_urls.sprawozdanie`, rasterize **only** the handwritten-solution band for each **„Przykład N.”** / **„Przykładem N.”** block.

- **Vector frame (required)**: a PNG is written **only** if pdfplumber finds a wide stroked **rectangle** around the solution for that page part; the image is the **inside** of that rect. **No rectangle → that part is skipped** (no loose full-width fallback).
- **Loose band**: vertical range from just below „Przykład” (or continuation header) to footer / next example is used only to **pick** which rectangle belongs to that part.
- **Later pages** of the same example: crop starts **below** the top-of-page printed band (e.g. „Egzamin maturalny…”, „Sprawozdanie…”) so the PNG top is not dominated by typeset headers; then down to the page footer or the next „Przykład”.
- **Omitted**: **first** part only when its text is title/banners alone. **Continuation** pages often have no „Przykład” line—only „Egzamin maturalny…” (and similar) above a frame; those parts are **always emitted**, even if pdfplumber also sees typeset lines in the same vertical band.
- **Output**: **`solution/`** contains **PNG files only** (no JSON). **`manifest.json`** has a **`solutions`** array with `file` (relative path) and metadata (`clip_pdf`, `pdf_page`, etc.)—no `assessments` key.

Output names: **`{year}__{pp|pr}__{task}__{attempt}_{NN}.png`** (double underscores): `pp` / `pr` from JSON `level` (single-level mode); **`NN`** is the part order when a solution spans pages. Task is inferred from the last **„Zadanie X.”**-style mention before that block (heuristic).

```bash
uv run matura-scraper extract-sprawozdanie-solutions --tasks-json ../matura-app/src/data/tasks/pr_2020.json
```

**Automatic PP + PR from one sprawozdanie:** enabled for **2020 only** for now (`matura_scraper.cli._SPRAWOZDANIE_AUTO_PP_PR_YEARS`). With **`pp_2020.json`** / **`pr_2020.json`** beside `--tasks-json` and the same `pdf_urls.sprawozdanie`, one PDF pass writes **`…/pp/2020/sprawozdanie/`** and **`…/pr/2020/sprawozdanie/`**. **Other years** always use **single-level** output (level from the JSON you pass), even if `pp_{year}` and `pr_{year}` are present. In dual mode, **„Przykład”** → PP/PR uses section headings in the PDF (patterns are **year-specific** in code, e.g. **2015** vs later). **`task_count`** on the PP JSON is an optional fallback. **`--single-level`** forces single-folder output even for 2020.

With PP+PR split, **`--out-dir`** is the **matura assets root** (default `data/assets/matura`), not a single `sprawozdanie` folder. Options: `--pdf`, `--force`, `--dpi`.

## Help

```bash
uv run matura-scraper extract-arkusz-images --help
uv run matura-scraper extract-sprawozdanie-solutions --help
```
