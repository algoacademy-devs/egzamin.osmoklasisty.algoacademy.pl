---
id: remove-lista-zadan-pomij-cwicz
title: Usuń "Lista zadań" i "Pomiń" z widoku Ćwicz
status: done
branch: fix/copy-ocen-za-pomoca-ai
started: 2026-04-28
finished: 2026-04-28
---

## Cel

Usunąć dwa elementy nawigacyjne z flow Ćwicz:
1. Link "Lista zadań" / "Postępy" (back-link w solve-task-shell)
2. Przycisk "Pomiń" (skip w TreningSingleTask)

## Dlaczego to się robi TERAZ

Founder request 2026-04-28 — uproszczenie flow, eliminacja escape-hatchy z widoku ćwiczenia.

## Acceptance criteria

- [x] Brak linku "Lista zadań" / "Postępy" na `/solve/[id]`
- [x] Brak przycisku "Pomiń" w widoku Ćwicz (`/zadania?view=trening`)
- [x] tsc --noEmit clean
- [x] lint bez nowych błędów

## Stan pracy

**2026-04-28** — Zmiana kompletna (po merge z main):
- `solve-task-shell.tsx`: usunięty cały blok nav-row (Lista zadań/Postępy/Ćwicz),
  usunięty import `hrefToZadaniaList`, usunięte zmienne `backToProgressList` i `fromTrening`,
  usunięty blok "Pomiń to zadanie →" z `SolveIntro` (dodany przez main w ramach `/trening` refaktoryzacji)
- `trening-single-task.tsx`: plik skasowany w main (refaktoryzacja `/trening/[id]`) —
  konflikt modify/delete rozwiązany przez przyjęcie kasowania
- tsc + lint czyste po merge

## Edge cases / gotchas

- Main refaktoryzował cały trening flow (nowe trasy `/trening` + `/trening/[id]`,
  usunął TreningSingleTask) i dodał nowy link "Pomiń to zadanie →" w SolveIntro
  via `fromTrening` — ten też wycięty zgodnie z intencją użytkownika
- `BackIcon` import zostaje (używany w `SequentialTaskNav`)
- Ostrzeżenia lint pre-existing (nie z tej zmiany)
