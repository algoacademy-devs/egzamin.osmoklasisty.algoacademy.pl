from __future__ import annotations

import math

from matura_scraper.difficulty import cke_percent_to_rating


def test_cke_percent_to_rating_center_point() -> None:
    assert cke_percent_to_rating(50) == 1500


def test_cke_percent_to_rating_clamps_to_bounds() -> None:
    assert cke_percent_to_rating(0) == cke_percent_to_rating(2)
    assert cke_percent_to_rating(100) == cke_percent_to_rating(98)


def test_cke_percent_to_rating_matches_formula() -> None:
    for percent in (37, 43, 51, 65, 73, 84, 91):
        clamped = max(2.0, min(98.0, percent))
        expected = round(1500 - 400 * math.log10(clamped / (100 - clamped)))
        assert cke_percent_to_rating(percent) == expected
