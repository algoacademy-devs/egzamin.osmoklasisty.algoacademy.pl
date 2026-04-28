---
id: 2026-04-28-ui-remove-nav-chips-cwicz-baza
status: done
priority: P2
created: 2026-04-28
updated: 2026-04-28 12:00
blocks: []
blocked-by: []
owner: ranz7
---

# Usuń "Lista zadań" / "Pomiń" z Ćwicz i tagi nad treścią w Ćwicz + Baza zadań

## Cel
Widok Ćwicz (`/trening/[id]`) nie ma nav linku "Lista zadań" ani przycisku "Pomiń". Żaden z widoków (Ćwicz, `/task/[id]`) nie wyświetla wiersza chipów (poziom·rok, numer zadania, pkt, typ) nad treścią zadania.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Founder request — UI declutter. Nawigacja "Lista zadań" nie ma sensu w trybie endless trening (nie ma listy do której wracamy). Wiersz chipów nad treścią zadania to szum wizualny — metadane są widoczne w innych miejscach.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 12:00 — usunięto nav row (Lista zadań + Pomiń) z `solve-task-shell-trening.tsx` (linie 1340-1368 oryginalne); usunięto chips row (poziom·rok/numer/pkt/typ) z `SolveIntro` w trening shell; usunięto chips row z `task/[id]/page.tsx` + orphaned importy `Chip` i `formatTaskType`. tsc + lint: 0 errors.

## Edge cases / gotchas odkryte podczas pracy

- `Chip` import i `formatTaskType` stały się orphaned w `task/[id]/page.tsx` po usunięciu wiersza chipów — usunięte razem ze zmianą UI.
- `BackIcon` i `ArrowRightIcon` pozostały używane w innych miejscach trening shell — import nienaruszony.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` usunięcie "Lista zadań" i "Pomiń" z Ćwicz (entire nav row)
- `[HUMAN]` usunięcie wiersza chipów z obu widoków (Ćwicz + `/task/[id]`)

## Acceptance criteria

- [x] Brak "Lista zadań" i "Pomiń" w widoku `/trening/[id]`
- [x] Brak wiersza chipów nad treścią zadania w `/trening/[id]`
- [x] Brak wiersza chipów nad treścią zadania w `/task/[id]`
- [x] tsc + lint: 0 errors
- [x] PR do main otwarty

## Next concrete step (if I walked away right now)

Zrobione. PR otwarty na `fix/trening-public-middleware` → main.

## Open questions / needs user input

- (none)

## Research / sources actually used

- (none)
