---
# Task: non-instant-result-ux — UX wyników dla zadań photo/AI-graded

**ID:** `non-instant-result-ux`
**Data startu:** 2026-04-28
**Branch:** `feat/non-instant-result-ux`
**Priorytet:** P1 pre-launch

---

## Cel

Ujednolicić ekran wyników dla zadań otwartych (foto → AI grading) z tym co zrobiliśmy dla instant-grade (PR #93). Dwa wyraźne przyciski zamiast chaosu nawigacji, wnioski AI widoczne inline (nie schowane w akordeonie), modal zamiast linku do osobnej strony.

## Dlaczego to się robi TERAZ

Spójność UX: po uproszczeniu instant-grade do dwóch buttonów, photo-tasks wyglądają staro i chaotycznie w porównaniu. Studenci widzą SequentialTaskNav (prev/next strzałki), SimilarTaskCard i schowane wnioski AI — czyli to co chcieliśmy wyeliminować.

## Acceptance criteria

- [ ] Oba widoki (Baza Zadań + Ćwicz): brak SequentialTaskNav w wynikach
- [ ] Oba widoki: "Szczegóły zadania" link → modal (Sprawdź statystyki zadania)
- [ ] ok tone → "Następne zadanie" (bg-accent) + "Sprawdź statystyki zadania" (szary)
- [ ] warn/bad tone → "Spróbuj ponownie z nowym zdjęciem" (bg-accent) + "Sprawdź statystyki" (szary)
- [ ] Wnioski AI (criteria rows + summary/mistakes/strengths) widoczne inline, nie w akordeonie
- [ ] Ćwicz: SimilarTaskCard usunięty (zastąpiony przez "Następne zadanie" w footerze)
- [ ] Baza Zadań: ArkuszTaskStemImage zachowany w collapsible "Treść zadania" (dla historycznych wyników gdy showArkuszStem=true)
- [ ] tsc + lint + build zielone

---

## Stan pracy

### 2026-04-28 — start implementacji

[AGENT] Branch `feat/non-instant-result-ux` utworzony z `fix/instant-grade-result-buttons`.
Zaczęto edycję `solve-task-shell.tsx`:
- Usunięto zmienne `showInstantBadUI`/`showInstantOkUI` (redundantne — logika uproszczona do `tone === "ok"`)
- Trwa restrukturyzacja SolveResultView: accordion → inline criteria + AI feedback, footer → 2 buttony

- Uproszczono `solve-task-shell.tsx` SolveResultView: accordion → inline criteria + AI feedback; usunięto SequentialTaskNav i "Szczegóły zadania" link; footer → 2 buttony (tone==="ok" → Następne zadanie, else → Spróbuj ponownie z nowym zdjęciem); "Sprawdź statystyki zadania" zawsze widoczny
- Usunięto zmienne `showInstantBadUI`/`showInstantOkUI` z obu shells (zastąpione przez `tone === "ok"`)
- `solve-task-shell-trening.tsx`: "Szczegóły oceny" accordion → inline (summary/mistakes/strengths bezpośrednio widoczne)

- `solve-task-shell.tsx`: usunięto `SimilarTaskCard` def, usunięto unused props z SolveResultView (`nextTaskItem`, `nextTaskIsWeakSpot`, `sequentialPrev`, `sequentialNext`) + zaktualizowano call site

- `solve-task-shell-trening.tsx`: to samo — usunięto `SimilarTaskCard` def, usunięto unused props, zaktualizowano call site
- Wyczyszczono unused imports: `difficultyLabel` z obu shells, `Chip` z trening shell
- Usunięto `nextTaskItem` computation z obu parent components (było tylko dla SimilarTaskCard)
- tsc: 0 błędów | lint: 14 ostrzeżeń (wszystkie pre-existing, żadne nie nasze) | build: zielony

**Next concrete step:** DONE — commit + PR do main.

---

## Edge cases / gotchas

- `showArkuszStem={result === null}` w call site — true gdy historyczny wynik (brak świeżej sesji), false gdy właśnie oceniony. Accordion "Treść zadania" z obrazkiem zostawiamy tylko gdy `showArkuszStem` jest true.
- `feedbackSlot` renderuje się tylko w trening shell (w baza zadań jest props ale nieużywany — dead prop, nie naprawiamy teraz)
- `BetterModelSupportCard` tylko w trening shell — zostawiamy
- Fallback dla "Następne zadanie": baza zadań → `/zadania`, trening → `/trening`
- `hasPhotoContext` — true tylko dla świeżo ocenionych (File w pamięci), false dla historycznych. Tekst retry: `!isInstantGrade && hasPhotoContext ? "Spróbuj ponownie z nowym zdjęciem" : "Spróbuj ponownie"`

---

## Open questions / needs user input

_(brak)_
