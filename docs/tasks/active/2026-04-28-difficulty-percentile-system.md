---
id: 2026-04-28-difficulty-percentile-system
status: active
priority: P1
created: 2026-04-28
updated: 2026-04-28 18:00
blocks: []
blocked-by: []
owner: —
---

# Percentylowy system trudności (filtr + gwiazdki spójne)

## Cel
Gwiazdki trudności na kartach zadań i filtr "Trudność" w przeglądarce używają identycznej logiki — filtr "Bardzo trudne" zwraca dokładnie te zadania, które mają 5 gwiazdek.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Studenci widzą 6 zadań z 5 gwiazdkami przy sortowaniu, ale filtr "Bardzo trudne" zwraca 1 zadanie — wprost dezorientujące. Przy starcie rynkowym (maj 2026) każda taka niespójność rozbija zaufanie do aplikacji.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 18:00 — zdiagnozowany root cause: gwiazdki używają `difficultyClass()` (PP: difficulty_rating, PR: cke_percent), filtr używał sztywnych progów na difficulty_rating. Dwa niezależne systemy.
- 2026-04-28 18:05 — [HUMAN] decyzja: percentyle w obrębie poziomu (PP/PR osobno): 10% najtrudniejszych = bardzo trudne, 20% trudne, 30% średnie, 25% łatwe, 15% bardzo łatwe
- 2026-04-28 18:10 — plan wdrożenia: DifficultyClass przeniesione do types.ts (unikam circular dep), difficulty_class: DifficultyClass dodane do TaskListItem (computed pole), getTaskListItems() oblicza percentyle, getTaskById() zwraca wzbogacony typ
- 2026-04-28 18:15 — DifficultyClass dodane do types.ts (re-eksportowane z task-presentation.ts dla kompatybilności)
- 2026-04-28 18:20 — task-presentation.ts: DifficultyInput uproszczone do `{difficulty_class}`, difficultyClass() czyta pole, dodane computePercentileClasses(). Stara logika PP/PR usunięta. difficultyTo100() zachowane (używane w task/[id]/page.tsx).
- 2026-04-28 18:25 — tasks.ts: getDifficultyClassMap() (lazy cache), getTaskListItems() dołącza difficulty_class, getTaskById() zwraca Task & {difficulty_class}. types.ts: difficulty_class dodane do TaskListItem.
- 2026-04-28 18:30 — task-browser.tsx: kompletna podmiana — RATING_* usunięte, isDifficultyBandId dodane, URL param difficulty, filtr matchesDifficultyBand, hasActiveFilters, clearFilters, navigateSearchParams, FilterBar props — wszystko zaktualizowane.
- 2026-04-28 18:35 — filter-bar.tsx: nowe props (difficulty, onDifficultyChange), select podmieniony na DIFFICULTY_BANDS, usunięte RatingPreset interface + activeRatingPresetKey. tsc czyste, lint czyste, build czysty.
- 2026-04-28 18:45 — PR #59 otwarte. Main miał znaczące zmiany od momentu brancha (PR #57, #58: card view, task-filter lib, nowy filter-bar design z Sort/TaskType). Rozwiązuję konflikty biorąc origin/main jako bazę i nakładam zmiany percentylowe na wierzchu.
- 2026-04-28 19:10 — Konflikty rozwiązane. task-browser.tsx: ratingMin/ratingMax → difficulty, normalizeRatingRange/parseRating → isDifficultyBandId, hasActiveFilters, clearFilters, navigateSearchParams, FilterBar props — wszystko podmienione. filter-bar.tsx: RatingPreset usunięte, ratingPresets/onRatingPresetChange → difficulty/onDifficultyChange, activeCount zaktualizowane, Trudność SelectField → DIFFICULTY_BANDS. Dodatkowy caller stats-charts.tsx naprawiony (DifficultyInput shape changed → inline score→class mapping). tsc czyste, lint czyste (0 errors, tylko pre-existing warnings), build czysty.

## Edge cases / gotchas odkryte podczas pracy

- **Circular dependency**: `task-presentation.ts` importuje z `types.ts` — jeśli `types.ts` importuje `DifficultyClass` z `task-presentation.ts`, powstaje cykl. Rozwiązanie: definicja `DifficultyClass` w `types.ts`, re-export z `task-presentation.ts`.
- **getTaskById vs TaskListItem**: `getTaskById()` zwraca `Task` (z JSON, bez `difficulty_class`). Funkcje `difficultyLabel/Color` są wywoływane z `Task` w `task/[id]/page.tsx`. Rozwiązanie: `getTaskById()` zwraca `Task & { difficulty_class: DifficultyClass }` z precomputed map.
- **difficultyTo100() zostaje**: używane w `task/[id]/page.tsx` do wyświetlania numerycznego score 0-100 — NIE usuwać mimo że `difficultyClass()` już go nie używa.
- **DIFFICULTY_BANDS.min/max** są teraz vestigial (stare progi ratingowe) — zostawione żeby nie rozszerzać scope.
- **stats-charts.tsx caller**: `difficultyLabel()` wywoływane z agregowanymi statystykami (avgDifficulty, avgSolveRate) — nie mają `difficulty_class`. Rozwiązanie: inline konwersja score (0-100 z difficultyTo100()) → DifficultyClass używając tych samych progów co percentyle (0-15/15-40/40-70/70-90/90-100). Dla wyświetlania etykiet to wystarczy.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` percentyle w obrębie poziomu (PP i PR osobno), metryka: `difficulty_rating` dla obu (Elo-like rating z CKE)
- `[AGENT]` `DifficultyClass` zdefiniowane w `types.ts` zamiast `task-presentation.ts` — unika circular dependency
- `[AGENT]` `difficulty_class` jako computed field na `TaskListItem` i na wyniku `getTaskById()`, nie w JSON scraper schema
- `[AGENT]` backward compatibility: `getTaskById()` zwraca `Task & { difficulty_class: DifficultyClass }` żeby `task/[id]/page.tsx` nie wymagał osobnych zmian

## Acceptance criteria

- [ ] Filtr "Bardzo trudne" zwraca dokładnie te zadania co 5 gwiazdek przy sortowaniu
- [ ] Rozkład: ~10% zadań PP jest "Bardzo trudne", ~15% "Bardzo łatwe"
- [ ] PP i PR mają oddzielne percentyle
- [ ] "Wyczyść filtry" zeruje filtr trudności
- [ ] URL param `difficulty=very_hard` pojawia i znika poprawnie
- [x] `npx tsc --noEmit && npm run lint && npm run build` przechodzi
- [x] Merge conflict z origin/main rozwiązany, PR #59 gotowy do push

## Next concrete step (if I walked away right now)

Implementacja w toku. Kolejne pliki do zmiany:
1. ~~`matura-app/src/lib/task-presentation.ts`~~ — DONE
2. `matura-app/src/lib/tasks.ts` — `getDifficultyClassMap()` + wzbogacone `getTaskListItems()` i `getTaskById()`
3. `matura-app/src/components/task-browser/task-browser.tsx` — podmiana filtra rating → difficulty band
4. `matura-app/src/components/task-browser/filter-bar.tsx` — podmiana UI

## Open questions / needs user input

- (none)

## Research / sources actually used

- Diagnoza z kodu: `RATING_PRESETS` w task-browser.tsx vs `difficultyClass()` w task-presentation.ts
- Istniejąca infrastruktura: `matchesDifficultyBand()`, `DIFFICULTY_BANDS`, `DifficultyBandId` już były w task-presentation.ts ale nie podłączone
