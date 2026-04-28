---
id: 2026-04-28-instant-submit-button
status: active
priority: P2
created: 2026-04-28
updated: 2026-04-28 15:00
blocks: []
blocked-by: []
owner: —
---

# Przycisk "Wyślij Rozwiązanie" dla zadań ABCD / P-F / kratki

## Cel
Zadania z instant-grade (ABCD, closed_tf, 3-cyfrowe PR) pokazują wynik dopiero po kliknięciu przycisku "Wyślij Rozwiązanie", a nie od razu po wybraniu odpowiedzi.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Obecny UX pozwala przypadkowo odsłonić odpowiedź przez dotknięcie — student nie zdążył się zastanowić. Przycisk submit tworzy chwilę refleksji przed odsłonięciem wyniku, co jest standardem w aplikacjach edukacyjnych.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 15:00 — `handleAnswerSelect` odchudzony do samej selekcji, logika gradingu przeniesiona do nowego `submitAbcdInstant`; `handleTfSelect` — usunięto auto-submit; `handleThreeDigitInput` + `handleThreeDigitPaste` — usunięto auto-submit; dodano `handleInstantSubmit` callback
- 2026-04-28 15:05 — prop `onInstantSubmit` dodany do interfejsu i destructure SolveIntro; styling ABCD uproszczony (bez isCorrectLetter); przycisk "Wyślij Rozwiązanie" dodany w JSX; `onInstantSubmit={handleInstantSubmit}` przekazany do SolveIntro; tsc 0 błędów, lint 0 nowych błędów
- 2026-04-28 15:20 — after merge origin/main odkryto solve-task-shell-trening.tsx (nowy plik z Ćwicz flow) — ten sam stary wzorzec auto-submit; zastosowano identyczne zmiany do obu plików; tsc 0 błędów

## Edge cases / gotchas odkryte podczas pracy

- `threeDigitLockRef` w `submitThreeDigits` zapobiega double-submit — przy przycisku nadal potrzebne (user może kliknąć szybko dwa razy)
- `solve-task-shell-trening.tsx` to osobna kopia komponentu dla flow Ćwicz — wymaga tych samych zmian co główny plik; po merge main to wyszło na jaw
- ABCD stylingi: usunięto `isCorrectLetter` z SolveIntro — kolory (zielony/czerwony) pojawią się dopiero w widoku result po submicie, nie przed

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` neutralny highlight dla ABCD przed submitem (bez ujawniania poprawności)
- `[AGENT]` nie dodajemy `requireAuthOrPrompt()` do `handleInstantSubmit` bez osobnego potwierdzenia — komentarz `[HUMAN] 2026-04-27` przy `showRegPrompt` sugeruje intent, ale wymaga weryfikacji

## Acceptance criteria

- [ ] ABCD: kliknięcie litery → neutralny highlight → pojawia się zielony przycisk → kliknięcie → wynik
- [ ] P/F: zaznaczenie wszystkich wierszy → pojawia się przycisk → kliknięcie → wynik
- [ ] 3-cyfrowe: wpisanie 3 cyfr → pojawia się przycisk → kliknięcie → wynik
- [ ] Przed wypełnieniem: brak przycisku
- [ ] `npx tsc --noEmit && npm run lint && npm run build` przechodzi

## Next concrete step (if I walked away right now)

W `solve-task-shell.tsx`:
1. Dodać prop `onInstantSubmit: () => void` do interfejsu `SolveIntro` (linia ~1758)
2. Zmienić styling przycisków ABCD — usunąć `isCorrectLetter` branching, neutralny highlight dla zaznaczonego (linia ~1906)
3. Dodać przycisk "Wyślij Rozwiązanie" po `</section>` (linia ~1937), warunek `isInstantReady`
4. Przekazać `onInstantSubmit={handleInstantSubmit}` do `<SolveIntro>` (linia ~1365)
5. `cd matura-app && npx tsc --noEmit && npm run lint`

## Open questions / needs user input

- Czy bramka auth (`requireAuthOrPrompt`) ma być też na instant submit? Komentarz `[HUMAN] 2026-04-27` przy `showRegPrompt` mówi że tak, ale kod tego nie robi. Surfaced on-chat, czekamy na odpowiedź.

## Research / sources actually used

- Exploracja solve-task-shell.tsx — pełna mapa faz, handlerów, stylingu
