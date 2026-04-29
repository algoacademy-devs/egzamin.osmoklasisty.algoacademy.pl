---
id: 2026-04-29-rozwiazania-empty-copy
status: done
priority: P2
created: 2026-04-29
updated: 2026-04-29 15:00
blocks: []
blocked-by: []
owner: —
---

# /rozwiazania empty-state copy + CTA

## Cel
Empty state na `/rozwiazania` (gdy student nie ma jeszcze ocenionych prób)
mówi wprost co tam ma być, jak to dostać, i daje guzik prowadzący do `/zadania`.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Stara kopia: `Brak jeszcze ocenionych rozwiązań. Po ocenie w /solve pojawią
się tutaj.` — wskazywała wewnętrzną ścieżkę `/solve`, której student nie
zna (po refaktorze feed `/solve` to 308 redirect, a wejście do flow jest
przez `/zadania` → karta zadania → feed). User trafiający na `/rozwiazania`
z nawigacji mobilnej zanim cokolwiek rozwiąże nie wiedział co zrobić.
Pre-launch (May 2026) — jest to user-visible surface w stałej nawigacji.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-29 15:00 — worktree `fix/rozwiazania-empty-copy` z `origin/main` (b520a82); zmiana w `matura-app/src/components/progress/progress-recent-attempts.tsx`: `<p>` → wycentrowany card (rounded-md, border, bg-surface) z tytułem (`text-base font-semibold`), opisem (`text-ink-muted`, max-md) i primary CTA `Wybierz zadanie` → `/zadania` (klasa `btn-chunky btn-primary` zgodnie z konwencją `src/components/ui/button.tsx`).
- 2026-04-29 15:30 — kopia skrócona po review użytkownika ([HUMAN] „za długi tekst"): tytuł `Tu pojawią się twoje rozwiązania`, body jednozdaniowe `Rozwiąż zadanie i prześlij zdjęcie do oceny.`, CTA bez zmian.

## Edge cases / gotchas odkryte podczas pracy

- Wzorzec wycentrowanego empty-state'a (title + body + CTA) zerżnięty z
  `task-browser.tsx` (Brak zadań pasujących do filtrów) — zachowuje
  spójność wizualną z resztą Pass D.
- CTA jako `<Link>` używa klas globalnych `btn-chunky btn-primary` z
  `globals.css` zamiast importować komponent `<Button>` (Button to
  `<button>` element, nie nadaje się jako link).

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` Wybrałem CTA `Wybierz zadanie` → `/zadania` zamiast `/trening`,
  bo `/zadania` to "browse" entry-point dający wybór, a `/trening` to
  endless feed Elo — student bez żadnej historii nie ma jeszcze
  per-tag profilu, więc lepiej wybór niż adaptive pick.

## Acceptance criteria

- [x] Stara kopia z `/solve` w komunikacie zniknęła
- [x] Empty state ma czytelny tytuł, krótki opis i CTA do `/zadania`
- [x] Styl spójny z `task-browser.tsx` empty-state'em (centered card)
- [x] PR otwarty do `main`

## Next concrete step (if I walked away right now)

PR otwarty — czeka na review. Po merge skasować ten plik (przenieść do
`docs/tasks/done/` jeśli takie miejsce istnieje, albo skasować — task
jest jednorazowy).

## Open questions / needs user input

- (none)

## Research / sources actually used

- (none)
