from __future__ import annotations

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from matura_scraper.assets import TaskAsset


class MegaTag(StrEnum):
    ALGEBRA = "Algebra"
    FUNKCJE_CIAGI = "Funkcje_i_Ciągi"
    GEOMETRIA = "Geometria"
    DYSKRETNA = "Dyskretna"


class SubTag(StrEnum):
    LICZBY_RZECZYWISTE = "liczby_rzeczywiste"
    POTEGI_PIERWIASTKI_LOGARYTMY = "potęgi_pierwiastki_logarytmy"
    WYRAZENIA_ALGEBRAICZNE = "wyrażenia_algebraiczne"
    WIELOMIANY_WYRAZENIA_WYMIERNE = "wielomiany_wyrażenia_wymierne"
    ROWNANIA_NIEROWNOSCI = "równania_nierówności"
    WARTOSC_BEZWZGLEDNA_PARAMETRY = "wartość_bezwzględna_parametry"
    UKLADY_ROWNAN = "układy_równań"
    FUNKCJE_WLASNOSCI_WYKRESY = "funkcje_własności_wykresy"
    FUNKCJA_LINIOWA = "funkcja_liniowa"
    FUNKCJA_KWADRATOWA = "funkcja_kwadratowa"
    FUNKCJE_WYKLADNICZE_LOGARYTMICZNE = "funkcje_wykładnicze_logarytmiczne"
    CIAGI = "ciągi"
    GRANICE_SZEREGI = "granice_szeregi"
    RACHUNEK_ROZNICZKOWY = "rachunek_różniczkowy"
    OPTYMALIZACJA = "optymalizacja"
    TRYGONOMETRIA = "trygonometria"
    ROWNANIA_TRYGONOMETRYCZNE = "równania_trygonometryczne"
    PLANIMETRIA = "planimetria"
    GEOMETRIA_ANALITYCZNA = "geometria_analityczna"
    GEOMETRIA_WEKTOROWA_OKREGI = "geometria_wektorowa_okręgi"
    STEREOMETRIA = "stereometria"
    KOMBINATORYKA = "kombinatoryka"
    PRAWDOPODOBIENSTWO = "prawdopodobieństwo"
    PRAWDOPODOBIENSTWO_ZAAWANSOWANE = "prawdopodobieństwo_zaawansowane"
    STATYSTYKA = "statystyka"


class TaskType(StrEnum):
    CLOSED_ABCD = "closed_abcd"
    CLOSED_TF = "closed_tf"
    OPEN = "open"


class SourceFormula(StrEnum):
    F2015 = "F2015"
    F2023 = "F2023"


VALID_TAG_PAIRS: dict[MegaTag, frozenset[SubTag]] = {
    MegaTag.ALGEBRA: frozenset(
        {
            SubTag.LICZBY_RZECZYWISTE,
            SubTag.POTEGI_PIERWIASTKI_LOGARYTMY,
            SubTag.WYRAZENIA_ALGEBRAICZNE,
            SubTag.WIELOMIANY_WYRAZENIA_WYMIERNE,
            SubTag.ROWNANIA_NIEROWNOSCI,
            SubTag.WARTOSC_BEZWZGLEDNA_PARAMETRY,
            SubTag.UKLADY_ROWNAN,
        }
    ),
    MegaTag.FUNKCJE_CIAGI: frozenset(
        {
            SubTag.FUNKCJE_WLASNOSCI_WYKRESY,
            SubTag.FUNKCJA_LINIOWA,
            SubTag.FUNKCJA_KWADRATOWA,
            SubTag.FUNKCJE_WYKLADNICZE_LOGARYTMICZNE,
            SubTag.CIAGI,
            SubTag.GRANICE_SZEREGI,
            SubTag.RACHUNEK_ROZNICZKOWY,
            SubTag.OPTYMALIZACJA,
            SubTag.TRYGONOMETRIA,
            SubTag.ROWNANIA_TRYGONOMETRYCZNE,
        }
    ),
    MegaTag.GEOMETRIA: frozenset(
        {
            SubTag.PLANIMETRIA,
            SubTag.GEOMETRIA_ANALITYCZNA,
            SubTag.GEOMETRIA_WEKTOROWA_OKREGI,
            SubTag.STEREOMETRIA,
        }
    ),
    MegaTag.DYSKRETNA: frozenset(
        {
            SubTag.KOMBINATORYKA,
            SubTag.PRAWDOPODOBIENSTWO,
            SubTag.PRAWDOPODOBIENSTWO_ZAAWANSOWANE,
            SubTag.STATYSTYKA,
        }
    ),
}


class RawRequirementCode(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    code: str
    description: str = ""


class RawSprawozdanieTask(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    number: str
    cke_area: str
    cke_requirement: str
    cke_requirement_codes: list[RawRequirementCode] = Field(default_factory=list)
    cke_percent: float
    max_points: int | None = None
    pdf_page: int | None = None
    source_text: str = ""

    @property
    def primary_requirement_code(self) -> str | None:
        if not self.cke_requirement_codes:
            return None
        return self.cke_requirement_codes[0].code


class RawAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    number: str
    task_type: TaskType
    answer: str
    pdf_page: int | None = None
    source_text: str = ""
    grading_rubric: str = ""


class RawArkuszTask(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    number: str
    task_type: TaskType | None = None
    max_points: int | None = None
    stem_excerpt: str = ""
    pdf_page: int | None = None
    source_text: str = ""


class Task(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    id: str
    number: str
    title: str = ""
    task_type: TaskType
    max_points: int
    cke_percent: float = Field(ge=0.0, le=100.0)
    difficulty_rating: int
    mega_tag: MegaTag
    sub_tag: SubTag
    tag_refs: list[tuple[MegaTag, SubTag]] = Field(default_factory=list)
    cke_requirement: str
    cke_requirement_code: str
    cke_requirement_codes: list[str] = Field(default_factory=list)
    cke_area: str
    answer_key: str = ""
    solution_short: str = ""
    grading_rubric: str = ""
    arkusz_pdf_page: int | None = None
    zasady_pdf_page: int | None = None
    task_asset: TaskAsset | None = None
    pdf_page: int | None = None
    source_year: int
    source_level: str
    source_formula: str
    pdf_urls: dict[str, str]

    @field_validator("task_type", mode="before")
    @classmethod
    def parse_task_type(cls, value: object) -> object:
        if isinstance(value, str):
            return TaskType(value)
        return value

    @field_validator("mega_tag", mode="before")
    @classmethod
    def parse_mega_tag(cls, value: object) -> object:
        if isinstance(value, str):
            return MegaTag(value)
        return value

    @field_validator("sub_tag", mode="before")
    @classmethod
    def parse_sub_tag(cls, value: object) -> object:
        if isinstance(value, str):
            return SubTag(value)
        return value

    @field_validator("tag_refs", mode="before")
    @classmethod
    def parse_tag_refs(cls, value: object) -> object:
        if not isinstance(value, list):
            return value
        parsed_refs: list[tuple[MegaTag, SubTag]] = []
        for item in value:
            if isinstance(item, tuple):
                parsed_refs.append(item)
                continue
            if isinstance(item, list) and len(item) == 2:
                parsed_refs.append((MegaTag(item[0]), SubTag(item[1])))
                continue
            return value
        return parsed_refs

    @model_validator(mode="after")
    def validate_tag_pair(self) -> Task:
        allowed = VALID_TAG_PAIRS.get(self.mega_tag, frozenset())
        if self.sub_tag not in allowed:
            raise ValueError(f"{self.sub_tag} is not valid under {self.mega_tag}")
        seen_refs: set[tuple[MegaTag, SubTag]] = set()
        for tag_ref in self.tag_refs:
            ref_allowed = VALID_TAG_PAIRS.get(tag_ref[0], frozenset())
            if tag_ref[1] not in ref_allowed:
                raise ValueError(f"{tag_ref[1]} is not valid under {tag_ref[0]}")
            if tag_ref in seen_refs:
                raise ValueError(f"duplicate tag ref: {tag_ref}")
            seen_refs.add(tag_ref)
        if self.tag_refs and self.tag_refs[0] != (self.mega_tag, self.sub_tag):
            raise ValueError("tag_refs must start with the primary tag pair")
        return self


class ArkuszSharedInfoBlock(BaseModel):
    """Shared stem text in the arkusz that applies to several following tasks, e.g.
    ``Informacja do zadań 8.–10.`` with a common figure or data table. Not merged into
    each ``Task`` by default — consumers join by ``applies_to_task_numbers``."""

    model_config = ConfigDict(extra="forbid", strict=True)

    heading: str
    body: str
    applies_to_task_numbers: list[str] = Field(min_length=1)
    pdf_page: int | None = None


class TaskSet(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    source: str
    year: int
    level: str
    formula: str
    total_points: int
    task_count: int
    extracted_at: str
    pdf_urls: dict[str, str]
    tasks: list[Task]
    arkusz_shared_info: list[ArkuszSharedInfoBlock] = Field(default_factory=list)


class ParseWarning(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    message: str
    pdf_page: int | None = None
    task_number: str | None = None


class ExtractionReport(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    raw_tasks: list[RawSprawozdanieTask] = Field(default_factory=list)
    raw_answers: dict[str, RawAnswer] = Field(default_factory=dict)
    raw_arkusz_tasks: list[RawArkuszTask] = Field(default_factory=list)
    warnings: list[ParseWarning] = Field(default_factory=list)


__all__ = [
    "VALID_TAG_PAIRS",
    "ExtractionReport",
    "MegaTag",
    "ParseWarning",
    "RawAnswer",
    "RawArkuszTask",
    "RawRequirementCode",
    "RawSprawozdanieTask",
    "SourceFormula",
    "SubTag",
    "Task",
    "TaskSet",
    "TaskType",
]
