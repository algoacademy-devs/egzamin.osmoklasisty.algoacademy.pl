# This module deliberately embeds Unicode math characters (U+2212 MINUS SIGN,
# U+00D7 MULTIPLICATION SIGN, U+2032 PRIME, etc.) as substitution targets for
# Adobe Symbol font PUA codepoints. Those "ambiguous" characters are exactly
# what we want here — the whole point of `substitute_symbol_font_glyphs` is
# to produce proper math notation from the OCR'd PUA aliases.
# ruff: noqa: RUF001
from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Generic, TypeVar

T = TypeVar("T")


# Adobe Symbol font encoding (used by CKE PDFs that embed the Microsoft/Adobe
# Symbol font for mathematical notation). pdfplumber reads these as Private
# Use Area codepoints (U+F020..U+F0FF) instead of proper Unicode math chars,
# which makes the rubric unreadable for LLMs — e.g. "a\uf028b\uf029 = 0"
# instead of "a(b) = 0". 90 tasks across the 2015-2025 corpus are affected.
# See DEEP_AUDIT_PHASE2_2026-04-21.md §S1 F.
#
# Mapping covers the top 30 PUA glyphs observed in our corpus; rarer ones
# pass through unchanged (still readable-ish as PUA, but rendered as
# placeholder boxes in most fonts — an acceptable fallback).
#
# ruff ambiguous-char warnings (RUF001/RUF003) are intentionally suppressed
# here: the whole point of this table is to produce "ambiguous" Unicode math
# characters (minus sign U+2212, middle dot, prime, multiplication sign)
# that render correctly in math contexts, rather than their ASCII lookalikes.
_PUA_TO_UNICODE = {
    # Latin subset (PUA aliases of ASCII) — Symbol font encodes these in the
    # U+F020..U+F07E range in parallel with their ASCII equivalents.
    "\uf028": "(",
    "\uf029": ")",
    "\uf02b": "+",
    "\uf02d": "−",  # proper minus sign (U+2212); Polish math convention
    "\uf02f": "/",
    "\uf03c": "<",
    "\uf03d": "=",
    "\uf03e": ">",
    "\uf053": "S",  # capital S (reuse if actual glyph is Sigma this becomes wrong — see note below)
    # Math operators and relations (U+F0A0..U+F0FF range = Adobe Symbol)
    "\uf0a0": " ",  # non-breaking space
    "\uf0a2": "′",  # prime
    "\uf0a3": "≤",
    "\uf0a5": "∞",
    "\uf0ac": "÷",
    "\uf0b0": "°",
    "\uf0b1": "±",
    "\uf0b3": "≥",
    "\uf0b4": "×",
    "\uf0b7": "·",  # middle dot
    "\uf0b9": "≠",
    "\uf0c8": "∅",
    "\uf0ce": "∈",
    "\uf0cf": "∉",
    "\uf0d0": "∠",
    "\uf0d6": "√",
    "\uf0d7": "·",  # multiplication dot (second variant)
    "\uf0ef": "∇",  # gradient — rare, may show as empty
    "\uf072": "r",  # lowercase r (Symbol encodes Greek rho here but in context usually 'r')
    "\uf075": "u",  # lowercase u (same logic)
    # Large-bracket construction glyphs (F0E6..F0F9). These are stitched
    # vertically by the PDF renderer to form tall curly / square brackets
    # around multi-line formulas. In plain text they have no meaningful
    # representation, so we drop them entirely — the surrounding content
    # is what the LLM actually needs.
    "\uf0e6": "",
    "\uf0e7": "",
    "\uf0e8": "",
    "\uf0e9": "",
    "\uf0eb": "",
    "\uf0ec": "",
    "\uf0ed": "",
    "\uf0ee": "",
    "\uf0f6": "",
    "\uf0f7": "",
    "\uf0f8": "",
    "\uf0f9": "",
    "\uf0fb": "",
}


def substitute_symbol_font_glyphs(text: str) -> str:
    """Replace Adobe Symbol font PUA codepoints with real Unicode math chars.

    pdfplumber surfaces these as U+F0xx codepoints when the PDF embeds the
    Symbol font; downstream tools (LLMs, text search, UI) cannot interpret
    them. This applies a known-mapping substitution so rubrics become
    readable. See _PUA_TO_UNICODE for the mapping.
    """
    if not text:
        return text
    # Fast path: avoid the translation if no PUA codepoints present.
    if not any("\ue000" <= c <= "\uf8ff" for c in text):
        return text
    return text.translate({ord(k): v for k, v in _PUA_TO_UNICODE.items()})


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
    return substitute_symbol_font_glyphs(normalize_whitespace(page.extract_text() or ""))


def page_raw_text(page: Any) -> str:
    return substitute_symbol_font_glyphs(page.extract_text() or "")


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
