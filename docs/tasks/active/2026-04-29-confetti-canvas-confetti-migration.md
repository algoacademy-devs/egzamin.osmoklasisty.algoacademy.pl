---
id: 2026-04-29-confetti-canvas-confetti-migration
title: Migracja konfetti react-confetti → canvas-confetti (proper burst)
status: done
---

## Cel

Konfetti ma wyglądać jak typowe celebracyjne konfetti znane z webu —
burst z dwóch armatek od dołu, ~2-3 s, naturalna fizyka. Zamiast
react-confetti (rain-from-top, dziwnie wygląda przy krótkim trwaniu).

## Dlaczego to się robi TERAZ

[HUMAN] 2026-04-29 — feedback po PR #137 + #139:
> "Lepiej, ale dziwnie wygląda to confetti. Zobacz na przykłady z internetu
> jak to ludzie robili i zrób tak."

Research pokazał: standardowy pattern w webie to `canvas-confetti`
(Mathusummut/catdad — ~3M weekly downloads, używa go GitHub przy
celebracjach). API typu fire-and-forget. Dla burstów krótkich (~2-3 s)
to jest reference implementation. `react-confetti` jest do długich,
"rain"-style animacji (5+ s) — przy krótkim trwaniu wygląda obcięte.

## Acceptance

- Konfetti wygląda jak typowy webowy burst: dwie armatki z lewego i
  prawego dolnego rogu, łuk do góry, opadanie pod grawitacją.
- ~2-3 s na ekranie.
- Brak twardego cuttu (canvas-confetti sam zarządza RAF + cleanup).
- TS / lint / build OK.
- Bundle: dodać `canvas-confetti` (~25 KB), usunąć `react-confetti` (~30 KB) — netto mniejszy bundle.

## Stan pracy

### 2026-04-29 — DONE

**Dependencies**:
- `npm install canvas-confetti @types/canvas-confetti`
- `npm uninstall react-confetti`

**`feed-card-result.tsx`**:
- Usunięto `useViewportSize` hook (nie potrzebny — canvas-confetti ma
  własny canvas portal, viewport-aware).
- Usunięto `confettiActive` state + JSX `<Confetti>` element.
- Dodano `fireMaxScoreConfetti()` helper na poziomie modułu — dwie
  armatki: lewa `{x:0, y:0.85}` angle 60, prawa `{x:1, y:0.85}` angle
  120. `particleCount: 80`/cannon = 160 łącznie. `startVelocity: 55`,
  `spread: 70`, `ticks: 200`, `gravity: 1`, `disableForReducedMotion`.
- One-shot `useEffect(() => { if (isFresh && isMax) fire(); }, [])`.
  Storage-restored mounty mają `isFresh=false` więc nie odpalą.

**`payment-celebration.tsx`**:
- Pełny rewrite na canvas-confetti.
- `firePremiumConfetti()` — heavier preset: `particleCount: 140`/cannon,
  `startVelocity: 60`, `spread: 80`, `scalar: 1.1`, `zIndex: 9999`.
- React komponent zarządza tylko bannerem pill ("Witaj w Premium")
  przez `setShowBanner` z 3 s timeoutem na hide. Confetti canvas żyje
  niezależnie i kończy się sam.
- Tailwind `z-[9999]` → `z-9999` (lint canonical class).

## Edge cases / gotchas

- canvas-confetti renderuje do globalnego canvasa pod `document.body`
  (portal). Działa przy `position: fixed` overlayach bez dodatkowej
  konfiguracji.
- Default zIndex to 100 — payment-celebration ustawia 9999 żeby leciał
  nad shell (banner też ma `z-9999`). feed-card-result używa default
  100 (canvas leci nad feed cards które są na natural document flow).
- `disableForReducedMotion: true` szanuje `prefers-reduced-motion` →
  brak animacji dla userów z motion sickness. A11y win za darmo.
- `ticks: 200` (default) = ~3.3s przy 60fps. Wartość `200` daje burst,
  spadek, fade-out. Niżej (np. 150) = krótsze ale fade urywa się.
- Dwie armatki + angle 60/120 = łuki krzyżują się w górze ekranu, daje
  wrażenie pełnej fontanny. Single-cannon z centrum wygląda słabiej.

## Next concrete step

PR do main — gotowe.
