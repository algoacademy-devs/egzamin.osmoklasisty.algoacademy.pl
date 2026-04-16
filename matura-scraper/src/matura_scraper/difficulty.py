from __future__ import annotations

import math


def clamp_percent(percent: float) -> float:
    return max(2.0, min(98.0, percent))


def cke_percent_to_rating(percent: float) -> int:
    clamped = clamp_percent(percent)
    return round(1500 - 400 * math.log10(clamped / (100 - clamped)))
