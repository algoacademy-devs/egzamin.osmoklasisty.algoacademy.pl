---
id: 2026-04-28-landing-countdown-compact
status: active
priority: P2
created: 2026-04-28
updated: 2026-04-28 14:00
blocks: []
blocked-by: []
owner: agent
---

# Zamień duże odliczanie na landing page na małe, pod eyebrowem

## Cel
Usunąć wielki blok "Do matury zostało:" z PP+PR odliczaniami. Dodać kompaktowe dwuwierszowe odliczanie (Poziom podstawowy / Poziom rozszerzony) bezpośrednio pod eyebrowem "Matura Matematyka · 2026". Zredukować padding stopki do minimum.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Strona główna jest pierwszym kontaktem studenta — duże odliczanie zajmuje ekran i odciąga uwagę od CTA. Kompaktowe odliczanie zachowuje emocjonalny kontekst ("zostało mało czasu") bez dominowania layoutu.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 14:00 — [HUMAN] zatwierdził propozycję: usunąć duże, dodać małe pod eyebrowem w formacie "Poziom podstawowy / Poziom rozszerzony → countdown", stopkę zredukować pt do minimum
- 2026-04-28 14:00 — dodano `CountdownLine` do countdown.tsx: inline, dni/godz/min bez sekund, tabular-nums
- 2026-04-28 14:05 — zaktualizowano page.tsx: usunięto sekcję "Do matury zostało:", dodano grid z CountdownLine pod eyebrowem, zredukowano pt stopki
- 2026-04-28 14:10 — tsc + lint czyste (0 errors); gotowe do commita i PR

## Edge cases / gotchas odkryte podczas pracy

- `CountdownLine` nie pokazuje sekund celowo — mniej twitchowania, spokojniejszy wygląd
- Server-render zwraca `null` (tick=0) więc placeholder `— · — · —` widoczny jest tylko chwilę przy SSR mismatch

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` format: "Poziom podstawowy" / "Poziom rozszerzony" jako etykiety (nie "PP"/"PR")
- `[AGENT]` grid `grid-cols-[max-content_max-content]` dla wyrównania kolumn bez inline styles
- `[AGENT]` pt stopki: `pt-3` (minimalne, ~12px)

## Acceptance criteria

- [ ] Duże odliczanie PP+PR usunięte ze strony
- [ ] Małe odliczanie widoczne pod eyebrowem, wyrównane w dwóch liniach
- [ ] Footer zredukowany do minimalnego pt
- [x] `npx tsc --noEmit && npm run lint` przechodzi
- [ ] PR zmergowany do main

## Next concrete step (if I walked away right now)

Zmergować PR do main — kod i testy gotowe.
