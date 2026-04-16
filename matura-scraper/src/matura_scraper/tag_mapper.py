from __future__ import annotations

import json
from collections.abc import Sequence
from pathlib import Path

from matura_scraper.config import MAPPINGS_DIR
from matura_scraper.schemas import MegaTag, SubTag


def _normalize_code(cke_code: str) -> str:
    return ".".join(part for part in cke_code.strip().upper().split(".") if part)


def _mapping_path() -> Path:
    return MAPPINGS_DIR / "cke_to_tags.json"


def _load_mapping() -> dict[str, tuple[MegaTag, SubTag]]:
    raw_text = _mapping_path().read_text(encoding="utf-8")
    raw_mapping = json.loads(raw_text)
    if not isinstance(raw_mapping, dict):
        raise ValueError("CKE mapping file must contain an object")

    mapping: dict[str, tuple[MegaTag, SubTag]] = {}
    for raw_code, raw_value in raw_mapping.items():
        if not isinstance(raw_code, str):
            raise ValueError("CKE mapping keys must be strings")
        if not isinstance(raw_value, list) or len(raw_value) != 2:
            raise ValueError(f"Invalid mapping entry for {raw_code!r}")
        mega_tag, sub_tag = raw_value
        if not isinstance(mega_tag, str) or not isinstance(sub_tag, str):
            raise ValueError(f"Invalid mapping entry for {raw_code!r}")
        mapping[_normalize_code(raw_code)] = (MegaTag(mega_tag), SubTag(sub_tag))
    return mapping


CKE_TO_TAGS = _load_mapping()


def map_cke_to_tag(cke_code: str) -> tuple[MegaTag, SubTag] | None:
    normalized = _normalize_code(cke_code)
    if normalized in CKE_TO_TAGS:
        return CKE_TO_TAGS[normalized]

    parts = normalized.split(".")
    while len(parts) > 1:
        parts = parts[:-1]
        prefix = ".".join(parts)
        if prefix in CKE_TO_TAGS:
            return CKE_TO_TAGS[prefix]

    for known_code, tag_pair in CKE_TO_TAGS.items():
        if normalized.startswith(known_code) or known_code.startswith(normalized):
            return tag_pair
    return None


def map_requirement_codes(
    requirement_codes: Sequence[str],
) -> list[tuple[str, tuple[MegaTag, SubTag]]]:
    mapped: list[tuple[str, tuple[MegaTag, SubTag]]] = []
    seen_pairs: set[tuple[MegaTag, SubTag]] = set()

    for code in requirement_codes:
        tag_pair = map_cke_to_tag(code)
        if tag_pair is None or tag_pair in seen_pairs:
            continue
        mapped.append((code, tag_pair))
        seen_pairs.add(tag_pair)
    return mapped


def map_requirement_tag_refs(requirement_codes: Sequence[str]) -> list[tuple[MegaTag, SubTag]]:
    return [tag_pair for _, tag_pair in map_requirement_codes(requirement_codes)]


def map_first_known_code(
    requirement_codes: Sequence[str],
) -> tuple[str, tuple[MegaTag, SubTag]] | None:
    mapped_codes = map_requirement_codes(requirement_codes)
    if not mapped_codes:
        return None
    return mapped_codes[0]
