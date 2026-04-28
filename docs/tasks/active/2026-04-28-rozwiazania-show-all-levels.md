---
id: 2026-04-28-rozwiazania-show-all-levels
status: done
priority: P1
created: 2026-04-28
updated: 2026-04-28
blocks: []
blocked-by: []
owner: —
---

# Fix: /rozwiazania shows all attempts regardless of target level

## Cel

Użytkownik widzi tylko podzbiór swoich rozwiązań na `/rozwiazania` — lista filtrowała po target level (PP/PR) z localStorage. Na stronie pełnej historii powinny być widoczne wszystkie próby.

## Dlaczego to się robi TERAZ

Użytkownik zgłosił: widzi 10 prób i sądzi, że powinien widzieć więcej. Przyczyna: `useTargetLevel()` filtrował `sourceLevel === level`, chowając próby z drugiego poziomu. Paginacja (PAGE_SIZE=20) nie wchodziła w grę bo po filtrze lista była za krótka.

## Stan pracy (rolling log)

- 2026-04-28 — zidentyfikowana przyczyna: `useTargetLevel()` w `ProgressRecentAttempts` filtrowało po PP/PR; fix: usunięto import `useTargetLevel` i warunek filtrowania; `rows` teraz = wszystkie próby posortowane malejąco po `createdAt`. tsc clean.

## Edge cases / gotchas

- Level filter celowo ZACHOWANY na stronach Postępy/Tracker (te dotyczą statystyk, gdzie filtrowanie PP vs PR ma sens). Tu jest historia — pokazujemy wszystko.
- Jeśli użytkownik ma 0 prób z jednego poziomu, zmiana nie robi różnicy.
- Paginacja (PAGE_SIZE=20) działa poprawnie po usunięciu filtra — jeśli użytkownik ma >20 prób, zobaczy kontrolki stronnicowania.

## Acceptance criteria

- [x] `/rozwiazania` pokazuje próby obu poziomów (PP i PR) niezależnie od `matura:target-level` w localStorage
- [x] tsc clean
- [ ] PR do main

## Next concrete step

Commit + push + PR do main.
