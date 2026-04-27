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
- 2026-04-27 18:00 — zaktualizowano `SingleTaskCard`: dodano `<img>` z `getSolveArkuszImagePublicUrl(task)`, fallback do pełnego tytułu przy błędzie ładowania obrazka, usunięto `line-clamp-3`

## Edge cases / gotchas odkryte podczas pracy

- `arkusz_pdf_page` nie był w `TaskListItem` (tylko w pełnym `Task`) — bez niego nie można zbudować URL obrazka via `getSolveArkuszImagePublicUrl`
- Obrazki arkusza mogą nie być dostępne lokalnie (wymagają `extract-arkusz-images` ze scrapera); fallback na pełny tekst tytułu bez clamp działa gracefully
- `loading="eager"` zamiast `"lazy"` — obraz jest above-the-fold na karcie treningowej, lazy powodowałoby widoczne opóźnienie

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` usunięto `line-clamp-3` na tytule fallback — pokazywanie ucięcia miałoby tę samą wadę co przed poprawką (student nie widzi pełnej treści)
- `[AGENT]` `loading="eager"` na obrazku treningowym — jest powyżej fold, lazy degradowałoby odczucie "widoczne od razu"

## Acceptance criteria

- [x] Obraz arkusza zadania widoczny w karcie treningowej bez klikania żadnego przycisku
- [x] Fallback: gdy obraz niedostępny, pełny tekst tytułu (bez obcięcia)
- [ ] TypeScript/lint/build clean

## Next concrete step (if I walked away right now)

Uruchomić `cd matura-app && npx tsc --noEmit && npm run lint` żeby zweryfikować brak błędów TS, potem build. Jeśli clean — commit + update `docs/state/current.md` + `docs/changelog-daily.md`.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `src/lib/arkusz-task-image.ts` — `getSolveArkuszImagePublicUrl` wymaga pól `source_year`, `source_level`, `number`, `arkusz_pdf_page`
- `src/components/solve/solve-task-shell.tsx` — `ArkuszTaskStemImage` jako wzorzec fallback na błąd obrazka
