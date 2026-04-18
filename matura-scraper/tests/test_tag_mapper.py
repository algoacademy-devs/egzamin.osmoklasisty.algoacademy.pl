from __future__ import annotations

from matura_scraper.schemas import MegaTag, SubTag
from matura_scraper.tag_mapper import (
    CKE_TO_TAGS,
    map_cke_to_tag,
    map_requirement_codes,
    map_requirement_tag_refs,
)


def test_map_cke_to_tag_matches_exact_code() -> None:
    assert map_cke_to_tag("VII.2") == (MegaTag.FUNKCJE_CIAGI, SubTag.TRYGONOMETRIA)


def test_map_cke_to_tag_matches_prefix_code() -> None:
    assert map_cke_to_tag("XIII") == (MegaTag.FUNKCJE_CIAGI, SubTag.OPTYMALIZACJA)


def test_map_cke_to_tag_returns_none_for_unknown_code() -> None:
    assert map_cke_to_tag("Z.9") is None


def test_mapping_table_is_non_empty() -> None:
    assert len(CKE_TO_TAGS) >= 30


def test_map_requirement_codes_deduplicates_tag_pairs_in_order() -> None:
    mapped_codes = map_requirement_codes(["VII.2", "VII.2.1", "XIII", "XIII", "Z.9"])

    assert mapped_codes == [
        ("VII.2", (MegaTag.FUNKCJE_CIAGI, SubTag.TRYGONOMETRIA)),
        ("XIII", (MegaTag.FUNKCJE_CIAGI, SubTag.OPTYMALIZACJA)),
    ]


def test_map_requirement_tag_refs_uses_same_order_and_deduplication() -> None:
    assert map_requirement_tag_refs(["VII.2", "VII.2.1", "XIII", "XIII"]) == [
        (MegaTag.FUNKCJE_CIAGI, SubTag.TRYGONOMETRIA),
        (MegaTag.FUNKCJE_CIAGI, SubTag.OPTYMALIZACJA),
    ]


def test_map_requirement_tag_refs_keeps_distinct_specific_matches() -> None:
    assert map_requirement_tag_refs(["XIII", "XIII.4"]) == [
        (MegaTag.FUNKCJE_CIAGI, SubTag.OPTYMALIZACJA),
        (MegaTag.FUNKCJE_CIAGI, SubTag.RACHUNEK_ROZNICZKOWY),
    ]
