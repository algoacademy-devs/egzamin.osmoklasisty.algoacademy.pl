---
id: 2026-04-27-katex-rubrics-grading-display
status: active
priority: P2
created: 2026-04-27
updated: 2026-04-27
blocks: []
blocked-by: []
owner: —
---

# KaTeX w UI ocen + LaTeX w promptach + opcjonalna rubryka z pliku (`katex` branch)

## Cel

Modele zwracają wzory w polach tekstowych jako inline LaTeX w `$...$`; aplikacja renderuje je przez KaTeX w `/solve` i w historii prób; strona `/task/[id]` może pokazać rubrykę z osobnego pliku (po konwersji); dev ma mock oceny (`?exemplary=1`) bez API.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Rubryki CKE i odpowiedzi modelu zawierają dużo matematyki — surowy tekst z PDF i z LLM był nieczytelny (ułamki na dwóch liniach, Unicode zamiast wzorów). Spójny LaTeX w outputach + render w UI zwiększa zaufanie do „Sprawdź AI” i do podglądu zasad na stronie zadania.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 — Dokumentacja handoff: task file + wpis w `matura-app/docs/GRADING_FLOW.md` + `docs/changelog-daily.md` + stub w `docs/state/current.md` (branch `katex` vs `main`: KaTeX, `normalizeGradeResult` wydzielone, exemplary dev, skrypt `convert-rubric-latex.ts`, `rubrics-katex/*.txt`, uproszczenie `/task`, link „Zasady oceniania” na właściwą stronę PDF, prompt OpenAI: LaTeX w `extracted_solution` i we wszystkich polach tekstowych, dane `zasady_pdf_page` w JSON po skryptach scrapera).

## Edge cases / gotchas odkryte podczas pracy

- **`MathText`** (`src/components/math-text.tsx`): tylko segmenty `$...$` (jedna linia wewnątrz delimiterów); `preserveNewlines` składa soft-wrap PDF (`\n` przed małą literą PL) i zamienia `\n` na `<br />`. `throwOnError: false` — zły LaTeX zostaje jako surowy tekst.
- **Zapis próby exemplary**: `buildExemplaryStoredAttempt` trzyma **surowy** `GradingResult` (snake_case), żeby `normalizeGradeResult` nie połykał pól tylko-camelCase — patrz komentarz w `exemplary-grade-attempt.ts`.
- **Rubryka na `/task`**: jeśli istnieje `src/data/rubrics-katex/<task-id>.txt`, strona czyta go zamiast pełnego inline `grading_rubric` z JSON (mniej ryzyka gigantycznego HTML); brak pliku → nie pokazujemy duplikatu „brzydkiej” rubryki inline (świadome uproszczenie UI względem wcześniejszej wersji).
- **Konwersja rubryki**: `npx tsx --env-file=.env scripts/convert-rubric-latex.ts <task-id>` wymaga `OPENAI_API_KEY`, zapisuje do `rubrics-katex/`, **nie** modyfikuje JSON źródłowego.

## Decyzje podjęte w trakcie (inline)

- `[INFERRED]` Inline `$...$` tylko (bez `$$...$$`) — zgodnie z promptem konwersji i z `MathText`.
- `[AGENT]` Wydzielenie `grade-result-normalize.ts` zamiast duplikacji mapowań snake/camel w shellu — jedna ścieżka normalizacji dla API i localStorage.

## Acceptance criteria

- [ ] Branch zmergowany lub zamknięty z notatką w **Recently done** w `docs/state/current.md`.
- [ ] Regresja wizualna: mobile 375px na `/solve` z wynikiem zawierającym `$\\frac{}{}$` i listy błędów/mocnych stron.
- [ ] (Opcjonalnie) Rozszerzyć `rubrics-katex` na więcej zadań niż jeden plik przykładowy, jeśli produkt ma pokazywać rubrykę dla całej bazy.

## Next concrete step (if I walked away right now)

`cd matura-app && npx tsc --noEmit && npm run lint && npm run build` przed merge; ewentualnie batch `convert-rubric-latex.ts` dla wybranych `task_id` i commit plików w `rubrics-katex/` (świadomy rozmiar repo).

## Open questions / needs user input

- Czy `/task` ma z powrotem pokazywać pełną rubrykę z JSON dla zadań **bez** pliku `rubrics-katex`, czy celowo zostaje tylko link PDF (obecny kompromis jakościowy)?

## Research / sources actually used

- `katex` npm + `src/components/math-text.tsx`
- `matura-app/docs/GRADING_FLOW.md` (sekcja changelog 2026-04-27)
