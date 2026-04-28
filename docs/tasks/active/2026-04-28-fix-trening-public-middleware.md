---
id: 2026-04-28-fix-trening-public-middleware
status: done
priority: P0
created: 2026-04-28
updated: 2026-04-28
blocks: []
blocked-by: []
owner: —
---

# Fix: /trening missing from public paths in middleware

## Cel

Kliknięcie "Zobacz jak to działa" na landing page przekierowuje do `/trening?onboarding=1`.
Po fixie anonimowy użytkownik trafia na onboarding zamiast na stronę logowania.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

CTA "Zobacz jak to działa" to główny punkt wejścia na landing page — bez tego fixa
każdy nowy użytkownik widzi ekran logowania zamiast onboardingu. Konwersja = 0.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 — odkryto: `/trening` i `/trening/[id]` nie były w `PUBLIC_PATH_PREFIXES`
  w `middleware.ts`, co powodowało redirect na SSO login dla anonimowych użytkowników
- 2026-04-28 — fix: dodano `"/trening"` do `PUBLIC_PATH_PREFIXES` w `src/middleware.ts`
  (prefix match obsługuje zarówno `/trening` jak i `/trening/[id]`)

## Edge cases / gotchas odkryte podczas pracy

- `isPublicPath()` używa prefix matching — `/trening` pokrywa `/trening`, `/trening/`,
  i `/trening/[id]` jednym wpisem. Nie ma potrzeby osobnego wpisu dla `/trening/`.
- Onboarding overlay (`onboarding=1`) jest w pełni client-side — nie wymaga auth.

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` dodano `/trening` do `PUBLIC_PATH_PREFIXES` (nie `PUBLIC_PATHS`) — prefix
  match wymagany, żeby objąć `/trening/[id]` bez osobnego wpisu.

## Acceptance criteria

- [x] Anonimowy użytkownik klikający "Zobacz jak to działa" trafia na `/trening?onboarding=1`
- [x] `/trening/[id]` również dostępne bez logowania (training session flow)
- [x] `tsc --noEmit` przechodzi bez błędów

## Next concrete step

Zadanie ukończone — PR do main.
