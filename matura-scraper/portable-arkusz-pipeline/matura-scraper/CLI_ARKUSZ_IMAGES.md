# Merge `extract-arkusz-images` into `matura_scraper/cli.py`

## 1) Imports (top of file)

Add next to the other `matura_scraper.*` imports:

```python
from matura_scraper.extract_tasks_from_arkusze import (
    ArkuszImageSource,
    TaskPageCropMode,
    extract_arkusz_embedded_images,
)
```

Also ensure you have:

```python
from typing import cast
```

## 2) In `_build_parser()`: add subparser (before `extract-sprawozdanie-solutions` or where you prefer)

```python
    img = subparsers.add_parser(
        "extract-arkusz-images",
        help="Extract embedded images from arkusz PDF; names include year and task number(s).",
    )
    img.add_argument(
        "--tasks-json",
        type=Path,
        required=True,
        help="Task set JSON (e.g. matura-app/src/data/tasks/pr_2020.json)",
    )
    img.add_argument(
        "--out-dir",
        type=Path,
        default=None,
        help="Output folder (default: matura-scraper/data/assets/matura/<level>/<year>/arkusz-images)",
    )
    img.add_argument("--pdf", type=Path, default=None, help="Override arkusz PDF path (else URL from JSON)")
    img.add_argument("--force", action="store_true", help="Overwrite existing image files")
    img.add_argument(
        "--render-task-pages",
        action="store_true",
        help="Also save each task's arkusz page as PNG (vectors/diagrams); CKE PDFs often have few embedded rasters",
    )
    img.add_argument("--dpi", type=int, default=160, help="DPI for --render-task-pages (default 160)")
    img.add_argument(
        "--task-page-crop",
        choices=["full", "content", "figure"],
        default="content",
        help="With --render-task-pages: full page, task stem (text+figure+options), or diagram-only crop",
    )
    img.add_argument(
        "--full-page-render",
        action="store_true",
        help="Shorthand for --task-page-crop full (wins if set together with --task-page-crop)",
    )
    img.add_argument(
        "--render-task-figures",
        action="store_true",
        help="Save diagram-only images as {year}_task<n>_figure.png (embedded bitmap if any, else vector bounds inside stem)",
    )
    img.add_argument(
        "--skip-embedded-rasters",
        action="store_true",
        help="Do not export PDF-embedded rasters ({year}_tasks_1-2_img00.png, page1 logos, table tiles). "
        "Use with --render-task-pages for only {year}_task<n>_pageXXX.png (and --render-task-figures if wanted).",
    )
```

## 3) Add handler (new function)

```python
def _handle_extract_arkusz_images(
    tasks_json: Path,
    out_dir: Path | None,
    pdf: Path | None,
    force: bool,
    skip_embedded_rasters: bool,
    render_task_pages: bool,
    dpi: int,
    full_page_render: bool,
    task_page_crop: str,
    render_task_figures: bool,
) -> int:
    if not tasks_json.is_file():
        console.print(f"[red]Not found: {tasks_json}[/red]")
        return 1
    if skip_embedded_rasters and not render_task_pages and not render_task_figures:
        console.print(
            "[red]Nothing to export: add --render-task-pages and/or --render-task-figures "
            "when using --skip-embedded-rasters.[/red]"
        )
        return 1
    source = ArkuszImageSource.from_json_path(tasks_json)
    level_lc = source.level.lower()
    resolved_out = (
        out_dir
        if out_dir is not None
        else DATA_DIR / "assets" / "matura" / level_lc / str(source.year) / "arkusz-images"
    )
    crop_mode: TaskPageCropMode = cast(TaskPageCropMode, "full" if full_page_render else task_page_crop)
    extract_arkusz_embedded_images(
        source,
        resolved_out,
        pdf_path=pdf,
        force=force,
        export_embedded_rasters=not skip_embedded_rasters,
        render_task_pages=render_task_pages,
        render_task_figures=render_task_figures,
        render_dpi=dpi,
        task_page_crop=crop_mode,
    )
    console.print(f"Output directory: {resolved_out}")
    return 0
```

`DATA_DIR` must be imported from `matura_scraper.config` (already typical for this CLI).

## 4) In `main()`: dispatch

```python
    if args.command == "extract-arkusz-images":
        return _handle_extract_arkusz_images(
            args.tasks_json,
            args.out_dir,
            args.pdf,
            args.force,
            args.skip_embedded_rasters,
            args.render_task_pages,
            args.dpi,
            args.full_page_render,
            args.task_page_crop,
            args.render_task_figures,
        )
```

Insert after other `if args.command ==` branches and before your next command.

## 5) Verify

From `matura-scraper` with `PYTHONPATH=src` or `uv run`:

```bash
matura-scraper extract-arkusz-images --help
```

See also `docs/extract-arkusz-images.md` in this folder.
