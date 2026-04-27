---
id: 2026-04-27-trening-task-visible-immediately
status: active
priority: P1
created: 2026-04-27
updated: 2026-04-27 18:00
blocks: []
blocked-by: []
owner: —
---

# Trening: show task content immediately (before "Prześlij rozwiązanie")

## Cel
Na stronie ćwicz (`/zadania?view=trening`) treść zadania (obraz arkusza) jest widoczna od razu — bez konieczności klikania "Prześlij rozwiązanie" i przechodzenia do `/solve/[id]`.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

`[HUMAN]` 2026-04-27 — founder feedback: "Strona ćwicz powinna mieć od razu widoczne zadanie. Nie chcemy klikać 'Prześlij rozwiązanie', żeby dopiero widzieć zadanie, które zostało wybrane i chcemy móc je rozwiązywać od razu." Bez tego student nie wie co rozwiązuje, dopóki nie kliknie — friction przed pierwszą interakcją = wyższy bounce.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 18:00 — zidentyfikowano problem: `SingleTaskCard` w `trening-single-task.tsx` pokazywał tylko `line-clamp-3` excerpt tytułu; obraz arkusza był dopiero w `ArkuszTaskStemImage` na `/solve/[id]`
- 2026-04-27 18:00 — dodano `arkusz_pdf_page` do `TaskListItem` (types.ts) i `getTaskListItems()` (tasks.ts) — bez tego nie można zbudować URL obrazka z `TaskListItem`
- 2026-04-27 — PIVOT: founder powiedział "widok Ćwicz powinien bazować na widoku pojedynczego zadania" — oznacza redirect, nie karta z obrazkiem
- 2026-04-27 — `TreningSingleTask` przepisany: usuwa kartę UI, oblicza Elo pick, od razu `router.replace(/solve/[id]?from=trening)`. Skip via `?skip=id` → sessionStorage (`matura:trening-skipped`). Level selector zachowany na ekranie skeleton/empty.
- 2026-04-27 — `solve-task-shell.tsx`: `fromTrening` prop, back link "Ćwicz" → `/zadania?view=trening`, "Pomiń to zadanie →" na non-instant intro phase

## Edge cases / gotchas odkryte podczas pracy

- `arkusz_pdf_page` nie był w `TaskListItem` — dodano (potrzebne też w przyszłości dla innych komponentów)
- Skip musi być przetworzony PRZED redirectem: `useState` lazy init czyta `skipParam` z URL i dodaje do Set na etapie inicjalizacji (przed pierwszym renderem), więc `useMemo` dla `pick` już wyklucza skipnięte zadanie od razu. Effect tylko czyści URL.
- `from=trening` w solve URL: `backToProgressList` i `fromTrening` są rozłączne (oba czytają `from` param), ale `backToProgressList` sprawdza `"progress"` a `fromTrening` sprawdza `"trening"` — nie kolidują
- "Pomiń to zadanie" nie renderuje się dla instant-grade tasks (ABCD/PF/3-digit) — te zadania są rozwiązywalne bez nawigacji, skip nie ma sensu

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-27: "widok w Ćwicz bazował na widoku pojedynczego zadania" → redirect do `/solve/[id]?from=trening`
- `[AGENT]` sessionStorage (nie localStorage) dla skip set — reset przy zamknięciu zakładki jest pożądany (student startuje świeżo przy nowej sesji)
- `[AGENT]` `router.replace` (nie `push`) — nie zaśmieca historii przeglądarki pośrednimi redirect-ami

## Acceptance criteria

- [x] Ćwicz → skeleton → redirect do `/solve/[id]` (bez klikania)
- [x] Back link na solve = "← Ćwicz" gdy `from=trening`
- [x] "Pomiń to zadanie" link na intro phase (non-instant) → `/zadania?view=trening&skip=[id]`
- [x] Skip session-scoped (sessionStorage), reset button gdy wszystkie pominięte
- [x] TypeScript/lint clean

## Next concrete step (if I walked away right now)

Przetestować flow manualnie: `/zadania?view=trening` → skeleton → auto-redirect `/solve/[id]?from=trening` → back link "Ćwicz" → pomiń → ponowny redirect na inne zadanie. Commit gotowy.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `src/lib/arkusz-task-image.ts` — `getSolveArkuszImagePublicUrl` wymaga pól `source_year`, `source_level`, `number`, `arkusz_pdf_page`
- `src/components/solve/solve-task-shell.tsx` — `ArkuszTaskStemImage` jako wzorzec fallback na błąd obrazka
