# Data Audit — 2026-04-20

Pełny przegląd 541 zadań w `data/processed/matura/*.json` (22 plików, PP+PR 2015-2025)
pod kątem: brakujących treści, brakujących/niespójnych odpowiedzi, błędnych klasyfikacji
`task_type`, pomieszania zadań wielopunktowych, niepełnych rubryk, oraz systemowego
problemu z geometrią wskazanego przez właściciela.

Parowane dokumenty:
- [`matura-app/docs/GRADING_AUDIT_2026-04-20.md`](../../matura-app/docs/GRADING_AUDIT_2026-04-20.md)
  — audit pipeline'u oceniania (prompt/schema/UI). **Ten dokument jest komplementarny**:
  tamten mówi o systemie, ten o danych.
- [`EXTRACTION_EDGE_CASES.md`](EXTRACTION_EDGE_CASES.md) — zaktualizowane z nową sekcją
  o klasyfikatorze (patrz §8 tego audytu).

---

## TL;DR

Na 541 tasków znaleziono:

| Severity | Klasa anomalii | Liczba | Wpływ |
|---|---|---|---|
| **S0** | OPEN mis-klasyfikowane jako `closed_abcd` | **38** | UI filter kłamie, `answer_key` = śmieć, instant-grading nigdy się nie odpali (bo >1 pkt), ale LLM dostaje `task_type` niezgodny z rzeczywistością |
| **S0** | OPEN mis-klasyfikowane jako `closed_tf` | **1** | (pr_2020 #7) — identyczny problem |
| **S1** | Nowy-format TF-style OPEN z garbage answer_key | **10** | PP 2023-2025. Zadania "Oceń prawdziwość" lub "wybierz dwa". 5 z nich ma PDF footer zamiast answer_key |
| **S1** | Zadania PP 1-pkt ABCD z zmergowanym answer "A / D" | **272** | Dokumentowane wcześniej. App-side workaround istnieje (Wersja picker), ale schemat nadal bez `answer_key_versions` |
| **S1** | PR "wpisz cyfrę" z niekompletną rubryką | **4** | pr_2015 #6, pr_2016 #6, pr_2017 #5, pr_2018 #5. Wszystkie 2 pkt OPEN, LLM-graded. Poprzedni audit wskazywał tylko 1 z nich — to faktycznie **cała rodzina** |
| **S0 🚨** | Geometria z krytyczną zależnością od rysunku | **49** | **CRITICAL — pilne do naprawy przed maturą.** 32% wszystkich zadań geometrycznych. LLM ocenia na ślepo bez crop-u figury z PDF, co daje często błędne oceny. Fix = Phase 1B (render figur z PDF → inline w prompcie). |
| **S2** | OPEN z "pełne …" filler w answer_key | **9** | PP 2019 #32-34, pr_2017 #7, pr_2019 #6/#8/#9/#10/#14. Wyciągnięte z tabeli punktów CKE |
| **S2** | OPEN z PDF-header noise w answer_key | **5** | pp_2023 #11/#31.1, pp_2024 #8/#15, pr_2022 #5 |
| **S2** | Title z duplikacją "N. Zadanie N." | **15** | PP 2023-2025, PR 2023. Extractor łapie numer wiersza przed Zadanie |
| **S2** | Rubric header `(0-M)` ≠ `max_points` | **2** | pp_2018 #29, pp_2018 #33. Tylko OCR w pierwszej linii rubryki — stored `max_points` jest OK |
| S3 | Multi-path rubryki (≥2 "Zasady oceniania") | 142 | Dokumentowane — **nie bug**, poprawnie zachowane, ale wymaga innego promptu |
| S3 | "Unclean end" rubryki (kończy się stopką `Strona X z Y`) | 164 | Dokumentowane jako tolerowany noise |
| S3 | Rubric z `ALBO` markerami | 86 | Poprawnie zachowane |
| S3 | Zadania z `Wersja A/B` w rubryce | ≥10 OPEN + 272 closed | Częściowo znane |

Nie znaleziono:
- Duplikatów `id` (0)
- Brakujących `mega_tag`/`sub_tag` (0)
- Duplikowanych rubryk między subtaskami tego samego parent (0)
- Bleedu rubryk ("Zadanie N+1" wewnątrz rubryki tasku N — 0 prawdziwych case'ów)
- Brakujących `arkusz_pdf_page` dla jakichkolwiek zadań (0)
- Brakujących `pdf_urls` dla żadnego z 3 źródeł (0)
- `cke_percent` poza `[0,100]` lub `difficulty_rating` poza `[2,98]` (0)

---

## 1. Scale & method

- **Plików**: 22 (PP + PR × 2015-2025)
- **Zadań**: 541
- **Zadań LLM-graded** (`open` OR `max_points>1`): 232 (42.9%)
- **Zadań instant-graded** (1-pkt closed_abcd / closed_tf): 309 (57.1%)

Przegląd przeprowadzony w trzech warstwach:

1. **Automated census** — deterministyczny skrypt Pythona sprawdzający 25+ klas
   anomalii na wszystkich 541 zadaniach (regex + pola + walidacje cross-field).
2. **Spot-check przez 3 równoległych agentów**:
   - Agent A: weryfikacja treści rubryk dla 40 podejrzanych `closed_abcd` >1 pkt
   - Agent B: weryfikacja 11 LLM-graded zadań z rubryką <400 znaków
   - Agent C: per-zadanie analiza ryzyka figury dla 152 zadań geometrycznych
3. **Reconciliation** — cross-check znalezisk agentów z istniejącymi edge cases.

---

## 2. **S0 — OPEN mis-klasyfikowane jako `closed_abcd` (38 tasków)** ✅ RESOLVED in `a44578c` (2026-04-20)

> **Status:** Fix applied via `_CLOSED_POSITIVE_RE` gate in `extractors/zasady.py`. Multi-point
> tasks now require an explicit ABCD-positive marker ("dwie poprawne odpowiedzi",
> "poprawne uzupełnienie", "wybranie N poprawnych") before classification. All 22 JSON outputs
> regenerated. The analysis below remains for historical context.


### 2.1 Skala
Z 40 zadań z `task_type=closed_abcd` **i** `max_points>1`:

- **38 to prawdziwie OPEN** (multi-step rozwiązanie, rubryka z drabinką punktową 1-5 pkt)
- **1 to prawdziwy ABCD-multi** (`pp_2024` #14.4 — "dwie poprawne odpowiedzi", 2 z 5)
- **1 to fill-in-blank** (`pp_2025` #11 — "poprawne uzupełnienie czterech zdań")

### 2.2 Pełna lista mis-klasyfikowanych

| File | Numer | Pkt | Tag | fake ak |
|---|---|---|---|---|
| pp_2021 | 30 | 2 | Algebra/wyrażenia_algebraiczne | 'A' |
| pp_2021 | 35 | 5 | Geometria/geometria_analityczna | 'A' (to "punkt A") |
| pp_2022 | 32 | 2 | Funkcje_i_Ciągi/trygonometria | 'B' |
| pp_2025 | 25 | 3 | Geometria/stereometria | 'A' |
| pr_2018 | 6 | 3 | Funkcje_i_Ciągi/rachunek_różniczkowy | 'A' |
| pr_2020 | 6 | 3 | Algebra/wartość_bezwzględna_parametry | 'A' |
| pr_2020 | 8 | 3 | Algebra/wyrażenia_algebraiczne | 'A' |
| pr_2020 | 9 | 4 | Funkcje_i_Ciągi/równania_trygonometryczne | 'A' |
| pr_2020 | 10 | 5 | Funkcje_i_Ciągi/ciągi | 'A' |
| pr_2020 | 11 | 4 | Algebra/równania_nierówności | 'A' |
| pr_2020 | 12 | 5 | Geometria/planimetria | 'D' (wierzchołek) |
| pr_2020 | 13 | 4 | Dyskretna/kombinatoryka | 'A' |
| pr_2020 | 14 | 6 | Geometria/stereometria | 'ABCD' (czworokąt ABCD) |
| pr_2020 | 15 | 7 | Funkcje_i_Ciągi/optymalizacja | 'A' |
| pr_2021 | 8 | 3 | Geometria/planimetria | 'A' |
| pr_2021 | 10 | 4 | Geometria/geometria_analityczna | 'B' |
| pr_2021 | 11 | 5 | Algebra/równania_nierówności | 'A' |
| pr_2021 | 14 | 6 | Funkcje_i_Ciągi/funkcja_kwadratowa | 'B' |
| pr_2022 | 10 | 4 | Funkcje_i_Ciągi/ciągi | 'CA' |
| pr_2022 | 11 | 4 | Funkcje_i_Ciągi/trygonometria | 'A' |
| pr_2022 | 12 | 5 | Algebra/równania_nierówności | 'A' |
| pr_2022 | 13 | 5 | Geometria/stereometria | 'A' |
| pr_2022 | 14 | 6 | Geometria/geometria_analityczna | 'D' |
| pr_2023 | 3 | 3 | Funkcje_i_Ciągi/rachunek_różniczkowy | 'A' |
| pr_2023 | 7 | 4 | Geometria/stereometria | 'A' |
| pr_2023 | 9 | 4 | Algebra/wyrażenia_algebraiczne | 'A' |
| pr_2023 | 11 | 5 | Algebra/równania_nierówności | 'B' |
| pr_2023 | 12.1 | 2 | Algebra/potęgi_pierwiastki_logarytmy | 'A' |
| pr_2023 | 12.2 | 4 | Funkcje_i_Ciągi/rachunek_różniczkowy | 'A' |
| pr_2024 | 3 | 3 | Dyskretna/statystyka | 'A' |
| pr_2024 | 4 | 3 | Funkcje_i_Ciągi/rachunek_różniczkowy | 'A' |
| pr_2024 | 5 | 3 | Algebra/potęgi_pierwiastki_logarytmy | 'A' |
| pr_2024 | 12 | 6 | Algebra/równania_nierówności | 'A' |
| pr_2024 | 13.2 | 4 | Funkcje_i_Ciągi/rachunek_różniczkowy | 'B' |
| pr_2025 | 8 | 5 | Geometria/geometria_analityczna | 'A' |
| pr_2025 | 10 | 5 | Geometria/stereometria | 'A' |
| pr_2025 | 11 | 6 | Algebra/równania_nierówności | 'A' |
| pr_2025 | 12.2 | 4 | Funkcje_i_Ciągi/rachunek_różniczkowy | 'B' |

### 2.3 Root cause
`matura-scraper/src/matura_scraper/extractors/zasady.py` — klasyfikator akceptuje
`task_type=closed_abcd` gdy wydobyty answer matches `^[ABCD]+$`. Dla zadań OPEN
z PR (głównie 2018-2025) ekstraktor łapie samotną literę z:

- "wierzchołek A trapezu" → ak='A'
- "punkt A = (-20, 12)" → ak='A'
- "czworokąta ABCD" → ak='ABCD'
- "w wariancie CA..." → ak='CA'

Nie ma pozytywnego sygnału "to jest odpowiedź ABCD" (np. tabela "Poprawna odp."),
tylko regex na kształcie stringa. Rezultat: 38 false positives na 40 zadań w klasie
"closed_abcd z >1 pkt".

### 2.4 Wpływ
- **UI task-browser**: filtr "closed_abcd" zwraca też zadania OPEN. Użytkownik nie
  może zaufać filtrowi.
- **Task detail page**: wyświetla "Odpowiedź: A" jako oficjalną odpowiedź CKE. W
  rzeczywistości CKE oczekuje długiego rozwiązania geometrycznego / algebraicznego.
- **Grading flow**: `task_type=closed_abcd` nie trigguje instant-grading (wymaga
  `max_points===1`), więc idzie do LLM photo path. Prompt buduje się poprawnie
  z `grading_rubric` (która jest prawdziwa i kompletna). **Ale** w polu widocznym
  dla ucznia jako "oczekiwana odpowiedź" widzi pojedynczą literę — co jest mylące
  i psuje trust.

### 2.5 Fix (rekomendowany)
W `zasady.py` wzmocnić klasyfikator ABCD. Gate `closed_abcd` na:

```python
# Gate 1: single-letter form OK tylko dla 1-punktowych
if max_points == 1:
    allow_abcd = True
# Gate 2: dla >1 pkt, wymaga pozytywnego sygnału ABCD w rubryce
elif re.search(
    r"(poprawn[ae]\s+odpowied[zź]|"
    r"dwie\s+poprawne\s+odpowiedzi|"
    r"poprawne\s+uzupe[łl]nienie\s+\w+\s+zda[nń])",
    rubric, re.I
):
    allow_abcd = True
else:
    allow_abcd = False

# Gate 3: negatywny sygnał — jeśli rubryka ma open-ladder, to NIE ABCD
if re.search(
    r"Zdający\s+otrzymuje\s*.{0,60}\d+\s*p(kt|\.)|"
    r"Rozwiązanie\s+pełne|"
    r"Pokonanie\s+zasadniczych\s+trudności|"
    r"schemat\s+punktowania|"
    r"\d+\s*pkt\s*[-–]\s*(zastosowanie|uzasadnienie|obliczenie|rozwiązanie|wyznaczenie|przeprowadzenie)",
    rubric, re.I | re.M
):
    allow_abcd = False
```

Pod tym gate:
- 37 MISCLAS_OPEN + 1 UNCERTAIN → wszystkie wracają do `open`
- `pp_2024` #14.4 → zostaje `closed_abcd` (ma "dwie poprawne odpowiedzi")
- `pp_2025` #11 → nowy typ `closed_fill_blank` (albo zostaje closed z flagą)

### 2.6 Wymaga re-extraction
Zmiana `zasady.py` → `uv run matura-scraper run --all --level ALL` → `npm run sync-data`.
Nie wymaga zmiany schematu.

---

## 3. **S0 — `closed_tf` mis-klasyfikowane (1 task)** ✅ RESOLVED in `a44578c` (2026-04-20)

> **Status:** Same classifier gate fix as §2 covers this case.


### 3.1 Przypadek
`pr_2020` #7 — `task_type=closed_tf`, `max_points=3`, `answer_key='P'`,
tag Geometria/planimetria.

Rubryka to 3-punktowy dowód geometryczny (twierdzenia Talesa + podobieństwo
trójkątów + twierdzenie o odcinkach stycznych). Multi-sposób (I i II). Uczeń
pisze wielokrokowy dowód. `answer_key='P'` to prawdopodobnie "P" z "punkt P"
wyciągnięte jak samotna litera.

### 3.2 Fix
Identyczny gate jak w §2.5, ale dla `closed_tf`. Plus: `closed_tf` z `max_points>1`
jest praktycznie niemożliwe w CKE (TF to zawsze 1-pkt). Hardcoded reject dla
`max_points>1 AND closed_tf`.

---

## 4. **S1 — Nowy-format TF-style OPEN z garbage answer_key (10 tasków)** ✅ RESOLVED in `a44578c` (2026-04-20)

> **Status:** Multi-char PF version-row detection added to `extractors/zasady.py`; PDF footer /
> "Strona N z M" / "pełne ....." patterns rejected via `_REJECT_ANSWER_RE` before accepting
> as `answer_key`.


### 4.1 Przypadki (wszystkie PP 2023-2025)

| Task | Pkt | AK (widoczny) | Real AK z rubryki |
|---|---|---|---|
| pp_2023 #11 | 2 | "Egzamin maturalny…" (PDF header) | "CE / AD" (Wersja A / Wersja B) |
| pp_2023 #23 | 1 | (empty) | P F sequence |
| pp_2023 #29 | 2 | (empty) | grid answer |
| pp_2023 #31.1 | 1 | "Egzamin maturalny…" | "FP / FP" |
| pp_2024 #8 | 1 | "Egzamin maturalny…" | "PF / FP" |
| pp_2024 #15 | 1 | "Egzamin maturalny…" | "PF / PF" |
| pp_2024 #16 | 1 | (empty) | grid |
| pp_2024 #18 | 2 | (empty) | "wybranie dwóch odpowiedzi" |
| pp_2025 #14.2 | 1 | (empty) | "FF / FF" |
| pp_2025 #21 | 1 | (empty) | "FP / FP" |

### 4.2 Root cause
Nowy format CKE "Oceń prawdziwość stwierdzeń" (od 2023 PP) używa Wersja A/B z
odpowiedziami "FP" / "PF" (sekwencje 2-4 liter P/F). Ekstraktor:

- Regex `^[PF]+$` **powinien** je złapać, ale wejście ma spację ("FP FP") lub
  myślnik, więc regex odrzuca.
- Fallback `_extract_solution_summary` wyciąga pierwszą linię po "Rozwiązanie" →
  często to PDF footer "Strona X z Y / Egzamin maturalny z matematyki…".

### 4.3 Fix
W `zasady.py` rozszerzyć patterns dla closed_tf:

```python
# Pattern: "FP FP" lub "PF / PF" lub "F P / F P" (per Wersja)
re.match(r"^[PFpf]+(\s*/\s*[PFpf]+)?$", normalized)
# Pattern: "FP FP" (two versions side by side)
re.match(r"^([PFpf]{1,4})\s+([PFpf]{1,4})$", normalized)
```

Plus: priorytet detekcji ponad `_extract_solution_summary` dla linii zawierającej
tylko P/F i separatory.

### 4.4 Wymaga re-extraction
Tak. Zmiana `zasady.py`.

---

## 5. **S1 — PP multi-version merged answer_key (272 tasków — dokumentowane)**

### 5.1 Skala
272 / 304 PP 1-pkt ABCD ma answer w formacie `"A / D"` (merged Wersja I/II).
To 272, nie 265 jak w `EXTRACTION_EDGE_CASES.md` (update needed w tamtym
dokumencie).

### 5.2 Status
App-side workaround działa: `solve-task-shell.tsx` parsuje `" / "` i pokazuje
Wersja picker. Ale:

- **Schemat nie ma `answer_key_versions: list[str]`** — merged string to kruchy
  contract. Dowolna zmiana UI musi pamiętać o parsowaniu.
- **Planowany fix w edge cases doc jest poprawny**, ale nie zaimplementowany.
  Przy re-extraction okazji dla §2.5+§3+§4 można zrobić za jednym zamachem.

### 5.3 Rekomendacja
Łączyć z fixami §2 + §3 + §4 w jednym `zasady.py` bump:
- `answer_key` zachowuje Wersja I (backward compat)
- Nowy `answer_key_versions: list[str]` w `schemas.py` (`Field(default_factory=list)`)
- App: `solve-task-shell.tsx` woli `answer_key_versions[0]`/`[1]` nad `split(" / ")`

---

## 6. **S1 — PR "wpisz cyfrę" z niekompletną rubryką (4 tasków)** ✅ RESOLVED in `a44578c` (2026-04-20)

> **Status:** Hardcoded `_ANSWER_KEY_OVERRIDES` dict added to `pipeline.py` for the 4 PR tasks
> (2015 #6, 2016 #6, 2017 #5, 2018 #5), values read manually from official CKE zasady PDFs.
> Applied only when standard extraction returns empty `answer_key`. Registered in
> [CONSTANTS.md](../../docs/CONSTANTS.md) and [EXTRACTION_EDGE_CASES.md](EXTRACTION_EDGE_CASES.md).


### 6.1 Przypadki
| Task | Pkt | Rubric len | Status |
|---|---|---|---|
| pr_2015 #6 | 2 | 424 | Tylko CKE header + stem, brak ladder |
| pr_2016 #6 | 2 | 196 | Sam header, nic więcej (najkrótszy) |
| pr_2017 #5 | 2 | 201 | Sam header |
| pr_2018 #5 | 2 | 491 | Header + "Ogólne zasady oceniania zadań otwartych" — ale bez per-task ladder |

### 6.2 Root cause (dokumentowany)
Stare PR egzaminy (2015-2018) dla zadań "wpisz cyfrę" nie mają per-task drabinki
w rubryce — CKE używa jednej globalnej reguły w osobnej sekcji PDF. Ekstraktor
nie łączy tych dwóch.

### 6.3 Update do istniejących dokumentów
[`GRADING_AUDIT_2026-04-20.md`](../../matura-app/docs/GRADING_AUDIT_2026-04-20.md)
§1.3 twierdzi "**Jedyne zadanie LLM-owe z niekompletną rubryką**" wskazując na
`pr_2016` #6. To niedoszacowanie — **cała rodzina 4 zadań** ma ten problem, nie
tylko jeden. Poprawka: **wymaga update tamtego dokumentu**.

### 6.4 Fix (w matura-app, nie w scraperze)
Per istniejące rekomendacje:

```python
# Na zadaniach z tej listy, w API /api/grade ustawić guard:
INCOMPLETE_RUBRIC_TASK_IDS = {
    "matura_pr_2015_06", "matura_pr_2016_06",
    "matura_pr_2017_05", "matura_pr_2018_05",
}
# Albo, lepiej: flaga `grading_quality: Literal["complete", "incomplete"]`
# w schemacie Task, wypełniana przez scraper na podstawie len(rubric) < 500
# AND task_type=open AND source_level=PR AND source_year<=2018.
```

W UI: przy takich zadaniach pokazać baner "CKE nie publikuje per-task drabinki
punktowej dla tego zadania. Rozwiązanie proszę wpisać samodzielnie; AI nie oceni."

### 6.5 Alternatywa długoterminowa
Scraper mógłby wyciągnąć globalną regułę z osobnej sekcji PDF i wklejać ją jako
`grading_rubric` dla wszystkich 4 zadań. Koszt: kilka godzin. Nie blocker przed
majem.

---

## 7. **S1 — Geometria: 49/152 tasków z krytyczną zależnością od rysunku**

### 7.1 Skala
Agent C przeanalizował 152 zadania geometryczne. Wynik:

| sub_tag | HIGH risk | MED | LOW | Total |
|---|---|---|---|---|
| planimetria | **30 (45%)** | 0 | 37 | 67 |
| stereometria | **17 (42%)** | 17 | 6 | 40 |
| geometria_analityczna | 0 | 39 | 0 | 39 |
| geometria_wektorowa_okręgi | 2 | 0 | 4 | 6 |
| **Totals** | **49 (32%)** | 56 | 47 | 152 |

Z 49 HIGH, **37 jest warte ≥2 pkt** (LLM-graded). Reszta (12) to 1-pkt ABCD —
instant-grading nie potrzebuje figury, bo uczeń sam patrzy na PDF przed podaniem
litery.

### 7.2 Top 10 HIGH-risk (sample)

```
pp_2015 #28 planimetria     — kwadrat ABCD, przekątne AC i BD
pp_2015 #32 stereometria    — graniastosłup prawidłowy czworokątny
pp_2016 #7  planimetria     — "zobacz rysunek" (ABCD na okręgu)
pp_2016 #16 planimetria     — trójkąty podobne na rysunku
pp_2016 #33 stereometria    — ostrosłup prawidłowy trójkątny ABCS
pp_2017 #15 planimetria     — okrąg, punkt C zaznaczony
pp_2017 #17 planimetria     — obwód trójkąta ABC z rysunku
pp_2017 #28 planimetria     — dwa okręgi styczne, środki P i R
pp_2017 #34 stereometria    — ostrosłup prawidłowy trójkątny
pp_2018 #16 planimetria     — okrąg o środku S, punkty K,L,M (figure-only measures)
```

Pattern: zadania planimetryczne o kątach wpisanych / stycznych do okręgu /
trójkątach podobnych są najgorsze — stem jest skrócony w `title` (80 znaków),
a rysunek nie jest dostępny poza pełnym PDF egzaminu.

### 7.3 Root cause
- Scraper nie renderuje PNG z PDF (docelowo: `task_asset.page_image_path`, ale
  pole nie jest jeszcze wypełniane danymi)
- App wysyła do LLM tylko `grading_rubric` + `title` + zdjęcie ucznia. Figury
  z PDF są poza kontekstem.

### 7.4 Mitigation plan (od najwyższego ROI)

**Opcja 1 — Render PDF page crop, dołącz do multimodalnego calla** (rekomendowane)
- Koszt: ~1 dzień scriptowania, ~50 MB cache obrazów
- Technika: `pdftocairo` lub `pypdfium2` na `arkusz_pdf_page` → PNG
- Integracja: w `matura-app/src/lib/grading.ts` przekazać obraz page-crop razem
  ze zdjęciem ucznia do Gemini/OpenAI
- Pokrycie: wszystkie 49 HIGH + 56 MED za jednym zamachem
- Infra już jest: `task_asset.page_image_path` w schemacie, `arkusz_pdf_page` na
  każdym zadaniu

**Opcja 2 — `figure_dependent: bool` flaga + UI banner** (tanie, natychmiastowe)
- Koszt: 2h (regex + pole + badge)
- Technika: te same keywordy co audyt Agenta C (`rysunek`, `przedstawiono`, `zobacz rysunek`)
- Efekt: nie rozwiązuje grading blind-spotu, ale honestly komunikuje użytkownikowi
  że "ocena może być mniej dokładna — otwórz PDF (strona N) przed rozwiązaniem"
- **Powinno iść równolegle z Opcją 1** — każda zapewnia inny wymiar wartości

**Opcja 3 — Inline PDF viewer w solve-task-shell** (nice-to-have)
- Koszt: 0.5 dnia, +150 KB bundle (PDF.js)
- Efekt: uczeń widzi figurę bez wychodzenia z aplikacji. Nie pomaga LLM.
- Tylko jeśli zostaje czas po maju 2026.

**NIE pursue**: OCR figur do tekstu w rubryce. CKE figury są geometryczne, nie
tekstowe — OCR opisujący "kąt wpisany nad cięciwą KM" jest gorszy niż obraz
podany LLM bezpośrednio.

### 7.5 Sugerowana kolejność
1. **Tydzień 1**: Opcja 2 (flaga + banner) — ship dzisiaj, ujawnia problem użytkownikowi
2. **Tydzień 2-3**: Opcja 1 (page crop + multimodal) — prawdziwy fix
3. **Backlog**: Opcja 3 tylko jeśli pełen Phase 2 jest ready pre-maj

---

## 8. **S2 — Drobniejsze anomalie**

### 8.1 OPEN z "pełne …" filler w answer_key (9 tasków)
PP 2019 #32/#33/#34, pr_2017 #7, pr_2019 #6/#8/#9/#10/#14.

Przykład: `'pełne .............................................................................................................. 4 p'`

Źródło: CKE tabela dystrybucji punktów (`pełne | 4` oznacza "pełne rozwiązanie = 4 pkt"
jako wiersz podsumowujący). Ekstraktor pomyłkowo łapie ten wiersz jako answer.

**Fix**: w `zasady.py` dodać negative-pattern `r"^pełne\s+\.{10,}"` jako reject
dla answer_key kandydata.

### 8.2 OPEN z PDF-header w answer_key (5 tasków)
pp_2023 #11/#31.1, pp_2024 #8/#15, pr_2022 #5.

Wszystkie mają answer = "Egzamin maturalny z matematyki…" lub "Strona X z Y".

**Fix**: w `zasady.py` filter rejekcji linii zaczynających się od "Egzamin maturalny"
lub zawierających tylko "Strona \d+ z \d+".

### 8.3 Title duplikacja "N. Zadanie N." (15 tasków)
PP 2023 #9, PP 2024 #9, PP 2025 #5/#10/#12.1/#15, PR 2023 #6/#9/#11/#12.1, …

Title: `'9. Zadanie 9. (0–3) 0–1– Rozwiąż równanie ...'`

Ekstraktor łapie numer wiersza z list indeksu przed "Zadanie". Dodatkowo "0–1–"
(markery punktowe) też się wkradają.

**Fix**: w `arkusz.py` (ekstraktor stema) — strip prefix `^\d+\.\s*` przed
"Zadanie" i usuń sekwencje `0[-–]1[-–]2` z nagłówków.

**Wpływ**: kosmetyka, nie grading.

### 8.4 Rubric `(0-M)` ≠ `max_points` (2 tasków)
pp_2018 #29 (`header_max=4`, `task_max=2`), pp_2018 #33 (`header_max=2`,
`task_max=4`).

Weryfikacja: rubryki są POPRAWNIE przypisane do tasków (treść zgadza się z
tagami i tytułem). To tylko OCR-glitch w **pierwszej linii** rubryki — `max_points`
z `arkusz.py` lub `sprawozdanie.py` jest zapisany poprawnie.

**Wpływ**: null. Ekstraktor bierze `max_points` z innego źródła. UI pokazuje
poprawne max_points.

### 8.5 1-pkt OPEN tasks (9 tasków)
Wszystkie PP 2023-2025. To nowy-format closed-style selection (oceń prawdziwość,
wybierz dwa, etc.) ale scraper nie złapał ich jako closed bo answer nie jest
czystym P/F sequence. Patrz §4 dla pełnej analizy.

### 8.6 Closed ABCD z "Wersja" w rubryce, single-letter ak (1 task)
pp_2021 #28 — ak='A', ale rubryka ma "Wersja". Faktycznie ma tylko 1 Wersja
(inaczej niż zwykły "Wersja I / Wersja II" split). False alarm. Brak akcji.

---

## 9. Co **jest** w porządku

- **Extraktor `zasady.py` w zakresie zbierania rubryki** — 0 pustych na 541,
  multi-page rubryki łączone poprawnie, wszystkie 142 multi-path rubryki
  (Sposób I/II/III) zachowują pełny tekst, `ALBO` markers obecne w 86 zadaniach.
- **`mega_tag`/`sub_tag` mapping** — 0 nieprawidłowych par, 0 duplikatów,
  primary zawsze pierwszy w `tag_refs`.
- **Numeracja** — 0 luk w obrębie pliku. 0 konfliktów parent+sub (np. Zadanie 12
  razem z 12.1/12.2 — nie występuje).
- **`difficulty_rating` i `cke_percent`** — wszystkie w dozwolonych zakresach.
- **`pdf_urls`** — wszystkie 541 tasków mają arkusz+zasady+sprawozdanie.
- **`arkusz_pdf_page`** — wypełnione na **wszystkich** 541 zadaniach (także
  na 152 geometrycznych). Dostępne do opcji 1 w §7.4.
- **Subtask rubryki** — **NIE** zduplikowane między X.1 i X.2. Każda ma
  właściwą, niezależną treść.
- **Instant-grading dla 1-pkt ABCD** — 272 z merge'em "A / D" są obsługiwane
  app-side. 32 z single-letter są trywialne.

---

## 10. **Plan mitygacji (kolejność wdrażania)**

### Priority 1 — przed kolejnym real-world testem oceniania LLM-em

1. **Fix §2 + §3 + §4 + §5 w jednym re-extraction bump**:
   - `zasady.py`: gate klasyfikatora ABCD/TF na `max_points==1` lub pozytywne
     markery + negatywne markery open-ladder
   - `zasady.py`: dodać Wersja A/B PF-sequence regex dla closed_tf
   - `zasady.py`: filter "pełne …" i "Egzamin maturalny" jako reject dla
     answer_key
   - `schemas.py`: dodać `answer_key_versions: list[str]` i `grading_quality:
     Literal["complete","incomplete"]`
   - `zasady.py`: wypełniać `grading_quality="incomplete"` dla 4 PR
     wpisz-cyfrę
   - `uv run matura-scraper run --all --level ALL`
   - `cd ../matura-app && npm run sync-data`
   - `npx tsc --noEmit && npm run lint && npm run build`
   - Testy: regression na 38 closed_abcd →open migration, 1 closed_tf→open,
     10 TF-style OPEN → closed_tf.

2. **App-side guard dla incomplete grading_quality**:
   - `api/grade/route.ts`: jeśli `grading_quality==="incomplete"`, zwracaj
     `501 Not Implemented` z komunikatem "CKE nie publikuje per-task rubryki
     dla tego zadania"
   - `solve-task-shell.tsx`: prewencyjny banner przed uploadem zdjęcia

3. **Update istniejącego [GRADING_AUDIT_2026-04-20.md §1.3](../../matura-app/docs/GRADING_AUDIT_2026-04-20.md)**:
   - Wymienić 4 tasków, nie 1
   - Dodać link do §6 tego dokumentu

### Priority 2 — tydzień 1

4. **Geometria `figure_dependent` flag**: §7.4 Opcja 2.
   - `zasady.py` lub osobny post-processor: regex na title+rubric
   - `schemas.py`: `figure_dependent: bool = False`
   - `solve-task-shell.tsx`: banner "Ta zadanie zawiera rysunek — otwórz PDF
     (strona N) przed zdjęciem rozwiązania"

### Priority 3 — tydzień 2-3

5. **Geometria multimodal PDF crop**: §7.4 Opcja 1.
   - Script renderujący `arkusz_pdf_page` → PNG crop
   - Cache w `data/assets/matura/{level}/{year}/task-{num}/page-{NNN}.png`
   - `grading.ts`: dodać image part do Gemini/OpenAI calla dla tasków
     `figure_dependent==true`

### Priority 4 — higiena

6. **Title cleanup** (§8.3) — prosty regex fix w `arkusz.py`
7. **Update [EXTRACTION_EDGE_CASES.md](EXTRACTION_EDGE_CASES.md)** (patrz §11)
8. **Test regression** — `tests/test_extractors.py` dodaj testy na:
   - `classify_task_type_respects_open_ladder_signature()`
   - `classify_task_type_handles_multi_version_PF()`
   - `answer_key_rejects_pdf_footer_noise()`

---

## 11. Update do [EXTRACTION_EDGE_CASES.md](EXTRACTION_EDGE_CASES.md)

Potrzebny update w sekcji "Zasady Extractor":

- **Answer classification heuristics** — dodać note o gate dla ABCD (§2.5) i
  dla TF (§3.2)
- **Known residual short rubrics (not bugs)** — wymienić **4** zadania (nie
  wspomnieć jak obecnie, że lista to przykłady; to CAŁA rodzina)
- **Nowa sekcja**: "Multi-version PF-sequence answer format (PP 2023+)" —
  udokumentować `"FP FP"`, `"PF / PF"` jako nowy pattern dla closed_tf i
  wymagany fix (§4)
- **Nowa sekcja**: "Negative answer_key patterns" — lista rzeczy do rejekcji
  ("Egzamin maturalny", "Strona X z Y", "pełne \.{10,}", "Wymaganie ogólne",
  "Zasady oceniania")

---

## 12. Powiązane pliki

**Scripts użyte w audycie** (ad-hoc, nie committed):
- `/tmp/audit_tasks.py` — 25+ klas anomalii
- `/tmp/deep_dive.py` — weryfikacja mis-klasyfikacji closed_abcd
- `/tmp/check_more_tf_open.py` — enumeracja TF-style OPEN
- `/tmp/audit_findings.json` — pełna eksportacja findings

**Kod scrapera** (do modyfikacji):
- `matura-scraper/src/matura_scraper/extractors/zasady.py` — klasyfikator
- `matura-scraper/src/matura_scraper/extractors/arkusz.py` — title cleanup
- `matura-scraper/src/matura_scraper/schemas.py` — dodać `answer_key_versions`,
  `grading_quality`, `figure_dependent`

**Kod app** (do modyfikacji):
- `matura-app/src/lib/grading.ts` — guard dla incomplete, multimodal image part
- `matura-app/src/app/api/grade/route.ts` — 501 dla incomplete rubric
- `matura-app/src/components/solve/solve-task-shell.tsx` — banner figure_dependent

**Docs do update**:
- `matura-scraper/docs/EXTRACTION_EDGE_CASES.md` (§11 tego dokumentu)
- `matura-app/docs/GRADING_AUDIT_2026-04-20.md` §1.3 (§6.3 tego dokumentu)
