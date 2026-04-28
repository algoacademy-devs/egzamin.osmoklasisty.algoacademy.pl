# Task: filter-aware sequential nav + mobile icon-only buttons

**ID:** 2026-04-28-filter-aware-nav  
**Branch:** feat/task-card-v2 (or new branch feat/filter-aware-nav)  
**Status:** in progress

## Cel

Dwie poprawki do nawigacji prev/next na `/solve/[id]`:

1. **Mobile icon-only** — na telefonie przyciski pokazują wyłącznie strzałkę (← →); tekst
   "Poprzednie zadanie" / "Następne zadanie" widoczny dopiero od `sm` (≥ 640 px).

2. **Filter-aware nav** — nawigacja respektuje wszystkie aktywne filtry z Bazy zadań
   (level, year, mega_tag, sub_tag, task_type, attempt_status, rating_min/max, q, sort,
   dir), nie tylko `sub_tag`. Efekt: jeśli student przefiltrował bazę do 12 zadań i
   otworzył jedno, prev/next chodzi dokładnie po tych 12 zadaniach.

## Dlaczego to się robi TERAZ

Student zaczyna od Bazy, ustawia filtry, otwiera zadanie i chce pracować sekwencyjnie
przez przefiltrowany zestaw. Obecna nawigacja łamie ten flow — chodzi po całym korpusie
541 zadań, co dezorientuje i rujnuje płynność sesji ćwiczeniowej.

## Acceptance criteria

- [ ] Na mobilce (< 640 px) przyciski prev/next pokazują wyłącznie ikonki BackIcon /
  ArrowRightIcon. Tekst pojawia się od sm+.
- [ ] Gdy w URL są filtry (level=PP&year=2021), prev/next chodzi tylko po przefiltrowanym
  zbiorze (identycznym z widokiem Bazy przy tych samych parametrach).
- [ ] Bez filtrów: nav chodzi po pełnym korpusie posortowanym year desc (jak domyślny
  widok Bazy) — zmiana relative do obecnego zachowania (było: kolejność z pliku JSON).
- [ ] `?sub_tag=X` nadal działa (regression check).
- [ ] tsc --noEmit + lint + build przechodzą.

## Podejście techniczne

### Nowy plik: `src/lib/task-filter.ts`
Czyste funkcje filtrowania/sortowania wyekstrahowane z `task-browser.tsx`:
- `stripDiacritics`, `normalizeSearchValue`, `tokenizeSearchValue`, `setHasPrefix`
- `matchesTagFilters`, `matchesTaskSearch`
- `compareTasks`, `resolveAttemptScoreMeta`
- `buildTaskSearchIndices(tasks)` — nowy helper, opakowuje loop budujący indeks wyszukiwania
- Typy: `TaskSearchIndex`, `SortKey`, `SortDir`
- Stałe: `TASK_TYPE_DIFFICULTY_ORDINAL`, `DIFFICULTY_CLASS_ORDINAL`

### `task-browser.tsx` — refactor
Usuwa lokalne definicje, importuje z `@/lib/task-filter`.

### `solve-task-shell.tsx` — 4 zmiany
1. Przesuń `allAttempts` useSyncExternalStore przed nav useMemo
2. Dodaj `{ taskSearchIndices, globalTagWords }` useMemo (raz, bo allTasks statyczne)
3. Zamień nav useMemo na pełny pipeline filtrowania (jak task-browser, ale na allTasks)
4. `SequentialTaskNav`: dodaj `hidden sm:inline` do obu span z tekstem

## Edge cases / gotchas

- `allAttempts` było dotąd deklarowane po nav useMemo — musi być przed nim (React rules:
  kolejność hooków stała, ale closure musi mieć dostęp do wartości zadeklarowanych wcześniej).
- `taskSearchIndices` to kosztowna operacja (541 zadań × tokenizacja), dlatego w osobnym
  useMemo z deps `[allTasks]` — praktycznie nigdy się nie przelicza.
- `worst_score` sort w nav wymaga `resolveAttemptScoreMeta` → stąd potrzeba `latestAttemptByTaskId`
  budowanego inline w nav useMemo.
- `attempt_status=not_attempted` filtruje dynamicznie na podstawie localStorage — po
  zakończeniu zadania zestaw nawigacyjny się zmieni (to zachowanie poprawne i oczekiwane).
- Bez filtrów aktywnych default sort = `year desc` (jak Baza), nie raw allTasks order.
  Jest to drobna, celowa zmiana behawioralna.

## Stan pracy

### 2026-04-28

[AGENT] Zaplanowane i zatwierdzone przez użytkownika. Implementacja w toku.

[AGENT] `src/lib/task-filter.ts` utworzony — wyeksportowane: `SortKey`, `SortDir`,
`TaskSearchIndex`, `normalizeSearchValue`, `tokenizeSearchValue`, `setHasPrefix`,
`matchesTagFilters`, `matchesTaskSearch`, `TASK_TYPE_DIFFICULTY_ORDINAL`,
`DIFFICULTY_CLASS_ORDINAL`, `compareTasks`, `resolveAttemptScoreMeta`,
`buildTaskSearchIndices`. Plik importuje z `@/lib/task-presentation` i `@/lib/attempts`.

[AGENT] `task-browser.tsx` refaktoryzacja kompletna — usunięto lokalne definicje
wszystkich funkcji/stałych/typów (SortKey, SortDir, strip/normalize/tokenize,
matchesTagFilters, matchesTaskSearch, setHasPrefix, ORDINAL constants, compareTasks,
resolveAttemptScoreMeta), zastąpiono importem z `@/lib/task-filter`. Index-building
useMemo zastąpiony wywołaniem `buildTaskSearchIndices(tasks)`. `TaskSearchIndex`
nie jest już potrzebny by name w task-browser (TypeScript infer z return type).
Następny krok: ostatni span w SequentialTaskNav ("Następne zadanie"), potem tsc/lint/build.

## Open questions / needs user input

Brak.

## Decyzje podjęte w trakcie

- `[HUMAN]` `/task/[id]` out of scope — "W przyszłości będziemy zmieniać, że ten widok da
  się tylko z Bazy zadań wziąć" (2026-04-28).
- `[HUMAN]` Mobile: same icons only (← →), text hidden sm and below (2026-04-28).

## Next concrete step

Tworzyć `src/lib/task-filter.ts`, następnie refaktorować `task-browser.tsx`,
następnie `solve-task-shell.tsx`.
