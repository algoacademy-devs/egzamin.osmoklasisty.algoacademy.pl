"""One-off: reformat osmoklasisty 2019 JSON and run extract_arkusz_images."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

import json
from matura_scraper.extract_arkusz_images import ArkuszImageSource, extract_arkusz_embedded_images

SCRAPER_ROOT = Path(__file__).resolve().parent.parent
IN_JSON = SCRAPER_ROOT / "data" / "processed" / "osmoklasisty" / "matematyka-2019.json"
OUT_JSON = SCRAPER_ROOT / "data" / "processed" / "osmoklasisty" / "matematyka-2019-source.json"
PDF_PATH = SCRAPER_ROOT / "data" / "raw" / "osmoklasisty" / "matematyka-2019-egzamin-osmoklasisty.pdf"
OUT_DIR = SCRAPER_ROOT / "data" / "assets" / "osmoklasisty" / "2019"

raw = json.loads(IN_JSON.read_text(encoding="utf-8"))

reformatted = {
    "year": 2019,
    "level": "PP",
    "pdf_urls": {
        "arkusz": "https://arkusze.pl/osmoklasisty/matematyka-2019-egzamin-osmoklasisty.pdf"
    },
    "tasks": [
        {"number": t["number"], "arkusz_pdf_page": t["pdf_page"]}
        for t in raw["tasks"]
    ],
}
OUT_JSON.write_text(json.dumps(reformatted, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Saved source JSON: {OUT_JSON}")

source = ArkuszImageSource.from_json_path(OUT_JSON)
written = extract_arkusz_embedded_images(
    source,
    OUT_DIR,
    pdf_path=PDF_PATH,
    render_task_pages=True,
    task_page_crop="content",
    render_dpi=160,
    force=True,
)
print(f"\nWritten: {len(written)} files to {OUT_DIR}")
