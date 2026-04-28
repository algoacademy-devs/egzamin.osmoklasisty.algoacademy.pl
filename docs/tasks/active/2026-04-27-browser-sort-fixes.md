---
id: 2026-04-27-browser-sort-fixes
status: done
priority: P2
created: 2026-04-27
updated: 2026-04-27 01:50
blocks: []
blocked-by: []
owner: —
---

# Usuń sort po % rozwiązań, napraw sort po numerze zadania

## Cel
Baza zadań nie ma opcji sortowania po "% rozwiązań"; sort po numerze zadania działa poprawnie (numer jako klucz główny, rok jako tie-breaker).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
% rozwiązań to metryka CKE trudna w interpretacji dla studenta (nie wiadomo co oznacza "60% rozwiązało"). Numer zadania był de facto sortowaniem po roku (bo logika najpierw porównywała lata), więc opcja nie działała zgodnie z oczekiwaniem.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 01:50 — usunięto `solve_rate` z `SortKey` w task-browser.tsx, `isSortKey`, FilterBar prop condition (4 miejsca); usunięto z `FilterBarSortKey` + `SORT_OPTIONS` w filter-bar.tsx; usunięto opcję i typ w filter-panel.tsx; kolumna tabeli "Rozwiązało" zachowana jako display-only (`key: null`). Naprawiono sort po numerze: `parseFloat(number)` jako primary, `source_year` jako tie-breaker.
- 2026-04-28 — usunięto `sort !== defaultSort || dir !== defaultDir` z `hasActiveFilters` w task-browser.tsx:572–583. Sortowanie nie jest filtrem — nie powinno wyzwalać przycisku "Wyczyść filtry" ani zliczać się do liczby aktywnych filtrów.

## Edge cases / gotchas odkryte podczas pracy

- `compareTasks` miał logikę `sortKey === "number"` z rokiem jako kluczem głównym — przez to sort po numerze był identyczny z sortem po roku z sub-sortem po numerze. Fix: zamieniono kolejność (number primary, year tie-breaker).
- Kolumna tabeli "Rozwiązało" miała `key: "solve_rate"` typed jako `SortKey | null` — po usunięciu `solve_rate` z SortKey TypeScript błądził. Fix: `key: null` (kolumna display-only).
- filter-panel.tsx to dead code (zastąpiony przez filter-bar.tsx), ale też zawierał `solve_rate` w type i select — zaktualizowano dla spójności.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` — usunąć sortowanie po % rozwiązań (nie usuwać samej kolumny z danymi)
- `[AGENT]` — kolumna "Rozwiązało" w tabeli zachowana jako display-only z `key: null`

## Acceptance criteria

- [x] Brak opcji "% rozwiązań" / "Rozwiązało" w dropdownie sortowania
- [x] Sort po numerze zadania: zadanie 1 z różnych lat → na górze, zadanie 2 → niżej itd.
- [x] `npx tsc --noEmit` czyste (0 errors)
- [x] `npm run lint` czyste (0 errors, tylko pre-existing warnings)

## Next concrete step (if I walked away right now)

Zrobione — PR do main.

## Open questions / needs user input

- (none)

## Research / sources actually used

- (none)
