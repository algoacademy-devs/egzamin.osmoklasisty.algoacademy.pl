---
id: 2026-04-29-feed-as-default-task-view
status: active
priority: P1
created: 2026-04-29
updated: 2026-04-29 22:30
blocks: []
blocked-by: []
owner: —
---

# Feed (TikTok-style) jako standardowy widok zadania — zastępuje /trening/[id] i /solve/[id]

## Cel

Jeden ekran rozwiązywania zadań — pionowy snap-feed (`FeedShell`) — w dwóch trybach źródła
zadań: **endless** (Elo, nieskończony) na `/trening` i `/trening/[id]`, oraz **list** (skończona,
przefiltrowana lista z Bazy zadań) na `/zadania/[id]`. Dawne solo-views `/solve/[id]` i stary
`SolveTaskShellTrening` znikają. Wybór poziomu (PP / PR / all) z `loadTargetLevel()` jest
respektowany w endless mode.

## Dlaczego to się robi TERAZ

`/cwicz/feed` (TikTok prototyp) jest gotowy i lepszy UX niż dawne solo-views — szybsze
przejścia, mniej kliknięć, bezstresowe wracanie do bazy. Zostawienie 3 osobnych ścieżek
rozwiązywania (`/trening/[id]`, `/solve/[id]`, `/cwicz/feed`) to dług utrzymaniowy +
inkonsystentny UX między bazą a treningiem. Konsolidacja przed market window (maj 2026).

## Stan pracy (rolling log)

- 2026-04-29 22:30 — Plan zaakceptowany. [HUMAN] potwierdził: jeden PR, brak E2E,
  end-of-list ładna karta, position chip "X z Y" w trybie list, target_level respektowany.
  Branch `feat/feed-as-default-task-view` utworzony z main (25db787).
- 2026-04-29 22:45 — `src/lib/feed/use-feed-list.ts` przepisany. Stary `useFeedList`
  → `useFeedListEndless` z target_level subscribe (`useSyncExternalStore` na
  `matura:target-level` storage event). Pool przekazywany do `selectNextForFeed`
  jest pre-filtered po `applyTargetLevel`. Effect prune-after-cursor czyści
  lookahead gdy user zmieni level w trakcie. Skip cooldown / `recordSkip` /
  `getBlockedSkipIds` wycięte z hooka (martwy kod od PR #117 usunięcia rail
  skip buttona). Dodany `useFeedListFinite(items, initialIndex)` — items fixed,
  extend = no-op. Wspólny shape `FeedListState`.
- 2026-04-29 22:50 — Nowy `src/components/feed/feed-end-card.tsx` — sentinel
  card (n+1) dla list-mode, copy potwierdzony przez [HUMAN].
- 2026-04-29 23:10 — `/trening/[id]` przepisany na FeedShell endless +
  initialTaskId. `/solve/[id]` przepisany na 308 permanent redirect do
  `/zadania/[id]?<query>` (zachowuje filtry + from + attempt — attempt na
  razie niezhydrowany w grader, follow-up). `/cwicz/feed` → 308 do
  `/trening?<query>`. `task-browser.tsx:429-440` `getSolveHref` celuje
  teraz w `/zadania/<id>` zamiast `/solve/<id>`.
- 2026-04-29 22:58 — `feed-shell.tsx` przepisany pod discriminated `source`
  union. Hooks zawsze obie wersje (regułka React) + wybór `list = endless |
  finite`. URL sync rozszerzony: list-mode podmienia pathname na
  `${basePath}/${taskId}` zamiast `?t=`. End-card renderowany jako (n+1)-szy
  snap container przy `source.mode === "list"`. Position chip propagated
  via `position={index, total}` propa do `FeedCard`.

## Next concrete step

`/trening/[id]` przepisany na FeedShell endless. Następnie `/solve/[id]` i
`/cwicz/feed` → 308 redirect; potem update task-browser linków + AppShell
hide listy + feedback-widget hide listy. Na koniec usunięcie martwych
plików (`solve-task-shell*`, `trening-redirect.tsx`,
`app/cwicz/feed/{page,layout}.tsx + viewport-test`), tsc/lint/build, PR.

Wykonano (od poprzedniego next-step):
- `/zadania/[id]/page.tsx` + `zadania-feed-client.tsx` ✓ — server zwraca
  feed + browser corpus, klient liczy `buildFilteredOrderedList` na żywo
  z URL-a + LS attempts. Fallback "list of one" gdy taskId nie pasuje
  do filtra (deep-link share).
- `/trening/page.tsx` przepisany — bez TreningRedirect, FeedShell endless
  bezpośrednio (Elo wybiera pierwszą kartę w hooku). ✓

## Old next concrete step (kept for diff)

`/zadania/[id]/page.tsx` (server) + `/zadania/[id]/zadania-feed-client.tsx`
(client wrapper z `buildFilteredOrderedList` z URL-a + `loadAttempts` dla
worst_score sortu). Server: `getTaskById`, `getTaskListItems`, `getUser`,
`isUserPremium`/`checkFreeQuota`. Client: liczy `orderedList`, znajduje
`initialIndex = orderedList.findIndex(id)` (fallback 0 jeśli task nie pasuje
do filtra), mountuje `<FeedShell source={mode:"list", items, initialIndex,
bazaHref:"/zadania?<query>", basePath:"/zadania"}>`.

Wykonano (od 22:30):
- Hook split + target_level subscribe ✓
- FeedEndCard ✓
- FeedShell discriminated mode + position prop ✓
- FeedCard position chip "X / Y" w headerze (obok h1 "Matura PR 2025") ✓
- `task-filter.ts` dodany `buildFilteredOrderedList(tasks, attempts,
  searchParams)` — mirror logiki z `task-browser.tsx:238-297`, eksportuje
  filtry `LevelFilter` etc. ✓

## Edge cases / gotchas

- `useFeedList` na main jeszcze ma `skipCurrent` / `canSkip` — ale nikt z nich nie korzysta
  (rail po feed-rail-rounded-bg PR nie ma już skip buttona). Wyciąć martwy kod przy split.
- `FeedRailActions` po main: tylko Postępy / Daj opinię / Udostępnij. Zostawiamy bez zmian.
- `AppShell` ukrywa się na `/cwicz/feed*` i `/`. Trzeba dodać `/trening` i `/zadania/[id]`
  do hide listy (FeedShell renderuje `fixed inset-0 z-50` overlay, więc shell pod spodem
  to dead pixels).
- `feedback-widget.tsx` ukrywa się na `/cwicz/feed*` (ma własny w railu). Rozszerzyć na
  `/trening*` i `/zadania/<id>`.
- Deep-link `/solve/[id]?attempt=<aid>&from=rozwiazania` — w MVP redirectujemy do
  `/zadania/<id>?<query>` ale `?attempt=` ignorujemy w feedzie (FeedCardGrader hydratuje
  result tylko z feed-storage). Akceptowalna regresja na ten PR — follow-up dorobi
  `initialAttemptId` prop.
- Target-level zmiana w trakcie endless feeda → ucinamy lookahead **za kursorem** i
  re-pickujemy. History przed kursorem zostaje (już rozwiązane karty, niezgodne z levelem).

## Decyzje (inline)

- `[HUMAN]` 2026-04-29 — jeden PR, manual test, end-of-list copy: "Przerobiłeś wszystkie
  wybrane zadania, wybierz inne / wróć do bazy".
- `[HUMAN]` 2026-04-29 — position chip "X z Y" widoczny tylko w trybie list, w headerze
  karty.
- `[HUMAN]` 2026-04-29 — target_level z `matura:target-level` LS musi być respektowany
  w endless feedzie (dotąd ignorowane — bug naprawiany przy okazji).
- `[AGENT]` 2026-04-29 — slug `/zadania/[id]` (zostaje obecny `/zadania`), nie nowy
  `/baza-zadan`. User powiedział "nazwa bez znaczenia, niech będzie łatwiej".
- `[AGENT]` 2026-04-29 — `/solve/[id]` → 308 redirect do `/zadania/[id]?<query>`. Stare
  pliki `solve-task-shell.tsx` + `solve-task-shell-trening.tsx` kasujemy w tym samym PR.
- `[AGENT]` 2026-04-29 — `/cwicz/feed` → 308 redirect do `/trening?t=<id>`. Pliki
  `app/cwicz/feed/**` usunąć.

## Acceptance criteria

- [x] `/trening` i `/trening/[id]` renderują FeedShell endless (Elo wybiera kolejne karty).
- [x] `/zadania/[id]` renderuje FeedShell list z lista pochodną od filtrów URL-a Bazy zadań.
- [x] W trybie list w headerze karty widać "X / Y".
- [x] Po ostatniej karcie w trybie list pokazuje się ładna end-card z dwoma CTA.
- [x] Endless feed respektuje `loadTargetLevel()` (PP=tylko PP, PR=tylko PR, all=mix).
- [x] Toggle PP↔PR w sidebarze podczas endless → kolejne karty zmieniają level (effect
  prune-after-cursor + filtered pool w `extend`).
- [x] `/solve/[id]?...` zwraca 308 → `/zadania/[id]?...` z preserved querystring.
- [x] `/cwicz/feed?t=...` zwraca 308 → `/trening?t=...` z preserved querystring.
- [x] Sidebar nav highlightuje "Ćwicz" na `/trening*` i "Baza zadań" na `/zadania*`.
- [x] `npx tsc --noEmit && npm run lint && npm run build` zielone (build 2183 stron).
- [x] Stare pliki skasowane: `solve-task-shell.tsx`, `solve-task-shell-trening.tsx`,
  `trening-redirect.tsx`, `app/cwicz/feed/layout.tsx`, `app/cwicz/feed/viewport-test/`.
- [ ] **Manual test [HUMAN]** — założenia: PR/PP toggle, swipe na koniec list-mode,
  `/zadania/[id]` deep-link z filtrem, `/zadania/[id]` deep-link bez pasującego filtra
  (single-of-one), `/solve/[id]?from=progress` redirect zachowuje from param, mobile
  iOS Safari swipe (regression check).

## Next concrete step

Rozpocząć od refaktoringu `src/lib/feed/use-feed-list.ts` — split na `useFeedListEndless`
(z target_level subscribe) i nowy `useFeedListFinite` w siostrzanym pliku. Zachować obecną
logikę wyboru, dodać tylko `targetLevel` filter na poziomie pool-a przekazywanego do
`selectNextForFeed`.

## Open questions

- (none — wszystkie z planu zaadresowane)

## Research / sources

- `docs/tasks/active/2026-04-28-cwicz-feed-tiktok-style.md` — projekt feeda
- `docs/tasks/active/2026-04-29-feed-scroll-snap.md` — snap-y CSS implementacja
- `docs/adr/0006-sso-via-algoacademy-better-auth.md` — auth model (bez zmian)
- `src/lib/target-level.ts` — `loadTargetLevel()`, default `"PR"`
