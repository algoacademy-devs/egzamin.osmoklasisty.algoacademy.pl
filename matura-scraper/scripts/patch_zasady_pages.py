import sys
import json
import pathlib

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "src"))
from matura_scraper.extractors.zasady import ZasadyExtractor

raw_dir = pathlib.Path(__file__).parent.parent / "data" / "raw" / "matura"
out_dir = pathlib.Path(__file__).parent.parent / "data" / "processed" / "matura"
ext = ZasadyExtractor()

for json_path in sorted(out_dir.glob("*.json")):
    stem = json_path.stem
    pdf_path = raw_dir / f"zasady_{stem}.pdf"
    if not pdf_path.exists():
        print(f"SKIP {stem}: zasady PDF not found")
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
    print(f"OK  {stem}: {patched}/{len(data['tasks'])} tasks patched")
