---
id: 2026-04-27-hide-back-link-mobile
status: active
priority: P2
created: 2026-04-27
updated: 2026-04-27 12:00
blocks: []
blocked-by: []
owner: —
---

# Ukryj "Wróć do bazy zadań" na mobilce na wszystkich stronach

## Cel
Link "← Wróć do bazy zadań" jest ukryty na mobilnych rozdzielczościach (`hidden sm:block` / `hidden sm:inline-flex`) na wszystkich stronach gdzie się pojawia.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Na mobilce link zajmuje cenną przestrzeń nad nagłówkiem i jest zbędny — studenci wracają przez natywny przycisk wstecz przeglądarki. Declutter na mobile = lepszy UX na głównym urządzeniu studentów.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 12:00 — dodano `hidden sm:block` do back-linku w `/profil/page.tsx` i `/rozwiazania/page.tsx`; zmieniono `inline-flex` → `hidden sm:inline-flex` w `ZadaniaBackLink` w `/task/[id]/page.tsx`. `/progress/page.tsx` już miał `hidden sm:block` z poprzedniego commitu. `stats/page.tsx` — back-link już nieobecny po rebase.

## Edge cases / gotchas odkryte podczas pracy

- `ZadaniaBackLink` w task page używa `inline-flex` zamiast `block`, więc wzorzec ukrycia to `hidden sm:inline-flex` a nie `hidden sm:block`.
- Po rebase na main okazało się, że `stats/page.tsx` nie ma back-linku — musiał być usunięty wcześniej na main.
- `progress/page.tsx` już miał `hidden sm:block` z brancha `feat/progress-mobile-declutter` (PR #29, zmergowany).

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` wyrzuć "Wróć do bazy zadań" na mobilce ze wszystkich stron.

## Acceptance criteria

- [x] `/profil` — link niewidoczny na < 640px
- [x] `/rozwiazania` — link niewidoczny na < 640px
- [x] `/task/[id]` — "Lista zadań" (ZadaniaBackLink) niewidoczne na < 640px
- [x] `/progress` — już było (hidden sm:block)
- [x] tsc clean

## Next concrete step (if I walked away right now)

Zadanie gotowe — zamknij task i przenieś do `docs/tasks/done/`.

## Open questions / needs user input

- (none)

## Research / sources actually used

- (none)
