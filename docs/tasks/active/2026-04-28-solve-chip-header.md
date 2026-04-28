---
id: 2026-04-28-solve-chip-header
status: active
priority: P2
created: 2026-04-28
updated: 2026-04-28 00:00
blocks: []
blocked-by: []
owner: agent
---

# Ujednolicenie chip-headera: widok Ćwicz = widok zadania w bazie

## Cel
Strona `/solve/[id]` i `/trening/[id]` pokazują ten sam chip-header co `/task/[id]`:
`PP/PR · rok`, `Zadanie N` (solid mono), `X pkt`, typ zadania (hidden mobile).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

`[HUMAN]` 2026-04-28 — bezpośrednie życzenie foundera: "zrób tak, żeby widok UI na
podstronie Ćwicz był ten sam". Spójność UI między bazą zadań a widokiem rozwiązywania
redukuje kognitywne rozproszenie — student widząc znany chip-header wie w którym
zadaniu jest.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 — dodano `formatTaskType` do importu + chip-header (`PP·rok`, `Zadanie N`,
  `X pkt`, typ) w `SolveIntro` w `solve-task-shell.tsx`
- 2026-04-28 — mergedzono origin/main (stash + pop bez konfliktów); dodano chip-header
  w `SolveIntro` w `solve-task-shell-trening.tsx` + usunięto zakomentowany stary kod
  fragmentu chip; tsc + lint + build zielone

## Edge cases / gotchas odkryte podczas pracy

- Chip-header trzeba dodać tylko w fazie `intro` — fazy `grading`/`result`/`capture`
  mają własny layout i nie potrzebują nagłówka (result ma własny result-hero z danymi
  zadania).
- W `solve-task-shell-trening.tsx` był zakomentowany stary kod fragmentu chip z
  rokiem i poziomem (linie ~1809-1829) — zastępujemy go nowym chipem zgodnym z
  `/task/[id]`.

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` użyto tego samego JSX co w `/task/[id]/page.tsx` — identyczny chip-header
  (variant=neutral, solid mono, neutral) zamiast nowego wariantu.

## Acceptance criteria

- [ ] `/solve/[id]` intro phase pokazuje `PP·2024`, `Zadanie N` (solid), `X pkt`, typ (hidden mobile)
- [ ] `/trening/[id]` intro phase pokazuje ten sam chip-header
- [ ] tsc + lint + build zielone
- [ ] PR do maina stworzony

## Next concrete step (if I walked away right now)

DONE — stwórz PR do main z committem `feat(solve): add task chip-header to Ćwicz view`.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `matura-app/src/app/task/[id]/page.tsx` — wzorzec chip-headera (linie 157–174)
