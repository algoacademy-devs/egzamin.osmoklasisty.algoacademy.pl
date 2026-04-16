from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Generic, TypeVar

T = TypeVar("T")


class BasePdfExtractor(ABC, Generic[T]):
    @abstractmethod
    def extract(self, pdf_path: Path) -> T:
        raise NotImplementedError


def open_pdf(pdf_path: Path) -> Any:
    import pdfplumber

    return pdfplumber.open(pdf_path)


def normalize_whitespace(text: str) -> str:
    return " ".join(text.replace("\u00ad", "").split())


def page_text(page: Any) -> str:
    return normalize_whitespace(page.extract_text() or "")


def page_raw_text(page: Any) -> str:
    return page.extract_text() or ""


def page_lines(page: Any) -> list[str]:
    text = page_raw_text(page)
    return [line.strip() for line in text.splitlines() if line.strip()]


def flatten_table(table: list[list[str | None]]) -> list[str]:
    rows: list[str] = []
    for row in table:
        parts = [cell.strip() for cell in row if cell and cell.strip()]
        if parts:
            rows.append(" | ".join(parts))
    return rows


def maybe_int(text: str) -> int | None:
    stripped = text.strip()
    if not stripped.isdigit():
        return None
    return int(stripped)
