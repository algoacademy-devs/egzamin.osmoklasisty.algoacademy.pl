---
id: 2026-04-29-feed-scroll-snap
status: active
priority: P1
created: 2026-04-29
updated: 2026-04-29 19:06
blocks: []
blocked-by: []
owner: —
---

# /cwicz/feed — native CSS scroll-snap zamiast framer-motion drag

## Cel
TikTok-grade swipe na iOS Safari/Chrome/PWA bez gesture-conflict.
Wertykalny native scroll-snap z snap-mandatory na pełnoekranowych
kartach (h-dvh każda), IntersectionObserver detect aktywnej karty.
Inner stem + rubric scrollery działają natywnie bez konfliktu z parent
gesture handlerem (bo parent nie ma JS gesture handlera — jest CSS
scroll container).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
PR #111 (już zmergowany do main jako 60b0c26) dał quick fix —
obniżenie thresholdów + `touch-pan-y` + shell exclusion. Po deploy
[HUMAN] zgłosił że na iOS **nadal źle**: swipe-up wewnątrz inner div
nie działa wcale.

Root cause: `touch-action: pan-y` na inner div mówi Safari "ja, browser,
obsługuję pionowe gesty natywnie jako scroll". Browser claimuje pointer
events. Inner przy scroll-top nie ma room → `overscroll-contain`
blokuje chaining → browser nadal trzyma pointer → framer-motion drag
nigdy nie dostaje touchmove. Swipe = zero ruchu.

Quick fix `touch-none` na inner zabiłby wewnętrzny scroll dla tall-stem.
Więc realny fix: native scroll-snap. Eliminuje konflikt browser-vs-JS
permanentnie. TikTok/Reels/Instagram używają tego samego patternu. iOS
GPU-driven momentum, native feel.

Market window kwiecień/maj 2026 — pierwszy kontakt z apką musi działać.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-29 19:06 — [AGENT] Branch `feat/feed-scroll-snap` z main
  (60b0c26). Stworzony nowy hook
  [`matura-app/src/lib/feed/use-feed-list.ts`](../../matura-app/src/lib/feed/use-feed-list.ts)
  — list-shaped successor `useFeedQueue`. Items array z 2-historycznymi
  + current + 3 lookahead = 5 kart początkowo. Reuse:
  `selectNextForFeed`, `pushHistory`, `recordSkip`, `getBlockedSkipIds`,
  `computeEloRatings`. SSR-safe (start z 1 itemem, post-mount effect
  dosyca history+lookahead).
- 2026-04-29 19:06 — [AGENT] Rewrite
  [`feed-shell.tsx`](../../matura-app/src/components/feed/feed-shell.tsx).
  Drop: framer-motion (motion, AnimatePresence, useMotionValue,
  useTransform, PanInfo, dragY, dragOpacity, dragElastic, exit state,
  exitY, handleDragEnd, handleWheel, SWIPE_*, DISMISS_*). Added: scroll
  container `h-dvh snap-y snap-mandatory overflow-y-scroll`,
  IntersectionObserver z threshold 0.6, scrollIntoView dla
  programmatic advance/back/auto-advance. Per-card props (onSolved,
  onAdvance, onPhaseChange) tylko dla active card (idx===currentIndex).
- 2026-04-29 19:06 — [AGENT] Edit
  [`feed-card.tsx`](../../matura-app/src/components/feed/feed-card.tsx):
  dodany prop `onClose: () => void` (required); X close button w header
  obok `{cke}% maturzystów` chipa; restored inner stem `overflow-y-auto`
  (drop `touch-pan-y` + `overscroll-contain` — niepotrzebne bo parent
  to scroll-snap container, nie drag).
- 2026-04-29 19:06 — [AGENT] Edit
  [`feed-card-input-self-grade.tsx`](../../matura-app/src/components/feed/feed-card-input-self-grade.tsx)
  rubric scroller — restore plain `overflow-y-auto`.
- 2026-04-29 19:06 — [AGENT] Delete
  `matura-app/src/lib/feed/use-feed-queue.ts` (dead code, zero call sites
  poza feed-shell który teraz używa useFeedList).
- 2026-04-29 19:14 — [AGENT] Verification: `npx tsc --noEmit` clean,
  `npm run lint` 0 errors / 17 pre-existing warnings, `npm run build`
  clean (1643 stron). Lint gotcha: `react-hooks/set-state-in-effect`
  rule fired na `setUnseenBg(false)` w currentTask-effect; dodany
  eslint-disable comment z explanation, drugi setState (`setHasResultForCurrent`)
  rule nie flagged (idempotent po pierwszym disable albo conditional
  reachability — eslint nie pewny). PR #114 otwarty.
- 2026-04-29 19:18 — [AGENT] Konflikt z mainem (PR #112 + #113 land na
  fb29a34). Konflikt w `handleShare` — main przestawił share URL na
  `/cwicz/feed?t=<id>` i title na "Projekt Matura: zadanie X". Łączone:
  zachowane main's URL/title + moja zmienna `currentTask` (vs poprzedni
  `queue.currentTask`). feed-rail-actions.tsx z #113 auto-merged.
- 2026-04-28 — [HUMAN] Rail (Save / Pomiń / Udostępnij + Szczegóły)
  powinien jechać razem z kartą podczas scroll-snap swipe; pozycja
  końcowa (right-3 bottom-16) bez zmian. Rail przeniesiony z poziomu
  `data-feed-overlay` (fixed inset-0) do wewnątrz każdego snap-card
  diva (`relative h-dvh w-full snap-start snap-always`). Renderowany
  tylko dla active card + intro/result phase. Snap-card ma h-dvh =
  viewport height → `absolute right-3 bottom-16` daje identyczną
  finalną pozycję. Podczas scrolla rail przesuwa się z parent snap
  divem (native CSS, zero JS). tsc/lint/build green.
- 2026-04-28 — [HUMAN] Bottom hint pill ("↑ wstecz · ↓ następne" /
  unseenBg dot) też powinna jechać z kartą, nie zostawać przy
  viewport. Pill też przeniesiony do snap-card diva (gated by
  `isActive`). Pozycja `absolute inset-x-0 bottom-3` bez zmian
  wizualnie bo snap card ma h-dvh w-full. tsc/build green.
- 2026-04-28 — [HUMAN] "One się nie scrollują tylko tak trochę
  pojawiają i znikają". Gating rail+pill po `isActive` powodowało
  flicker: IntersectionObserver przy 0.6 crossover unmount'ował rail
  ze starej karty i mountował na nowej zamiast smooth co-scroll. Fix:
  render rail i pill na KAŻDEJ karcie (nie gated by isActive), więc
  fizycznie scrollują z parent snap-card. Active-card-only effects:
  rail ukryty gdy phase capture/grading-bg/self-grade; feedback
  trigger ref attached tylko dla active card (popover click-outside
  resolve do jednego buttona). Non-active cards = rail visible
  unconditionally bo nie mają open grader'a. tsc/build green.

## Edge cases / gotchas odkryte podczas pracy
- **Per-card prop gating** — Tylko active card dostaje
  `onSolved/onAdvance/onPhaseChange`; inne karty dostają `undefined`.
  Inaczej np. FeedCardGrader phase machine fired'by się 5×, ostatni
  setState wins, ale dane stale dla user perception. Gating po
  `idx === list.currentIndex` w map.
- **Initial scroll** — `?t=existingId` po hydration może dać
  `currentIndex !== 0` (history prefill prepend'uje). Trzeba
  `scrollIntoView({behavior:'instant'})` w mount-effect (raz, guarded
  ref-em). RAF bo IntersectionObserver mount + scroll musi się stać po
  pierwszym layoutcie.
- **Per-card useEffect reset state** — `useEffect([currentTask])`
  resetuje `hasResultForCurrent`, `unseenBg`, autoAdvance timer. Bez
  tego stara wartość persistuje przez snap.
- **`extend()` trigger** — IntersectionObserver fires gdy ratio>=0.6.
  Przy scroll do końca, currentIndex skacze do last; useEffect
  detektuje `currentIndex >= length-2` i wola `extend()`. Może być
  delay 1 frame'a; user nie zauważy bo cards 2-3 lookahead w buforze.
- **Drop dismiss-gesture (swipe-down → router.push("/"))** — był
  [HUMAN] z mainа (DISMISS_VELOCITY=900, DISMISS_DISTANCE_PX=180).
  Zatwierdzono drop w AskUserQuestion 2026-04-29; zastąpiony explicit
  X close button w header karty.
- **`framer-motion` nadal w dep** — `feed-bg-toast.tsx` import (ale
  komponent nie jest renderowany; dead w aktualnym shellu). Cleanup PR
  follows: usunięcie feed-bg-toast.tsx + npm uninstall framer-motion.
  Out of scope tutaj.
- **iOS scroll-snap gotcha**: `scrollIntoView({behavior:'smooth'})`
  bywa ignorowane przez iOS Safari na cross-snap-line scroll. Jeśli
  wykryjemy w smoke że nie działa, fallback `instant` (akceptowalne —
  native momentum and tak daje smooth feel).

## Decyzje podjęte w trakcie (inline)
- `[HUMAN]` 2026-04-29 (AskUserQuestion) — Dismiss-gesture **dropped**.
  Zastąpiony explicit X close button. Powód: discoverable + accessible.
- `[HUMAN]` 2026-04-29 (AskUserQuestion) — Initial list size = **5 kart**
  (history-2 + current + lookahead-3). Tani mount, lookahead extend
  reactive.
- `[HUMAN]` 2026-04-29 (AskUserQuestion) — Branch z najnowszego maina
  (60b0c26, post-#111). Nie stack na #111.
- `[AGENT]` 2026-04-29 — `useFeedList` jako nowy hook, NIE refactor
  `useFeedQueue`. Powód: nowa shape (indexed items array vs single
  current), zachowuje `selectNextForFeed`/storage helpers 1:1, czysty
  diff w PR.
- `[AGENT]` 2026-04-29 — Skip semantics zmienione: zamiast
  advance-then-replace-current, **replace items[currentIndex+1]** z
  fresh selection. Dla snap-list bardziej spójne UX (skip = "podmień
  następną", nie "wyrzuć obecną").
- `[AGENT]` 2026-04-29 — Delete `use-feed-queue.ts` zamiast keep.
  Powód: zero call sites, dead code = noise. Plik łatwo wskrzesić z git
  history.

## Acceptance criteria
- [ ] iOS Safari: scroll-snap action 1:1 follow palca; krótki flick
      advance kartę jednym gestem
- [ ] iOS Safari: tall-stem scroll do końca → kolejny pan-up advance
      kartę w jednym geście (native browser handles inner→outer)
- [ ] iOS Safari: rubric scroll w self-grade → pan-up przy edge
      advance kartę
- [ ] iOS Safari: tap X w header → router.push("/")
- [ ] iOS Safari: refresh z `?t=existingId` → feed otwiera się na tej
      karcie (po history prefill jeśli applicable)
- [ ] iOS Chrome + iOS standalone PWA: powyższe pass
- [ ] Desktop wheel scroll: snap-by-card (native scroll-snap z wheel)
- [ ] Desktop ↑/↓ klawiatura: advance/back via scrollIntoView
- [ ] Desktop Esc → `/`
- [ ] `/`, `/zadania`, `/trening`, `/solve/[id]`, `/rozwiazania`,
      `/postepy`, `/profil`, `/stats`: shell renderuje się identycznie
      jak przed PR (Sidebar desktop, MobileTopBar + BottomTabBar mobile)
- [ ] `npx tsc --noEmit` + `npm run lint` + `npm run build` zielone
- [ ] Auto-advance po max-points result (closed ABCD/3-digit) działa
      (4s timeout → scrollIntoView)
- [ ] Skip cooldown 15s widoczny w right-rail; po 15s skip działa,
      replace items[currentIndex+1]
- [ ] BG grading off-screen → unseen dot na hint pillu; navigacja na
      tę kartę kasuje dot

## Next concrete step (if I walked away right now)
Kod kompletny. Następny krok: `cd matura-app && npx tsc --noEmit &&
npm run lint && npm run build`. Jeśli zielono — `git add` na 6 plikach
(2 src new/modified + 2 src reverted + 1 src delete + 2 docs), single
commit `feat(feed): replace framer drag with native scroll-snap`,
`git push -u origin feat/feed-scroll-snap`, `gh pr create --base main`.
Manual iOS smoke checklist 1-11 z planu po deploy/lokalnym buildzie.

## Open questions / needs user input
- (none — wszystkie 3 pytania resolved przez AskUserQuestion przed
  implementacją)

## Research / sources actually used
- Plan: `~/.claude/plans/feed-scroll-snap.md`
- Explore agent #1 — `useFeedQueue` API, feed-storage schema,
  selectNextForFeed signature, FeedCardGrader phase machine
- Explore agent #2 — confirmed `framer-motion` only feed-only,
  `FeedCard` only used in feed-shell, viewport-test standalone, layout
  exclusion z #111 zachowany
- TikTok/Reels mobile-feed pattern reference (CSS scroll-snap pattern)
- ADR 0005 — handoff-first docs enforcement
- PR #111 (zmergowany jako 60b0c26) — przyczyna istnienia tego PR-a;
  touch-pan-y workaround zablokował gesture routing zamiast naprawić
