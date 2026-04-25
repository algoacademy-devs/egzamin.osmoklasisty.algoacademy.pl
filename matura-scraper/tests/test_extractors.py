from __future__ import annotations

from pathlib import Path

import pytest
from conftest import FakePage, FakePdf


def test_extract_sprawozdanie_prefers_table_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import sprawozdanie as sprawozdanie_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text="TABELA 5 Poziom wykonania zadania",
                tables=[
                    [
                        ["1", "I", "I.4 stosuje potegi", "71"],
                        ["12.1", "II", "V.9 odczytuje z wykresu", "65"],
                    ]
                ],
            )
        ]
    )
    monkeypatch.setattr(sprawozdanie_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = sprawozdanie_module.extract_sprawozdanie(Path("sprawozdanie_2025.pdf"))

    assert len(tasks) == 2
    assert tasks[0].number == "1"
    assert tasks[0].cke_percent == 71
    assert tasks[1].number == "12.1"
    assert tasks[1].cke_area == "II"


def test_extract_sprawozdanie_falls_back_to_text(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import sprawozdanie as sprawozdanie_module

    fake_pdf = FakePdf(
        [
            FakePage(
                tables=[],
                text=("TABELA 5 Poziom wykonania zadania\n2 | III | I.9 logarytmy | 80\n14.2 | IV | VI.4 ciagi | 51"),
            )
        ]
    )
    monkeypatch.setattr(sprawozdanie_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = sprawozdanie_module.extract_sprawozdanie(Path("sprawozdanie_2023.pdf"))

    assert [task.number for task in tasks] == ["2", "14.2"]
    assert [task.cke_percent for task in tasks] == [80, 51]


def test_extract_sprawozdanie_skips_non_task_pages(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import sprawozdanie as sprawozdanie_module

    fake_pdf = FakePdf(
        [
            FakePage(text="Sprawozdanie za rok 2025\nWstęp\nBez tabeli z zadaniami."),
            FakePage(
                text="TABELA 5. POZIOM WYKONANIA ZADAŃ\n1. I.4 opis | 71",
                tables=[[["1", "I", "I.4 opis", "71"]]],
            ),
        ]
    )
    monkeypatch.setattr(sprawozdanie_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = sprawozdanie_module.extract_sprawozdanie(Path("sprawozdanie_2025.pdf"))

    assert [task.number for task in tasks] == ["1"]


def test_extract_sprawozdanie_ignores_rows_without_codes_or_bad_percent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import sprawozdanie as sprawozdanie_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text="TABELA 5 Poziom wykonania zadania",
                tables=[
                    [
                        ["1", "II", "Rozporządzenie ministra", "87"],
                        ["19", "", "19 porażeniem dziecięcym", "627"],
                        ["2", "III", "I.9 logarytmy", "80"],
                    ]
                ],
            )
        ]
    )
    monkeypatch.setattr(sprawozdanie_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = sprawozdanie_module.extract_sprawozdanie(Path("sprawozdanie_2025.pdf"))

    assert [task.number for task in tasks] == ["2"]


def test_extract_sprawozdanie_handles_legacy_codes_and_page_continuation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import sprawozdanie as sprawozdanie_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text="Poziom podstawowy\nTABELA 5 Poziom wykonania zadania",
                tables=[
                    [
                        [
                            "18.",
                            "II",
                            "SP9. Wielokąty. Zdający ustala trójkąt (SP9.2).",
                            "66",
                        ],
                        [
                            "3.",
                            "III",
                            "10. Prawdopodobieństwo. Zdający korzysta z twierdzenia (10.R.3)",
                            "80",
                        ],
                        [
                            "14.",
                            "II",
                            "6. Trygonometria. Zdający stosuje proste zależności:",
                            "72",
                        ],
                    ]
                ],
            ),
            FakePage(
                text="sin2a + cos2a = 1 (6.4).",
                tables=[
                    [
                        ["", "", "sin2a + cos2a = 1 (6.4).", ""],
                        ["15.", "IV", "7. Planimetria. Zdający stosuje kąty (7.1).", "86"],
                    ]
                ],
            ),
        ]
    )
    monkeypatch.setattr(sprawozdanie_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = sprawozdanie_module.extract_sprawozdanie(
        Path("sprawozdanie_2017.pdf"),
        level="PP",
    )

    codes_by_number = {task.number: [code.code for code in task.cke_requirement_codes] for task in tasks}
    assert codes_by_number["18"] == ["SP9.2"]
    assert codes_by_number["3"] == ["R10.3"]
    assert codes_by_number["14"] == ["6.4"]
    assert "sin2a + cos2a" in tasks[2].cke_requirement


def test_extract_sprawozdanie_filters_pp_and_pr_sections(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import sprawozdanie as sprawozdanie_module

    fake_pdf = FakePdf(
        [
            FakePage(text="Wstęp bez tabeli i bez sekcji."),
            FakePage(
                text="Poziom podstawowy\nTABELA 5 Poziom wykonania zadań",
                tables=[
                    [
                        ["1", "I", "I.4 stosuje potegi", "71"],
                        ["2", "II", "II.1 opisuje zaleznosci", "65"],
                    ]
                ],
            ),
            FakePage(
                text="Poziom rozszerzony\nTABELA 10 Poziom wykonania zadań",
                tables=[
                    [
                        ["1", "III", "IX.1 geometria analityczna", "44"],
                        ["12.1", "IV", "XIII.4 optymalizacja", "38"],
                    ]
                ],
            ),
        ]
    )
    monkeypatch.setattr(sprawozdanie_module.pdfplumber, "open", lambda _path: fake_pdf)

    pp_tasks = sprawozdanie_module.extract_sprawozdanie(
        Path("sprawozdanie_2025.pdf"),
        level="PP",
    )
    pr_tasks = sprawozdanie_module.extract_sprawozdanie(
        Path("sprawozdanie_2025.pdf"),
        level="PR",
    )

    assert [task.number for task in pp_tasks] == ["1", "2"]
    assert [task.cke_percent for task in pp_tasks] == [71, 65]
    assert [task.number for task in pr_tasks] == ["1", "12.1"]
    assert [task.cke_percent for task in pr_tasks] == [44, 38]


def test_extract_zasady_returns_answer_map(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 1. (0-1)\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "B C\n"
                    "Zadanie 2. (0-1)\n"
                    "Rozwiązanie\n"
                    "P, F, P\n"
                    "Zadanie 12.1. (0-1)\n"
                    "Rozwiązanie\n"
                    "x = 3\n"
                    "Zadanie 14.2. (0-1)\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "A B\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.extract_zasady(Path("zasady_2025.pdf"))

    assert answers["1"] == "B / C"
    assert answers["2"] == "P, F, P"
    assert answers["12.1"] == "x = 3"
    assert answers["14.2"] == "A / B"


def test_extract_zasady_returns_empty_answer_for_modern_open_header_noise(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 5. (0-2)\n"
                    "Wymaganie ogólne\n"
                    "Wymagania szczegółowe\n"
                    "Zasady oceniania\n"
                    "2 pkt - poprawne rozumowanie.\n"
                    "1 pkt - częściowy tok.\n"
                    "0 pkt - odpowiedź błędna.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_2025.pdf"))

    assert list(answers) == ["5"]
    assert answers["5"].task_type == zasady_module.TaskType.OPEN
    assert answers["5"].answer == ""
    assert "Zasady oceniania" in answers["5"].grading_rubric
    assert "2 pkt - poprawne rozumowanie." in answers["5"].grading_rubric


def test_extract_zasady_handles_old_pr_table_rows_without_diagram_noise(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 1. (0-1)\n"
                    "Poprawna\n"
                    "Wymagania ogólne Wymagania szczegółowe\n"
                    "odp. (1 p.)\n"
                    "1. Liczby rzeczywiste. Zdający wykorzystuje pojęcie wartości bezwzględnej D\n"
                    "Zadanie 2. (0-1)\n"
                    "II. Wykorzystanie 3. Równania i nierówności. Zdający stosuje A\n"
                    "Zadanie 28. (0-2)\n"
                    "Wymagania ogólne Wymagania szczegółowe\n"
                    "Rozwiązanie\n"
                    "I sposób\n"
                    "A B C D\n"
                    "Zapiszmy zależność między punktami.\n"
                    "Zadanie 29. (0-2)\n"
                    "Dany jest kwadrat ABCD. Punkty A B C D oznaczają wierzchołki.\n"
                    "Wykaż, że pola są równe.\n"
                    "I sposób rozwiązania\n"
                    "A B\n"
                    "Korzystamy z podobieństwa trójkątów.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pr_2015.pdf"))

    assert list(answers) == ["1", "2", "28", "29"]
    assert answers["1"].answer == "D"
    assert answers["1"].task_type == zasady_module.TaskType.CLOSED_ABCD
    assert answers["2"].answer == "A"
    assert answers["28"].task_type == zasady_module.TaskType.OPEN
    assert answers["28"].answer.startswith("Zapiszmy zależność")
    assert "A B C D" in answers["28"].grading_rubric
    assert answers["29"].task_type == zasady_module.TaskType.OPEN
    assert answers["29"].answer == ""
    assert "Dany jest kwadrat ABCD" in answers["29"].grading_rubric


def test_extract_zasady_handles_f2015_table_rows_and_footer_noise(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 3. (0-1)\n"
                    "Wersja Wersja\n"
                    "1. Liczby rzeczywiste. Zdający wykonuje\n"
                    "III. Modelowanie I II\n"
                    "obliczenia procentowe, oblicza podatki, zysk\n"
                    "matematyczne.\n"
                    "z lokat (1.9). C A\n"
                    "Zadanie 4. (0-1)\n"
                    "Wersja Wersja\n"
                    "II. Wykorzystanie i interpretowanie reprezentacji.\n"
                    "P, F, P\n"
                    "Strona 2 z 27\n"
                    "Zadanie 20. (0-1)\n"
                    "8. Geometria na płaszczyźnie kartezjańskiej. Zdający "
                    "wyznacza współrzędne środka\n"
                    "Wersja Wersja\n"
                    "II. Wykorzystanie i interpretowanie reprezentacji.\n"
                    "D B\n"
                    "względem początku układu (8.5, 8.7).\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_2015.pdf"))

    assert list(answers) == ["3", "4", "20"]
    assert answers["3"].answer == "C / A"
    assert answers["3"].task_type == zasady_module.TaskType.CLOSED_ABCD
    assert "z lokat (1.9). C A" in answers["3"].grading_rubric
    assert answers["4"].answer == "P, F, P"
    assert answers["4"].task_type == zasady_module.TaskType.CLOSED_TF
    assert answers["4"].grading_rubric.startswith("Zadanie 4. (0-1)")
    # "Strona 2 z 27" is PDF chrome and must be stripped by _PDF_CHROME_RE
    # (see DEEP_AUDIT_PHASE2_2026-04-21.md §Pattern 2). It must NOT appear
    # in the rubric body any more — before the 2026-04-21 fix, 271 of 541
    # tasks had this chrome bleed into rubric and break the point ladder.
    assert "Strona 2 z 27" not in answers["4"].grading_rubric
    assert answers["20"].answer == "D / B"
    assert answers["20"].task_type == zasady_module.TaskType.CLOSED_ABCD
    assert answers["20"].grading_rubric.endswith("względem początku układu (8.5, 8.7).")


def test_extract_zasady_forces_open_for_multipoint_closed_without_explicit_marker(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Multipoint OPEN problems whose rubric happens to end a line with an
    ABCD/PF letter (e.g., 'trójkąta ABC', 'wierzchołek A') were misclassified
    as CLOSED_ABCD. Regression guard: when max_points > 1, require an explicit
    closed-positive marker in the rubric ('dwie poprawne odpowiedzi',
    'poprawne uzupełnienie N zdań'). Otherwise force OPEN."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 10. (0-5)\n"
                    "Wymagania ogólne Wymagania szczegółowe\n"
                    "IV. Użycie i tworzenie strategii.\n"
                    "Zasady oceniania\n"
                    "1 pkt - obliczy długość odcinka AB.\n"
                    "2 pkt - zapisze równanie prostej.\n"
                    "5 pkt - przeprowadzi pełne rozwiązanie i obliczy P(0,27).\n"
                    "Punkty A, B, C oznaczają wierzchołki trójkąta ABC\n"
                    "Przykładowe rozwiązanie\n"
                    "Obliczamy współrzędne punktu P.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pr_2021.pdf"))

    assert answers["10"].task_type == zasady_module.TaskType.OPEN
    assert answers["10"].answer == ""
    # Full rubric is still preserved for LLM grading
    assert "1 pkt - obliczy" in answers["10"].grading_rubric
    assert "5 pkt - przeprowadzi" in answers["10"].grading_rubric


def test_extract_zasady_classifies_multichar_pf_version_answer_as_closed_tf(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """New-format PP 'Oceń prawdziwość' tasks (2023+) have 'Wersja A Wersja B\\nPF FP'
    style answers — multi-char P/F sequences per version. Previously these fell
    through the version-row detector (which required single-char tokens) and the
    solution_summary path picked up PDF page footers as answer_key."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 8. (0-1)\n"
                    "Wymagania egzaminacyjne 2024\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedź poprawna.\n"
                    "0 pkt - odpowiedź niepełna lub niepoprawna.\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "PF FP\n"
                    "Strona 7 z 41\n"
                    "Egzamin maturalny z matematyki na poziomie podstawowym "
                    "- termin glowny 2024 r.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2024.pdf"))

    assert answers["8"].task_type == zasady_module.TaskType.CLOSED_TF
    assert answers["8"].answer == "PF / FP"


def test_extract_zasady_rejects_pdf_page_footer_as_answer(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """solution_summary must not pick up PDF page footer lines as answer_key.
    Previously several 1-pt OPEN tasks stored
    answer_key='Egzamin maturalny z matematyki...' (literal PDF footer)."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 50. (0-2)\n"
                    "Wymagania ogólne\n"
                    "Zasady oceniania\n"
                    "2 pkt - poprawny wynik.\n"
                    "0 pkt - błędny wynik.\n"
                    "Rozwiązanie\n"
                    "Egzamin maturalny z matematyki na poziomie podstawowym "
                    "- termin glowny 2024 r.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2024.pdf"))

    assert answers["50"].task_type == zasady_module.TaskType.OPEN
    assert "Egzamin maturalny" not in answers["50"].answer


def test_extract_zasady_rejects_pelne_filler_as_answer(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """solution_summary must not pick up CKE points-distribution filler rows
    like 'pełne ........ 4' as answer_key."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 32. (0-4)\n"
                    "Wymagania ogólne\n"
                    "Zasady oceniania\n"
                    "4 pkt - rozwiązanie pełne.\n"
                    "Rozwiązanie\n"
                    "pełne ........................................... 4\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2019.pdf"))

    assert answers["32"].task_type == zasady_module.TaskType.OPEN
    assert ".." not in answers["32"].answer


def test_extract_zasady_collects_multiple_version_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 14.4. (0-2)\n"
                    "Wymagania egzaminacyjne 2024\n"
                    "Zasady oceniania\n"
                    "2 pkt - dwie poprawne odpowiedzi.\n"
                    "1 pkt - jedna poprawna odpowiedź.\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "A A\n"
                    "E E\n"
                    "Zadanie 15. (0-1)\n"
                    "Zasady oceniania\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "P P\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2024.pdf"))

    assert answers["14.4"].answer == "A / A; E / E"
    assert answers["14.4"].task_type == zasady_module.TaskType.CLOSED_ABCD


def test_extract_zasady_prefers_task_blocks_and_stops_before_appendix(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 1. (0-1)\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedź poprawna.\n"
                    "0 pkt - odpowiedź niepoprawna.\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "B C\n"
                    "Zadanie 2. (0-2)\n"
                    "Zasady oceniania\n"
                    "2 pkt - poprawny wynik.\n"
                    "Rozwiązanie\n"
                    "Suma x1 + x2 jest równa 6.\n"
                )
            ),
            FakePage(
                text=(
                    "Ocena prac osób ze stwierdzoną dyskalkulią\n"
                    "Zadanie 99. (0-1)\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "A B\n"
                )
            ),
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_2025.pdf"))

    assert list(answers) == ["1", "2"]
    assert answers["1"].answer == "B / C"
    assert answers["1"].task_type == zasady_module.TaskType.CLOSED_ABCD
    assert answers["2"].answer == "Suma x1 + x2 jest równa 6."


def test_extract_zasady_preserves_grading_rubric_text(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 7. (0-2)\n"
                    "Zasady oceniania\n"
                    "2 pkt - dwie poprawne odpowiedzi.\n"
                    "1 pkt - jedna poprawna odpowiedź.\n"
                    "0 pkt - odpowiedź niepoprawna.\n"
                    "Rozwiązanie\n"
                    "Wersja A Wersja B\n"
                    "C D\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_2025.pdf"))

    assert answers["7"].answer == "C / D"
    assert answers["7"].grading_rubric.startswith("Zadanie 7. (0-2)")
    assert "Zasady oceniania" in answers["7"].grading_rubric
    assert "1 pkt - jedna poprawna odpowiedź." in answers["7"].grading_rubric


def test_extract_zasady_stitches_rubric_across_page_boundary(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Multi-page rubric assembly: a task starting on one page and continuing
    on the next must be captured as a single block. Earlier per-page
    extraction truncated such tasks at the first page footer, dropping the
    scoring scheme entirely."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 15. (0-7)\n"
                    "Wymagania ogólne Wymagania szczegółowe\n"
                    "III. Modelowanie matematyczne. 11. Rachunek różniczkowy.\n"
                    "Zasady oceniania I sposobu rozwiązania\n"
                    "Rozwiązanie zadania składa się z trzech etapów.\n"
                    "Pierwszy etap składa się z trzech części:\n"
                    "  przyjęcia jednego z wymiarów ekranu za zmienną x\n"
                    "Strona 33 z 40\n"
                ),
            ),
            FakePage(
                text=(
                    "Egzamin maturalny z matematyki - termin glowny 2020 r.\n"
                    "  wyznaczenia pochodnej P'(x) = 6 - 60000/x²\n"
                    "  obliczenia miejsca zerowego pochodnej f: x = 100\n"
                    "Za poprawne wykonanie każdej z tych części zdający otrzymuje 1 punkt.\n"
                    "Pokonanie zasadniczych trudności zadania ........................ 5 p.\n"
                    "Rozwiązanie pełne ............................................... 7 p.\n"
                    "Strona 34 z 40\n"
                    "Zadanie 16. (0-3)\n"
                    "Wymagania ogólne\n"
                    "Rozwiązanie\n"
                    "x = 5\n"
                ),
            ),
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pr_2020.pdf"))

    assert list(answers) == ["15", "16"]
    rubric_15 = answers["15"].grading_rubric
    # Page 1 content
    assert "Zadanie 15. (0-7)" in rubric_15
    assert "Pierwszy etap" in rubric_15
    # Page 2 content — must be stitched in, not lost at the page footer
    assert "wyznaczenia pochodnej" in rubric_15
    assert "Za poprawne wykonanie każdej z tych części zdający otrzymuje 1 punkt." in rubric_15
    assert "Rozwiązanie pełne" in rubric_15
    assert "7 p." in rubric_15
    # Block must end before next task header — no leak into Zadanie 16
    assert "Zadanie 16." not in rubric_15
    # pdf_page should reflect where the header was found
    assert answers["15"].pdf_page == 1
    assert answers["16"].pdf_page == 2


def test_extract_zasady_strips_pdf_chrome_from_rubric_body(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """PDF page chrome (headers, footers, legal annexes, EMAP watermarks)
    bleeds into the raw text stream when pdfplumber joins multi-page task
    blocks. The chrome line-stripping keeps the point ladder contiguous and
    prevents 'Strona X z Y' / 'Egzamin maturalny...' from breaking 4->3->2
    ladders into ragged halves. Covers patterns documented in
    DEEP_AUDIT_PHASE2_2026-04-21.md §Pattern 2 (271 of 541 tasks affected
    before this fix).
    """
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 26. (0-4)\n"
                    "Wymagania ogolne\n"
                    "Zasady oceniania\n"
                    "4 pkt - obliczenie pola powierzchni calkowitej: P = 108+72sqrt(3).\n"
                    "3 pkt - obliczenie pola podstawy.\n"
                    "2 pkt - wyznaczenie wysokosci H.\n"
                    "Strona 25 z 37\n"
                    "Egzamin maturalny z matematyki na poziomie podstawowym"
                    " - termin glowny 2023 r.\n"
                    "1 pkt - obliczenie/zapisanie dlugosci krawedzi podstawy: a = 6sqrt(3).\n"
                    "0 pkt - rozwiazanie bledne.\n"
                    "Strona 26 z 37\n"
                    "Zasady oceniania rozwiazan zadan\n"
                    "Przykladowe pelne rozwiazanie\n"
                    "P = 108 + 72sqrt(3).\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2023.pdf"))
    rubric = answers["26"].grading_rubric

    # PDF chrome must be stripped
    assert "Strona 25 z 37" not in rubric
    assert "Strona 26 z 37" not in rubric
    assert "Egzamin maturalny z matematyki" not in rubric
    assert "Zasady oceniania rozwiazan zadan" not in rubric

    # Point ladder must remain contiguous — this was the original bug: stopka
    # split "4->3->2 | stopka | 1->0" which the LLM read as two disconnected
    # sections. After stripping, ladder is one contiguous block.
    for pkt in ("4 pkt -", "3 pkt -", "2 pkt -", "1 pkt -", "0 pkt -"):
        assert pkt in rubric, f"missing ladder rung: {pkt}"

    # Actual content preserved
    assert "P = 108+72sqrt(3)" in rubric
    assert "a = 6sqrt(3)" in rubric
    assert "Przykladowe pelne rozwiazanie" in rubric


def test_extract_zasady_strips_emap_watermark_from_rubric(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """EMAP-P0_100 / EMAP-R0_100 style identifiers appear in 2022 arkusz
    PDFs and leak into the rubric stream. Must be stripped."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 29. (0-2)\n"
                    "Zasady oceniania\n"
                    "Rozwiazanie nierownosci kwadratowej sklada sie z dwoch etapow.\n"
                    "2 pkt - poprawne rozwiazanie.\n"
                    "1 pkt - zapisanie nierownosci 3x^2 - 2x - 9 >= 7.\n"
                    "0 pkt - blad.\n"
                    "Strona 16 z 25\n"
                    "EMAP-P0_100\n"
                    "Rozwiazanie\n"
                    "x in [-4/3, 2]\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2022.pdf"))
    rubric = answers["29"].grading_rubric

    assert "EMAP-P0_100" not in rubric
    assert "Strona 16 z 25" not in rubric
    # Content preserved
    assert "2 pkt -" in rubric
    assert "1 pkt -" in rubric
    assert "x in [-4/3, 2]" in rubric


def test_extract_zasady_strips_covid_annex_note(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """2022 zasady PDFs have a COVID-19 legal annex ('Zalacznik nr 2 do
    rozporzadzenia Ministra Edukacji Narodowej...') pinned as footer to
    some early-task pages. Must be stripped from the rubric body."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 2. (0-1)\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedz poprawna.\n"
                    "0 pkt - odpowiedz niepoprawna.\n"
                    "Rozwiazanie\n"
                    "B\n"
                    "Zalacznik nr 2 do rozporzadzenia Ministra Edukacji Narodowej"
                    " z dnia 20 marca 2020 r. w sprawie szczegolnych rozwiazan"
                    " w okresie czasowego ograniczenia funkcjonowania jednostek"
                    " systemu oswiaty w zwiazku z zapobieganiem, przeciwdzialaniem"
                    " i zwalczaniem COVID-19 (Dz.U. poz. 493, z pozn. zm.).\n"
                    "Strona 2 z 34\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2022.pdf"))
    rubric = answers["2"].grading_rubric

    assert "Zalacznik nr 2 do rozporzadzenia" not in rubric
    assert "COVID-19" not in rubric
    assert "Strona 2 z 34" not in rubric
    # Real content preserved
    assert "1 pkt - odpowiedz poprawna." in rubric


def test_extract_zasady_preserves_scoring_lines_after_chrome_strip(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Regression guard: the chrome strip must not accidentally remove
    valid scoring lines or other legitimate rubric content. Tests that
    nothing starting with 'Zasady oceniania' alone (the *full header*
    inside a rubric) gets nuked — only the 'Zasady oceniania rozwiazan
    zadan' chrome footer form does."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 8. (0-4)\n"
                    "Zasady oceniania\n"  # this is the in-rubric header — must NOT be stripped
                    "4 pkt - rozwiazanie pelne.\n"
                    "3 pkt - pokonanie zasadniczych trudnosci.\n"
                    "2 pkt - istotny postep.\n"
                    "1 pkt - niewielki postep.\n"
                    "0 pkt - rozwiazanie blednne.\n"
                    "Zasady oceniania rozwiazan zadan\n"  # this is chrome footer — MUST be stripped
                    "Rozwiazanie\n"
                    "x = 5\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_test.pdf"))
    rubric = answers["8"].grading_rubric

    # Chrome stripped
    assert "Zasady oceniania rozwiazan zadan" not in rubric
    # In-rubric header preserved (one occurrence, not both)
    assert rubric.count("Zasady oceniania") == 1
    # All ladder rungs present
    for pkt in ("4 pkt -", "3 pkt -", "2 pkt -", "1 pkt -", "0 pkt -"):
        assert pkt in rubric


def test_extract_zasady_handles_labeled_wersja_format_pp_2021(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """PP 2021 uses a unique 'Wersja A: B\\nWersja B: D' labeled format
    (one answer per line, each tagged with its version). Older years used
    'Wersja A Wersja B\\nB D' (one shared line with both letters). Before
    the 2026-04-21 fix the extractor latched onto the *labels* themselves
    as answer candidates, producing 'A / B / D' where A/B were literal
    version labels, not answers, and the real Wersja A answer was lost.

    See DEEP_AUDIT_PHASE2_2026-04-21.md §S0 A — all 28 PP 2021 ABCD tasks
    had broken answer_key before the fix.
    """
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 1. (0-1)\n"
                    "Wymagania egzaminacyjne 2021\n"
                    "II. Wykorzystanie i interpretowanie reprezentacji.\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedz poprawna.\n"
                    "0 pkt - odpowiedz niepoprawna albo brak odpowiedzi.\n"
                    "Rozwiazanie\n"
                    "Wersja A: B\n"
                    "Wersja B: D\n"
                    "Zadanie 28. (0-1)\n"
                    "Wymagania egzaminacyjne 2021\n"
                    "III. Modelowanie matematyczne.\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedz poprawna.\n"
                    "0 pkt - odpowiedz niepoprawna albo brak odpowiedzi.\n"
                    "Rozwiazanie\n"
                    "Wersja A: C\n"
                    "Wersja B: B\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2021.pdf"))

    # Zadanie 1: Wersja A=B, Wersja B=D → answer_key "B / D"
    assert answers["1"].answer == "B / D"
    assert answers["1"].task_type == zasady_module.TaskType.CLOSED_ABCD
    # The key audit exemplar: task 28 must have "C / B", not "A" or "A / B / B"
    assert answers["28"].answer == "C / B"
    assert answers["28"].task_type == zasady_module.TaskType.CLOSED_ABCD


def test_extract_zasady_labeled_wersja_ignores_header_labels(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Regression guard: the 'Wersja A:' / 'Wersja B:' label letters must
    NEVER appear in the extracted answer. Only the letter(s) AFTER the
    colon are the actual answer."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 5. (0-1)\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedz poprawna.\n"
                    "Rozwiazanie\n"
                    "Wersja A: D\n"
                    "Wersja B: B\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2021.pdf"))

    # Must be "D / B" — never contain the label letters "A" or "B" from
    # "Wersja A:" / "Wersja B:" as standalone answer candidates.
    assert answers["5"].answer == "D / B"
    # Defensive: the answer must not start with "A" (which was the bug)
    assert not answers["5"].answer.startswith("A"), f"Label letter leaked into answer: {answers['5'].answer!r}"


def test_extract_zasady_preserves_f2015_version_row_format(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Regression guard: the F2015 format 'Wersja A Wersja B\\nB D'
    (one row with both letters, no labels, no colons) must still work
    after adding F2021 labeled-format support. This is the 2015-2020
    and 2022 format that covers ~245 PP ABCD tasks."""
    from matura_scraper.extractors import zasady as zasady_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 7. (0-1)\n"
                    "Zasady oceniania\n"
                    "1 pkt - odpowiedz poprawna.\n"
                    "Rozwiazanie\n"
                    "Wersja A Wersja B\n"
                    "C D\n"
                )
            )
        ]
    )
    monkeypatch.setattr(zasady_module.pdfplumber, "open", lambda _path: fake_pdf)

    answers = zasady_module.ZasadyExtractor().extract(Path("zasady_pp_2023.pdf"))

    # F2015 shared-row format must still produce "C / D"
    assert answers["7"].answer == "C / D"
    assert answers["7"].task_type == zasady_module.TaskType.CLOSED_ABCD


def test_extract_arkusz_returns_structured_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 1. (1 pkt) Oblicz wartość wyrażenia.\n"
                    "Zadanie 2. (2 pkt) Zbadaj funkcję.\n"
                    "Zadanie 12.1. (1 pkt) Uzupełnij tabelę."
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = arkusz_module.extract_arkusz(Path("arkusz_2025.pdf"))

    assert [task.number for task in tasks] == ["1", "2", "12.1"]
    assert [task.max_points for task in tasks] == [1, 2, 1]


def test_extract_arkusz_ignores_instruction_numbering(monkeypatch: pytest.MonkeyPatch) -> None:
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "1. Sprawdź arkusz.\n"
                    "2. Wpisz PESEL.\n"
                    "Zadanie 1. (0-1)\n"
                    "Wybierz właściwą odpowiedź.\n"
                    "A. 1 B. 2 C. 3 D. 4\n"
                    "5. Zadanie 5. (0-2)\n"
                    "Wykaż, że...\n"
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = arkusz_module.extract_arkusz(Path("arkusz_2025.pdf"))

    assert [task.number for task in tasks] == ["1", "5"]
    assert [task.max_points for task in tasks] == [1, 2]


def test_extract_arkusz_prefers_subtasks_over_group_header(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 12.\n"
                    "Wstęp do wiązki.\n"
                    "12.1. Zadanie 12.1. (0-2)\n"
                    "Wyznacz wzór.\n"
                    "Zadanie 12.2. (0-1)\n"
                    "Wybierz odpowiedź.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = arkusz_module.extract_arkusz(Path("arkusz_2025.pdf"))

    assert [task.number for task in tasks] == ["12.1", "12.2"]


def test_extract_arkusz_captures_parent_stem_for_multipart_tasks(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Multi-part tasks share a parent header 'Zadanie N.' without points
    followed by setup text (function definition, figure description) and
    then sub-tasks. The extractor must capture that shared body and expose
    it as parent_stem map. See DEEP_AUDIT_PHASE3_2026-04-21.md §Finding 2.
    """
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 12.\n"
                    "W kartezjanskim ukladzie wspolrzednych narysowano wykres funkcji y = f(x).\n"
                    "Wykres przechodzi przez punkty (0, 3) oraz (2, -1).\n"
                    "Zadanie 12.1. (0-1) Dokoncz zdanie.\n"
                    "Wybierz odpowiedz.\n"
                    "Zadanie 12.2. (0-2) Oblicz najwieksza wartosc.\n"
                    "Uzasadnij.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    blocks, parent_stems, _shared_info = arkusz_module.extract_arkusz_with_stems(Path("arkusz_2023.pdf"))

    # Sub-tasks present, parent header itself dropped (no points)
    assert [b.number for b in blocks] == ["12.1", "12.2"]
    # Parent stem captured and keyed by parent number
    assert "12" in parent_stems
    assert "wykres funkcji y = f(x)" in parent_stems["12"]
    assert "(0, 3)" in parent_stems["12"] or "(2, -1)" in parent_stems["12"]
    # Parent header line itself should NOT be in the stem body
    assert "Zadanie 12." not in parent_stems["12"]


def test_extract_arkusz_informacja_block_for_task_range(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """CKE often prefixes a bundle (common figure) with
    ``Informacja do zadań 8.–10.`` — extract heading, body, and target numbers."""
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Informacja do zadań 8.–10.\n"
                    "Narysowano wykres funkcji f. Wykorzystaj go w kolejnych zadaniach.\n"
                    "Zadanie 8. (0–1) Oblicz f(0).\n"
                    "Wskaż odpowiedź.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    _blocks, _stems, shared = arkusz_module.extract_arkusz_with_stems(Path("arkusz_x.pdf"))
    assert len(shared) == 1
    assert shared[0].applies_to_task_numbers == ["8", "9", "10"]
    assert "Narysowano wykres" in shared[0].body
    assert shared[0].pdf_page == 1
    assert "Informacja" in shared[0].heading


def test_extract_arkusz_informacja_block_enumerated_with_i(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """2016 PP: ``Informacja do zadań 10. i 11.`` (conjunction, not a dash range)."""
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Informacja do zadań 10. i 11.\n"
                    "Na rysunku przedstawiony jest fragment paraboli.\n"
                    "Zadanie 10. (0–1) Wyznacz f(0).\n"
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    _blocks, _stems, shared = arkusz_module.extract_arkusz_with_stems(Path("arkusz_2016_like.pdf"))
    assert len(shared) == 1
    assert shared[0].applies_to_task_numbers == ["10", "11"]


def test_extract_arkusz_parent_stems_empty_when_no_multipart() -> None:
    """When the arkusz has no multi-part tasks, parent_stems is empty dict."""
    from matura_scraper.extractors.arkusz import _extract_parent_stems_per_page

    lines = [
        "Zadanie 1. (1 pkt) Oblicz wartosc wyrazenia.",
        "Zadanie 2. (2 pkt) Zbadaj funkcje.",
        "Zadanie 3. (1 pkt) Uzupelnij tabele.",
    ]
    assert _extract_parent_stems_per_page(lines) == {}


def test_extract_arkusz_parent_stems_ignores_header_only_parents() -> None:
    """A 'Zadanie 12.' header without subsequent dotted children is not a
    parent — it's either a standalone task missing points, or layout noise.
    The stems dict must NOT include it."""
    from matura_scraper.extractors.arkusz import _extract_parent_stems_per_page

    lines = [
        "Zadanie 12.",
        "Jakis tekst.",
        "Zadanie 13. (1 pkt) Rozwiaz rownanie.",
    ]
    # 12 has no dotted children (12.x) — must not appear as parent
    assert _extract_parent_stems_per_page(lines) == {}


def test_parent_stem_line_spans_on_page_for_multipart() -> None:
    from matura_scraper.extractors.arkusz import parent_stem_line_spans_on_page

    lines = [
        "Zadanie 12.",
        "Wspólny wykres i dane do zadań 12.1.–12.2.",
        "Zadanie 12.1. (0-1) Dokończ zdanie.",
    ]
    # Header line + body line only; first subtask starts at line index 2.
    assert parent_stem_line_spans_on_page(lines) == [("12", 0, 1)]


def test_extract_arkusz_deduplicates_repeated_headings(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from matura_scraper.extractors import arkusz as arkusz_module

    fake_pdf = FakePdf(
        [
            FakePage(
                text=(
                    "Zadanie 5. (0-2) Wykaż własność.\n"
                    "Zadanie 5. (0-2) Wykaż własność.\n"
                    "Zadanie 6. (1 pkt) Oblicz wynik.\n"
                )
            )
        ]
    )
    monkeypatch.setattr(arkusz_module.pdfplumber, "open", lambda _path: fake_pdf)

    tasks = arkusz_module.extract_arkusz(Path("arkusz_2025.pdf"))

    assert [task.number for task in tasks] == ["5", "6"]
