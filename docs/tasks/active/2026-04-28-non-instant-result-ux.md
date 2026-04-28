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

- [x] Baza Zadań: brak SequentialTaskNav w wynikach
- [x] Baza Zadań: "Szczegóły zadania" link USUNIĘTY (nie linkuje do /task/id)
- [x] Baza Zadań: "Treść zadania" collapsible USUNIĘTY z widoku Oceny rozwiązania
- [x] Baza Zadań instant/zamknięte: zawsze "Spróbuj ponownie" (accent) + "Pokaż statystyki zadania" (szary) — bez podziału na tony
- [x] Baza Zadań non-instant/otwarte: zawsze "Spróbuj ponownie" (accent) + "Następne zadanie" (szary) — bez podziału na tony
- [x] Wnioski AI (criteria rows + summary/mistakes/strengths) widoczne inline, nie w akordeonie
- [x] SimilarTaskCard usunięty
- [x] tsc 0 błędów | lint 0 errors | build zielony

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

### 2026-04-28 — user rozszerzył wymagania, merge main, finalna wersja

[HUMAN] Tylko Baza Zadań (solve-task-shell.tsx). Nie Trenuj.
[HUMAN] "Treść zadania" collapsible usunąć z widoku Oceny rozwiązania (był w `!isInstantGrade` sekcji przy `showArkuszStem=true`).
[HUMAN] "Szczegóły zadania →" link (który był na main, link do `/task/id`) usunąć.
[HUMAN] Przyciski bez podziału na ton: instant zawsze "Spróbuj ponownie" + "Pokaż statystyki zadania"; non-instant zawsze "Spróbuj ponownie" + "Następne zadanie".
Zmergowano origin/main (2 konflikty: changelog + footer w solve-task-shell.tsx). Rozwiązano oba. Usunięto `showArkuszStem` prop z SolveResultView + call site. tsc: 0 błędów.

**Next concrete step:** DONE — build zielony, commit + PR do main.

---

## Edge cases / gotchas

- `showArkuszStem` prop usunięty z SolveResultView — "Treść zadania" collapsible usunięty z widoku wyniku (user request 2026-04-28); ArkuszTaskStemImage nadal używany w widoku rozwiązywania (przed wynikiem)
- `feedbackSlot` renderuje się tylko w trening shell (w baza zadań jest props ale nieużywany — dead prop, nie naprawiamy teraz)
- `BetterModelSupportCard` tylko w trening shell — zostawiamy
- Fallback dla "Następne zadanie": baza zadań → `/zadania`
- Przyciski bez podziału na tony (niezależnie od tone=ok/warn/bad): instant → zawsze "Spróbuj ponownie" + "Pokaż statystyki zadania"; non-instant → zawsze "Spróbuj ponownie" + "Następne zadanie"

---

## Open questions / needs user input

_(brak)_
