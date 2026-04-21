"""Tests for shared extractor utilities in base.py.

Same rationale as base.py: this file uses Unicode math characters as expected
substitution targets (parens, minus sign, math element-of, etc.) — those are
the correct values to assert against, not their ASCII lookalikes.
"""

# ruff: noqa: RUF001
from __future__ import annotations

from matura_scraper.extractors.base import (
    _PUA_TO_UNICODE,
    substitute_symbol_font_glyphs,
)


def test_substitute_symbol_font_glyphs_replaces_common_math_chars() -> None:
    """Adobe Symbol font PUA aliases must map to readable Unicode. Covers
    the top glyphs observed in CKE PDFs (parens, plus, minus, equals,
    inequalities) so grading rubric text stays usable by LLMs and humans."""
    # Mirrors the pattern in pr_2020 #6 rubric before the fix.
    text = "a\uf028b\uf029 \uf03d 0, x \uf03e \uf02d1, y \uf0ce \uf028\uf02d2,\uf02d1\uf029"
    cleaned = substitute_symbol_font_glyphs(text)
    assert cleaned == "a(b) = 0, x > −1, y ∈ (−2,−1)"


def test_substitute_symbol_font_glyphs_drops_bracket_construction_pieces() -> None:
    """Large-bracket glyphs (U+F0E6..U+F0F9) are vertical stitch pieces with
    no standalone meaning in plain text — they must be dropped, not
    preserved as placeholder boxes."""
    text = "\uf0e6\n  x = 1\n\uf0e8"  # ⎧ x = 1 ⎩ — multi-line curly brace
    cleaned = substitute_symbol_font_glyphs(text)
    assert cleaned == "\n  x = 1\n"


def test_substitute_symbol_font_glyphs_preserves_regular_text() -> None:
    """Regression guard: text without PUA codepoints must pass through
    byte-for-byte (fast-path should skip the translate call)."""
    text = "Regular text with Polish: żółć, √2 = 1.41..., a ∈ (−∞, 0)"
    assert (
        substitute_symbol_font_glyphs(text) is text or substitute_symbol_font_glyphs(text) == text
    )


def test_substitute_symbol_font_glyphs_handles_empty_and_none_like() -> None:
    """Defensive: empty string and single PUA char without surrounding text."""
    assert substitute_symbol_font_glyphs("") == ""
    assert substitute_symbol_font_glyphs("\uf028") == "("


def test_substitute_symbol_font_glyphs_leaves_unmapped_pua_alone() -> None:
    """PUA codepoints not in our mapping table pass through unchanged.
    Acceptable fallback — still better than crashing or over-cleaning."""
    # U+F010 is in PUA but not mapped (very rare, not observed in corpus).
    text = "x\uf010y"
    assert substitute_symbol_font_glyphs(text) == "x\uf010y"


def test_pua_mapping_covers_known_high_frequency_glyphs() -> None:
    """Guard: confirm the mapping dict has entries for the top-frequency
    glyphs observed in the 2026-04-21 corpus scan. If any of these become
    unmapped (e.g. from a typo during edit), this test catches it."""
    required = [
        "\uf028",
        "\uf029",
        "\uf02b",
        "\uf02d",
        "\uf03d",
        "\uf03c",
        "\uf03e",
        "\uf0b7",
        "\uf0ce",
        "\uf0d7",
        "\uf0a5",
    ]
    for glyph in required:
        assert glyph in _PUA_TO_UNICODE, f"missing PUA mapping: U+{ord(glyph):04X}"
