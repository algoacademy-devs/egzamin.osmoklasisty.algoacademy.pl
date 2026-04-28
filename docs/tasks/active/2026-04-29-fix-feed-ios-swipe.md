---
id: 2026-04-29-fix-feed-ios-swipe
status: active
priority: P1
created: 2026-04-29
updated: 2026-04-29 18:31
blocks: []
blocked-by: []
owner: —
---

# /cwicz/feed na iOS — page-scroll + laggy swipe

## Cel
Brak widocznego page-scrolla pod kartą feed na iOS Safari/Chrome/PWA;
swipe-up/down advance kartę w jednym geście palca (~30 px finger flick).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Mobile-first produkt. Market window kwiecień/maj 2026 — panic-studying
matury. Feed świeżo na prod (`feat/cwicz-feed-tiktok-style`). Visible
page-scroll + lag = pierwszy kontakt z apką wygląda na zepsuty.
Trust-killer dla iOS users — główna grupa studentów. Naprawiamy zanim
feed pójdzie do szerszej dystrybucji.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-29 18:31 — [AGENT] Root-cause diagnostykowany przez Explore
  agentów: (A) shell w `layout.tsx:79` wrappuje feed (predicate brał
  tylko `/`), `<main min-h-screen>` = 100vh > visible viewport na iOS
  → body scroll pod fixed-dvh overlay'em. (B) inner `overflow-y-auto`
  w stem ([feed-card.tsx:105](../../matura-app/src/components/feed/feed-card.tsx#L105))
  i rubric ([feed-card-input-self-grade.tsx:151](../../matura-app/src/components/feed/feed-card-input-self-grade.tsx#L151))
  kradnie pan iOS przed framerem. (C) thresholdy 40/90/300 + elastic
  0.3 wycelowane pod desktop wheel/trackpad — iOS finger flick
  (15-40 px @ 200-300 px/s) nie przechodził. Plan w
  `~/.claude/plans/smooth-dreaming-wilkinson.md`.
- 2026-04-29 18:31 — [AGENT] Edycje wykonane: (1) layout.tsx:79
  predicate rozszerzony o `!startsWith("/cwicz/feed")`, komentarz
  zaktualizowany; (2) feed-shell.tsx:53-55 thresholdy 40→20, 90→60,
  300→200; (3) feed-shell.tsx:373 dragElastic 0.3→0.1; (4) feed-card.tsx
  i feed-card-input-self-grade.tsx — `overscroll-contain touch-pan-y`
  dodane do scrollerów. Czeka na: tsc/lint/build, commit, PR.

## Edge cases / gotchas odkryte podczas pracy
- iOS Safari liczy `100vh` przy zwiniętym toolbarze (largest viewport).
  `<main min-h-screen>` w shellu rośnie ponad widzialny viewport →
  body scroll pod fixed-dvh overlay'em. Fix to wykluczenie shellu na
  feed, NIE zamiana `min-h-screen` → `min-h-dvh` w shellu (out of
  scope dla tego PR-a — dotyka WSZYSTKICH stron, wymaga regression
  testu na 8 route'ach).
- `overscroll-behavior: contain` musi być na inner scrollerze. Outer
  overlay ma już `overscroll-behavior: none`
  ([globals.css `body.feed-active`](../../matura-app/src/app/globals.css)
  rule dodana wcześniej dla pull-to-refresh).
- `dragElastic` 0 też by działał, ale 0.1 zachowuje subtelne trzymanie
  się ekranu gdy commit-threshold nie został przekroczony (drag wraca
  do zera bez visual snap).
- Predicate `startsWith("/cwicz/feed")` łapie też hipotetyczne
  `/cwicz/feed-archive` — risk przyjęty (route nie istnieje, refactor
  do whitelisty sub-route'ów jeśli ktoś doda).

## Decyzje podjęte w trakcie (inline)
- `[AGENT]` 2026-04-29 — Wybrana option (a): `overscroll-contain` +
  `touch-pan-y` dla inner scrollerów. Alternatywa (b) `overflow-hidden`
  + `max-h-[40dvh]` byłaby bardziej TikTok-like, ale ucina tall-stem
  zadań PR — niedopuszczalne dla maturzystów. Alternatywa (c)
  viewport-conditional hybrid — over-engineered.
- `[AGENT]` 2026-04-29 — Wykluczamy `/cwicz/feed` z shellu na poziomie
  `layout.tsx` predicate. Alternatywa — globalna zmiana `min-h-screen`
  → `min-h-dvh` w shellu — dotyka wszystkich stron, wymaga regression
  testu i osobnego PR-a.
- `[AGENT]` 2026-04-29 — Single commit zamiast czterech micro-commitów.
  Cztery zmiany są mutually-dependent (niższe thresholdy bez wykluczenia
  shellu nie kasują page-scrolla; overscroll-contain bez niższych
  thresholdów nadal feel laggy). Bisect value zerowy, review noise
  niższy.

## Acceptance criteria
- [ ] iOS Safari: brak widocznego page-scrolla pod kartą feed
- [ ] iOS Safari: krótki flick (~30 px) advance'uje kartę
- [ ] iOS Safari: micro-drag (≤15 px) NIE advance'uje (anti-graze)
- [ ] iOS Safari: pan w środku tall-stem scrolluje stem; przy końcu
      scrolla kolejny pan-up advance kartę (jeden gest, nie dwa)
- [ ] iOS Chrome + iOS standalone PWA: powyższe pass
- [ ] Desktop wheel + ↑/↓ klawiatura: regresja zerowa
- [ ] `/`, `/zadania`, `/trening`, `/solve/[id]`, `/rozwiazania`,
      `/postepy`: shell renderuje się identycznie (Sidebar desktop,
      MobileTopBar + BottomTabBar mobile)
- [ ] `npx tsc --noEmit` + `npm run lint` + `npm run build` zielone

## Next concrete step (if I walked away right now)
Branch `fix/feed-ios-swipe-scroll` aktywny, src-edycje wykonane.
Następny krok: `cd matura-app && npx tsc --noEmit && npm run lint &&
npm run build`. Jeśli zielono — `git add` na 6 plikach (4 src + 2 docs),
single commit z message z planu, `git push -u origin
fix/feed-ios-swipe-scroll`, `gh pr create --base main` z body z planu.
Manual iOS smoke test po deploy / lokalnie na iPhone (Safari / Chrome
/ PWA — checklist 1-10 w planie).

## Open questions / needs user input
- (none — option (a), thresholdy i elastic ustawione, plan zatwierdzony)

## Research / sources actually used
- Explore agent A — confirmation, że żadne inne `/cwicz/*` routes
  nie istnieją poza `feed` i `feed/viewport-test`; middleware bez
  path-specific logic; brak Playwright/Vitest pokrywających feed swipe.
- Explore agent B — drag mechanics audit: trzy scrollery (stem +
  rubric + grader cap), jeden punkt drag (framer-motion `motion.div`
  z `touch-none`), jedyny iOS-specific kod to `h-[100dvh]` na overlay.
- ADR 0005 — handoff-first docs enforcement
- [globals.css](../../matura-app/src/app/globals.css) `body.feed-active`
  overscroll rule (już obecny, działa ortogonalnie)
- Plan: `~/.claude/plans/smooth-dreaming-wilkinson.md`
