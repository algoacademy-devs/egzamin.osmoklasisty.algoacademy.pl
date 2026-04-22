# Sprawozdanie Solution Extraction — Audit 2026-04-22

Living document. Investigation of why Maisho's `extract-sprawozdanie-solutions` gives wildly
uneven output across years (2018 + 2020 work well, most others give 0-2 PNGs).

## TL;DR

- Wszystkie 11 lat (2015-2025) **zawiera dużo Przykładów** (26-102 per PDF) i **dużo rects**
  (1474-4869). Źródło nie jest wyczerpane.
- Tylko **2018 i 2020** dają sensowne wyjście (41 + 63 PNG). Pozostałe lata: 0-2 PNG.
- Root cause: **frame-qualification thresholds** Maisho dopasowane do 2020 layoutu CKE; inne
  lata mają ten sam materiał ale inną geometrię ramek (lub brak ramek vector i używają raster
  images).
- Realnie użyteczny fixture set z obecnej ekstrakcji: **~81 PNGs na 5 open tasks** (2018 PP z29,
  z32 + 2020 PP z29 + 2020 PR z7, z13). ABCD closed tasks (2018 z8, z14) odpadają bo nie
  przechodzą przez LLM grading (instant local).

## Raw extraction counts

Command per year:
```
uv run matura-scraper extract-sprawozdanie-solutions \
  --tasks-json data/processed/matura/pp_{year}.json \
  --pdf data/raw/matura/sprawozdanie_{year}.pdf
```

| Year | PP PNGs | PR PNGs | Total | Tasks covered |
|------|---------|---------|-------|---------------|
| 2015 |   2     |   –     |   2   | – |
| 2016 |   2     |   –     |   2   | – |
| 2017 |   0     |   –     |   0   | – |
| 2018 |  41     |   –     |  41   | PP: z8 (9), z14 (14), z29 (12), z32 (6) |
| 2019 |   0     |   –     |   0   | – |
| 2020 |  27     |  36     |  63   | PP: z29 (27); PR: z7 (23), z13 (13) |
| 2021 |   1     |   –     |   1   | – |
| 2022 |   1     |   –     |   1   | – |
| 2023 |   0     |   –     |   0   | – |
| 2024 |   0     |   –     |   0   | – |
| 2025 |   1     |   –     |   1   | – |
| **SUM** | 75 | 36 | **111** | 8 unique tasks (2 closed_abcd + 6 open) |

**Net useful** after dropping closed_abcd (które nie przechodzą przez LLM grading):
81 PNG / 6 unique open tasks / 3 mega_tagi (Geometria ×5, Dyskretna ×1, Funkcje brakuje po
filtrowaniu ABCD).

## PDF structural diagnostics — ingredients są obecne wszędzie

Zmierzone: liczba stron, licznik "Przykład N.", licznik wszystkich `rects`, licznik level-split
headings ("Na poziomie X"), licznik fraz "uczeń otrzymał X punktów".

| year | pages | Przykład | rects | lvl-hdr | punkty-phrases |
|------|-------|----------|-------|---------|----------------|
| 2015 | 42  |  26 | 2584 | 17 | 0 |
| 2016 | 38  |  30 | 1628 | 10 | 0 |
| 2017 | 33  |  33 | 1474 | 15 | 0 |
| 2018 | 47  |  33 | 1517 | 14 | 0 |
| 2019 | 59  |  60 | 1466 | 22 | 0 |
| 2020 | 78  |  57 | 2297 | 17 | 0 |
| 2021 | 104 | 102 | 3797 | 22 | 0 |
| 2022 | 90  |  69 | 3469 | 12 | 0 |
| 2023 | 97  |  80 | 3523 | 13 | 0 |
| 2024 | 78  |  49 | 3857 | 11 | 0 |
| 2025 | 87  |  61 | 4869 | 19 | 0 |

**Observations:**

1. Materiału jest pełno. Np. 2021 ma 102 Przykładów i 3797 rects — a dostaliśmy 1 PNG. Nie chodzi
   o brak danych źródłowych.
2. Zero roku ma naive pattern `uczeń otrzymał X punktów` — CKE używa innej frazeologii dla
   ogłaszania punktów. Implikacja: extrakcja CKE-ground-truth points wymaga lepszych wzorców
   regex (lub multi-line parse).

## Frame-qualification — bingo

Maisho's extraktor kwalifikuje ramkę tylko gdy:
- `width ≥ 26% szerokości strony`
- `48pt ≤ height ≤ 94% wysokości strony`
- ramka musi być "wokół" Przykład-anchor heurystycznie

Policzyłem kwalifikujące się ramki per rok:

| year | total rects | qualifying frames | extracted PNGs | success rate |
|------|-------------|-------------------|----------------|--------------|
| 2017 | 1474 | 10 |  0 |   0% |
| 2018 | 1517 | 55 | 41 |  75% ✅ |
| 2019 | 1466 |  6 |  0 |   0% |
| 2020 | 2297 | 79 | 63 |  80% ✅ |
| 2021 | 3797 | 15 |  1 |   7% |
| 2023 | 3523 | 14 |  0 |   0% |
| 2024 | 3857 | 11 |  0 |   0% |

**Wnioski:**

- 2018 i 2020: extraktor działa (75-80% success rate na zakwalifikowanych ramkach).
- 2019, 2023, 2024: tylko 6-14 ramek spełnia threshold — CKE prawdopodobnie użyło raster images
  zamiast vector rect box w tych latach. **Fundamentalnie inny PDF layout.**
- 2017, 2021: ramki są, ale association "Przykład ↔ ramka" pada. Bug w logice przypisania.

## Visual spot-check — jakość extracted PNG

Oglądnąłem 6 extracted PNGs:

**2020 — good coverage:**
- `2020__pr__7__28_01.png` — geometria, podobieństwo trójkątów, przekreślenia, mid-complete
- `2020__pp__29__1_01.png` — dowód geometryczny z √3, pełne rozwiązanie z wynikiem
- `2020__pr__13__43_01.png` — combinatoryka, case analysis, dense ale strukturalne
- `2020__pp__29__15_01.png` — algebraiczny dowód (a-b)² ≥ b², z "c.n.d.", bardzo clean
- `2020__pr__7__35_02.png` — środek pracy, równania z y i r

**2018 — confirmed equivalent quality:**
- `2018__pp__32__11_01.png` — analityczna geometria, układ współrzędnych, punkty A,B, równania
  prostej y=2x+b, finalne C(6⅔, 15⅓). Clean pismo, pełne rozwiązanie.

**Verdict:** dla years w których extraktor działa (2018, 2020), jakość jest jednolita i świetna.
Equivalent to actual phone-photo exam upload. Legitimate ground truth.

## Known extractor bugs

Z Maisho commit history:
- `8803242 bug exists: doesnt crop below frame` — niektóre solutions są uciete u dołu. Może
  tłumaczy dlaczego część PNGs z 2018/2020 jest short (single-page vs multi-page continuations).
- Auto-split PP↔PR tylko dla 2020 — extraktor print'uje warning `Automatic PP+PR sprawozdanie
  split is limited to...` gdy inne lata nie pasują do whitelist. Per Maisho code, split heurystyka
  jest format-specific do 2020.

## Ground truth points — **NIE MAMY**

Krytyczny finding: **extraktor wyciąga tylko PNG, NIE wyciąga punktów z commentary**. Manifesty
(`manifest.json` per year/level) mają metadata pliku (task, attempt, page, clip box) ale brak
pola `points_awarded` lub `examiner_commentary`.

CKE sprawozdania mają te punkty **w treści między Przykładami** — np. na stronie 34 2020:
`"Za takie rozwiązania można było otrzymać tylko 1 punkt."`. Ale obecna ekstrakcja tego **nie
zachowuje**.

To znaczy że obecny fixture set:
- Ma **zdjęcia** uczniów ✅
- Ma **task_id** do którego zdjęcie się odnosi ✅
- **NIE MA** CKE-official punktów per zdjęcie ❌
- **NIE MA** examiner commentary objaśniającego dlaczego dano X punktów ❌

## Implications for grading eval + prompt work

Dwa oddzielne cele, dwa oddzielne gaps:

**Cel 1: Regression testing grading pipeline**
Wymaga: fixture + expected_points. Mamy fixture (ograniczone 6 tasks), NIE mamy expected_points
z CKE. Workaround: bootstrap przez Sonnet/Gemini Pro (circularity caveat — ten sam model jako
seed i test = false agreement). **Mitygacja:** cross-model seed (Pro + Sonnet + GPT-5, accept
tylko gdy ≥2 zgadza się na punktację).

**Cel 2: Prompt improvement from examiner commentary**
Wymaga: examiner commentary per Przykład + mapping Przykład → CKE-punkty. Obecnie nie wyciągnięte.
To jest real leverage dla promptu — jeśli dopiszemy do extraktora "capture commentary block
between Przykład N. and Przykład (N+1).", dostaniemy prawdziwe wzorce rozumowania CKE-ocen.

## Options — decision time

**A) Ship z obecnym fixture setem** (81 PNGs / 6 open tasks, 2018+2020).
- Bootstrap expected_points przez cross-model agreement (Pro+Sonnet+GPT-5 przez OpenRouter)
- Mark wszystkie `uncertain:true` aż ręczna weryfikacja
- Pros: szybko (po OpenRouter migracji), małe koszty (~$3-5 dla 81 fixtures × 3 modeli)
- Cons: 6 tasks tylko, narrow scope; expected_points from models nie from CKE
- **Realistic estimate:** 1 dzień roboty + OpenRouter setup

**B) Fix extractor dla 2015-2019, 2021-2025**
- Investigate CKE layout changes year-to-year; adjust frame thresholds + anchor logic
- Może również raster-image fallback gdy vector frames fail
- Pros: coverage ×4-5, 400+ PNGs potentially
- Cons: 2-3 dni scraper work, unknown success rate, może wymagać hack per year
- **Realistic estimate:** 2-4 dni scraper work

**C) Dopisz commentary extraction**
- Capture text between Przykład N. i Przykład (N+1). jako block commentary
- Regex na CKE-style point announcements z wariantów frazeologii
- Link commentary do PNG przez task+attempt index
- Pros: real examiner reasoning → prompt training data
- Cons: orthogonal do fixture count — poprawi jakość, nie ilość; wymaga design roboty
- **Realistic estimate:** 1 dzień scraper work, potem prompt experimentation

**D) A + C razem** — ship z 81 PNGs + dorzuć commentary extraction; dostaniesz jedno i drugie
równolegle. ~1.5 dnia łącznie.

**E) A + OpenRouter przed wszystkim** — minimum viable: dopiąć OpenRouter najpierw (bo i tak
w roadmapie), potem w nowym kliencie bootstrap fixtures. ~pół dnia OpenRouter + pół dnia bootstrap.

## Current working tree state

- Branch `feat/eval-fixture-harness` (pushed na origin)
  - 2 commity moje + merge Maisho + 10 Maisho commits jako ancestry
- 111 PNG extracted, gitignored w `matura-scraper/data/assets/matura/{pp,pr}/{year}/sprawozdanie/solution/`
- 3 fixtures commited do `matura-app/evals/grading/fixtures/` (tylko 2020 PR z7, PP z29, PR z13)
- golden.json z 3 entries, wszystkie `uncertain:true`, Gemini Pro bootstrap
- `matura-scraper/uv.lock` modified (uncommitted — od `uv sync --extra dev`)

## Status

- [x] Extraction batch run (2015-2025)
- [x] Count baseline per year
- [x] Diagnostic per PDF — Przykład, rect, level-hdr, punkt-phrase counts
- [x] Frame-qualification analysis — root cause identified
- [x] Visual spot-check PNG quality (2018 + 2020)
- [x] Task coverage analysis (which tasks, which mega_tagi)
- [x] Ground-truth-points gap documented
- [ ] **User decision on A/B/C/D/E**
- [ ] Execute chosen path
