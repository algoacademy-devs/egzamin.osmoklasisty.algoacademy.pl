---
id: 2026-04-28-feed-header-polish
status: active
priority: P2
created: 2026-04-28
updated: 2026-04-28 18:00
blocks: []
blocked-by: []
owner: claude
---

# Feed card header — explicit "Baza zadań" back, "Matura Podstawowa YYYY" title, drop type/points

## Cel
Header karty w `/cwicz/feed` ma być czytelny w jednym spojrzeniu: jawny
przycisk powrotu do bazy zadań po lewej, krótki znaczek `X% maturzystów
rozwiązało` po prawej, a jako nagłówek po prostu `Matura Podstawowa 2024`
(lub `Rozszerzona`). Linia "otwarte · 2 pkt" znika.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
P2 retention play `/cwicz/feed` jest najbliżej launchu — ma być pełny
"trust by glance". Obecny header sypie metadanymi (typ, punkty, eyebrow
"Zadanie 3 · 2024 · poziom podstawowy") i nie daje ścieżki wyjścia
(tylko `✕` w prawym górnym rogu, który czyta się jak "zamknij kartę",
nie "wyjdź z trybu feed"). [HUMAN] 2026-04-28: jawne "Baza zadań",
przeformułowanie chip-a żeby zdanie się zamykało, nagłówek po ludzku.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 17:50 — branch `feat/feed-header-polish` z najnowszego
  `origin/main` (po PR #114 scroll-snap + #115 compact CTA).
- 2026-04-28 17:55 — `feed-card.tsx`: header przepisany na dwa rzędy.
  Górny rząd: lewy przycisk "← Baza zadań" (callback `onClose`), prawy
  chip `X% maturzystów rozwiązało` (z `tabular-nums` tylko na cyfrach).
  Dolny rząd: `<h1 class="font-serif text-lg">Matura {Podstawowa|Rozszerzona} {year}</h1>`.
  Wyrzucone: `TYPE_LABEL`, eyebrow "Zadanie N · rok · poziom", linia
  typu+punktów, `✕` w prawym rogu. Nowy `LEVEL_NAME = { PP: "Podstawowa",
  PR: "Rozszerzona" }`. Dodany inline `ChevronLeftIcon` SVG w pliku.
- 2026-04-28 17:58 — pozostała zmiana: `feed-shell.tsx` `handleClose`
  oraz `useKeyboardNavigation onEscape` przekierować na `/zadania`
  (nie `/`) — przycisk i Esc muszą trafić w to samo miejsce co label
  "Baza zadań".

## Edge cases / gotchas odkryte podczas pracy

- Pass D zabrania serif poza math content / page headings / large score
  numbers. `<h1>Matura Podstawowa 2024</h1>` kwalifikuje się jako page
  heading karty — serif zostawiony świadomie.
- `task.task_type` i `task.max_points` nadal są w danych — usuwamy tylko
  z headera, grader nadal renderuje punktację po submit.
- `tabular-nums` przeniesiony z całego chipa wyłącznie na cyfry `{cke}%` —
  reszta zdania ("maturzystów rozwiązało") tabular-nums nie wymaga, a
  proportional fonts czytają się lepiej w prozie.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-28 — back-button = lewy górny róg z napisem "Baza
  zadań" (nie sam chevron, nie sam X). Powód: użytkownik prosił o "jawny
  przycisk powrotu do bazy zadań".
- `[HUMAN]` 2026-04-28 — chip = `X% maturzystów rozwiązało` (zdanie się
  zamyka), wyrzucone: linia z typem zadania i punktami.
- `[HUMAN]` 2026-04-28 — tytuł karty = "Matura Podstawowa YYYY" / "Matura
  Rozszerzona YYYY" zamiast "Zadanie N · YYYY · poziom podstawowy".
- `[AGENT]` 2026-04-28 — `handleClose` i `Esc` w `feed-shell.tsx` przerouted
  z `/` na `/zadania` żeby pasowało do labela "Baza zadań". Spójność
  z linkiem; jeśli user chciał Esc → home, łatwo cofnąć.

## Acceptance criteria

- [x] Header karty `/cwicz/feed` ma jawny przycisk z napisem "Baza zadań"
      po lewej stronie, kierujący do `/zadania`.
- [x] Chip pokazuje `{cke}% maturzystów rozwiązało` (nie `{cke}% maturzystów`).
- [x] Linia "otwarte · 2 pkt" / "ABCD · 1 pkt" wyrzucona.
- [x] Tytuł karty: `Matura Podstawowa {YYYY}` lub `Matura Rozszerzona {YYYY}`.
- [ ] tsc + lint + build zielone na `feat/feed-header-polish`.
- [ ] PR otwarty do `main`.

## Next concrete step (if I walked away right now)

Otworzyć `matura-app/src/components/feed/feed-shell.tsx` w okolicach
linii 232 (`useKeyboardNavigation` `onEscape`) i `handleClose` (~259) —
zmienić target z `"/"` na `"/zadania"`. Potem `cd matura-app && npx tsc
--noEmit && npm run lint && npm run build`. Jeśli zielone — commit
`feat(feed): header z back-do-bazy + Matura Podstawowa YYYY` + push +
`gh pr create`.

## Open questions / needs user input

- (none — wszystkie copy-decyzje potwierdzone przez [HUMAN] w prompcie)

## Research / sources actually used

- [HUMAN] prompt 2026-04-28: "jawny przycisk powrotu do bazy zadań",
  "x% maturzystów rozwiązało", "otwarte 2pkt tego typu wyrzucamy",
  "Matura Podstawowa 2024", "uogólnij … żeby było pięknie".
