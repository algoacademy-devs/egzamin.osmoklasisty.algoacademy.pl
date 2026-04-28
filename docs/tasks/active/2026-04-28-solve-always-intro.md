---
id: 2026-04-28-solve-always-intro
status: done
priority: P1
created: 2026-04-28
updated: 2026-04-28 17:30
blocks: []
blocked-by: []
owner: agent
---

# Solve: zawsze pokazuj intro (treść zadania), badge jeśli jest próba

## Cel
Wejście na `/solve/[id]` (i `/trening/[id]`) zawsze pokazuje treść zadania (intro phase), nigdy automatycznie nie skacze do widoku próby. Jeśli istnieje poprzednia próba, pod przyciskami pojawia się badge z linkiem do widoku próby.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Dotychczas powrót na zadanie (po 100% rozwiązaniu) od razu pokazywał wynik — student nie miał szansy spróbować ponownie bez szukania "Rozwiąż jeszcze raz". UX nienaturalny: zawsze chcesz zacząć od treści, a wynik jest opcją, nie defaultem. Badge to "miękki" reminder bez blokowania.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 17:25 — Analiza: auto-jump useEffect w obu shell'ach (solve-task-shell.tsx L698–716, solve-task-shell-trening.tsx L709–727). Zmiana: usunięcie `hasMaxScore` z warunku, zostaje tylko `explicitAttemptNav`.
- 2026-04-28 17:30 — solve-task-shell.tsx: (1) usunięty hasMaxScore z auto-jump, (2) dodany `attemptBadge` useMemo po `primaryStoredAttempt`, (3) dodany prop `previousAttempt={attemptBadge}` w wywołaniu SolveIntro. Pozostało: aktualizacja sygnatury + badge JSX w SolveIntro, potem to samo w trening shell.
- 2026-04-28 17:35 — solve-task-shell.tsx DONE: sygnatura SolveIntro rozszerzona o `previousAttempt`, badge JSX dodany na dole `<div className="space-y-3">` (po bloku instant/non-instant). Link ok/warn kolory z design-tokens. Pozostało: analogiczne zmiany w solve-task-shell-trening.tsx.
- 2026-04-28 17:40 — solve-task-shell-trening.tsx: (1) usunięty hasMaxScore z auto-jump, (2) dodany `attemptBadge` useMemo, (3) prop `previousAttempt={attemptBadge}` w SolveIntro call. Pozostało: sygnatura + badge JSX w SolveIntro trening, potem tsc/lint/build.
- 2026-04-28 17:45 — solve-task-shell-trening.tsx DONE: sygnatura SolveIntro + badge JSX identyczne z shell.tsx. tsc czyste, lint 0 errors (15 pre-existing warnings), build czysty.

## Edge cases / gotchas odkryte podczas pracy

- `attemptBadge` sprawdza CZY JAKAKOLWIEK próba ma 100% (nie tylko najnowsza) → status "solved" nawet jeśli ostatnia próba była gorsza. Link → `buildAttemptHref(primaryStoredAttempt.id)` = najnowsza próba lub URL-specified.
- `suppressAttemptFallback` nie blokuje badge — badge jest osobnym wskaźnikiem niezależnym od inline-fallback-result.
- Explicit `?attempt=id` nav (z /progress, z badge) nadal skacze do result phase — `explicitAttemptNav` zostaje w warunku.

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` Badge link → `primaryStoredAttempt.id` (najnowsza / URL-specified), nie najlepsza próba; link do widoku wyniku przez `?attempt=<id>`.
- `[AGENT]` Badge status oparty o best-of-all: "solved" jeśli jakikolwiek attempt ma 100%, inaczej "has-error".

## Acceptance criteria

- [x] Wejście na `/solve/[id]` po 100%-rozwiązaniu zawsze pokazuje intro (treść) zamiast skakać do wyniku
- [x] Badge "Zadanie rozwiązane" pod przyciskami gdy jest próba z 100%
- [x] Badge "Masz błąd w rozwiązaniu" pod przyciskami gdy są próby ale żadna 100%
- [x] Kliknięcie badge'a → widok próby rozwiązania (wynik AI)
- [x] Explicit `?attempt=id` z /progress nadal działa (result phase)
- [x] To samo zachowanie w solve-task-shell-trening.tsx (Ćwicz)
- [x] tsc + lint + build czyste

## Next concrete step (if I walked away right now)

Dokończ SolveIntro w trening shell (1–3 zrobione):
4. SolveIntro sygnatura: dodaj `previousAttempt` do destrukturyzacji i type block
5. SolveIntro return: badge JSX na dole (po `{isInstantGrade ? ... : ...}`, przed `</div>`)
6. Weryfikacja: `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`.

## Open questions / needs user input

- (none)

## Research / sources actually used

- Istniejący kod: auto-jump useEffect w solve-task-shell.tsx L693–716
- primaryStoredAttempt + buildAttemptHref już obecne w obu shell'ach
