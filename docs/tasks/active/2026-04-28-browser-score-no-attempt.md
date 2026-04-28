---
id: 2026-04-28-browser-score-no-attempt
title: "Browser: show max points only when no attempt"
status: done
branch: fix/browser-score-display-no-attempt
pr: pending
---

## Cel

W Bazie zadań (task browser), gdy użytkownik nie ma żadnego podejścia do zadania,
zamiast „0/2 pkt" wyświetlać tylko „2 pkt". Po pierwszym wysłaniu (co najmniej jedna
próba) — wyświetlać „0/4 pkt" (wynik/max).

## Dlaczego to się robi TERAZ

„0/2" przy braku próby jest mylące — sugeruje że użytkownik już rozwiązał i dostał 0.
Powinno być jasne, że to informacja o maksymalnym wyniku zadania, a nie o osiągniętym.

## Acceptance

- [ ] Brak próby: widoczne `N pkt` (bez slash, bez 0)
- [ ] Po próbie: widoczne `wynik/max pkt`
- [ ] aria-label poprawny w obu stanach
- [ ] tsc czyste

## Stan pracy

### 2026-04-28

Zmiana w `src/components/task-browser/task-browser.tsx` w funkcji `TaskCard`:

1. Przesunięto `hasAttempt` przed `awarded` (logiczna kolejność — `awarded` zależy od `hasAttempt`)
2. Zmieniono `aria-label` na warunkowy: `"Maks. punktów: N"` vs `"Wynik: X z N punktów"`
3. Zmieniono tekst z `{awarded}/{scoreMax} pkt` na `{hasAttempt ? "{awarded}/{scoreMax} pkt" : "{scoreMax} pkt"}`

tsc clean. Gotowe do commit + PR.

## Edge cases / gotchas

- `hasAttempt` sprawdza `typeof awardedPoints === "number"` — zadania gdzie AI nie zwróciło
  punktów (result bez awardedPoints) traktowane jako brak próby → poprawne zachowanie
- Pasek postępu przy braku próby już był `bg-border` z 0% width — wizualnie neutralny,
  nie zmieniano

## Next concrete step

DONE — commit + PR do main.

## Decyzje podjęte w trakcie

- `[AGENT]` Pasek pozostaje (nie ukrywamy) — 0% szary pasek nie dezorientuje
