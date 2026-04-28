---
id: 2026-04-28-mobile-page-top-spacing
status: done
priority: P2
created: 2026-04-28
updated: 2026-04-28 02:20
blocks: []
blocked-by: []
owner: —
---

# Ujednolicenie spacingu góry na mobilce na wszystkich podstronach

## Cel
Wszystkie podstrony aplikacji mają identyczny, spójny padding od góry na mobilce — równy
wzorcowi z bazy zadań (`py-5` = 20px), bez zbędnego whitespace pod MobileTopBar.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Aplikacja jest przed launchem (maj 2026). Podstrona Profil miała `py-10` (40px) + zbędny
`mt-6` na pierwszym elemencie, czyli ~64px pustej przestrzeni pod sticky top barem na mobilce.
Progress i Rozwiązania miały `py-6` (24px) — spójne między sobą, ale niespójne z Bazą (20px).
Wizualna niespójność szkodzi postrzeganemu quality produktu przed launchem.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 02:15 — przeanalizowane wszystkie podstrony; wzorzec `py-5 sm:py-8` pochodzi z `/zadania`
- 2026-04-28 02:18 — `profil/page.tsx`: `py-10` → `py-5 sm:py-8`, `mt-6` na awatarze → `sm:mt-6`
- 2026-04-28 02:18 — `progress/page.tsx`: `py-6 sm:py-10` → `py-5 sm:py-8`
- 2026-04-28 02:18 — `rozwiazania/page.tsx`: `py-6 sm:py-10` → `py-5 sm:py-8`
- 2026-04-28 02:20 — `tsc --noEmit` przeszedł bez błędów
- 2026-04-28 02:30 — odkryto drugi mechanizm: `space-y-6` na containerze dodaje `margin-top: 24px` pierwszemu widocznemu dziecku nawet gdy poprzednicy są `display:none`
- 2026-04-28 02:32 — `progress/page.tsx` + `rozwiazania/page.tsx`: `space-y-6` → `flex flex-col gap-6`, header → `hidden sm:block` (flex ignoruje display:none children przy gap)

## Edge cases / gotchas odkryte podczas pracy

- Na profilu `mt-6` na divie z awatarem był stosowany do odsunięcia go od linku "Wróć do bazy zadań",
  ale ten link jest `hidden` na mobilce — więc `mt-6` był zbędnym marginesem. Zamieniono na `sm:mt-6`.
- `space-y-N` w Tailwind używa `> * + *` (lub `> :not([hidden]) ~ :not([hidden])`), ALE klasa
  `hidden` to `display:none`, NIE atrybut HTML `[hidden]`. Dlatego `display:none` dzieci NADAL
  zajmują slot w `> * + *` i powodują `margin-top` na kolejnym widocznym elemencie.
- CSS flex `gap` vs `space-y`: `gap` liczy tylko widoczne flex items — `display:none` elementy
  są całkowicie wyłączone z flex layout i nie tworzą gapów. Dlatego `flex flex-col gap-6`
  jest bezpiecznym zamiennikiem gdy niektóre dzieci są warunkowo ukryte.
- `stats/page.tsx` już miał `py-5 sm:py-8` — bez zmian.
- `zadania/page.tsx` używa `<div>` (nie `<main>`) z `py-5 sm:py-8` — wzorzec do naśladowania.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` wzorzec spacingu: `py-5 sm:py-8` (20px / 32px) — jak baza zadań / filtry

## Acceptance criteria

- [x] `profil`: brak zbędnego spacingu na mobilce, `py-5 sm:py-8`
- [x] `progress`: `py-5 sm:py-8`
- [x] `rozwiazania`: `py-5 sm:py-8`
- [x] `stats`: bez zmian (już OK)
- [x] `tsc --noEmit` bez błędów

## Next concrete step (if I walked away right now)

Gotowe. PR otwarty na main. Nic więcej do roboty przy tym tasku.

## Open questions / needs user input

- (none)

## Research / sources actually used

- Wzorzec spacingu: `matura-app/src/app/zadania/page.tsx:49`
