---
id: 2026-04-27-hide-progress-hero-mobile
status: done
priority: P2
created: 2026-04-27
updated: 2026-04-27
blocks: []
blocked-by: []
owner: —
---

# Ukryj karty postępu (ProgressHero) na mobilce

## Cel

Sekcja "Twój postęp / Podsumowanie nauki" oraz 3 karty statystyk ("Rozwiązane", "Średni wynik", "Najsłabszy temat") są ukryte na mobilnych rozdzielczościach (`hidden sm:block`).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Na mobilce karty zajmują dużo miejsca i nie są priorytetem — student przyszedł rozwiązywać zadania, nie analizować statystyki. Declutter mobile = lepsze skupienie na głównej akcji.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 — dodano `hidden sm:block sm:space-y-4` do wrappera `<div>` w `ProgressHero`. Cały blok (hero card + 3 stat cardy) niewidoczny poniżej 640px. tsc clean.

## Edge cases / gotchas odkryte podczas pracy

- Wrapper miał `space-y-4` — przy `hidden sm:block` trzeba przenieść spacing na `sm:space-y-4`, żeby nie zostawiać martwych utility klas na mobile.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` ukryj wszystkie karty ProgressHero na mobilce.

## Acceptance criteria

- [x] "Twój postęp" (hero card) — niewidoczna na < 640px
- [x] "Rozwiązane", "Średni wynik", "Najsłabszy temat" (StatCard ×3) — niewidoczne na < 640px
- [x] tsc clean

## Next concrete step (if I walked away right now)

Zadanie gotowe — zamknij task i przenieś do `docs/tasks/done/`.

## Open questions / needs user input

- (none)
