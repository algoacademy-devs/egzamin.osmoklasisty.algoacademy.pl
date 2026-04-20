# Grading Pipeline Audit — 2026-04-20

Pełny przegląd pipeline'u oceniania (scraper → JSON → prompt → LLM → UI) pod kątem
poprawności oceniania rozwiązań wg oficjalnych zasad CKE, ze szczególnym uwzględnieniem
rubryk z wieloma alternatywnymi ścieżkami rozwiązania (Sposób I / II / III).

Parowany dokument: [GRADING_FLOW.md](GRADING_FLOW.md) (architektura flow).

---

## TL;DR

- **Scraper jest OK.** 0 pustych rubryk na 541 zadań. Multi-page rubryki łączone
  poprawnie. Sposób I/II/III zachowywane w pełnym tekście.
- **Prompt ma krytyczną lukę.** Nie instruuje modelu, że rubryka może zawierać kilka
  alternatywnych drabinek punktowych (`Zasady oceniania (dla sposobu I)` +
  `Zasady oceniania (dla sposobu II)` w jednym stringu). Model może mieszać punkty
  między ścieżkami.
- **Rozjazd UI ↔ schemat.** UI czeka na pola `matched_rubric_clause` i `score_rationale`,
  których ani prompt, ani schemat odpowiedzi nie wymagają. Te sekcje w UI są zawsze
  puste. Te same pola **byłyby idealnym fiksem** problemu wyżej.
- **142 z 232 zadań** (61% zadań ocenianych przez LLM) ma ≥2 bloki
  `Zasady oceniania` → wielościeżkowość to nie edge case, to norma.

---

## 1. Stan danych (scraper)

### 1.1 Kod ekstrakcji
Plik: `matura-scraper/src/matura_scraper/extractors/zasady.py`

- `_TASK_HEADER_RE` (linie 16-19) rozpoznaje nagłówki `Zadanie N.` oraz `Zadanie N.M.`
- `ZasadyExtractor.extract` (linie 271-288) zszywa linie ze WSZYSTKICH stron PDF
  zachowując numer strony per-line — rozwiązuje wcześniejszy problem ucinania rubryk
  na stopkach `Strona X z Y`
- `_build_answers` (linie 290-320) cały blok od nagłówka do następnego nagłówka
  zapisuje dosłownie jako `grading_rubric=body` (linia 316), bez filtrowania,
  bez rozbicia na strukturę
- Markery `"I sposób", "II sposób", "III sposób", "IV sposób"` (linie 34-42) używane
  wyłącznie do ekstrakcji krótkiej odpowiedzi (`_extract_table_answer`) —
  **nigdzie nie strukturyzują rubryki**

### 1.2 Census
Źródło: skrypt ad hoc na `matura-scraper/data/processed/matura/*.json`.

| Metryka | Wartość |
|---|---|
| Tasków ogółem | 541 |
| Tasków ocenianych przez LLM (`open` OR `max_points>1`) | **232** |
| Rubryk pustych | 0 |
| Rubryk <200 znaków | 64 |
| Rubryk <200 znaków BĘDĄCYCH zadaniami LLM | **1** (`pr_2016` z. 6) |
| Rubryk z ≥2 blokami `Zasady oceniania` | **142 (61% zadań LLM)** |
| Rubryk z markerem `ALBO` | 86 |
| Rubryk z markerem `sposób`/`Sposób` | 151 |
| Zadań z multi-wersją PP (`Wersja A` + `Wersja B`) | 107 |

### 1.3 Realne luki w danych

**Update 2026-04-20 (patrz [DATA_AUDIT_2026-04-20.md](../../matura-scraper/docs/DATA_AUDIT_2026-04-20.md)
§6):** pierwotnie wskazano tylko 1 zadanie; faktycznie dotyczy to **całej rodziny
4 zadań** (PR "wpisz cyfrę" 2015-2018):

- `matura_pr_2015_06` (2 pkt, open, rubric 424 chars — tylko CKE header + stem)
- `matura_pr_2016_06` (2 pkt, open, rubric 196 chars — najkrótszy, sam header)
- `matura_pr_2017_05` (2 pkt, open, rubric 201 chars — sam header)
- `matura_pr_2018_05` (2 pkt, open, rubric 491 chars — header + ogólny preambuł)

CKE dla tych zadań publikuje jedną globalną regułę ("poprawny wynik = 2 pkt") w
osobnej sekcji PDF, której ekstraktor nie zszywa z per-task rubryką. Wszystkie 4
trafiają do LLM grading path mimo braku drabinki punktowej. **Wymagają flagi
`grading_quality: "incomplete"` i 501 w `/api/grade`.**

### 1.4 Dowód dla multi-path
`pr_2024.json` zad. 7 (4 pkt, open) — cztery osobne drabinki w jednym stringu:
```
Zasady oceniania (dla sposobu I i II)
  4 pkt – ... x=5, y=20, z=80.
  3 pkt – zapisanie równania z jedną niewiadomą r ...
  2 pkt – zapisanie x, y, z w zależności od r ...
  1 pkt – ...
  0 pkt – ...

Zasady oceniania (dla sposobu III)
  4 pkt – ... x=5, y=20, z=80.   ← ten sam wynik
  3 pkt – równanie z niewiadomą y: y² = (2y-35)(140-3y)
  2 pkt – x, z w zależności od y
  1 pkt – równanie 4(y-x) = z-y

Zasady oceniania (dla sposobu IV)
  [drabinka przez iloraz ciągu geometr. q]
```
Wynik końcowy identyczny, ale kryteria pośrednie całkowicie rozłączne. Modelu nie
można za nic "nagrodzić" zapisem `x = 35-2r` jeśli poszedł Sposobem IV.

---

## 2. Krytyczna luka w promptcie

### 2.1 Obecny tekst (Gemini)
`matura-app/src/lib/grading.ts:473-504` — `buildGeminiGradingPrompt`:

```
"Przyznawaj punkty TYLKO zgodnie z rubryką. Jeśli uczeń użył innej
 ale poprawnej metody, przyznaj punkty tylko wtedy, gdy rubryka na
 to pozwala."
```

To jedyne zdanie dotykające wielowariantowości — i mówi o czymś innym
(metoda spoza rubryki, nie wybór jednej z kilku wewnątrz rubryki).

Analogicznie w `buildPrompt` (OpenAI) linia 240-248.

### 2.2 Co chroni (słabo)
`parseGradingModelOutput` linia 399-400:
```ts
const normalizedPoints = Math.min(task.max_points, maxPoints);
const awardedPoints = Math.min(normalizedPoints, pointsAwarded);
```
Klampuje tylko SUMĘ do `max_points`. **Nie** sprawdza że kryteria pochodzą z tej
samej ścieżki. Przykładowy wynik, który przejdzie walidację:
```json
{
  "points_awarded": 3,
  "max_points": 4,
  "criteria": [
    {"criterion": "Sposób I: zapisanie x = 35-2r", "points": 2},
    {"criterion": "Sposób III: y² = xz", "points": 1}
  ]
}
```
Uczeń dostaje 3/4, mimo że z żadnej ścieżki nie doszedł do wyniku.

### 2.3 Czego brakuje w prompcie
Żadnego z tych komunikatów:

- "Rubryka może zawierać KILKA alternatywnych drabinek — wybierz JEDNĄ"
- "Nie sumuj punktów z różnych Sposobów"
- "Warianty ALBO na tym samym poziomie punktowym = OR, nie AND"
- Żądania wskazania wybranej ścieżki w polu odpowiedzi

---

## 3. Rozjazd UI ↔ schemat

### 3.1 Pola zawsze puste
`matura-app/src/components/solve/solve-task-shell.tsx:121-122`:
```ts
const scoreRationale = asString(raw.score_rationale);
const matchedRubricClause = asString(raw.matched_rubric_clause);
```

Grep w całym `matura-app/` potwierdza: te dwa identyfikatory pojawiają się
**tylko** w `solve-task-shell.tsx`. Nie ma ich w:
- `GRADING_RESPONSE_SCHEMA` (grading.ts:70-123)
- `GEMINI_GRADING_SCHEMA` (grading.ts:506-541)
- `buildPrompt`, `buildGeminiGradingPrompt`, `buildExtractionPrompt`
- `parseGradingModelOutput` (grading.ts:361-432)

Skutek: sekcje "Uzasadnienie" (solve-task-shell.tsx:837-842) i "Trafiona rubryka CKE"
(:907-916) zawsze są niewidoczne. Model **nie wie, że ma je wypełnić**.

Ironia: wymuszenie tych pól w schemacie byłoby też najprostszym fiksem §2.

### 3.2 Dokument mija się z kodem
`matura-app/docs/GRADING_FLOW.md:66-80` opisuje schemat criteria jako
`{name, points, max_points, feedback}`, a kod używa `{criterion, points, explanation}`
(grading.ts:82-89 i :510-521). Dokumentacja = kłamstwo.

---

## 4. Pozostałe ryzyka

| Waga | Ryzyko | Lokalizacja |
|------|--------|-------------|
| Średnie | **Gemini 2-step bez fallbacku** — pusty wynik extraction → `throw`. Brak retry, brak fallbacku do OpenAI na tym poziomie. | `grading.ts:582` |
| Średnie | **Multi-wersja PP dla zadań otwartych** — instant grading pyta o wersję TYLKO dla 1-pkt ABCD (`solve-task-shell.tsx:173-189`, `:450-465`). 107 zadań ma `Wersja A/B` w rubryce — jeśli któreś są otwarte, model zobaczy obie drabinki naraz. | `solve-task-shell.tsx`, dane |
| Średnie | **Brak walidacji spójności** — `Σ criteria.points ≠ points_awarded` nie jest wykrywane. | `grading.ts:393-432` |
| Średnie | **Niekompletna rubryka w danych** — `pr_2016` z. 6 (2 pkt, open) ma tylko nagłówek. Task aktywny w UI, LLM oceni "w ciemno". | `matura-scraper/data/processed/matura/pr_2016.json` |
| Małe | **Duplikaty pól w `GradingResult`** — snake_case + camelCase w tym samym typie. | `grading.ts:19-41` |
| Małe | **Token usage nie propagowany** — `extractGeminiUsage` istnieje (`grading.ts:543-552`) ale wynik nie dociera do response API ani do `StoredAttempt`. Brak widoczności kosztów. | `route.ts`, `attempts.ts` |
| Małe | **`StoredAttempt.result: unknown`** bez `schema_version` — stare wpisy po zmianie formatu zostają w localStorage w starym kształcie. | `attempts.ts:18` |
| Małe | **Brak testów scrapera dla multi-path** — `test_extractors.py` testuje `answer_key`, nie `grading_rubric`. | `matura-scraper/tests/test_extractors.py` |

---

## 5. Rekomendacje (kolejność wdrażania)

### Priorytet 1 — przed kolejnym realnym testem oceniania

1. **Prompt (oba, `buildPrompt` i `buildGeminiGradingPrompt`)** — dodać akapit:
   > "Jeśli rubryka zawiera kilka alternatywnych dróg oceniania (osobne bloki
   > 'Zasady oceniania (dla sposobu I)' i 'Zasady oceniania (dla sposobu II)',
   > albo warianty 'ALBO' na tym samym poziomie punktowym), wybierz DOKŁADNIE JEDNĄ
   > drogę najlepiej pasującą do rozwiązania ucznia i oceniaj wyłącznie wg jej
   > drabinki. Nie sumuj punktów z różnych Sposobów. Warianty 'ALBO' to OR, nie AND
   > — uczeń musi spełnić przynajmniej jeden, żeby dostać punkt danego poziomu.
   > W polu `matched_rubric_clause` wpisz dosłowną nazwę wybranej drogi
   > (np. 'Zasady oceniania (dla sposobu III)'). W `score_rationale` napisz
   > 1-2 zdaniami dlaczego ta droga pasuje, a nie inne."

2. **Oba schematy** — dodać `matched_rubric_clause: string` i `score_rationale: string`
   do `properties` i do `required`. W `strict: true` zmusi model do zwrotu.

3. **`parseGradingModelOutput`** — przepisać oba pola na `GradingResult` (obecnie
   się gubią).

4. **Walidacja spójności** — w `parseGradingModelOutput`:
   ```
   if (criteria.length > 0 && Math.abs(sum(criteria.points) - awardedPoints) > 0) {
     needHumanReview = true;
     // opcjonalnie: dopisać ostrzeżenie do summary
   }
   ```

### Priorytet 2 — stabilność

5. **Gemini extraction fallback** — zamiast `throw`, druga próba z prostszym
   promptem, potem ewentualnie przełączenie na OpenAI.

6. **`pr_2016` z. 6** — albo dopisać flagę `grading_quality: "incomplete"` w
   danych (scraper), albo ręcznie uzupełnić rubrykę z PDF. W UI taki task powinien
   być wyłączony z grading flow.

7. **`GRADING_FLOW.md:66-80`** — zaktualizować schemat criteria
   (`criterion`/`explanation`, nie `name`/`feedback`).

### Priorytet 3 — higiena

8. Logging usage tokenów — propagować do response API i do `StoredAttempt`.
9. Usunąć duplikaty pól w `GradingResult` — jeden canonical format
   (snake_case spójne z odpowiedzią modelu).
10. Test w scraperze: `test_extract_zasady_preserves_multiway_rubric()`
    na `pr_2024.json` z. 7.
11. (Większe) Strukturyzacja w scraperze:
    `Task.rubric_ways: list[RubricWay]` gdzie
    `RubricWay = {name: str, criteria: dict[int, str]}`. Nie jest blokerem —
    jeden akapit w prompcie + nowe pola w schemacie rozwiązują 90% problemu.

---

## 6. Czego nie ruszać

- Ekstrakcja zasad w scraperze — działa. 0 pustych na 541.
- Instant grading ABCD 1-pkt — deterministyczny, poprawnie obsługuje multi-wersję,
  bez halucynacji.
- Capping punktów w `parseGradingModelOutput` — sensowna ostatnia linia obrony,
  zostawić, dodać wyżej walidacje.

---

## 7. Powiązane pliki

**Prompt i schemat:** `matura-app/src/lib/grading.ts`
**API route:** `matura-app/src/app/api/grade/route.ts`
**UI grading:** `matura-app/src/components/solve/solve-task-shell.tsx`
**Historia prób:** `matura-app/src/lib/attempts.ts`
**Doc flow:** `matura-app/docs/GRADING_FLOW.md`
**Scraper zasady:** `matura-scraper/src/matura_scraper/extractors/zasady.py`
**Scraper schema:** `matura-scraper/src/matura_scraper/schemas.py`
**Edge cases scrapera:** `matura-scraper/docs/EXTRACTION_EDGE_CASES.md`
