# Sprawozdanie Extraction — how to regenerate PNGs locally

**Status:** PNG output files are **gitignored** (`*.png` rule). They live under
`matura-scraper/data/assets/matura/**/sprawozdanie/solution/*.png` and are
**fully regeneratable** from source PDFs + the per-year scripts in this repo.

**Why gitignored:** 828 PNGs × ~312 KB avg = ~254 MB. Inflating repo clone
size for something fully regeneratable is a net loss. Individual `examples.json`
manifests ARE committed (text, small, ~500 KB total across all 20 year×level
manifests) — they're your reliable reference for what should exist.

---

## Quick regen — all years, all levels

```bash
# Prerequisites (one-time)
cd matura-scraper
uv sync --extra dev

# Download source sprawozdania PDFs if missing (~190 MB, gitignored)
SSL_CERT_FILE=$(uv run python -c "import certifi;print(certifi.where())") \
  uv run matura-scraper download --level ALL

# Regenerate ALL per-year extracts (idempotent — skips existing PNGs unless --force)
for YEAR in 2015 2016 2017 2019 2021 2022 2023 2024 2025; do
  uv run python scripts/per_year/extract_sprawozdanie_${YEAR}.py
done

# 2018 and 2020 use Maisho's universal extractor (fits both)
uv run matura-scraper extract-sprawozdanie-solutions \
  --tasks-json data/processed/matura/pp_2018.json \
  --pdf data/raw/matura/sprawozdanie_2018.pdf

uv run matura-scraper extract-sprawozdanie-solutions \
  --tasks-json data/processed/matura/pp_2020.json \
  --pdf data/raw/matura/sprawozdanie_2020.pdf
```

---

## What you should get

After full regeneration you should see roughly these counts (verify against
the committed `examples.json` manifests which carry the canonical numbers):

| Year | PP PNGs | PR PNGs | Total |
|------|---------|---------|-------|
| 2015 |   18    |   13    |   31  |
| 2016 |   23    |   11    |   34  |
| 2017 |   22    |   31    |   53  |
| 2018 |   41    |    0    |   41  | (Maisho's extractor — PR gap, see below)
| 2019 |   38    |   28    |   66  |
| 2020 |   27    |   36    |   63  | (Maisho's extractor)
| 2021 |   47    |   88    |  135  |
| 2022 |   51    |   37    |   88  |
| 2023 |   46    |   65    |  111  |
| 2024 |   23    |   88    |  111  |
| 2025 |   33    |   62    |   95  |
|**SUM** | **369** | **459** | **828** |

Total size on disk: ~254 MB. Average file size: ~312 KB, range 20 KB – 2 MB.

## Verify your regen worked

```bash
# Count total PNGs
find matura-scraper/data/assets/matura -name "*.png" | wc -l  # expect 828

# Count examples across all manifests
python3 -c "
import json, pathlib
total = sum(
  len(json.load(open(p))['examples'])
  for p in pathlib.Path('matura-scraper/data/assets/matura').rglob('examples.json')
)
print(f'Total examples: {total}')  # expect 436
"
```

If numbers are off by >5% — something's wrong. Check logs per year.

---

## Why so many per-year scripts?

CKE sprawozdanie PDF format drifted across years. Quirks documented in each
script's docstring. Highlights:

- **2015/2016** — no `ANALIZA JAKOŚCIOWA` banner; two-column layout with
  side-by-side Przykłady; banner leading digit (`N Sprawozdanie z egzaminu
  maturalnego 2015`).
- **2017** — mixed PP+PR narrative under one "Poziom rozszerzony" banner;
  task-refs are inline-prose ("w przykładzie 8. zdający..."); requires
  hand-verified Przykład→task mapping table (encoded in script).
- **2018, 2020** — Maisho's universal `extract_sprawozdanie_solutions.py`
  works. Solutions framed by vector rects. Use directly.
- **2019** — no R-suffix, single 1-56 numbering, no section banners;
  "problem pod lupą" inserts PP zad 33 mid-PR narrative — static range
  mapping {PP: 1-20 + 45-54, PR: 21-44 + 55-56}.
- **2021** — no R-suffix; PR Przykłady start at 25 not 1; cross-level
  narrative (PP zad 31 student papers in PR section); section-range guards.
- **2022** — PR uses `Przykład NR.` suffix (R = Rozszerzony); raster
  images in `page.images` instead of vector rects.
- **2023** — bare `Przykład 20` without trailing period on one page;
  dotted task_ids like `matura_pp_2023_31.2` handled.
- **2024, 2025** — raster-image-anchored like 2022; no R-suffix.

Each year-specific script is self-contained. If CKE publishes future years
(2026+), fork the closest-matching existing script and adapt.

## Known gaps

- **2018 PR**: Maisho's universal extractor gave 0 PNGs for PR side of 2018
  (PP extraction worked, 41 PNGs). A 2018-specific script would close this
  gap — not yet written. Effort: ~15 min by forking 2022 template.
- **cke_points extraction**: only 6/428 entries (1.4%) have auto-detected
  CKE points. Confirmed CKE sprawozdanie commentary is qualitative, not
  quantitative — expected_points for grading eval must come from LLM
  cross-model agreement (see `docs/sprawozdanie-extraction-audit-2026-04-22.md`).

## File layout summary

```
matura-scraper/
├── data/
│   ├── raw/matura/
│   │   └── sprawozdanie_YYYY.pdf              # source, gitignored (~190 MB)
│   └── assets/matura/
│       ├── pp/YYYY/sprawozdanie/
│       │   ├── solution/YYYY__pp__{task}__{n}_{NN}.png  # gitignored
│       │   ├── examples.json                   # COMMITTED — metadata + commentary
│       │   └── manifest.json                   # Maisho's old output (superseded)
│       └── pr/YYYY/sprawozdanie/               # same structure
├── scripts/
│   ├── extract_sprawozdanie_commentary.py     # universal text-only extractor
│   └── per_year/
│       └── extract_sprawozdanie_YYYY.py       # 9 year-specific scripts
└── src/matura_scraper/
    └── extract_sprawozdanie_solutions.py      # Maisho's original (2018+2020)
```

## Related docs

- [`docs/sprawozdanie-extraction-audit-2026-04-22.md`](../../docs/sprawozdanie-extraction-audit-2026-04-22.md)
  — audit + root-cause analysis for format variance
- [`matura-app/docs/grading-prompt-cke-insights.md`](../../matura-app/docs/grading-prompt-cke-insights.md)
  — CKE reasoning patterns mined from 287 commentaries
- [`matura-scraper/docs/EXTRACTION_EDGE_CASES.md`](EXTRACTION_EDGE_CASES.md)
  — edge cases discovered during extraction
