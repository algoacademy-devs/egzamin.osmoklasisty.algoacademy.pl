# Scraper: modules required by `extract_tasks_from_arkusze`

`images.py` imports:

- `matura_scraper.task_figure_clip` — `compute_vector_figure_rect`, `figure_export_clip`, `pick_embedded_image_in_stem`
- `matura_scraper.task_region_crop` — `clip_rect_to_fitz`, `compute_task_clip_rect`

`DATA_DIR` from `matura_scraper.config` is only used in **`cli.py`** (default `--out-dir`); **`images.py` does not import `config`**.

These files must exist in the target branch’s `matura_scraper` package. They are **not** duplicated in this bundle (unchanged, shared with the main pipeline).

Python libraries (from `matura-scraper` / `uv`): `pymupdf` (`fitz`), `pdfplumber`, `httpx`, `pydantic`, `rich`.

## CLI

`cli.py` is not fully bundled (it is large and shared with other subcommands). Apply **`CLI_ARKUSZ_IMAGES.md`** to register `extract-arkusz-images` in your `argparse` setup and `main()` dispatch.
