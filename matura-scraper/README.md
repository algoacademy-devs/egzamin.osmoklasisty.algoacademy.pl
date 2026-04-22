# matura-scraper

Pipeline for extracting matura matematyka PP tasks from CKE PDFs into structured JSON.

## Workflow

1. Download the required PDFs manually into `data/raw/matura/`.
2. Run `uv run matura-scraper check-downloads` to verify inputs.
3. Run `uv run matura-scraper run --year 2025 --level PP` or `uv run matura-scraper run --all`.
4. Review the JSON output under `data/processed/matura/`.

## Commands

```bash
uv sync
uv sync --extra dev

uv run matura-scraper check-downloads
uv run matura-scraper run --year 2025 --level PP
uv run matura-scraper run --all
uv run matura-scraper extract --year 2025
uv run matura-scraper validate --year 2025
uv run matura-scraper stats
uv run ruff check src/ tests/
uv run ruff format src/ tests/
uv run mypy src/
uv run pytest
```

Raster images and cropped page PNGs from the arkusz PDF: **[docs/extract-arkusz-images.md](docs/extract-arkusz-images.md)** (`extract-arkusz-images`).

## Notes

- Raw PDFs are intentionally not auto-downloaded because CKE/OKE often block scripted fetches.
- `data/raw/` stays out of git; `data/mappings/` and `data/processed/` are tracked.
- The pipeline is designed to warn on imperfect extraction instead of crashing the whole run.
