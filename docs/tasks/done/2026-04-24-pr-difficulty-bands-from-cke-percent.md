# PR difficulty bands — klasyfikacja z `cke_percent` zamiast logit rating

**Status:** in progress
**Owner:** agent (devs@, 2026-04-24)
**Scope:** UI-only (client-side classification in `matura-app/src/lib/task-presentation.ts`)

## Cel

Dla zadań z poziomu rozszerzonego (`source_level === "PR"`) wyświetlać klasę
trudności (bardzo trudne → bardzo łatwe) na podstawie surowego `cke_percent`,
a nie logit-transformowanego `difficulty_rating`.

## Dlaczego to się robi TERAZ

`[HUMAN]` 2026-04-24 — founder chce, żeby UI mówił wprost „ile % uczniów
rozwiązało" → tłumaczy na 5 band. Obecny logit był wybrany dla porównań
PP↔PR, ale PR ma spójną populację egzaminacyjną, więc bezpośrednie % progi
są czytelniejsze dla ucznia.

## Progi (PR only)

| `cke_percent` | Klasa       | Label PL      |
| ------------- | ----------- | ------------- |
| `< 15`        | `very_hard` | bardzo trudne |
| `15 – <30`    | `hard`      | trudne        |
| `30 – <50`    | `medium`    | średnie       |
| `50 – <70`    | `easy`      | łatwe         |
| `≥ 70`        | `very_easy` | bardzo łatwe  |

Rozkład na 163 zadaniach PR: 7 / 46 / 58 / 33 / 19 — żadna banda pusta.

## Stan pracy

- 2026-04-24 — `difficultyClass/Label/Color` + `matchesDifficultyBand` w
  `task-presentation.ts` przyjmują teraz `DifficultyInput` (Pick z Task:
  `difficulty_rating | cke_percent | source_level`). Dla PR liczą z
  `cke_percent` po progach; PP fallback do starego logit. `difficultyTo100`
  **nie ruszone** — zostaje rating-based (używany jako „X/100" display).
- 2026-04-24 — zaktualizowane wszystkie 4 call-site'y displayowe:
  - `src/app/task/[id]/page.tsx:69` — `difficultyLabel(task)`
  - `src/components/home/next-task-button.tsx:100-101` — `difficultyColor(task)`, `difficultyLabel(task)`
  - `src/components/solve/solve-task-shell.tsx:1899` — `difficultyLabel(nextTask)`
  - `src/components/task-browser/task-browser.tsx:947-948` — `difficultyColor(task)`, `difficultyLabel(task)`
- 2026-04-24 — **gotcha desktop 4-bandowego pill ZAMKNIĘTE.** Founder: „tak,
  zunifikuj". `task-browser.tsx:1275-1310` przepisany z 4-bandowego
  systemu opartego o `difficultyTo100` na 5-bandowy z `difficultyClass(task)`.
  Kolory pill'a dopasowane do `DIFFICULTY_CLASS_COLORS` (hex inline
  `bg-[#16a34a]` itd.) → card i table używają tego samego gradient'u.
  Poprzedni founder-decision z 2026-04-23 (4 bandy 0-29/30-69/70-89/90+)
  superseded.
- 2026-04-24 — verify PASS: `npx tsc --noEmit` clean, `npm run lint` clean,
  `npm run build` 1096 stron.

## Edge cases / gotchas

- ~~**4-tier pill w widoku tabelowym desktop**~~ — **RESOLVED 2026-04-24**:
  zunifikowany do 5-bandowego systemu po potwierdzeniu „tak" founder'a.
  Zastąpione 4 tokeny designowe (`bg-ok/highlight/bad/[#8b1538]`) inline
  hex'ami z `DIFFICULTY_CLASS_COLORS`. Odchylenie od Pass D „use tokens"
  świadome — te pięć kolorów jest specyficzne dla gradient'u trudności
  i nie ma odpowiednika w tokenach Pass D.
- `DIFFICULTY_BANDS` (lista dropdown filtra) zostaje rating-based (`min`/`max`
  w ratingu). `matchesDifficultyBand` jest w pliku, ale grep pokazał że nikt
  go aktualnie nie używa — update sygnatury dla spójności, nie dla use-case'u.
- `difficultyTo100` (liczbowy 0-100) zostaje z ratingu → dla PR task może
  nie zgadzać się perfekcyjnie z nową klasą na boundary tasks. Monotonicznie
  zgodne (logit jest monotoniczny wobec cke_percent), więc sort działa.

## Next concrete step

Dokończyć 3 call-site'y (next-task-button, solve-task-shell, task-browser),
verify `npx tsc --noEmit && npm run lint && npm run build`, zaproponować
commit i zapytać founder'a o 4-tier pill w desktop.

## Decyzje podjęte w trakcie

- `[HUMAN]` PR-only — PP zostaje na logicie. Odpowiedź „A" 2026-04-24.
- `[HUMAN]` UI-only — żadnych zmian w scraperze ani JSON. Potwierdzone
  2026-04-24: „tzn miales tylko na ui zmienic".
- `[AGENT]` Boundary inclusivity: `<15`, `[15,30)`, `[30,50)`, `[50,70)`,
  `≥70`. Standardowe matematyczne czytanie polskich „od-do" granic.
  Nie potwierdzone eksplicytnie — jeśli founder chciał inaczej, łatwa zmiana.
- `[AGENT]` Sygnatura: `difficultyClass(input: DifficultyInput)` zamiast
  `difficultyClass(rating: number)`. Wymagało updatu 5 call-site'ów, ale
  czysta API — każdy dostaje `task` object.
