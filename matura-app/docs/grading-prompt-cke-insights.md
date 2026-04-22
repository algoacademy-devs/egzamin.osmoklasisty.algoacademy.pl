# Grading Prompt — insights from CKE examiner commentary

Source: 287 commentary entries extracted from sprawozdania 2015-2025 (see
`docs/sprawozdanie-extraction-audit-2026-04-22.md` + `matura-scraper/data/assets/matura/**/examples.json`).

Goal: distill recurring patterns in CKE-examiner reasoning into concrete
additions to the Gemini grading prompt at `matura-app/src/lib/grading.ts:buildGeminiPrompt`.

## Observed CKE reasoning patterns

### Pattern 1 — Bi-directional assessment: name BOTH strengths AND weakness

CKE commentary ALWAYS names both what student did right and what went wrong,
with mathematical precision.

**Examples:**
- "Zdający **podał poprawną wysokość ostrosłupa** oraz **błędną długość przyprostokątnej** leżącej przy kącie o mierze 30°, czyli połowę długości krawędzi podstawy."
- "Zdający **dokładnie opisał swoje rozumowanie**. Zbudował poprawny model i zauważył trzy przypadki. [...] Natomiast **popełnił również błąd** przy obliczaniu pola powierzchni całkowitej ostrosłupa."

**Frequency signal:** "poprawnie" (87×) > "błędnie" (23×) — CKE lingers on correctness,
not just errors.

**Prompt implication:** `strengths` field should always be non-empty if ANY point
is awarded. Current schema has `strengths: string[]` — just reinforce it.

### Pattern 2 — "Kluczowy etap" / "istotna część rozwiązania"

CKE commentary identifies a single pivot step that gates the whole solution.

**Examples:**
- "[...] pomijali w swoich rozwiązaniach **istotną część rozwiązania zadania optymalizacyjnego** – uzasadnienie, że wartość ekstremalna jest wartością najmniejszą."
- "Zdecydowanie łatwiejszym fragmentem rozwiązania dla zdających było wykazanie podzielności przez 2. **Natomiast podzielność przez 3** zdający uzasadniali często na podstawie błędnych założeń."
- "[...] **pokonał kluczowy etap**, który umożliwiał dalej obliczenie objętości."

**Prompt implication:** add a `key_step_status` concept — was the pivotal step of this
task achieved? Alternatively, bake into `score_rationale`: "Wskaż kluczowy etap
rozwiązania i stwierdź czy uczeń go przeszedł."

### Pattern 3 — Math-precise error descriptions, not vague

CKE never says "student made a mistake". Always names the specific mathematical
slip, by operation/step.

**Examples:**
- "błąd polegający na **dzieleniu obu stron równania przez sinx i nie rozważali przypadku sinx=0**"
- "**utożsamianie 'log10'** (tj. symbolu logarytmu bez liczby logarytmowanej) **z 'log10'** (czyli z liczbą 1)"
- "pomylono **siłę trzęsienia ziemi z amplitudą trzęsienia ziemi**"

**Prompt implication:** `key_mistake` should name the specific mathematical operation
that went wrong, not "błąd obliczeniowy" or "niepoprawne wykonanie". Current prompt says
"wpisz JEDNO zdanie opisujące najważniejszy błąd merytoryczny" — tighten to "nazwij
konkretną operację matematyczną, która zawiodła (np. 'dzielenie przez sin x bez
rozważenia sin x = 0', nie 'błąd obliczeniowy')".

### Pattern 4 — Notation latitude, math strictness

CKE explicitly tolerates alternative valid notation + methods:

**Examples:**
- "Niektórzy zdający, którzy poprawnie rozwiązali to zadanie, **tylko zapisywali trzy przypadki, poprawnie ustalili liczbę rozmieszczeń [...] nie zapisując żadnych objaśnień**, następnie zastosowali symbol silni i poprawnie obliczyli [...]"
- "Przykładami 45. i 46. ilustrujemy takie **nieszablonowe rozwiązania**, potwierdzające rozumienie i umiejętność funkcjonalnego zastosowania zagadnień kombinatorycznych."
- "Zdający przedstawił model matematyczny opisanej sytuacji w postaci funkcji kosztów zapisanej z wykorzystaniem **proporcji cen 1 i 3/4**, a nie 100 zł i 75 zł"

**Prompt implication:** current prompt says "jeśli uczeń użył innej ale poprawnej metody, nie
ma jej w rubryce i nie da się jej dopasować do żadnej ze ścieżek, ustaw `need_human_review: true`" —
good, but slightly defensive. Add: "Jeśli uczeń pominął objaśnienia słowne ale wynik i kluczowe
kroki obliczeniowe są poprawne — przyznaj punkty. Rubryka nie wymaga narracji."

### Pattern 5 — "Poprawne ale niekompletne" granularity

CKE tracks 3 distinct states, not just correct/incorrect:

1. **Poprawne, kompletne** — full points
2. **Poprawne rozumowanie ale niekompletne zapisy** — partial points ("**niepełne zawężenie dziedziny**", brak sprawdzenia, brak jednostki)
3. **Błędne rozumowanie** — 0 dla tego kryterium

**Examples:**
- "(niestety ustalił **błędną dziedzinę** funkcji i popełnił **usterkę w zapisie uzasadnienia** istnienia wartości najmniejszej)"
- "(pewnie zgodnie ze swoimi przewidywaniami) długość krawędzi podstawy [...] Ten zdający **popełnił również błąd** przy obliczaniu pola"

**Prompt implication:** current prompt already has "Rozróżniaj 'poprawne' od 'kompletne'" — **good, keep**.
Reinforce with "Pokaż tę różnicę w `errors` — oznacz błąd niekompletności ('brak uzasadnienia najmniejszej wartości')
osobno od błędu merytorycznego ('błędna dziedzina')."

### Pattern 6 — Multiple-sposob rubrics: always name the chosen

When rubric has Sposób I / II / III, CKE's commentary explicitly anchors
to the one student chose.

**Examples:**
- "Drugi, równie często spotykany **sposób rozwiązania**, polegał na zauważeniu podobieństwa trójkątów 𝐶𝑃𝐷 oraz 𝐵𝑃𝐴 [...]"
- "[...] również zastosował wzór na sinus kąta podwojonego, ale w następnym etapie rozwiązania **– wzór na różnicę sinusów** [...]"

**Prompt implication:** current prompt already enforces single-path selection via
`matched_rubric_clause` + "nie sumuj punktów z różnych Sposobów" — **good, keep**.
Add: "W `score_rationale` zacznij od: 'Uczeń wybrał ścieżkę X: [nazwa sposobu]. Kluczowy krok tej
ścieżki to: [...]. Uczeń [go przeszedł / nie przeszedł].' Krótka, strukturalna analiza."

### Anti-pattern — sycophantic empty-phrase summaries

CKE NEVER writes hollow summaries. If it's short, it's specific. If it's long,
it builds argument.

**Bad (what LLMs tend to do):**
- "Uczeń wykazał się znajomością tematu. Popełnił kilka błędów. Rozwiązanie wymaga poprawy."

**CKE style:**
- "Zdający dokładnie opisał swoje rozumowanie. Zbudował poprawny model i zauważył trzy przypadki. W każdym z nich poprawnie ustalił liczbę sposobów [...]"

**Prompt implication:** current prompt says "Pole `summary`: maksymalnie 2 zdania. [...] Bez wstępów w stylu 'Uczeń...'" — **good, keep**.
Tighten: "Summary musi zawierać co najmniej jeden KONKRETNY operator / krok / metodę, którą
uczeń użył (np. 'Zastosował podobieństwo trójkątów CPD~BPA + jedynkę trygonometryczną').
Nie zdania typu 'wykazał się znajomością tematu' — CKE nigdy tak nie pisze."

## Proposed prompt additions

Insert after current "Zasady oceny:" section, before the metadata block:

```
"Styl oceniania (wzorowany na CKE):",
"- Oceniaj BI-KIERUNKOWO: zawsze nazwij co uczeń zrobił poprawnie (nie tylko błędy). `strengths` musi być niepuste, jeśli `points_awarded > 0`.",
"- W `key_mistake` nazwij KONKRETNĄ operację matematyczną, która zawiodła (np. 'dzielenie obu stron przez sin(x) bez rozważenia sin(x)=0'). Nie 'błąd obliczeniowy' / 'niepoprawne wykonanie'.",
"- Rozróżniaj trzy stany per kryterium: (a) poprawne + kompletne → pełne punkty, (b) poprawne rozumowanie, ale niekompletny zapis → punkty częściowe, (c) błędne rozumowanie → 0. W `errors` oznacz 'niekompletność' vs 'błąd merytoryczny' osobno.",
"- Jeśli uczeń użył nieszablonowej ale matematycznie poprawnej metody — przyznaj pełne punkty zgodnie z rubryką, zaznacz w `score_rationale` że metoda jest poza głównymi Sposobami. NIE flaguj `need_human_review` tylko dlatego, że metoda jest inna.",
"- Brak objaśnień słownych ≠ błąd. Jeśli krok obliczeniowy jest widoczny i poprawny, przyznaj punkty, nawet gdy uczeń nie napisał narracji.",
"- `summary` musi zawierać co najmniej jeden konkretny operator/metodę/krok który uczeń użył (np. 'zastosowanie twierdzenia cosinusów do trójkąta ABP'). Nie zdania typu 'wykazał się znajomością tematu'.",
"- W `score_rationale` zacznij od: 'Uczeń wybrał ścieżkę: [nazwa wybranego Sposobu z rubryki]. Kluczowy krok tej ścieżki: [konkretny krok]. Uczeń [przeszedł / nie przeszedł] ten krok.' Strukturalna analiza, nie ogólne narrative.",
```

## Calibration metric proposal

Once these prompt additions are deployed, measure improvement on the 3 seed
fixtures in `evals/grading/golden.json` (2020 PR z7, PP z29, PR z13):

1. Run baseline `npm run eval:grading` with current prompt → record outputs
2. Apply proposed additions → re-run → compare
3. Success criteria:
   - `strengths` non-empty on all cases with points > 0 ✓
   - `key_mistake` contains a math operator name (not generic) ✓
   - `score_rationale` starts with "Uczeń wybrał ścieżkę: ..." ✓

Once ≥3 fixtures verified, expand to full 81-attempt set from 2018+2020 (when
we hand-grade `expected_points` on those).

## Data sources

- `matura-scraper/data/assets/matura/*/*/sprawozdanie/examples.json` — 287 commentaries
- `matura-scraper/scripts/extract_sprawozdanie_commentary.py` — universal extractor
- `matura-scraper/scripts/per_year/extract_sprawozdanie_{2022,2024,2025}.py` — year-specific extractors (other years in progress)
- `matura-app/src/lib/grading.ts:buildGeminiPrompt` — current prompt construction
- `docs/sprawozdanie-extraction-audit-2026-04-22.md` — extraction audit trail

## Remaining uncertainty

**Per-example CKE points are mostly absent from commentary** (<1% extraction rate).
Commentary is qualitative, not quantitative. This doc targets prompt QUALITY — distinct from
`expected_points` ground-truth seeding (which requires cross-model LLM bootstrap via OpenRouter).

**Some commentaries are statistical/meta, not per-student** (e.g., "poziom wykonania 15%"). These
pollute the pattern-mining sample. Future work: filter commentary to per-student blocks only
(likely requires the 2022-subagent's tighter solution-anchored approach).
