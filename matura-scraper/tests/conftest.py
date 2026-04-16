from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal


@dataclass(slots=True)
class FakePage:
    tables: list[list[list[str]]] | None = None
    text: str = ""

    def extract_tables(self) -> list[list[list[str]]]:
        return self.tables or []

    def extract_text(self) -> str:
        return self.text


class FakePdf:
    def __init__(self, pages: list[FakePage]) -> None:
        self.pages = pages
        self.closed = False

    def __enter__(self) -> FakePdf:
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> Literal[False]:
        self.closed = True
        return False
