"""Download missing zasady PDFs and patch zasady_pdf_page into all processed JSON files."""
import json
import pathlib
import ssl
import sys
import urllib.request

import certifi

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "src"))
from matura_scraper.extractors.zasady import ZasadyExtractor

RAW_DIR = pathlib.Path(__file__).parent.parent / "data" / "raw" / "matura"
OUT_DIR = pathlib.Path(__file__).parent.parent / "data" / "processed" / "matura"
MAPPINGS = pathlib.Path(__file__).parent.parent / "data" / "mappings" / "sources.json"

sources = json.loads(MAPPINGS.read_text(encoding="utf-8"))
ssl_ctx = ssl.create_default_context(cafile=certifi.where())

for key, src in sources.items():
    url = src.get("pdf_urls", {}).get("zasady", "")
    if not url:
        print(f"SKIP {key}: no zasady URL")
        continue
    dest = RAW_DIR / f"zasady_{key}.pdf"
    if not dest.exists():
        print(f"DL   {key} ...", end=" ", flush=True)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, context=ssl_ctx, timeout=60) as r:
                dest.write_bytes(r.read())
            print("done")
        except Exception as e:
            print(f"FAIL: {e}")
            continue
    else:
        print(f"HAVE {key}")

print("\nPatching JSON files...")
ext = ZasadyExtractor()

for json_path in sorted(OUT_DIR.glob("*.json")):
    stem = json_path.stem
    pdf_path = RAW_DIR / f"zasady_{stem}.pdf"
    if not pdf_path.exists():
        print(f"SKIP {stem}: zasady PDF missing")
        continue

    raw_answers = ext.extract(pdf_path)
    zasady_pages = {num: ra.pdf_page for num, ra in raw_answers.items() if ra.pdf_page is not None}

    data = json.loads(json_path.read_text(encoding="utf-8"))
    patched = 0
    for task in data["tasks"]:
        page = zasady_pages.get(task["number"])
        if page is not None:
            task["zasady_pdf_page"] = page
            patched += 1
        else:
            task.setdefault("zasady_pdf_page", None)

    json_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"OK   {stem}: {patched}/{len(data['tasks'])} tasks")
