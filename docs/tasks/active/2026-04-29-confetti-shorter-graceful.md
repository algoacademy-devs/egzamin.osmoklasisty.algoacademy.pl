---
id: 2026-04-29-confetti-shorter-graceful
title: Skróć animację konfetti do ~4s bez ucinania na żywca
status: done
---

## Cel

Konfetti (świętowanie max score na feed + Stripe success) ma kończyć się
naturalnie po ~4 sekundach, bez nagłego cięcia (twardego `setTimeout`).

## Dlaczego to się robi TERAZ

[HUMAN] 2026-04-29 — feedback: "konfetti za długie, nie ucinaj go na żywca".
Dwa miejsca z `react-confetti`:

1. `feed-card-result.tsx` — odpalane przy max score po sprawdzeniu
   zadania. Używało `numberOfPieces=300` + domyślnej grawitacji 0.1 →
   pełna animacja trwała ~7-8 s. Naturalne zakończenie przez
   `onConfettiComplete`, ale za długo.
2. `payment-celebration.tsx` — Stripe return. Miało `setTimeout(8000)`
   ucinający komponent zanim wszystkie kawałki spadły (gravity 0.18 +
   tweenDuration 8000) — klasyczne "ucinanie na żywca" widoczne dla
   usera.

## Acceptance

- Obie animacje kończą się ~4 s (mierzone od pierwszego rendera do
  ostatniego widocznego kawałka).
- Brak twardego `setTimeout` cuttującego animację mid-flight.
- Teardown przez `onConfettiComplete` (naturalne).
- Safety upper bound zostaje (na wypadek tab w tle / bug w libce), ale
  jest dłuższy niż naturalne zakończenie — nigdy nie powinien zadziałać.
- TS: 0, build OK.

## Stan pracy

### 2026-04-29 — DONE

**`feed-card-result.tsx`**: zmienione propsy `<Confetti>`:
- `numberOfPieces`: 300 → 180
- `gravity`: domyślne 0.1 → 0.32 (3x szybszy spadek)
- `initialVelocityY`: dodane `{ min: 8, max: 22 }` (mocniejszy strzał +
  szybszy upadek)
- `onConfettiComplete` bez zmian (już było)

**`payment-celebration.tsx`**:
- usunięto `setTimeout(8000)` w roli głównego teardownu
- dodano `onConfettiComplete={() => setShow(false)}` jako primary
  teardown (~4 s naturalnie)
- zachowano safety `setTimeout(6000)` jako upper bound (tab w tle,
  callback nie odpali) — komentarz w kodzie wyjaśnia
- physics: `numberOfPieces` 600→260, `gravity` 0.18→0.32,
  `initialVelocityY` `{ min: 10, max: 26 }`, usunięto `tweenDuration:8000`
  (niepotrzebne bez ramping)

Banner (rounded pill "Witaj w Premium") teraz znika razem z konfetti
zamiast osobno — wcześniej też było zsynchronizowane przez `show` state,
różnica: kończy się ~4 s zamiast ~8 s.

Verification: `npx tsc --noEmit` 0 błędów, `npm run build` OK.

## Edge cases / gotchas

- `react-confetti` wywołuje `onConfettiComplete` gdy wszystkie kawałki
  wypadną poza viewport (po `recycle=false`). Jeśli tab jest w tle,
  `requestAnimationFrame` nie tyka → callback nie odpali. Stąd safety
  setTimeout (6 s w payment-celebration). Feed-card-result też mógłby
  korzystać z safety net, ale `confettiActive` jest `useState`-driven
  i resztki kawałków na zawieszonym tabie nie przeszkadzają (są pod
  `pointer-events: none`).
- Wyższa grawitacja = krótsza widoczna fontanna. Subiektywnie: ~3.5-4 s
  przy domyślnym viewport 800px wysokości. Niżej (np. iPhone SE 667px)
  trochę szybciej, wyżej (laptop 1080p) wolniej — w obu wypadkach poniżej
  safety bound 6 s.

## Next concrete step

PR do main — gotowe do merge.
