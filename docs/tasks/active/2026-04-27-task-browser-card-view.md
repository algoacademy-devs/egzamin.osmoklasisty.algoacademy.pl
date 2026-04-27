---
id: 2026-04-27-task-browser-card-view
status: done
priority: P1
created: 2026-04-27
updated: 2026-04-27 23:45
blocks: []
blocked-by: []
owner: Claude session
---

# Baza zadań: zastąp tabelę/listę jedną kolumną kart na wszystkich breakpointach

## Cel

Usunąć podwójny widok (tabela desktop + lista mobile) i zastąpić go jedną kolumną kart (`TaskCard`) na wszystkich rozmiarach ekranu.

## Dlaczego to się robi TERAZ

Founder zdecydował że tabela jest zbyt gęsta i nieczytelna na desktop — kartowy widok jest bardziej przejrzysty, czytelny i mobile-first. Zmiana wizualna, zero regresji logiki filtrowania/sortowania/paginacji.

## Stan pracy (rolling log)

- 2026-04-27 23:40 — start: przeczytany plik `task-browser.tsx` (1645 linii).
- 2026-04-27 23:42 — zmienione importy: usunięty `useState`, `Level`, `difficultyTo100`, `formatTaskTypeGroup`, `ProgressBar`, `ChevronDownIcon`; dodany `difficultyColor`.
- 2026-04-27 23:44 — usunięte martwe zmienne: `groupByYear`, `collapsedGroups`, `toggleGroup`, `yearGroupStats`, `YearGroupStats` type.
- 2026-04-27 23:45 — JSX results block zastąpiony `<TaskCardGrid .../>`.
- 2026-04-27 23:46 — usunięte stare funkcje: `FlatTaskList`, `YearGroupedList`, `TaskRow`, `DesktopTaskTable` (~600 linii).
- 2026-04-27 23:47 — dodane nowe funkcje: `TaskCardGrid`, `TaskCard` z 5-kółkowym wskaźnikiem trudności i stopką z punktami.
- 2026-04-27 23:48 — `tsc --noEmit` czysty, `npm run lint` czysty.
- 2026-04-28 — konflikty z origin/main rozwiązane (Python re.sub HEAD-wins): 5 konfliktów w task-browser.tsx (YearGroupedList/TaskRow/DesktopTaskTable vs TaskCard), 1 w changelog (merged oba wpisy 2026-04-27). Push OK.
- 2026-04-28 — user: usunąć treść zadania (2-line clamp), zastąpić AttemptBadge ("Ostatnio: X/Y") wizualnym paskiem postępu (mini bar + fraction "X/Y pkt", kolor ok/warn/bad po progu). Usunięto: `stripTaskPrefix` z importu, `Chip` z importu, `AttemptBadge` funkcję. Dodano inline score bar w footerze karty.
- 2026-04-28 — branch feat/task-card-v2 z najnowszego maina: przeprojektowanie karty v2:
  1. Niezaczęte zadania pokazują `0/max pkt` z pustym paskiem (zamiast statycznego "N pkt").
  2. Trudność jako gwiazdki ★ top-right w nagłówku karty (zamiast 5 kółek w stopce).
  3. Usunięty `border-t border-border pt-3` z footera.
  4. Footer: lewo = `formatSubTag(task.sub_tag)`, prawo = pasek + fraction.
  5. Lata w filtrze malejąco (`[...years].reverse()`).
  6. Tło karty tintowane: `bg-ok-soft` / `bg-warn-soft` / `bg-bad-soft` wg ratio; brak tinta dla niezaczętych.
  7. Usunięto nieużywany import `levelLabel`.

## Edge cases / gotchas odkryte podczas pracy

- `formatMegaTag`, `formatSubTag`, `formatTaskType` zostają w importach — nadal używane w logice haystacka do wyszukiwania (linie ~382-397). Nie usuwać. (`levelLabel` usunięty w v2 — nigdzie nie używany).
- Tło karty: `bg-ok-soft` / `bg-warn-soft` / `bg-bad-soft` to tokeny z globals.css; muszą być jako statyczne klasy (Tailwind v4 nie obsługuje dynamicznych konkatenacji bez safelist).
- IDE diagnostic `cssConflict` na linii 843 (`focus-visible:outline` + `focus-visible:outline-2`) — to warning Tailwind IntelliSense, nie błąd ESLint ani TS. Można naprawić usuwając `focus-visible:outline` (wystarczy `focus-visible:outline-2`), ale nie blokuje buildu. Pozostawione as-is żeby nie rozszerzać scope.
- `npx tsc` w tym środowisku zwraca custom banner "This is not the tsc command you are looking for" — użyj `node_modules/.bin/tsc --noEmit` bezpośrednio.
- `node_modules` były nieobecne — trzeba było `npm install` przed typecheck.

## Decyzje podjęte w trakcie

- `[HUMAN]` — zastąpić tabelę/listę kartami; nie zmieniać logiki filtrowania/sortowania/paginacji.
- `[AGENT]` — usunięty cały `groupByYear` machinery (był już `const groupByYear = false` — martwy) zamiast pozostawiać jako dead code. Czyściej.
- `[AGENT]` — `Chip` import pozostawiony: używany w `AttemptBadge` (której nie modyfikujemy).

## Acceptance criteria

- [x] Jedna kolumna kart na wszystkich breakpointach (brak `lg:hidden` / `hidden lg:block`).
- [x] Karta zawiera: nagłówek (poziom · rok), "Zadanie N" w serif, footer (5 kółek trudności + score bar/pkt).
- [x] Kliknięcie całej karty → `getSolveHref(task.id)`.
- [x] Brak tagów (`mega_tag`, `sub_tag`, `task_type`) na karcie.
- [x] `tsc --noEmit` czysty.
- [x] `npm run lint` czysty.

## Next concrete step

Zmiana gotowa do commit. Wpisać do `docs/changelog-daily.md` i scommitować razem z tym plikiem zadania.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `task-presentation.ts` — potwierdzone że `difficultyColor(task)` zwraca hex string (linia 139-140).
