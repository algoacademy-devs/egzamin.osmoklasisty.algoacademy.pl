# Deep Audit — 2026-04-20

Uzupełnienie do [DATA_AUDIT_2026-04-20.md](DATA_AUDIT_2026-04-20.md) i [GRADING_AUDIT_2026-04-20.md](../../matura-app/docs/GRADING_AUDIT_2026-04-20.md).

DATA_AUDIT kategoryzuje i liczy anomalia systemowo; ten dokument idzie w głąb z konkretnymi
`task_id` + cytatami dowodowymi, aby wskazać gdzie faktycznie LLM grading się psuje.

Przeprowadzony przez 4 równoległe agenty (~40 min wallclock), każdy audytował osobną grupę
wysokiego ryzyka z cross-referencem na PDF:

| Agent | Grupa | Próbka | Total w korpusie |
|---|---|---|---|
| 1 | Geometria | 40 tasków (mix PP/PR, różne sub_tagi) | 152 |
| 2 | Multi-part (number z kropką) | 24 (cały korpus) | 24 |
| 3 | Nowy format PP/PR 2023-2025 | 35 tasków | 145 |
| 4 | Multi-path rubryki (≥2 Sposoby) | 43 (cały korpus) | 43 |

---

## TL;DR — co jest krytyczne

### S0 — do fixa przed kolejną sesją grading

| # | Problem | Skala | Gdzie fix |
|---|---|---|---|
| 1 | **`answer_key = "A / B"` format** — Instant grader może akceptować dowolną z 2 liter (false positive). Student wpisze "A" i dostanie punkt choć poprawna jest "B" w danej wersji arkusza. | 272 PP 1-pkt ABCD (50% corpus) | scraper + schema (`answer_key_versions`) + app solve flow |
| 2 | **`matura_pp_2024_14_1` bad task_type** — to zadanie fill-in ("wpisz przedział [-2,4]") oznaczone jako `closed_abcd` z `answer_key='B'`. Instant grader nigdy nie zmatchuje. | 1 task (ale wskaźnik dla klasy) | scraper classifier |
| 3 | **RUBRIC_FOOTER_NOISE** — stopki PDF (`"Strona X z Y"`, `"Egzamin maturalny z matematyki..."`) wstawione w **środku** rubryki, rozbijające drabinkę punktową (np. pp_2023 #26: `4→3→2→[stopka]→1→0`). Regex `_FOOTER_RE` **już istnieje w kodzie ale nie jest stosowany** podczas składania rubryki. | ~102/145 (70%) PP/PR 2023-2025 | scraper `extractors/zasady.py` — jedna linia: aplikować istniejący regex |

### S1 — duży wpływ na jakość grading, nie blocker

| # | Problem | Skala | Gdzie fix |
|---|---|---|---|
| 4 | **TITLE_NO_CONTEXT** dla multi-part — sub-part nie ma parent stemu w danych. LLM dostaje `title` typu "12.2. Oblicz osi symetrii" bez kontekstu "parabola z wierzchołkiem (3,6)". | 24/24 multi-part (100%) | scraper — dodać `parent_stem` do sub-partów albo rozszerzyć title |
| 5 | **TITLE truncation w 80 znakach** — tytuł urywany w środku wzoru/zdania (np. "Proste ... są pro..." — prostopadłe czy równoległe?). | ~40% geometry, też inne | scraper/app — podwyższyć limit albo mądrzej truncate |
| 6 | **ANSWER_KEY z nagłówkami rubryki** — answer_key typu `", w którym postęp jest niewielki..."` (to fragment schematu punktowania CKE) zamiast wyniku liczbowego. | ~11 OPEN geometry tasków (ekstrapolacja: ~30-40 total w korpusie) | scraper — parser końcowych wyników z rubryki |
| 7 | **Nowe formaty "wybierz dwa" / "uzupełnij zdanie"** — `task_type=open` z pustym `answer_key`, choć rubryka daje jednoznaczne odpowiedzi (np. `"CE AD"`, `"A2 A3"`). | 5 tasków PP 2023-2024 | scraper — nowy typ `closed_multiselect` lub rozszerzenie `closed_abcd` |
| 8 | **LADDER_IN_TITLE `0–1–2`** — marker z marginesu PDF (paski punktów) wklejony do tytułu. | 15 tasków PP/PR 2023-2025 | scraper — jeden regex w `_TASK_HEADER_RE` post-processing |

### S2 — nice-to-have, nie blokuje

| # | Problem | Skala | Gdzie fix |
|---|---|---|---|
| 9 | **Crop rysunków z PDF** (już flagged jako S0 w DATA_AUDIT dla Phase 1B) — 18 geometry tasków z próbki ma explicit "zobacz rysunek" w rubryce lub tytule. | 49 geometry (32% subcorpus) | Phase 1B — oddzielna praca |
| 10 | **Sposób Ia/Ib warianty** — pr_2025 #7/#10 mają literowe warianty Sposób I. Prompt musi wiedzieć że "Ia" to wariant "I", nie osobny Sposób. | 2-3 tasków | prompt upgrade |
| 11 | **Wieloetapowe zadania** (sumowanie między etapami) — pr_2023 #11 ma strukturę `1+3+1=5 pkt` z Sposobami w obrębie etapu II. Obecny prompt mówi "nie sumuj między Sposobami" co tu byłoby błędne. | ~5 tasków (trzeba przeszukać) | prompt upgrade |

### Multi-path — GOOD NEWS 🎉

Agent 4 zweryfikował wszystkie 43 zadania z multi-path rubrykami (≥2 Sposoby) + cross-check
z PDF: **zero braków** w ekstrakcji. Wszystkie Sposoby wyciągnięte, drabinki kompletne,
ciągłość numeracji rzymskiej zachowana, zero bleedu, zero ALBO utraconych. Multi-path
extraction działa solidnie, problem jest gdzie indziej (glównie klasyfikacja + czystość
answer_key + szum rubryki).

---

## Agent 1 — Geometria (40 zadań)

**Sampling**: 18 planimetria + 11 stereometria + 9 geometria analityczna + 2 wektory/okręgi;
28 PP + 12 PR.

### Flagi zbiorcze

| Kategoria | Liczba | % |
|---|---|---|
| CRITICAL_FIGURE_DEP | 18/40 | 45 |
| TRUNCATED_TITLE | 16/40 | 40 |
| ANSWER_KEY_SUSPECT | 11/40 | 27 |
| RUBRIC_REFERENCES_FIGURE | 12/40 | 30 |
| CLOSED_ABCD_RUBRIC_DEGENERATE | 14/40 | 35 |
| OTHER (multi-version A/B) | ~18/40 | 45 |

### Najważniejsze findings

#### [CRITICAL_BUG] instant grader dla answer_key "A / B"

**Zadania**: wszystkie PP 1-pkt ABCD z multi-wersją (272 sztuki zgodnie z DATA_AUDIT).
Przykłady w próbce: `pp_2022_20`, `pp_2022_23`, `pp_2024_22`, `pp_2025_26`.

**Problem**: Format `"A / B"` oznacza "wersja A arkusza = A, wersja B arkusza = B". UI
pokazuje jedną wersję, ale jeśli instant-grader sprawdza "czy odpowiedź ∈ answer_key" jako
member check, zaakceptuje zarówno A jak i B — student może wpisać dowolną z dwóch liter
i dostać punkt. **To jest systemowy bug instant-gradera.**

**Fix**: Albo (a) wybrać jedną wersję na import (tę której strony były scrapowane) i zapisać
pojedynczą literę, albo (b) dodać `answer_key_versions: list[str]` do schematu + `version_variant`
na task, żeby UI i grader wiedzieli którą wersję pokazują.

#### [ANSWER_KEY_SUSPECT] śmieci z sekcji schematu punktowania

Powtarzający się wzorzec — w 5 geometry OPEN taskach `answer_key` zawiera nagłówek CKE:
`", w którym postęp jest niewielki, ale konieczny na drodze"` (to fragment zwrotu "Rozwiązanie,
w którym postęp jest niewielki, ale konieczny na drodze do pełnego rozwiązania" = schemat
punktowania za 2 pkt z 5).

**Dotknięte**: `pp_2016_32`, `pp_2016_33`, `pp_2020_34`, `pp_2019_34`, `pr_2016_13`, `pr_2018_15`.

**Przykłady prawidłowych odpowiedzi które powinny tam być**:
- `pp_2016_32`: `"Kąty trójkąta: 26°, 76°, 78°"`
- `pp_2016_33`: `"P_boczne = 9√30, cos α = √10/10"`
- `pp_2020_34`: `"a = 4, h = 7, V = 112/3"`
- `pr_2016_13`: `"C = (8, 22/3), D = (6, 2)"`

**Fix**: Parser szukający końcowych wyników w rubryce (regex na `"poprawny wynik:"`, `"Stąd..."`,
`"Zatem sin α ="`, `"otrzymujemy..."`) zamiast pierwszej linii po "Rozwiązanie".

#### [TRUNCATED_TITLE] urwanie w połowie wzoru

Przykłady:
- `pp_2022_26`: `"...o krawędzi długości 𝑎. 𝐻 𝐺 Punk..."` — etykiety wierzchołków z rysunku wklejone do title, urwane w środku zdania
- `pp_2018_22`: `"Na rysunku przedstawiono bryłę zbudowaną z walca i półkuli."` — kluczowe wymiary (`r = r = r`) wycięte
- `pp_2018_18`: `"...jest wierzchołkiem trójkąta równoramienneg..."` — reszta danych (N=(4,3), zadanie L=?) poza title
- `pp_2022_22`: `"Dane są cztery proste 𝑘, 𝑙, 𝑚, 𝑛 o równaniach: 2 𝑘: 𝑦 = −𝑥..."` — wycięte 4 równania
- `pp_2019_17`: `"...y =(3m−3)x+2019 są..."` — prostopadłe czy równoległe?
- `pr_2017_04`: `"Dane są punkt B = (−4, 7) i wektor u = [−3, 5]. Punk..."` — bez punktu A nie da się rozwiązać

**Fix**: Podwyższyć limit title do ~200-400 znaków (dla task.title) albo zachować pełny
description w osobnym polu `task.stem` i używać `task.title` tylko dla krótkich podglądów.

#### [RUBRIC_MAX_POINTS_MISMATCH] rubric `(0-4)` ≠ task.max_points=2

`pp_2018_29`: rubric pierwsza linia mówi `"Zadanie 29. (0–4)"` ale `task.max_points = 2`
(zgodne z arkuszem `"Zadanie 29. (0–2)"`). OCR w pierwszej linii rubryki złapał złą cyfrę.

**Wpływ**: LLM może policzyć punkty wg skali 0-4 zamiast 0-2.

**Fix**: Pre-prompt jawnie wspomina `task.max_points` nadrzędne nad rubric header.

---

## Agent 2 — Multi-part (wszystkie 24 zadania)

**Total multi-part w korpusie**: 24. Per rok/poziom:
- PP 2023 (5), PP 2024 (6), PP 2025 (7)
- PR 2023 (2), PR 2024 (2), PR 2025 (2)
- **Brak multi-part w latach 2015-2022** (stary format CKE).
- **Brak parent-entry dla żadnej rodziny** — zadanie `12` nie istnieje jako osobny rekord
  dla rodzin 12.1/12.2/12.3, choć stem `12` definiuje kontekst.

### Flagi zbiorcze

| Kategoria | Liczba |
|---|---|
| TITLE_NO_CONTEXT (brak parent stemu) | **24/24 (100%)** |
| TITLE_TRUNCATED (80 char limit) | 24/24 |
| RUBRIC_SKELETON (closed_abcd/tf) | 17/24 |
| TITLE_DUPLICATED_NUMBER_PREFIX | 5/24 |
| RUBRIC_BLEED | 0 |
| MAX_POINTS_MISMATCH | 0 |
| ANSWER_KEY_MIXED | 1 (pp_2024_14_1, opisany osobno) |

### Najważniejsze findings

#### [TITLE_NO_CONTEXT systemowy] wszystkie 24 multi-part bez parent stemu

**Przykład — `matura_pp_2025_12_2`**:
- Title: `"Zadanie 12.2. (0–1) Dokończ zdanie. Wybierz właściwą odpowiedź spośród podany..."`
- Brakuje: treści parent (`"parabola, wierzchołek (3,6), punkt (0,3)"`), pytania (`"Osią symetrii wykresu funkcji f jest prosta o równaniu"`), opcji A-D.

**Przykład — `matura_pr_2024_13_2`** (4 pkt):
- Title kończy się `"Pole 𝑃 powierzchni całkowitej graniastosłupa w zależności..."`.
- Brakuje kluczowego wzoru `P(a) = a²√3/2 + 13824√3/a` oraz dziedziny `a ∈ (0, 8√3]`.
- Uwagi w rubryce **explicit wymieniają** typowy błąd: student bierze a=24 (poza dziedziną)
  zamiast sprawdzić granicę 8√3. Bez dziedziny w title LLM nie złapie tego błędu.

**Fix**: Dodać `parent_stem: str` do `Task` schematu, wypełniane przez scraper dla sub-partów,
wstrzykiwać do prompt LLM na początku.

#### [TASK_TYPE_BUG] `matura_pp_2024_14_1`

- `task_type: "closed_abcd"` — błąd
- `answer_key: "B"` — też błąd
- Arkusz pokazuje "wpisz odpowiedni przedział w wykropkowanym miejscu" (fill-in).
- Rubryka mówi `"Rozwiązanie: [−2,4]"`.
- Poprawne: `task_type="open"`, `answer_key="[-2,4]"`.

**Wpływ**: Instant-grader ABCD wymaga litery A/B/C/D, porówna z `'B'`. Uczeń wpisze `[-2,4]` —
nie zmatchuje. Grading wejdzie w LLM flow z błędnym typem.

#### [RUBRIC_SKELETON 17 tasków] closed multi-part bez treści pytania

Wszystkie 17 zamkniętych multi-partów (PP 2023 12.1-12.3, 31.1; PP 2024 14.1-14.4, 25.1-25.2;
PP 2025 12.2, 14.1-14.2, 18.1-18.2) mają rubric typu:

```
Zadanie 12.2. (0–1)
[wymagania CKE]
1 pkt – odpowiedź poprawna.
0 pkt – odpowiedź niepoprawna albo brak odpowiedzi.
Rozwiązanie
Wersja A Wersja B
A B
```

Bez treści pytania, bez opcji A-D.

**Wpływ**: Instant grader (dla 1-pkt ABCD) działa przez string compare. Ale LLM fallback
bez treści pytania nie oceni rozumowania ucznia.

**Fix**: Scraper powinien dołączać treść sub-parta z arkusza do `grading_rubric` (osobna
sekcja "Treść zadania").

---

## Agent 3 — Nowy format PP/PR 2023-2025 (35/145 tasków sampled)

**Counts per plik**:
- PP 2023: 34, PP 2024: 35, PP 2025: 35 (łącznie 104 PP)
- PR 2023: 14, PR 2024: 14, PR 2025: 13 (łącznie 41 PR)

**Status classifier fix (commit a44578c)**: W większości zadziałał. Zero `"pełne …"`,
`"Egzamin maturalny"`, `"Strona X z Y"` w `answer_key`. Classic PP 1-pkt ABCD clean.
Pozostało 5 edge case (niżej).

### Najważniejsze findings

#### [RUBRIC_FOOTER_NOISE 102/145] — scraper fix jedną linią

**Przykład krytyczny — `matura_pp_2023_26`** (4 pkt OPEN z drabinką):

Stopka PDF rozbija drabinkę punktową w środku:
```
4 pkt – obliczenie pola powierzchni całkowitej ostrosłupa: 𝑃 = 108+72√3.
Strona 25 z 37
Egzamin maturalny z matematyki na poziomie podstawowym – termin główny 2023 r.
1 pkt – obliczenie/zapisanie długości krawędzi podstawy: 𝑎 = 6√3
```

Kolejność drabinki widoczna przez LLM: `4→3→2 → [stopka] → 1→0`. LLM może pomylić że to
osobne sekcje albo pominąć dolne poziomy drabinki.

**Inne przykłady**: `pp_2024_14_1`, `pp_2024_31` (ostatnia — rubryka urwana bez domknięcia
stron 39-41).

**Fix**: Regex `_FOOTER_RE` już zdefiniowany w `extractors/zasady.py`, wystarczy go stosować
podczas łączenia linii rubryki. ~5-10 linii kodu, pokrywa 70% problemów 2023-2025.

#### [MULTI_VERSION_UNHANDLED 5 tasków] — nowe typy zadań

- `pp_2023_11` (2 pkt "wybierz dwa"): `task_type=open`, `answer_key=""`, rubryka ma `"CE AD"`.
- `pp_2023_23` (1 pkt "uzupełnij zdanie"): rubryka ma `"A2 A3"`.
- `pp_2023_29` (2 pkt, dwie sub-odpowiedzi 29.1+29.2): rubryka ma `"29.1. C 29.2. A"`.
- `pp_2024_16` (1 pkt "uzupełnij zdanie"): rubryka ma `"B2 A2"`.
- `pp_2024_18` (2 pkt "wybierz dwa"): rubryka ma `"BF CF"`.

**Wpływ**: UI nie pokazuje poprawnej odpowiedzi, instant-grader nie działa, LLM musi
ekstraktować z rubryki co daje ryzyko halucynacji.

**Fix**: Albo nowy `task_type="closed_multiselect"` / `closed_combination` z rozbudową
klasyfikatora, albo proste rozszerzenie `closed_abcd` regex o patterny `[A-E]{2,3}` i
`[A-D][1-4]`.

#### [DIRTY_TITLE ladder 15 tasków] marker `0–1–2` w tytule

**Przykład — `matura_pp_2025_10`**:
- Title: `"10. Zadanie 10. (0–2) 0–1–2 Rozwiąż nierówność 𝟑(𝟐𝒙𝟐 +𝟏) < 𝟏𝟏𝒙 Zapisz oblicze..."`.
- Duplikat `10. Zadanie 10.` + ladder punktowy `0–1–2` z marginesu PDF.

**Przykład — `matura_pr_2024_10`** (5 pkt):
- Title: `"10. Zadanie 10. (0–5) 0–1– Rozwiąż równanie 2–3– 4–5 𝐬𝐢𝐧(𝟒𝒙)−𝐬𝐢𝐧(𝟐𝒙)…"`.
- Ladder rozbity w środku treści, bo dwukolumnowy layout sklejony liniowo przez pdfplumber.

**Fix**: W title normalization usunąć leading `\d+(?:\.\d+)?\.\s*` przed `Zadanie` oraz
`0[–-]\d(?:[–-]\d){0,5}` patterny. ~3 linie kodu.

---

## Agent 4 — Multi-path rubryki (43 tasków)

**Counts**:
- Zadania z ≥2 nagłówkami Sposób: **43**
- Zadania z ≥5 ALBO: ~30
- Zadania z ≥2 "Zasady oceniania": 13
- Ogółem z multi-path markerami: 342 (61% korpusu)

### Verdict: extraction działa solidnie

Cross-check z PDF (30 losowych + 10 "podejrzanych"):
- Liczba Sposobów w JSON == liczba w PDF dla **43/43** (zero rozbieżności)
- Drabinki punktowe kompletne w każdej ścieżce
- Ciągłość numeracji rzymskiej (I → II → III) — brak luk
- Zero rubryk urwanych na `ALBO`, `—`, `,`, lub `Sposób N` bez kontynuacji
- Ratio długości JSON/PDF w przedziale 0.7–1.3 dla 29/30 (jeden outlier wyjaśniony poniżej)

### Jedyne edge case do świadomości

#### [OUTLIER] `pp_2023_31.2` — regex wyciekł poza zadanie

- JSON: 3704 znaków (3 kompletne Sposoby — poprawnie)
- PDF: 9125 znaków (ale 5421 z tego to sekcja `"Ocena prac osób ze stwierdzoną dyskalkulią"`
  ostatniego zadania, nie 31.2)
- **Nie jest bugiem w JSON** — JSON wiernie zawiera tylko rubrykę zadania 31.2.

#### [PRE-2023 FORMAT] stare zadania bez `0 pkt` w drabince

`pr_2015_08`, `pr_2019_08` itp. używają formatu CKE sprzed 2023: kończą każdy Sposób na
`"Zdający otrzymuje ... 3 p."` bez jawnej linii `"0 p."`. To nie defekt extraction — PDF
nie zawiera tej linii, scraper wiernie reprezentuje.

**Implikacja dla promptu LLM**: Dla zadań pre-2023 prompt powinien dodawać implicit rule
"jeśli kryteria dla N p. niespełnione → 0 pkt".

#### [STRUCTURAL] `pr_2023_11` — wieloetapowe zadanie 1+3+1=5

Rubryka zaczyna się od `"Rozwiązanie zadania składa się z trzech etapów..."` i konsekwentnie
sumuje punkty etapów. Sposoby (I, II) są wariantami etapu II, nie całego zadania.

**Implikacja dla promptu LLM**: Obecny prompt mówi "wybierz JEDNĄ ścieżkę, nie sumuj między
Sposobami". Dla wieloetapowych to byłoby błędne. Prompt powinien rozpoznawać wzorzec
`"składa się z N etapów"` i przełączać się na sumowanie.

#### [STRUCTURAL] `pr_2025_07`, `pr_2025_10` — Sposób Ia/Ib warianty

Nagłówki: `"Sposób I"`, `"Sposób Ia"`, `"Sposób II"`. Literowy sufiks oznacza podwariant.

**Implikacja dla promptu LLM**: Prompt powinien wiedzieć że `"Sposób Ia"` to wariant
`"Sposób I"`, a nie trzeci osobny Sposób.

#### [NOT_INCLUDED] sekcje dyskalkulii

Dla `pp_2024_31` (i podobnych) CKE publikuje dodatkową sekcję `"Ocena prac osób ze
stwierdzoną dyskalkulią"` z specjalnymi zasadami dla zdających z dyskalkulią. Obecnie
NIE jest włączana do `grading_rubric`. Dla single-user bez dyskalkulii — zero wpływu.
Gdy rozszerzymy na multi-user — sprawdzić opcjonalne dołączanie.

---

## Rekomendowana kolejność fixów

### Sprint 1 (~half day, blokujące jakość grading)

1. **Stosować `_FOOTER_RE`** w `extractors/zasady.py` przy łączeniu rubryki → fix dla ~102 tasków
2. **Fix `answer_key_versions`** — schema zmiana + scraper + app + regen JSON. Krytyczne dla 272 PP tasków.
3. **Fix `matura_pp_2024_14_1`** — poprawić `task_type` na `open` i `answer_key` na `[-2,4]`. Punktowo.

### Sprint 2 (~day, polish)

4. **Parser końcowych wyników** z rubryki dla OPEN tasków (ANSWER_KEY_SUSPECT) → ~30-40 tasków
5. **`closed_multiselect` / rozszerzenie klasyfikatora** — 5 tasków nowego formatu
6. **Title cleanup** — ladder `0–1–2`, duplicate `"N. Zadanie N."`, truncation threshold
7. **`parent_stem` dla multi-part** — 24 tasków, wymaga schema + scraper + app

### Sprint 3 (osobno — większa praca)

8. **Phase 1B** (figure rendering) — już flagged jako S0 w DATA_AUDIT. 18-49 geometry tasków.
9. **Prompt LLM upgrade** — obsługa wieloetapowych (`1+3+1`), wariantów Sposób Ia/Ib
10. **Eval harness** — kiedy zbierzemy golden set, puścić przed/po każdym z powyższych

### Co NIE wymaga naprawy

- Multi-path extraction (43 tasków) — działa poprawnie
- Pre-2023 format bez `0 p.` — wierny PDF-owi, nie defekt
- Bleed multi-part — agent 2 zweryfikował brak

---

## Następne kroki (decyzja user'a)

Sugeruję zacząć od **Sprint 1 #1** — to jedna zmiana w kodzie (~5 linii), pokrywa 70% tasków
z nowego formatu, zero ryzyka regresji. Jeśli OK, dopiero potem Sprint 1 #2 (schema
`answer_key_versions` — większa praca, dotyka 4 miejsc: scraper, schema, app, regen JSON).
