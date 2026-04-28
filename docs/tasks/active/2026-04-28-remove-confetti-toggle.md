---
id: 2026-04-28-remove-confetti-toggle
title: Usuń ikonę konfetti (przycisk toggle) ze strony /solve
status: done
---

## Cel

Usunąć przycisk 🎉 "Włącz/Wyłącz konfetti" z paska nawigacyjnego na stronie `/solve`.

## Dlaczego to się robi TERAZ

Przycisk zaśmiecał header — był nieintuicyjny, zbędny, niezgodny z visual system (emoji tylko w celebracyjnych momentach, nie jako UI control). User request bezpośredni.

## Acceptance

- Brak przycisku 🎉 na stronie /solve (intro, result, self-grade)
- Konfetti animacja nadal odpala się przy poprawnej odpowiedzi (to jest celebracja, zostaje)
- TypeScript: brak błędów
- Brak stanu `confettiEnabled`, brak `localStorage` klucza `matura:confetti-enabled`

## Stan pracy

### 2026-04-28 — DONE

Usunięto z `solve-task-shell.tsx`:
- `CONFETTI_STORAGE_KEY`, `isConfettiEnabled()` — funkcja i stała storage
- `confettiEnabled` state + `useEffect` który go ładował z localStorage
- `toggleConfetti` callback
- Przycisk `<button>` z emoji 🎉 w nav row
- `confettiEnabled` z wszystkich tablic zależności (`useCallback` deps)
- Warunki `confettiEnabled &&` zastąpione czystą logiką (konfetti zawsze odpala gdy poprawne)

TypeScript: 0 błędów.

## Edge cases / gotchas

- `payment-celebration.tsx` też używa `react-confetti`, ale nie miał toggle — nic tam nie zmieniono
- Stare wartości `matura:confetti-enabled` w localStorage użytkowników są nieskodliwe — klucz już nie jest odczytywany

### 2026-04-28 — fix animacji: confetti leci do końca

`setTimeout(..., 5000)` ucinał animację po 5 s zanim kawałki dolecą do dołu ekranu.
Usunięto wszystkie 5 timeoutów w `solve-task-shell.tsx` i `solve-task-shell-trening.tsx`,
dodano `onConfettiComplete={() => setShowConfetti(false)}` do `<Confetti>` w obu plikach.
react-confetti v6 odpala callback gdy wszystkie kawałki wypadną poza canvas — animacja
kończy się naturalnie. tsc 0 błędów, lint 0 errors.

## Next concrete step

PR do main — gotowe do merge.
