from __future__ import annotations

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path
from typing import cast
from urllib.request import urlopen

import pdfplumber
from pydantic import BaseModel, ConfigDict, Field, field_validator

from matura_scraper.config import DATA_DIR, MAPPINGS_DIR
from matura_scraper.schemas import SourceFormula

CURRICULUM_SOURCE_REGISTRY_PATH = MAPPINGS_DIR / "curriculum_sources.json"
CURRICULUM_REQUIREMENTS_PATH = MAPPINGS_DIR / "curriculum_requirements.json"
CURRICULUM_RAW_DIR = DATA_DIR / "raw" / "curriculum"

SECTION_HEADER_RE = re.compile(r"^(?P<section_code>[IVXLCDM]+)\.\s*(?P<section_title>.+)$")
ITEM_RE = re.compile(r"^(?P<item_number>\d+)\)\s*(?P<body>.*)$")
WHITESPACE_RE = re.compile(r"\s+")
TASK_EXAMPLE_RE = re.compile(r"^Zadanie\s+\d+(?:\.\d+)?\.", re.IGNORECASE)
STOP_LINE_PREFIXES = (
    "ZASADY OCENIANIA",
    "ROZWIĄZANIE",
    "PRZYKŁADOWE ZADANIA",
    "PRZYKŁADOWE PEŁNE ROZWIĄZANIE",
    "INFORMATOR O EGZAMINIE MATURALNYM",
    "NR STRONY/STRON",
    "ZAKRES ZMIANY",
    "ANULOWANE LUB ZMODYFIKOWANE ZADANIA",
    "Z POWODU NIEZGODNOŚCI",
    "STRONA ",
)


class CurriculumLevel(StrEnum):
    PP = "PP"
    PR = "PR"


class CurriculumSource(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    source_key: str
    formula: SourceFormula
    level: CurriculumLevel
    applies_to_years: list[int]
    title: str
    pdf_url: str
    filename: str
    source_kind: str = "informator"

    @field_validator("formula", mode="before")
    @classmethod
    def parse_formula(cls, value: object) -> object:
        if isinstance(value, str):
            return SourceFormula(value)
        return value

    @field_validator("level", mode="before")
    @classmethod
    def parse_level(cls, value: object) -> object:
        if isinstance(value, str):
            return CurriculumLevel(value.upper())
        return value

    @property
    def raw_pdf_path(self) -> Path:
        return CURRICULUM_RAW_DIR / self.filename

    def pdf_path(self, raw_dir: Path | None = None) -> Path:
        return (raw_dir if raw_dir is not None else CURRICULUM_RAW_DIR) / self.filename


class CurriculumRequirement(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    source_key: str
    formula: SourceFormula
    level: CurriculumLevel
    applies_to_years: list[int]
    code: str
    section_code: str
    section_title: str
    item_number: str
    requirement_text: str
    raw_text: str

    @field_validator("formula", mode="before")
    @classmethod
    def parse_formula(cls, value: object) -> object:
        if isinstance(value, str):
            return SourceFormula(value)
        return value

    @field_validator("level", mode="before")
    @classmethod
    def parse_level(cls, value: object) -> object:
        if isinstance(value, str):
            return CurriculumLevel(value.upper())
        return value


class CurriculumRequirementsBundle(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    generated_at: str
    sources: list[CurriculumSource] = Field(default_factory=list)
    requirements: list[CurriculumRequirement] = Field(default_factory=list)
    summary: dict[str, int] = Field(default_factory=dict)


@dataclass(frozen=True, slots=True)
class CurriculumBuildResult:
    bundle: CurriculumRequirementsBundle
    output_path: Path | None = None


@dataclass(frozen=True, slots=True)
class CurriculumDownloadResult:
    source_key: str
    url: str
    path: Path
    action: str
    detail: str
    size_bytes: int | None = None


def load_curriculum_sources(path: Path | None = None) -> list[CurriculumSource]:
    registry_path = path if path is not None else CURRICULUM_SOURCE_REGISTRY_PATH
    payload = json.loads(registry_path.read_text(encoding="utf-8"))
    if not isinstance(payload, list):
        raise ValueError("Curriculum source registry must contain a list")
    return [CurriculumSource.model_validate(item) for item in payload]


def _normalize_whitespace(text: str) -> str:
    return WHITESPACE_RE.sub(" ", text).strip()


def _parse_section_header(line: str) -> tuple[str, str] | None:
    normalized = line.strip()
    if not normalized:
        return None
    normalized = normalized.removesuffix("Zdający:").strip()
    normalized = normalized.removesuffix(".").strip()
    match = SECTION_HEADER_RE.match(normalized)
    if match is None:
        return None
    section_code = match.group("section_code")
    section_title = _normalize_whitespace(match.group("section_title")).removesuffix(".")
    return section_code, section_title


def _parse_requirement_item(line: str) -> tuple[str, str] | None:
    match = ITEM_RE.match(line.strip())
    if match is None:
        return None
    return match.group("item_number"), match.group("body")


def _is_requirement_stop_line(line: str) -> bool:
    normalized = _normalize_whitespace(line).upper()
    if not normalized:
        return False
    if TASK_EXAMPLE_RE.match(normalized) is not None:
        return True
    return normalized.startswith(STOP_LINE_PREFIXES)


def _page_has_requirement_content(text: str) -> bool:
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if _parse_section_header(stripped) is not None:
            return True
        if _parse_requirement_item(stripped) is not None:
            return True
    return False


def _page_has_stop_marker(text: str) -> bool:
    return any(_is_requirement_stop_line(line) for line in text.splitlines())


def extract_pdf_text(pdf_path: Path) -> str:
    with pdfplumber.open(pdf_path) as pdf:
        pages: list[str] = []
        started = False
        for page in pdf.pages:
            page_text = page.extract_text() or ""
            if page_text.strip():
                if not started:
                    started = _page_has_requirement_content(page_text)
                    if not started:
                        continue
                pages.append(page_text)
    return "\n\n".join(pages)


def _fetch_url_bytes(url: str) -> bytes:
    with urlopen(url, timeout=60) as response:
        return cast(bytes, response.read())


def download_curriculum_pdfs(
    *,
    registry_path: Path | None = None,
    raw_dir: Path | None = None,
    force: bool = False,
    fetch_bytes: Callable[[str], bytes] = _fetch_url_bytes,
) -> list[CurriculumDownloadResult]:
    sources = load_curriculum_sources(registry_path)
    curriculum_raw_dir = raw_dir if raw_dir is not None else CURRICULUM_RAW_DIR
    curriculum_raw_dir.mkdir(parents=True, exist_ok=True)

    results: list[CurriculumDownloadResult] = []
    for source in sources:
        path = source.pdf_path(curriculum_raw_dir)
        if path.exists() and not force:
            results.append(
                CurriculumDownloadResult(
                    source_key=source.source_key,
                    url=source.pdf_url,
                    path=path,
                    action="skipped",
                    detail="already exists",
                    size_bytes=path.stat().st_size,
                )
            )
            continue

        try:
            payload = fetch_bytes(source.pdf_url)
        except OSError as exc:
            results.append(
                CurriculumDownloadResult(
                    source_key=source.source_key,
                    url=source.pdf_url,
                    path=path,
                    action="failed",
                    detail=str(exc),
                )
            )
            continue

        path.write_bytes(payload)
        results.append(
            CurriculumDownloadResult(
                source_key=source.source_key,
                url=source.pdf_url,
                path=path,
                action="downloaded",
                detail="ok",
                size_bytes=len(payload),
            )
        )
    return results


def extract_curriculum_requirements_from_text(
    source: CurriculumSource,
    text: str,
) -> list[CurriculumRequirement]:
    lines = [line.rstrip() for line in text.splitlines()]
    requirements: list[CurriculumRequirement] = []

    current_section_code: str | None = None
    current_section_title = ""
    current_section_heading = ""
    current_item_number: str | None = None
    current_item_lines: list[str] = []

    def flush_item() -> None:
        nonlocal current_item_number, current_item_lines
        if current_section_code is None or current_item_number is None or not current_item_lines:
            current_item_number = None
            current_item_lines = []
            return

        first_line = current_item_lines[0]
        parsed_item = _parse_requirement_item(first_line)
        body = parsed_item[1] if parsed_item is not None else first_line
        requirement_text = _normalize_whitespace(" ".join([body, *current_item_lines[1:]]))
        raw_text = "\n".join([current_section_heading, *current_item_lines]).strip()
        requirements.append(
            CurriculumRequirement(
                source_key=source.source_key,
                formula=source.formula,
                level=source.level,
                applies_to_years=source.applies_to_years,
                code=f"{current_section_code}.{current_item_number}",
                section_code=current_section_code,
                section_title=current_section_title,
                item_number=current_item_number,
                requirement_text=requirement_text,
                raw_text=raw_text,
            )
        )
        current_item_number = None
        current_item_lines = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        if _is_requirement_stop_line(stripped):
            flush_item()
            current_section_code = None
            current_section_title = ""
            current_section_heading = ""
            current_item_number = None
            current_item_lines = []
            continue

        section_header = _parse_section_header(stripped)
        if section_header is not None:
            flush_item()
            current_section_code, current_section_title = section_header
            current_section_heading = stripped
            current_item_number = None
            current_item_lines = []
            continue

        parsed_item = _parse_requirement_item(stripped)
        if parsed_item is not None and current_section_code is not None:
            flush_item()
            current_item_number, first_body = parsed_item
            current_item_lines = [f"{current_item_number}) {first_body}".rstrip()]
            continue

        if current_item_number is not None:
            current_item_lines.append(stripped)

    flush_item()
    return requirements


def extract_curriculum_requirements_from_pdf(
    source: CurriculumSource,
    pdf_path: Path,
) -> list[CurriculumRequirement]:
    return extract_curriculum_requirements_from_text(source, extract_pdf_text(pdf_path))


def collect_curriculum_requirements(
    *,
    registry_path: Path | None = None,
    raw_dir: Path | None = None,
    output_path: Path | None = None,
    text_loader: Callable[[Path], str] = extract_pdf_text,
    write_output: bool = True,
) -> CurriculumBuildResult:
    sources = load_curriculum_sources(registry_path)
    curriculum_raw_dir = raw_dir if raw_dir is not None else CURRICULUM_RAW_DIR
    missing_paths: list[Path] = []
    for source in sources:
        pdf_path = source.pdf_path(curriculum_raw_dir)
        if not pdf_path.exists():
            missing_paths.append(pdf_path)
    if missing_paths:
        missing_text = "\n".join(f"- {path}" for path in missing_paths)
        raise FileNotFoundError(
            f"Missing curriculum PDFs under data/raw/curriculum:\n{missing_text}"
        )

    requirements: list[CurriculumRequirement] = []
    for source in sources:
        pdf_path = source.pdf_path(curriculum_raw_dir)
        requirements.extend(
            extract_curriculum_requirements_from_text(source, text_loader(pdf_path))
        )

    bundle = CurriculumRequirementsBundle(
        generated_at=datetime.now(tz=UTC).isoformat(),
        sources=sources,
        requirements=requirements,
        summary={
            "sources_total": len(sources),
            "requirements_total": len(requirements),
        },
    )

    resolved_output_path = output_path if output_path is not None else CURRICULUM_REQUIREMENTS_PATH
    if write_output:
        resolved_output_path.parent.mkdir(parents=True, exist_ok=True)
        resolved_output_path.write_text(
            json.dumps(bundle.model_dump(mode="json"), ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    return CurriculumBuildResult(
        bundle=bundle,
        output_path=resolved_output_path if write_output else None,
    )


__all__ = [
    "CURRICULUM_RAW_DIR",
    "CURRICULUM_REQUIREMENTS_PATH",
    "CURRICULUM_SOURCE_REGISTRY_PATH",
    "CurriculumBuildResult",
    "CurriculumDownloadResult",
    "CurriculumLevel",
    "CurriculumRequirement",
    "CurriculumRequirementsBundle",
    "CurriculumSource",
    "collect_curriculum_requirements",
    "download_curriculum_pdfs",
    "extract_curriculum_requirements_from_pdf",
    "extract_curriculum_requirements_from_text",
    "extract_pdf_text",
    "load_curriculum_sources",
]
