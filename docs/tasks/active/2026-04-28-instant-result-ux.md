# Task: instant-result-ux — UX wyników dla zadań instant-grade

**ID:** `instant-result-ux`
**Data startu:** 2026-04-28
**Branch:** `feat/onboarding-step1-profil-hint`
**Priorytet:** P1 pre-launch

---

## Cel

Poprawić ekran wyników dla zadań ocenianych lokalnie (ABCD 1-pkt, Prawda/Fałsz, 3-cyfrowe kratki) w obu widokach: Baza Zadań i Ćwicz. Aktualny układ jest nieprzyjazny: niewidoczny CTA, nawigacja prev/next bez sensu, "Szczegóły zadania" wyrywa ze flow.

## Dlaczego to się robi TERAZ

Studenci po odpowiedzi na ABCD/TF widzą chaotyczny ekran z czterema słabymi CTA i nawigacją która ich wyrywa z rytmu nauki. To zabija retention po każdej odpowiedzi — zwłaszcza że ABCD/TF to ~60% wszystkich zadań w bazie.

## Acceptance criteria

- [ ] "Spróbujmy jeszcze raz" (bad+instant): brak prev/next nav, wyróżniony "Spróbuj ponownie" (bg-accent), outlined "Szczegóły zadania" → modal
- [ ] "Świetnie!" (ok+instant): brak prev/next nav, brak akordeonu z "Prawidłowa odpowiedź: X", wyróżniony "Następne zadanie" (bg-accent) → Elo-selected, "Szczegóły zadania" → modal
- [ ] Widok zadań otwartych (photo) bez zmian
- [ ] Oba widoki: Baza Zadań (`solve-task-shell.tsx`) i Ćwicz (`solve-task-shell-trening.tsx`)
- [ ] tsc + lint + build zielone

---

## Stan pracy

### 2026-04-28 — start

[AGENT] Zaczęto implementację:
- Utworzono `src/components/solve/task-details-modal.tsx` — współdzielony modal z rubryczką i kluczem odpowiedzi (wzorzec z `registration-prompt-modal.tsx`)
- Dodano import `TaskDetailsModal` do `solve-task-shell.tsx`
- Dodano `useState(false)` dla `taskDetailsOpen` + zmienne `showInstantBadUI`/`showInstantOkUI` do `SolveResultView` w `solve-task-shell.tsx`
- Ukończono edycję `solve-task-shell.tsx`: accordion ukryty dla ok+instant, "Szczegóły zadania" → modal button dla instant / Link dla non-instant, footer: SequentialTaskNav ukryty dla instant, CTA zróżnicowane wg tonu (accent primary dla bad/ok, subtle dla non-instant)
- Ukończono edycję `solve-task-shell-trening.tsx`: to samo + SimilarTaskCard ukryty dla wszystkich instant-grade
- Poprawka (fix/instant-grade-result-buttons): usunięto accordion dla WSZYSTKICH instant (nie tylko ok), usunięto standalone "Szczegóły zadania" dla instant, dodano szary secondary button "Sprawdź statystyki zadania" w footerze dla instant, zmieniono modal title na "Statystyki zadania"

**Next concrete step:** DONE — merged do main (PR #89 + fix/instant-grade-result-buttons).

---

## Edge cases / gotchas

- `nextTaskId` może być `undefined` gdy nie ma Elo-selected next task (edge case: wszystkie zadania zrobione) → fallback link do `/zadania`
- W Ćwicz fallback to `/trening` (nie `/zadania`)
- `SimilarTaskCard` jest aktywny tylko w `solve-task-shell-trening.tsx` — w `solve-task-shell.tsx` jest zdefiniowany ale nie renderowany
- Accordion w trening jest inaczej zbudowany (labeled "Prawidłowa odpowiedź" dla instant) vs shell (plain "Treść zadania")
- Modal używa `document.body.style.overflow = "hidden"` — trzeba pamiętać o cleanup w `useEffect` return

---

## Open questions / needs user input

_(brak)_
