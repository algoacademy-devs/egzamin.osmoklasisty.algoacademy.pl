---
id: 2026-04-28-cwicz-endless-trening
status: active
priority: P1
created: 2026-04-28
updated: 2026-04-28 14:00
blocks: []
blocked-by: []
owner: Maja
---

# Endless trening at `/trening` — replace `?view=trening` with full solve UX

## Cel

Klikając „Ćwicz" w sidebar / mobile nav (lub na landingu) student trafia na
`/trening`, gdzie algorytm Elo dobiera zadanie i przekierowuje go do
`/trening/[id]` — strony 1:1 jak `/solve/[id]`, tyle że każda nawigacja
„Następne zadanie" wraca do trasy `/trening/...`. Zero powrotów do listy
zadań w trakcie sesji treningowej.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

`?view=trening` na `/zadania` był kompromisem MVP: pokazywał jedno zadanie
i wysyłał na `/solve/[id]`. Po rozwiązaniu user lądował z powrotem na
liście zadań — friction, breaks the flow, no „następne pod słabe miejsce".
W tygodniach pikowych (kwiecień–maj 2026) student panicznie przygotowujący
się chce „klikać i rozwiązywać", nie nawigować. Endless mode to retention-
killer feature dokładnie pod ten profil użytkownika.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 13:30 — szkic implementacji + 10 pytań do produktu, locked decyzje:
  - route `/trening/[id]`
  - przycisk „Następne zadanie" (manual click), nie auto-advance
  - sidebar zostaje jak na `/solve`
  - Pomiń obok CTA (sessionStorage skip set)
  - landing CTA → `/trening?onboarding=1` (zamiast `/zadania?view=trening&...`)
  - czysty adaptive — bez filtrów, bez wyboru poziomu
  - end state = retry najgorszego zadania (już w `selectNextTask` fallback)
  - retry = to samo zadanie (jak `/solve`)
  - auth/quota = identyczne jak `/solve`
  - confetti zostaje
- 2026-04-28 13:50 — kod:
  - `src/components/solve/solve-task-shell-trening.tsx`: rename eksportu na
    `SolveTaskShellTrening`, `buildSolveHref` → `/trening/${id}`, dodany
    skip set helpers + `handleSkipCurrentTask` callback + przycisk „Pomiń"
    w nav row (intro phase only).
  - `src/app/trening/page.tsx` (NEW): server page renderujący
    `TreningRedirect` + `OnboardingOverlay`.
  - `src/app/trening/[id]/page.tsx` (NEW): mirror `solve/[id]/page.tsx`,
    używa `SolveTaskShellTrening` + montuje `OnboardingOverlay`.
  - `src/components/trening/trening-redirect.tsx` (NEW): client component,
    `useEffect` → `selectNextTask` → `router.replace`.
  - `src/app/zadania/page.tsx`: usunięty branch `?view=trening` +
    `TreningView` helper.
  - `src/app/page.tsx`: landing CTA → `/trening?onboarding=1`.
  - `src/components/shell/nav-items.ts`: „Ćwicz" → `/trening`.
  - `src/components/task-browser/trening-single-task.tsx`: USUNIĘTE
    (orphaned po wyrzuceniu `?view=trening`).

## Edge cases / gotchas odkryte podczas pracy

- **Strict Mode double effect** w `TreningRedirect` — `useRef(redirectedRef)`
  blokuje drugi `router.replace` żeby nie ustawić dwóch wpisów w history.
- **Skip set w sessionStorage**: klucz `matura:trening-skip`, JSON array.
  Czyszczony przy zamknięciu karty (intuicyjne), nie kolizyjny z
  `localStorage.matura:grading-attempts:v1`. Best-effort — błędy quoty/parsing
  nie blokują flow.
- **`hrefToZadaniaList`** w trening shell: back link wysyła z powrotem do
  `/zadania` (nie `/trening`) — celowe, bo to formalne wyjście z sesji
  treningowej.
- **`?onboarding=1`** propagowany przez `searchParams.toString()` w
  `TreningRedirect`, więc landing CTA → `/trening?onboarding=1` →
  `/trening/[id]?onboarding=1` → `OnboardingOverlay` otwiera się na pierwszej
  stronie zadania.
- **Static params**: `/trening/[id]` ma `dynamicParams = false` i
  `generateStaticParams` dla wszystkich 541 task IDs — **podwaja koszt
  build** (1086 → 1627 stron). Sprawdzić build time, ewentualnie ograniczyć.

## Decyzje podjęte w trakcie (inline)

- **`[HUMAN]`** wybór: usuń `?view=trening` zamiast koegzystować — eliminuje
  rozdwojenie UX i utrzymywanie dwóch ścieżek.
- **`[HUMAN]`** retry button = to samo zadanie (kontrola usera nad „chcę
  jeszcze raz to zadanie" vs „chcę inne").
- **`[AGENT]`** Pomiń tylko na intro phase — w result/grading/self-grade
  user już zainwestował, „Następne zadanie" jest naturalniejsze.
- **`[AGENT]`** sessionStorage (nie localStorage) dla skip set — sesja
  treningowa kończy się przy zamknięciu karty.

## Acceptance criteria

- [ ] `/trening` → przekierowuje na `/trening/[algo-id]` w <500ms
- [ ] `/trening/[id]` UI = `/solve/[id]` (sidebar, retry, dispute, confetti)
- [ ] „Następne zadanie" / „Podobny temat" → `/trening/[next-id]` (nie `/solve/`)
- [ ] „Pomiń" w intro phase → następne zadanie z exclude bieżącego
- [ ] Pomiń persists w sessionStorage między pageloads w jednej karcie
- [ ] Landing page „Zobacz jak to działa" → `/trening?onboarding=1` z onboardingiem
- [ ] Sidebar / mobile tab „Ćwicz" → `/trening`
- [ ] `/zadania` pokazuje tylko Bazę (brak `?view=trening`)
- [ ] `/solve/[id]` nadal działa bez zmian (regresja zero)
- [ ] `npx tsc --noEmit && npm run lint && npm run build` zielone

## Next concrete step (if I walked away right now)

Uruchomić `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`,
sprawdzić błędy. Najbardziej prawdopodobne miejsca: niespójne sygnatury w
`SolveTaskShellTrening` (rename eksportu nie zaktualizował konsumentów),
brakujące propsy `onboarding-overlay` jeśli signaturze się zmieniła. Jeśli
build OK — odpalić `npm run dev`, ręcznie przejść flow:
landing → /trening → /trening/[id] → następne zadanie → Pomiń.

## Open questions / needs user input

- (none — wszystkie decyzje rozstrzygnięte przez `AskUserQuestion` 2026-04-28)

## Research / sources actually used

- `src/lib/task-selection.ts` — algorytm Elo (już shippowany przez
  Phase 3-lite, używamy 1:1)
- `src/components/task-browser/trening-single-task.tsx` — referencyjny skip
  set (in-memory `Set<string>`) — promotuję do sessionStorage żeby przeżył
  page navigation
- 10 pytań produktowych w sesji 2026-04-28 (zob. tool transcript)
