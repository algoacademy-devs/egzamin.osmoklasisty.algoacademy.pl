# Extracting arkusz images and rendered task crops

This document describes the `extract-arkusz-images` subcommand: it reads a **task set JSON** (with `arkusz_pdf_page` per task), opens the **arkusz PDF**, and writes images to disk (embedded rasters from the PDF, optional rendered page PNGs, optional figure-only assets, and a `manifest.json`).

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

## Sprawozdanie: „Przykład N.” solution crops

From `pdf_urls.sprawozdanie`, rasterize each section that starts with **„Przykład N.”** / **„Przykładem N.”** (full page width, from that header down to the next such header on the same page or the page footer).

Output names: **`{year}__{pp|pr}__{task}__{attempt}_{NN}.png`** (double underscores): `pp` / `pr` from JSON `level`; **`NN`** is the part order (`01`, `02`, …) when a solution continues on the following page(s) before the next „Przykład”. Single-page solutions still use `_01`. The task segment is inferred from the last **„Zadanie X.”**-style mention before that block (heuristic).

**Two folders** under the output root (default **`…/sprawozdanie/`**):

- **`solution/`** — every vertical part of the „Przykład” block (work below the heading, including continuation pages). Same basename for PNG + JSON; JSON `text` / `lines` are the **full** pdfplumber extract for that crop (figures may dominate).

- **`assessment/`** — parts whose JSON is **filtered** to examiner commentary (e.g. prose that references other przykłady). **Multi-page** blocks: the **first** part (`_01`) is not written here (it is solution-only); parts empty after filtering are skipped. Re-run with `--force` to remove stale `assessment/` files for skipped parts.

**`manifest.json`** lives next to those folders and has **`solutions`** (rows under `solution/…`) and **`assessments`** (rows under `assessment/…`), each with `file` / `json` relative to the output root.

```bash
uv run matura-scraper extract-sprawozdanie-solutions --tasks-json ../matura-app/src/data/tasks/pr_2020.json
```

Default output folder: `data/assets/matura/<level>/<year>/sprawozdanie/`. Options: `--out-dir`, `--pdf`, `--force`, `--dpi`.

## Help

```bash
uv run matura-scraper extract-arkusz-images --help
uv run matura-scraper extract-sprawozdanie-solutions --help
```
