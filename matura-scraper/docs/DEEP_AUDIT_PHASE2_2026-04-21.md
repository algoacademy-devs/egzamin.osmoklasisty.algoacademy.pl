# Deep Audit Phase 2 — 2026-04-21

Druga fala audytu — 9 równoległych agentów: 8 per-rok (2015-2022 × PP+PR) + 1 cross-cutting
systemic. Każdy agent skanował pełne pliki JSON + cross-check z PDF-ami CKE.

Uzupełnia:
- [DATA_AUDIT_2026-04-20.md](DATA_AUDIT_2026-04-20.md) — kategoryzacja i liczby na poziomie korpusu
- [DEEP_AUDIT_2026-04-20.md](DEEP_AUDIT_2026-04-20.md) — pierwsza fala (geometria, multi-part, 2023-2025, multi-path)
- [GRADING_AUDIT_2026-04-20.md](../../matura-app/docs/GRADING_AUDIT_2026-04-20.md) — pipeline/prompt audit

---

## TL;DR — nowe krytyczne znaleziska

### S0 🚨 — wymaga fixa natychmiastowo

| # | Problem | Skala | Dowód |
|---|---|---|---|
| **A** | **PP 2021 Wersja A/B extractor jest fundamentalnie złamany** — ALL 28 PP 2021 ABCD tasks mają answer_key format `"A / B / X"` gdzie "A"/"B" to LITERALNIE etykiety tekstowe "Wersja A"/"Wersja B" z PDF, a nie odpowiedzi. Faktyczna odpowiedź Wersji A jest **zawsze zagubiona**. `pp_2021_28` ma answer_key=`"A"` gdzie rzeczywiste to C (Wersja A) i B (Wersja B) — pasuje do żadnego. | **28 tasków, 100% PP 2021 ABCD** | JSON `pp_2021_01: "A / B / D"` vs PDF `Wersja A: B, Wersja B: D`. Rzeczywiste odpowiedzi to B+D. |
| **B** | **RUBRIC_FOOTER_NOISE — 271 tasków (50% korpusu)** stopki PDF (`Strona N z M`, `Egzamin maturalny`, `Zasady oceniania rozwiązań zadań`) wstawione w środku rubryki, rozbijające drabinkę punktową. **Regex `_FOOTER_RE` już istnieje** — nie jest stosowany podczas łączenia linii z różnych stron. **Jedna zmiana → naprawa 50% korpusu.** | 271/541 (50%) | `pr_2020_15` (4% od początku rubryki), `pr_2019_06` (11%), całe lata 2020+ |
| **C** | **pp_2018_23 ma CAŁKOWICIE ZŁY answer_key** — JSON=`"A"`, PDF zasad: `Wersja A: B, Wersja B: D`. Ani A, ani B, ani D. Regresja wynikająca z błędu ekstraktora w multi-version PP 2018. | 1 task (ale wskaźnik klasy) | `zasady_pp_2018.pdf` p. 5 |
| **D** | **pr_2019_11 ma AK = nazwa metody zamiast odpowiedzi** — `"z wykorzystaniem odległości środków okręgów stycznych"` to tytuł sposobu rozwiązania w rubryce, nie odpowiedź. Rzeczywiste: `a ∈ {6, 6+6√3, 6-6√3}`. | 1 task (ale wskaźnik wzorca) | Rubryka PR 2019 #11 |

### S1 — duży wpływ, nie blocker

| # | Problem | Skala | Gdzie fix |
|---|---|---|---|
| **E** | **DIRTY_ANSWER_KEY dla OPEN tasków** — 36 tasków z explicit śmieciem ("w którym postęp...", "zadania składa się z...", "Oznaczmy...", "Zdający zapisze...") + 44 "pół-śmieci" (pierwsza linia rozwiązania zamiast wyniku). Razem **80 OPEN tasków z bezużytecznym AK** (~35% OPEN korpusu). | 80/225 OPEN | scraper — parser końcowych wyników albo zero'wanie dla OPEN |
| **F** | **OCR PUA glify w matematyce** — znaki z Private Use Area (`\uf028`, `\uf029`, `\uf0d7`, `\uf0ce` itp.) zamiast `(`, `)`, `·`, `∈`. Szczególnie PR 2020 (#11, 12, 14, 15). LLM MOŻE sobie radzić ale ryzyko halucynacji rośnie. | ~6 tasków PR 2020 + prawdopodobnie inne lata (wymagane skan całego korpusu) | scraper — tabela substytucji PUA→Unicode w `base.py` |
| **G** | **DIRTY_TITLE truncation mid-word** — 531/541 tytułów (98%) obcięte na 80 znakach, z czego 389 (72%) kończy się w środku słowa. Często ucina kluczowe informacje (`pp_2019_17`: "prostopadłe/równoległe?" po ucięciu), opcje ABCD, wzory matematyczne. | 531/541 (98%) | scraper + app — zwiększyć limit LUB dodać pole `full_title`/`statement` |
| **H** | **TITLE_DUPLICATE_PREFIX** — 15 tasków 2023-2025 z prefixem `"N. Zadanie N."` (numer wiersza z PDF zjedzony do tytułu). | 15/541 | scraper regex w title extractor |
| **I** | **Redundant multi-version picker** — 15 PP ABCD tasków ma identyczne obie wersje (`"A / A"`, `"B / B"`). Picker "wybierz Wersję" jest zbędny. | 15 | scraper — normalizacja duplikatów do pojedynczej litery |
| **J** | **RUBRIC_MAX_POINTS_MISMATCH** — `pp_2018_29` rubric header `(0-4)` ale task.max_points=2; `pp_2018_33` rubric header `(0-2)` ale max_points=4 (regresja ekstraktora). | 2 | scraper override |
| **K** | **pr_2022_05 wpisz-cyfrę nieobsłużony** — 2pkt open z rubryką 736 znaków (skeletowa), AK=`"Uwagi ogólne:"`. To **piąty** taski z rodziny "wpisz cyfrę" — obecne hardcode overrides obejmują tylko 4 (2015-2018). Prawdopodobna odpowiedź: `"411"`. | 1 (ale w rodzinie) | dodać do `_ANSWER_KEY_OVERRIDES` |
| **L** | **COVID Annex note w rubryce** — `pp_2022_02`, `pr_2022_02` mają przypis prawny o rozporządzeniu MEN z 2020 r. COVID wstawiony w rubryce. | 2 | scraper strip |

### Multi-path (weryfikacja) — GOOD NEWS (confirmed)

Agent 2015 + 2017 + 2022 potwierdzili niezależnie: **multi-path rubryki extraction działa solidnie**. Stare formaty (`"N p."` bez `"0 p."`) to wierność PDF-owi, nie bug. Classifier fix z commit `a44578c` potwierdzony jako OK dla PP 2020 #6-15, pp_2021 #30/#35, pr_2022 #10-14.

---

## Systemic patterns (Agent 9 — cross-cutting)

### Pattern 1: DIRTY_ANSWER_KEY (36 explicit + 44 pół-śmieci = **80 OPEN tasków**)

Per wzorzec:

**"w którym postęp jest niewielki..."** (20 tasków):
- PP: `pp_2015_32`, `pp_2015_33`, `pp_2016_32`, `pp_2016_33`, `pp_2016_34`, `pp_2017_32`, `pp_2018_33`, `pp_2018_34`, `pp_2020_32`, `pp_2020_33`, `pp_2020_34`
- PR: `pr_2016_09`, `pr_2016_10`, `pr_2016_11`, `pr_2016_15`, `pr_2018_09`, `pr_2018_10`, `pr_2018_11`, `pr_2018_13`, `pr_2018_14`

**"zadania składa się z [N] etapów"** (7 tasków):
- `pr_2016_13`, `pr_2016_16`, `pr_2017_12`, `pr_2017_15`, `pr_2018_08`, `pr_2018_12`, `pr_2018_15`

**"Przyjmijmy..."** (4 tasków): `pr_2015_10`, `pr_2015_11`, `pr_2015_14`, `pr_2015_16`

**"Zdający zapisze..."** (3 tasków): `pr_2019_06`, `pr_2019_09`, `pr_2019_14`

**Inne**: `pr_2015_09` ("Oznaczmy..."), `pp_2015_26` ("Rozwiązanie...")

Dystrybucja per rok:
- 2015: 8 | 2016: 9 | 2017: 3 | 2018: 10 | 2019: 3 | 2020: 3 | 2021+: 0

**Wniosek**: ekstraktor answer_key dla OPEN tasków jest systemowo niesprawny. Dla 86 z 225 OPEN (38%) `answer_key` jest wypełniony, z czego 36 (42% wypełnionych) to śmiecie, kolejne 44 to pierwsza linia rozwiązania. **Wskaźnik użyteczności: ~7% OPEN tasków ma sensowny answer_key.**

### Pattern 2: Stopki PDF w rubryce (271 tasków, 50% korpusu)

Dystrybucja per rok (z jawną stopką `Strona N z M + Egzamin maturalny/Zasady oceniania`):
- 2015-2019: 84 (legacy format `Strona N z M` only)
- 2020: 15 | 2021: 17 | 2022: 15
- 2023: 32 | 2024: 35 | 2025: 32

**Top 10 najgorszych** (stopka w pierwszych 25% rubryki — rozrywa ladder w korzeniu):
`pr_2020_15` (4%), `pp_2022_35` (7%), `pr_2025_11` (9%), `pr_2019_06` / `pr_2020_06` / `pr_2021_08` / `pp_2020_31` / `pp_2020_32` (10-11%), `pr_2019_10` / `pr_2021_10` (12-13%).

### Pattern 3: TITLE_TRUNCATION (531/541, 98%)

- 531 tytułów kończy się `...`
- 389 (72%) kończy się **w środku słowa**
- 28 `closed_abcd` tytułów ma opcje A./B./C./D. "wpuszczone" do tytułu
- 4 tytuły zawierają stopkę PDF w środku: `pp_2022_29`, `pr_2022_07`, `pp_2017_01` (glyph), `pp_2021_04` (CID)

### Pattern 4: PP 2021 triple-version (27 tasków)

Wszystkie 27 PP 2021 ABCD 1pkt ma format `"A / B / X"`. Po weryfikacji z PDF — **to NIE jest 3-wersyjny format**. CKE dało 2 wersje; "A"/"B" to etykiety "Wersja A"/"Wersja B" tekstowo wzięte za odpowiedzi.

### Pattern 5: TITLE_DUPLICATE_PREFIX (15 tasków)

Wszystkie 2023-2025: `pp_2023_09`, `pp_2024_09`, `pp_2025_05`, `pp_2025_10`, `pp_2025_12_1`, `pp_2025_15`, `pr_2023_06`, `pr_2023_09`, `pr_2023_11`, `pr_2023_12_1`, `pr_2024_05`, `pr_2024_10`, `pr_2024_12`, `pr_2025_05`, `pr_2025_09`.

### Pattern 6: MULTI_VERSION_IDENTICAL (15 tasków)

PP tasków gdzie obie wersje dają tę samą literę (picker zbędny):
`pp_2020_10`, `pp_2020_18`, `pp_2022_05`, `pp_2022_15`, `pp_2022_22`, `pp_2023_07`, `pp_2023_08`, `pp_2023_27`, `pp_2024_01`, `pp_2024_06`, `pp_2024_07`, `pp_2024_20`, `pp_2024_25_2`, `pp_2025_06`, `pp_2025_07`.

### Nie znaleziono
- Duplikatów `id`, brakujących `mega_tag/sub_tag`, duplikowanych rubryk multi-part (0 problemów)
- Multi-part bleed (0) — agent #2 potwierdził, multi-part OK

---

## Per-rok streszczenie (zwięzłe)

### 2015 (PP 34 + PR 16 = 50 tasków)
- DIRTY_AK_SETUP: 11 (głównie PR OPEN "Oznaczmy...", "Przyjmijmy...")
- DIRTY_AK_BOILERPLATE: 3 (pp_2015_26, 32, 33)
- DIRTY_AK_EMPTY: 4 (pp_2015_27, 28, 30, 31 — open z zagubionymi liczbowymi odpowiedziami)
- RUBRIC_FOOTER_IN_RUBRIC: 22 (systemowo)
- Tytuły PR 2015 mają **PUA glyphs** dla nawiasów matematycznych (`\uf0e6`, `\uf0f6`) — glyph-map trzeba

### 2016 (PP 34 + PR 16 = 50 tasków)
- DIRTY_AK_FOOTER: 11 (4 PP + 7 PR)
- **pp_2016_28 całkowicie zepsuty**: AK=`"m równania 4−x =0 jest x=4."` (fragment słowa `"Rozwiązaniem"` rozbity + tylko 1 z 3 poprawnych odpowiedzi)
- RUBRIC_FOOTER_IN_RUBRIC: 16 open tasków
- TITLE_TRUNCATION: 49/50 (98%)

### 2017 (PP 34 + PR 15 = 49 tasków)
- **pr_2017_05 skrótowa rubryka** (201 chars — to "wpisz cyfrę" z hardcode AK="125", OK, ale rubryka skeletowa)
- DIRTY_AK: 7 PR + 4 PP
- pp_2017_25: RUBRIC_BLEED (doklejona sekcja "Ogólne zasady oceniania zadań otwartych")

### 2018 (PP 34 + PR 15 = 49 tasków)
- **🚨 pp_2018_23 zły AK** (JSON="A", PDF=B/D)
- **pp_2018_29 rubric header (0-4) ≠ max_points=2** (OCR bug w PDF, zassany do rubryki)
- **pp_2018_33 rubric header (0-2) ≠ max_points=4** (odwrotnie)
- DIRTY_AK: 9
- pr_2018_05: to "wpisz cyfrę" z hardcode AK="166" (OK) ale rubryka 491 chars skeletowa

### 2019 (PP 34 + PR 15 = 49 tasków)
- **🚨 pr_2019_11 AK = nazwa sposobu zamiast odpowiedzi** (`"z wykorzystaniem odległości środków okręgów stycznych"`)
- pp_2019_34 AK urwany (`"...podstawy: ."` — brak `√5/5`)
- pp_2019_33 AK urwany (brak współrzędnych `B=(102/5, -14/5)`)
- pp_2019_17 TITLE urwany (prostopadłe/równoległe? — student nie wie)
- Systemowy COLUMN_HEADER_LEAK w PP ABCD (`"Wersja Wersja"` w rubrykach 25/25 closed_abcd)

### 2020 (PP 34 + PR 15 = 49 tasków)
- pp_2020_32/33/34 DIRTY_AK_SETUP
- **OCR PUA glify w PR #11, 12, 14, 15** (`\uf028`, `\uf029`, `\uf0d7`, `\uf0ce` zamiast `(`, `)`, `·`, `∈`)
- Classifier fix OK zweryfikowany dla PR #6-15

### 2021 (PP 35 + PR 15 = 50 tasków)
- **🚨 KATASTROFA PP 2021**: wszystkie 28 ABCD ma "A / B / X" gdzie A/B to etykiety tekstowe. Rzeczywista odpowiedź Wersji A ZAWSZE zagubiona.
- **pp_2021_28 totalny dysaster**: AK="A", faktyczne C+B (none match)
- pr_2021_05 "wpisz cyfrę" nieobsłużone (AK=boilerplate `"1. Akceptowane są..."`, faktyczne `"125"`)
- pr_2021_15 DIRTY_AK_SETUP

### 2022 (PP 35 + PR 15 = 50 tasków)
- **pr_2022_05 "wpisz cyfrę" nieobsłużone** (AK=`"Uwagi ogólne:"`, prawdopodobnie faktyczne `"411"`)
- pp_2022_29: DIRTY_AK_SETUP + title zawiera `"Strona 16 z 25 EMAP-P0_100"`
- pr_2022_07: title zawiera `"Strona 6 z 26 EMAP-R0_100"`
- **COVID Annex note** w pp_2022_02 + pr_2022_02 (przypis prawny z 2020 r. wstawiony w rubryce #2)
- pp_2022_26: TITLE_VERTEX_LABELS (`"𝐻 𝐺"` — etykiety wierzchołków sześcianu wklejone)

---

## Rekomendowany sprint naprawy (priorytety wg dźwigni)

### Sprint A — **najgrubszy ROI (half day)**

1. **Strip PDF footers z rubryk** (scraper `extractors/zasady.py`) — 271 tasków, regex: `Strona \d+ z \d+`, `EMAP-[PR]\d_\d+`, `Zasady oceniania rozwiązań zadań`, `Egzamin maturalny z matematyki\. Poziom (podstawowy|rozszerzony) – termin główny \d+ r\.`. **1 zmiana → naprawa 50% korpusu.**

2. **Fix PP 2021 Wersja A/B extractor** (scraper) — parsować format `"Wersja A: X\nWersja B: Y"`, zapisywać jako osobne wersje. Alternatywa: hardcoded override dict dla wszystkich 28 PP 2021 ABCD. **Przy ograniczonym czasie: override dict** (5 min skryptu Python by wyciągnąć poprawne wartości z PDF zasad).

3. **Hardcoded overrides dla pojedynczych bugów**:
   - `pp_2018_23`: `answer_key="B / D"`
   - `pp_2018_29`: rubric header fix `(0-4)` → `(0-2)`
   - `pp_2018_33`: rubric header fix `(0-2)` → `(0-4)`
   - `pr_2019_11`: `answer_key="a ∈ {6, 6+6√3, 6-6√3}"`
   - `pr_2021_05`: dodać do `_ANSWER_KEY_OVERRIDES` z poprawną wartością (sprawdzić PDF)
   - `pr_2022_05`: dodać do `_ANSWER_KEY_OVERRIDES` z wartością `"411"` (weryfikacja)

### Sprint B — **polishing (half day)**

4. **Zero'wanie DIRTY_AK dla OPEN** (scraper) — 80 tasków. Pattern detection `r"(w którym postęp|zadania składa się z|zadania dzielimy na|Oznaczmy|Przyjmijmy|Zdający zapisze)"` → ustawiaj `answer_key=""`. Dla proof tasks zostaw pusty. Dla `task_type=open` z wynikiem liczbowym: przyszły parser końcowy (Phase B2).

5. **COVID Annex strip** — regex `Załącznik nr \d+ do rozporządzenia.*?COVID-19.*?\.` z pp_2022 i pr_2022.

6. **Title duplicate prefix strip** — regex `^\d+(\.\d+)?\.\s+(?=Zadanie)` z 15 tasków 2023-2025.

7. **Title footer strip** — z `pp_2022_29`, `pr_2022_07` itp. (6 tasków).

8. **MULTI_VERSION_IDENTICAL normalization** — jeśli AK `"A / A"` → `"A"`. 15 tasków.

9. **OCR PUA glyph map** (scraper `base.py`) — tabela `{\uf028: '(', \uf029: ')', \uf02d: '−', \uf03d: '=', \uf03c: '<', \uf03e: '>', \uf0b1: '±', \uf0d7: '·', \uf0ce: '∈', \uf0c8: '∪', \uf0a5: '∞'}`. Affected: ~6+ tasków PR 2020, prawdopodobnie też PR 2015.

### Sprint C — **structural (day+)**

10. **TITLE policy** — decyzja: zwiększyć limit (400 chars?) + normalizować (strip `"Zadanie N. (0-M)"` prefix, który jest redundant z `number` + `max_points`), LUB dodać pole `full_title`/`statement` w Task schema + UI line-clamp.

11. **OPEN answer_key end-result parser** — szukać wzorców `"Odp[\.:]"`, `"Odpowiedź:"`, `"Zatem\s+\w+\s*="`, `"poprawny wynik[:]?"` blisko końca rubryki. Najcięższe ale największe ROI dla LLM grading quality.

12. **Phase 1B geometry figure rendering** — osobny duży projekt (49 tasków z critical figure dependency z DATA_AUDIT).

---

## Plik audytowy metadata

- **Audit date**: 2026-04-21
- **Total corpus**: 541 tasków / 22 plików JSON / 22 PDF zasad + 22 PDF arkuszy
- **Agents deployed**: 9 parallel (8 × year-specific + 1 × systemic)
- **Agent-hours**: ~50 min wallclock total
- **Cross-check scope**: ~200+ tasków cross-referenced z PDF, pełne pattern scans na wszystkich 541
