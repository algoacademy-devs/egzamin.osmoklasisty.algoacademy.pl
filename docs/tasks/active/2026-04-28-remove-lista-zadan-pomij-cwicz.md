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

**2026-04-28** — Zmiana kompletna:
- `solve-task-shell.tsx`: usunięty cały blok nav-row (faza intro/result/self-grade),
  usunięty import `hrefToZadaniaList`, usunięta zmienna `backToProgressList`
- `trening-single-task.tsx`: usunięty przycisk "Pomiń" z `SingleTaskCard`,
  usunięty prop `onSkip`, usunięty stan `skipped` + funkcje `onSkip`/`onResetSkips`,
  usunięty przycisk "Pokaż pominięte", uproszczony filtr w `pick` memo,
  zaktualizowany JSDoc. tsc + lint czyste.

## Edge cases / gotchas

- `BackIcon` import zostaje (używany w `SequentialTaskNav` line ~1698)
- `useState` zostaje w imports (nadal używany dla `topicFilter`/`yearFilter`)
- Ostrzeżenia lint pre-existing (nie z tej zmiany)
