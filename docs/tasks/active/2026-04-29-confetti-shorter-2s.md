---
id: 2026-04-29-confetti-shorter-2s
title: Skróć konfetti do 2-3s, troszkę gęstsze
status: done
---

## Cel

Konfetti (max score na feed + Stripe success) ma trwać 2-3 s zamiast ~4 s,
być troszkę gęstsze, dalej kończyć się naturalnie (bez ucinania).

## Dlaczego to się robi TERAZ

[HUMAN] 2026-04-29 — feedback: PR #137 (4s) "to nie działa", chcemy 2-3 s
i trochę gęstsze. PR #137 zostało zmergowane, ten task jest follow-upem na
nowym branchu.

## Acceptance

- Naturalne zakończenie 2-3 s (mierzone od mountu do `onConfettiComplete`).
- Wyraźnie gęściej niż w PR #137 (więcej kawałków na ekranie).
- Bez twardego cuttu — primary teardown przez `onConfettiComplete`.
- Safety upper bound zachowany, ale dłuższy niż naturalne zakończenie.
- TS / lint / build OK.

## Stan pracy

### 2026-04-29 — DONE

**`feed-card-result.tsx`**:
- `numberOfPieces`: 180 → 240 (gęściej)
- `gravity`: 0.32 → 0.65 (~2x szybszy spadek)
- `initialVelocityY`: `{ min: 8, max: 22 }` → `{ min: 14, max: 32 }`
  (mocniejszy strzał startowy)
- `tweenDuration: 400` dodane — domyślnie 5000 ms; obniżenie do 400 ms
  sprawia, że burst pieces pojawia się prawie natychmiast, fizyka
  (gravity) przejmuje resztę

**`payment-celebration.tsx`**:
- `numberOfPieces`: 260 → 320
- `gravity`: 0.32 → 0.65
- `initialVelocityY`: `{ min: 10, max: 26 }` → `{ min: 14, max: 32 }`
- `tweenDuration: 400` dodane (jak wyżej)
- safety setTimeout: 6000 → 5000 (nadal > naturalnego ~2-3 s)
- komentarz nagłówkowy zaktualizowany (~4s → ~2-3s)

## Edge cases / gotchas

- `tweenDuration` w react-confetti steruje rampingiem `numberOfPieces`
  od 0 do N. Domyślne 5000 ms = stopniowe sypanie przez ~5 s. Dla
  burst-feel potrzebne ~400 ms (poniżej tego widać artefakt skoku
  liczby pieces między ramkami przy slowych GPU).
- Wyższa grawitacja zwiększa wrażenie "ciężaru" — konfetti spada szybko,
  ale wyższa initial velocity Y trzyma je przez moment w górze przed
  spadkiem. Bilans daje wrażenie pełnej fontanny przez ~1 s, potem
  gęsty deszcz.

## Next concrete step

PR do main — gotowe.
