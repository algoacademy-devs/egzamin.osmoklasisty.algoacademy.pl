"""Rasterize „Przykład N.” solution blocks from CKE sprawozdanie PDFs.

Output files: ``{year}__{task}__{attempt}.png`` (double underscores), where *task* is inferred
from the nearest preceding ``Zadanie X.``-style references in the document (heuristic).
"""

from __future__ import annotations

import io
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import fitz
import httpx
import pdfplumber
from pydantic import BaseModel, ConfigDict, Field
from rich.console import Console

console = Console()

_MAX_PRZYKLAD = 60
# ``Przykład N.`` or ``Przykładem N.`` (instrumental case section headers)
_PRZYKLAD_NUM_RE = re.compile(r"Przykład(?:em)?\s+(\d+)\s*\.")
_TOP_MARGIN_PT = 10.0
_BOTTOM_GAP_PT = 8.0
_FOOTER_FRAC = 0.72

_CONTEXT_TASK_RE = re.compile(
    r"(?:^|[\s(])(?:Zadanie|W zadaniu|w zadaniu|Do zadania|do zadania|"
    r"Zadania|z zadania|zadaniu)\s+(\d+(?:\.\d+)?)\s*\.",
    re.IGNORECASE | re.MULTILINE,
)


class _TasksJson(BaseModel):
    model_config = ConfigDict(extra="ignore")

    year: int
    level: str = "PR"
    pdf_urls: dict[str, str] = Field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class SprawozdanieSource:
    year: int
    level: str
    sprawozdanie_url: str

    @classmethod
    def from_json_path(cls, path: Path) -> SprawozdanieSource:
        raw = json.loads(path.read_text(encoding="utf-8"))
        parsed = _TasksJson.model_validate(raw)
        url = parsed.pdf_urls.get("sprawozdanie", "")
        if not url:
            raise ValueError("tasks JSON has no pdf_urls.sprawozdanie")
        return cls(year=parsed.year, level=parsed.level, sprawozdanie_url=url)


def _open_pdf(url_or_path: str) -> tuple[fitz.Document, Path | None]:
    if url_or_path.startswith("http://") or url_or_path.startswith("https://"):
        console.print(f"Downloading sprawozdanie PDF...\n{url_or_path}")
        with httpx.Client(follow_redirects=True, timeout=120.0) as client:
            response = client.get(url_or_path)
            response.raise_for_status()
        doc = fitz.open(stream=response.content, filetype="pdf")
        return doc, None
    path = Path(url_or_path)
    if not path.is_file():
        raise FileNotFoundError(f"PDF not found: {path}")
    return fitz.open(path), None


def _sanitize_task_number(task: str) -> str:
    return task.replace(".", "_")


def _footer_top(page: Any) -> float:
    hits = page.search("Strona") or []
    best = 0.0
    h = float(page.height)
    for hit in hits:
        t = float(hit.get("top", 0))
        if t > h * _FOOTER_FRAC:
            best = max(best, t)
    return best - _BOTTOM_GAP_PT if best > 0 else h - 36.0


def _context_text_before(pl_pages: list[Any], page_idx: int, cutoff_top: float) -> str:
    parts: list[str] = []
    for j in range(page_idx):
        parts.append(pl_pages[j].extract_text() or "")
    words = pl_pages[page_idx].extract_words() or []
    for w in sorted(words, key=lambda x: (float(x.get("top", 0)), float(x.get("x0", 0)))):
        if float(w.get("top", 0)) < cutoff_top - 1.0:
            parts.append(str(w.get("text", "")))
    return "\n".join(parts)


def _infer_task(text: str) -> str | None:
    hits = list(_CONTEXT_TASK_RE.finditer(text))
    if not hits:
        return None
    return hits[-1].group(1)


@dataclass(slots=True)
class _PrzykladHit:
    page_idx: int  # 0-based
    attempt: int
    top: float
    bottom: float


def _hit_for_przyklad_on_page(page: Any, attempt: int) -> dict[str, float] | None:
    """Prefer section header ``Przykład N.``; else ``Przykładem N.``."""
    for label in (f"Przykład {attempt}.", f"Przykładem {attempt}."):
        hits = page.search(label)
        if hits:
            return hits[0]
    return None


def _collect_przyklad_hits(pl_pages: list[Any]) -> list[_PrzykladHit]:
    found: list[_PrzykladHit] = []
    for page_idx, page in enumerate(pl_pages):
        text = page.extract_text() or ""
        candidates = {int(m.group(1)) for m in _PRZYKLAD_NUM_RE.finditer(text)}
        for attempt in sorted(n for n in candidates if 1 <= n <= _MAX_PRZYKLAD):
            hit = _hit_for_przyklad_on_page(page, attempt)
            if hit is None:
                continue
            found.append(
                _PrzykladHit(
                    page_idx=page_idx,
                    attempt=attempt,
                    top=float(hit["top"]),
                    bottom=float(hit["bottom"]),
                )
            )
    found.sort(key=lambda h: (h.page_idx, h.top))
    return found


def extract_sprawozdanie_solution_images(
    source: SprawozdanieSource,
    out_dir: Path,
    *,
    pdf_path: Path | str | None = None,
    force: bool = False,
    dpi: int = 160,
) -> list[Path]:
    """Write ``{year}__{task}__{attempt}.png`` into ``out_dir``."""
    pdf_ref = str(pdf_path) if pdf_path is not None else source.sprawozdanie_url
    out_dir.mkdir(parents=True, exist_ok=True)

    doc, tmp = _open_pdf(pdf_ref)
    written: list[Path] = []
    manifest_rows: list[dict[str, object]] = []
    last_task = "0"

    try:
        pdf_bytes = doc.tobytes()
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf_pb:
            pl_pages = list(pdf_pb.pages)
            hits = _collect_przyklad_hits(pl_pages)
            for i, hit in enumerate(hits):
                page = pl_pages[hit.page_idx]
                page_h = float(page.height)
                page_w = float(page.width)
                y0 = max(0.0, hit.top - _TOP_MARGIN_PT)
                if i + 1 < len(hits) and hits[i + 1].page_idx == hit.page_idx:
                    y1 = min(page_h, hits[i + 1].top - _BOTTOM_GAP_PT)
                else:
                    y1 = min(page_h, _footer_top(page))
                y1 = max(y1, y0 + 24.0)

                ctx = _context_text_before(pl_pages, hit.page_idx, hit.top)
                inferred = _infer_task(ctx)
                if inferred is not None:
                    last_task = inferred
                task_raw = last_task
                task_safe = _sanitize_task_number(task_raw)
                fname = f"{source.year}__{task_safe}__{hit.attempt}.png"
                dest = out_dir / fname

                row: dict[str, object] = {
                    "file": fname,
                    "year": source.year,
                    "task_inferred": task_raw,
                    "attempt": hit.attempt,
                    "pdf_page": hit.page_idx + 1,
                    "clip_pdf": [0.0, y0, page_w, y1],
                }
                if dest.exists() and not force:
                    console.print(f"[dim]skip (exists): {fname}[/dim]")
                    manifest_rows.append(row)
                    continue

                fitz_page = doc[hit.page_idx]
                clip = fitz.Rect(0.0, y0, page_w, y1) & fitz_page.rect
                pix = fitz_page.get_pixmap(dpi=dpi, alpha=False, clip=clip)
                pix.save(str(dest))
                written.append(dest)
                row["width"] = pix.width
                row["height"] = pix.height
                manifest_rows.append(row)
                console.print(f"[green]wrote[/green] {fname}")

    finally:
        doc.close()
        if tmp is not None:
            tmp.unlink(missing_ok=True)

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {"year": source.year, "level": source.level, "solutions": manifest_rows},
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    console.print(f"[green]manifest[/green] {manifest_path}")
    return written
