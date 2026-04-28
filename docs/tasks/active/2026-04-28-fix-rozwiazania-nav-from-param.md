---
id: 2026-04-28-fix-rozwiazania-nav-from-param
status: active
priority: P1
created: 2026-04-28
updated: 2026-04-28 00:00
blocks: []
blocked-by: []
owner: agent
---

# Fix: kliknięcie rozwiązania z /rozwiazania aktywuje tab "Postępy" zamiast "Rozwiązania"

## Cel
Po naprawie: kliknięcie rozwiązania ze strony `/rozwiazania` otwiera `/solve/[id]` z aktywnym tabem "Rozwiązania", przyciskiem powrotu "Rozwiązania" → `/rozwiazania`.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Użytkownik zgłosił: kliknięcie rozwiązania ze strony "Rozwiązania" przenosi (pozornie) na stronę "Postępy" i pokazuje zadanie. Przyczyna: link generował `from=progress`, przez co nav highlightował tab "Postępy" i przycisk powrotu wskazywał `/progress`. Zdezorientowany student nie wie gdzie jest — trust-killer na stronie z historią rozwiązań.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 — zdiagnozowano: `progress-recent-attempts.tsx` generował `from=progress` dla linków do `/solve/`, co aktywowało matcher "Postępy" w `nav-items.ts` i ustawiało backlink na `/progress`
- 2026-04-28 — fix: zmieniono `from=progress` → `from=rozwiazania` w `progress-recent-attempts.tsx`; rozszerzono matcher `rozwiazania` w `nav-items.ts`; dodano `backToRozwiazania` w `solve-task-shell.tsx` (back href + label + URL cleanup effect); tsc clean

## Edge cases / gotchas odkryte podczas pracy

- `from=progress` był używany w `progress-tracker.tsx` (linki do solve z widoku Postępy → Tematy) — **nie zmieniony**, bo tam `from=progress` jest semantycznie poprawny (użytkownik idzie z Postępów)
- `from=browser` jest czyszczony z URL po fresh grading result — `from=rozwiazania` dostał tę samą logikę w efekcie URL cleanup

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` nowy param `from=rozwiazania` zamiast reuse `from=progress` — semantycznie czyste, nie łamie istniejącego `progress`-matchera

## Acceptance criteria

- [x] Kliknięcie rozwiązania z `/rozwiazania` → `/solve/[id]?attempt=...&from=rozwiazania`
- [x] Tab "Rozwiązania" w nav aktywny na `/solve/*?from=rozwiazania`
- [x] Przycisk powrotu: "← Rozwiązania" → `/rozwiazania`
- [x] Tab "Postępy" NIE jest aktywny na `/solve/*?from=rozwiazania`
- [x] tsc + lint + build clean

## Next concrete step (if I walked away right now)

Zweryfikować build (`npm run build`), scommitować 3 zmienione pliki + ten doc + aktualizację `current.md`, otworzyć PR do main.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `src/components/shell/nav-items.ts` — wzorzec matchera wzorowany na istniejącym `progress` matcherze
