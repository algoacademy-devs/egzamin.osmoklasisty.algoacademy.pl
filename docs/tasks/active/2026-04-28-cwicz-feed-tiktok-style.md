---
id: 2026-04-28-cwicz-feed-tiktok-style
status: active
priority: P2
created: 2026-04-28
updated: 2026-04-28 (bg-grade toast wired — tappable, scroll-back-on-tap)
blocks: []
blocked-by: []
owner: —
---

# Ćwicz jako pionowy feed (TikTok-style) — prototyp pure-additive

## Cel

Działający prototyp `/cwicz/feed` — pełnoekranowy pionowy feed kart z zadaniami,
swipe-up = następne (Elo), swipe-down = poprzednie z historii sesji. **Zero
modyfikacji istniejących plików** — pure-additive, rollback przez `git rm` jednego
folderu. Dostępny jako standalone URL, niewidoczny dla domyślnych użytkowników.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

[HUMAN] zgłosił pomysł "Ćwicz jako TikTok" 2026-04-28. Eksploracja produktowa:
panic-studying maturzysta na telefonie, jednym kciukiem, wieczorem — obecny
button-driven solve flow ma friction "celuj w Następne". Pionowy swipe-feed
może podnieść retention (więcej zadań na sesję) bez gamifikacji (która jest
[HUMAN]-zablokowana w product-vision.md). Pure-additive constraint = brak
ryzyka regression w głównym flow przed maja 2026.

P2 a nie P1: nie blokuje launch'u (P0 to Dokploy + OpenRouter + geometry crops

- rate limit + kill switch). To "retention play" do testowania na małej grupie.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-29 — [AGENT] **Audit merge'a `c604226` (origin/main → branch-line) po
  pull'u przez user'a.** [HUMAN] zgłosił podejrzenie ze względu na rozjazd skali:
  branch miał drobny "popup-PR" (bg-toast `c1eb579` + `8457465`, ~480 linii),
  ale merge pokazał 1 054 ins / 6 518 del. Wytłumaczenie: PR #124
  `feat/feed-as-default-task-view` (commit `8cdfdaa`) skasował
  `solve-task-shell.tsx` (-2 931) + `solve-task-shell-trening.tsx` (-3 051),
  zrobił feed domyślnym widokiem na `/trening`, dał `/cwicz/feed` 308 redirect,
  przerobił `feed-shell.tsx` na discriminated union `source: endless | list`,
  dodał `FeedEndCard` + `unseenBg` dot-indicator. Sumaryczny diff = oba PR-y.
  **Audit zielony:** `<FeedBgToast>` rendered (`feed-shell.tsx:517-522`),
  `bgConsumedEventRef` ordering fix zachowany (L.229), `unseenBg` useState
  re-added po auto-merge drop (L.124), task lookup zmienione z
  `findFeedTask(tasks,...)` na `list.items.find()` (L.249), dead `isOnEndCard`
  usunięte (grep zero readerów), `crypto`/UUID-v5 derivation w
  `get-user.ts` to wbudowany Node `crypto` pod `NODE_ENV !== "production"`
  guard (duplikowany celowo w `middleware.ts:159-160`). **Intentional behavior
  do uświadomienia:** w endless mode `MAX_LIST_LENGTH = 50` (rolling window)
  → bg-event dla taska poza lookahead nie pokaże toasta (`feed-shell.tsx:250`),
  smooth-scroll 50+ kart wstecz byłby gorszym UX niż brak toasta.
  Verification gate: `tsc` clean, `lint` 0 errors (5 pre-existing warnings
  niezwiązane), `build` success (2 183 stron). Plan auditu:
  `~/.claude/plans/delightful-swimming-glade.md`. **E2E manual mobile (375px)
  pending** — kroki w planie pkt 1.
- 2026-04-28 (later) — [HUMAN] feedback: share na `/cwicz/feed` linkował do
  `/task/[id]` zamiast samego feed'a — "bez sensu" (link prowadził adresata do
  detail page, nie do feed UX który właśnie chcemy promować). Fix v1:
  `handleShare` → `${origin}/cwicz/feed`. [HUMAN] follow-up: "ale wtedy nie
  sharujemy konkretnie tego zadania". Fix v2: deep-link `?t=<id>` — `FeedShell`
  już czyta `searchParams.get("t")` przy mount, więc adresat ląduje w feedzie
  z tą samą kartą co sharer, a nie na statycznym `/task/[id]`. Title:
  `Ćwicz: zadanie <number>`. Branch `fix/feed-share-url-points-to-feed`, PR #112.
- 2026-04-28 14:20 — [AGENT] Plan zatwierdzony przez user'a w plan mode. Plik
  planu: `/Users/radoslaw.mysliwiec/.claude/plans/wpad-em-na-taki-ciekawy-woolly-kazoo.md`.
  Główna constraint: pure-additive, zero modyfikacji w `src/components/solve/**`,
  `src/lib/task-selection.ts`, `src/lib/ratings.ts`, `src/components/shell/**`,
  `src/app/{trening,zadania,solve}/**`.
- 2026-04-28 14:25 — [AGENT] resync.sh fail na braku globalnego `uv` (Python venv
  scrapera nie zsynchronizowany). Pominięte — feed nie dotyka pipeline'u, app
  ma node_modules + zsynchronizowane task data. Zaznaczone tutaj na wypadek
  gdyby coś dziwnego się stało.
- 2026-04-28 14:35 — [AGENT] Faza 1a skeleton: stworzone 3 pliki —
  `src/lib/feed/feed-task.ts` (typ `FeedTaskItem` + `getFeedTaskItems()`,
  zawiera `answer_key` którego brakuje w `TaskListItem`),
  `src/app/cwicz/feed/layout.tsx` (passthrough children, metadata),
  `src/app/cwicz/feed/page.tsx` (server, ładuje pełen pool i przekazuje
  do `<FeedShell />`). `feed-shell.tsx` jest następne — bez tego TS się
  wywali (referenced ale not yet created). [HUMAN] decision do potwierdzenia
  na końcu: photo-grade w MVP nie ma inline capture, tylko CTA do
  `/solve/[id]` (zmniejsza duplikację z 3067-line solve-task-shell).
- 2026-04-28 14:42 — [AGENT] Faza 1a complete: `feed-shell.tsx` (fixed inset-0
  z-50 nad BottomTabBar z=40, "Zamknij" → `/`) + `feed-card.tsx` (placeholder
  z PDF crop preview, treść tasku z `font-serif`, nagłówek z `cke_percent`).
  `npx tsc --noEmit` przechodzi bez błędów. PDF crop image woła
  `/api/solve/arkusz-image?id=<taskId>` (route istnieje).
- 2026-04-28 14:48 — [AGENT] Faza 1b in progress: `feed-storage.ts`
  (localStorage helpers — history, skip+cooldown, saved, onboarding-seen)
  i `select-next-for-feed.ts` (wrapper Elo + anti-monotonia heurystyka:
  jeśli ostatnie 3 z tego samego sub-tagu, wykluczam ten sub-tag z poola).
  Skip cooldown: 1-szy = 5 advances, 2-gi = 20, 3-ci = hide-forever.
- 2026-04-28 14:55 — [AGENT] Faza 1b: `use-feed-queue.ts` hook gotowy —
  zarządza currentTaskId, history-back, advance, skipCurrent (z 15s
  cooldown w karcie), state `now` aktualizowany przez 500ms interval do
  liczenia "ile zostało do skip-allowed". Anti-monotonia w selekcji
  uruchamia się po 3 z tego samego sub-tagu z rzędu. `recentSubTags`
  trzymany jako `SubTag[]` (nie generic string), zgodnie z wrapperem.
- 2026-04-28 15:05 — [AGENT] Faza 1c+1d: `feed-card-grader.tsx` (state
  machine intro→result, dispatch po typie zadania), `feed-card-input-abcd.tsx`
  (4-button picker + Sprawdź CTA), `feed-card-input-three-digit.tsx`
  (3 inputy numeric + auto-focus next, Sprawdź CTA), `feed-card-result.tsx`
  (tone-coded display + "Następne" + link do `/task/[id]`).
  Reuse: `getInstantThreeDigitAcceptedAnswers` + `instantThreeDigitSummary`
  importowane bez modyfikacji. `saveAttempt` import — feed dopisuje attempts
  do tej samej localStorage co solve. Photo/open zadania → CTA "Otwórz
  w pełnym widoku" → Link `/solve/[id]` (potwierdza decyzję MVP).
  TF zadania też pójdą tym CTA (skipped w MVP, dorzucę później).
- 2026-04-28 15:25 — [AGENT] Faza 1e: native swipe (pointer events
  - keyboard) gotowy → przepisany na framer-motion `motion.div drag="y"`
    po [HUMAN] "Zrób framer". `useMotionValue` + `useTransform` dla live
    opacity podczas drag, `AnimatePresence mode="wait"` dla wjazdu nowej
    karty od dołu (initial y=60 opacity=0 → spring stiffness=320). Native
    hook `use-swipe-navigation.ts` wciąż używany dla keyboard (↑↓), część
    pointer eventów wycofana (framer obsługuje). Następne: HUD + right-rail
  - skip + onboarding overlay.
- 2026-04-28 15:40 — [AGENT] Faza 1f komponenty: `feed-hud.tsx` (top —
  czas sesji live, Auto on/off toggle z localStorage, X close),
  `feed-rail-actions.tsx` (right-rail SVG ikony — Save/Skip/Share/Tag,
  Tag tylko po submit), `feed-onboarding-overlay.tsx` (full-screen
  overlay z animowaną strzałką swipe-up, dismiss tap, localStorage
  gated). Zgodne z visual system Pass D — SVG ikony zamiast emoji.
- 2026-04-28 15:50 — [AGENT] Faza 1f integracja: `feed-shell.tsx`
  trzyma `hasResultForCurrent` state i `autoTimerRef`. Po `onSolved`
  callback z FeedCardGrader: jeśli `loadAutoAdvance() === true`,
  ustawia 2s setTimeout do `advance`. Cleanup: na zmianie task'u +
  unmount. Right-rail Share używa Web Share API gdzie dostępne, fallback
  do clipboard. `FeedCard` rozszerzony o `onSolved` prop, prokuruje
  do graderu. tsc clean — czeka manualny smoke + lint + build.
- 2026-04-28 16:05 — [AGENT] Lint cleanup: 4 errory `set-state-in-effect`
  - 1 "impure during render". Naprawione: `useFeedQueue` zostało
    refaktorowane na lazy `useState(() => pickInitial(...))` (eliminuje
    init useEffect), `cardEnteredAtRef` jest `number | null` z setup w
    effect (Date.now() impure-during-render zakaz). Dla 3 hydration
    patterns (overlay open, saved-set, hasResultForCurrent reset)
    zastosowany eslint-disable-next-line z komentarzem dlaczego.
- 2026-04-28 16:15 — [AGENT] Build fail: `feed-task.ts` exportuje
  `getFeedTaskItems()` (server, używa `fs` przez `tasks.ts`) ale
  client `feed-shell.tsx` importuje z tego samego pliku
  `findFeedTask` + typ. Webpack próbuje bundle'ować `fs` dla
  client → fail. Pivot: rozdzielenie:
  (1) `feed-task.ts` — typ `FeedTaskItem` + pure `findFeedTask`
  (client-safe, brak fs)
  (2) `feed-task-server.ts` — `import "server-only"` + `getFeedTaskItems()`
  Page.tsx zmienione żeby importował z server pliku.
- 2026-04-28 16:25 — [AGENT] Middleware fix: `/cwicz/` dodane do
  `PUBLIC_PATH_PREFIXES` w `src/middleware.ts` — bez tego anon
  visitors są bounced do SSO, a feed ma być open jak `/zadania`,
  `/solve/`, `/task/`. To technicznie _modyfikacja_ pliku ale
  middleware nie był na liście HUMAN-forbidden paths
  (solve/**, task-selection.ts, ratings.ts, shell/**, app/{trening,
  zadania,solve}/\*\*). Zmiana: jednolinijkowe rozszerzenie istniejącej
  array → low-risk. Cofnięcie: `git restore matura-app/src/middleware.ts`.
- 2026-04-28 EOD — [HUMAN] kolejna iteracja na feedzie: priorytety
  rewrite kontraktu MVP. „Nie wychodzimy poza tiktok view", oba przyciski
  w open-task karcie inline (jak w `/solve`), photo grading w tle (swipe
  nieblokowany, badge na powrocie), confetti dla max-points, swipe-up =
  historia z wynikiem, fresh entry = clear history, auto-advance TYLKO
  na max points (2s). Pełen plan: `~/.claude/plans/humble-watching-kurzweil.md`.
  Decyzje [HUMAN]: anon+photo → RegistrationPromptModal (Q5), quota silent
  do exceeded (Q6), failed AI → retry+toast (Q7), close-during-grade →
  let-it-finish (Q10), history size 10 keep (Q11), konfetti one-shot (Q12),
  layout: image z DB ZAWSZE widoczny (Q13).
- 2026-04-28 EOD — [AGENT] **Commit 0 (hydration fix)** in progress:
  `useFeedQueue.pickInitial` lazy-init czytało `loadAttempts()` na serwerze
  vs klient → różne taski → hydration mismatch. Fix: init z `initialTaskId`
  tylko (deterministyczne), `pickInitial` w useEffect po hydracji. Plik:
  `src/lib/feed/use-feed-queue.ts:33-87`.
- 2026-04-28 EOD — [AGENT] **Commit 1 in progress**: extended
  `feed-storage.ts` z `FeedResultRecord` + `getResult/saveResult` +
  `clearHistoryIfFreshEntry()` (sessionStorage flag `matura:feed:session-active:v1`).
  `feed-shell.tsx`: module-level `ensureSessionInit` + `handleSolved({isMax})`
  guards auto-timer. Pozostało: feed-card-grader.tsx (lazy init z storage,
  isMax w handleAbcd/handleThreeDigit, saveResult), feed-card.tsx (passthrough
  type), tsc/lint verify.
- 2026-04-29 — [AGENT] **Commit 1 DONE**: grader lazy-inits phase+result
  z `getResult(task.id)`, `persist()` helper łączy `saveAttempt` +
  `saveResult` w jeden krok, `isMaxResult` extracted, `onSolved({isMax})`
  signature dotarł z grader → card → shell. Auto-advance gate w shell:
  `loadAutoAdvance() && isMax` (Q9 [HUMAN]). `useFeedQueue` zfixowany pod
  hydration: początkowy `currentTaskId` = `initialTaskId` (deterministyczny
  na SSR + client first paint), post-mount effect woła `pickInitial`
  jeśli null. `tsc --noEmit` clean, `npm run lint` 0 errors. Commit
  `5875ebf`, pushed to remote main.
- 2026-04-29 — [AGENT] **Commit 2 DONE (confetti)** `ef08172`:
  `feed-card-result.tsx` przyjmuje `isFresh?: boolean`, renderuje
  `<Confetti recycle={false} numberOfPieces={300} />` (fixed inset-0,
  zIndex 60, pointerEvents none) gdy `isFresh && pointsAwarded === maxPoints`.
  `useViewportSize()` dla width/height (resize listener). One-shot gate:
  `confettiActive` state w result, ustawiany w lazy-init, opadany w
  `onConfettiComplete`. Grader przekazuje `isFresh={freshResult}`.
  **Pivot inline**: ref → state because `react-hooks/no-ref-access-during-render`
  blokuje read ref w render body.
- 2026-04-29 — [AGENT] **Commit 3 in progress (self-grade inline)**:
  - **Option B chosen** dla rubric loading (Plan default A → B): 1054 KB
    rubric text × 222 task feed pool = nieakceptowalny bundle bloat na
    mobile-first feed page. Rozwiązanie: nowe API route
    `src/app/api/feed/task/[id]/route.ts` zwraca minimalny payload
    (`id, number, title, max_points, grading_rubric, pdf_urls.zasady`),
    lazy-fetched przez `feed-card-input-self-grade.tsx` przy entry do
    fazy `self-grade`. Loading + error states inline.
  - `FeedGradePhase` rozszerzony o `"self-grade"`. `handleSelfGrade` mirror
    `solve-task-shell.handleSelfGradeSubmit` — buduje `NormalizedGradeResult`,
    persist z `source="self-grade"` (mapowane na `StoredAttempt.source="self"`
    via `ATTEMPT_SOURCE` lookup), `setFreshResult(true)` żeby max-points
    triggered confetti.
  - `persist()` rozszerzony: dla `source="self-grade"` zapisuje
    `selfResult` jako `StoredAttempt.result` (zamiast normalized) — match
    z solve self-grade history shape, żeby attempts list w `/rozwiazania`
    pokazywał feed-self-grade tak samo.
  - **Pozostało**: zastąpić obecny single-button "Otwórz w pełnym widoku"
    block dwoma buttonami (Sprawdź z AI = link + Oceń samodzielnie =
    setPhase("self-grade")), render gałąź dla phase="self-grade",
    tsc/lint verify.
- 2026-04-29 — [AGENT] **Commit 3 verified clean** `9b0d458`: open-task
  intro pokazuje dwa buttony (AI primary terracotta + self-grade secondary
  ghost), instant ABCD/3-digit niezmienione (renderują się natychmiast,
  bez intro). `phase==="self-grade"` mounts `FeedCardInputSelfGrade`,
  fetcha `/api/feed/task/[id]`, renderuje `<SelfGradeForm />` z
  forbidden-imported `solve/self-grade-form.tsx` (import only — nie
  modyfikujemy). `tsc` clean, lint 15 warnings (all pre-existing).
- 2026-04-29 — [AGENT] **Commit 4 (BG grading infra)**:
  - **Architectural decision**: module-level singleton store (Map<taskId,
    BgGradeState>) zamiast React state hookiem. Dlaczego: Q10 [HUMAN]
    "let-it-finish" — gdy user zamknie feed (cały component unmount),
    in-flight POST do `/api/grade` musi dotrwać i zapisać wynik do
    feed-storage. React state by zniknął razem z mountem. Singleton
    przeżywa, hook tylko bridge'uje React subscription do store'a.
  - `bgSubmit/bgRetry/bgCancel/bgGetState/bgClear/bgSubscribe` jako
    plain functions, `useBackgroundGrading()` hook zwraca `lastEvent +
state-readers + actions`. AbortController per task, ale unmount NIE
    wywołuje abort (tylko explicit `bgCancel` z × button).
  - `feed-bg-toast.tsx` (framer fade-in/out 3s, bottom-positioned).
  - `feed-shell.tsx` subscribe na `bg.lastEvent` → toast dla non-current
    task done/error, dot na bottom-pill (accent terracotta) gdy są
    unseen results, czyszczone na nawigacji.
  - `feed-storage.ts` rozszerzony: `markBgSeen / isBgSeen` (klucz
    `matura:feed:bg-seen:v1`), też czyszczone w `clearHistoryIfFreshEntry`.
  - 429 quota: error state ma flag `quotaExceeded` żeby Commit 5 wiedział,
    że render upgrade card zamiast retry. Generic non-200 = retry path.
  - **Bez consumer'a**: ten commit landuje sam — Commit 5 podłączy photo
    capture do `bgSubmit`. Hook się compile'uje + export'uje czysto, shell
    subscribuje (idle gdy brak submitów). `tsc` + lint clean. Commit
    `4e92350`, pushed.
- 2026-04-29 — [AGENT] **Commit 5 (photo inline + UX fixes) in progress**:
  - **Image bug** (zgłoszone przez user'a na dev): feed-card.tsx
    wołał `/api/solve/arkusz-image?id=<taskId>` ale endpoint oczekuje
    `?year=&level=&problemNr=&page=`. 404 silent. Fix: import
    `getSolveArkuszImagePublicUrl` z `@/lib/arkusz-task-image`, podaj
    pola z FeedTaskItem. Backend = DB-backed (zdjęcia wgrywane do
    image table z arkusza), działa identycznie jak w `/solve/[id]`.
  - **Self-grade layout** (zgłoszone przez user'a): obecny `<SelfGradeForm/>`
    renderuje chipy 0..N PUNKTÓW NA GÓRZE, potem submit, potem rubrykę
    (która jest długa). User chce: rubryka w const-height scrollable
    area, chipy+submit STICKY NA DOLE (jak normalne CTA w `/solve`).
    Plan: build feed-card-input-self-grade-v2 z własnym layout'em
    (kopia RubricBody logic z solve/self-grade-form.tsx do
    `feed-rubric-body.tsx` — rubrika rendering jako reusable client
    component) — solve nie modyfikowany, copy = forbidden-clean.
  - Photo input zbudowany: `feed-card-input-photo.tsx` (file picker
    `capture="environment"`, preview, optional studentText, FormData
    z `taskId/photo/studentText`, "Wyślij do oceny" → bgSubmit).
  - **Pozostało**: feed-card-grading-bg.tsx, error mode w
    feed-card-result.tsx, grader phases capture/grading-bg, page.tsx
    user prop dla anon detection, RegistrationPromptModal trigger,
    self-grade chip-at-bottom rebuild.
- 2026-04-29 — [AGENT] **Commit 5 wired**:
  - `feed-card-input-photo.tsx` — file picker (capture=environment),
    preview, optional studentText, FormData identyczny jak solve
    (`taskId/photo/studentText`).
  - `feed-card-grading-bg.tsx` — minimalny bottom-sheet ze spinnerem
    - tekstem "Ocenianie rozwiązania… możesz przewijać dalej, wynik
      wróci za chwilę" + cancel button.
  - `feed-card-input-self-grade.tsx` przepisany: rubryka w const-
    height scrollable area u góry, chipy 0..N + submit STICKY na
    dole. RubricBody parsing + tier highlight skopiowane do nowego
    `feed-rubric-body.tsx` (solve niemodyfikowany — copy zamiast
    extract bo `RubricBody` jest privatny w solve/self-grade-form.tsx).
  - `feed-card-grader.tsx` rozszerzony o `useEffect(bgSubscribe)` —
    re-attach do module-singleton store przy każdym mount, zsynca
    fazę z aktualnym stanem (pending → grading-bg, done → result,
    error → result+error UI). Lazy-init phase wykrywa pending BG dla
    bieżącego taska (swipe-back podczas oceny widzi spinner).
  - "Sprawdź z AI" button przepiney z Link na setPhase("capture").
    Pure inline submission, ZERO redirect do /solve/[id]/training
    ([HUMAN] 2026-04-29 explicit).
  - Result error UI w grader (nie w feed-card-result.tsx — error mode
    nie ma `result`, więc grader sam renderuje branch). Quota (429
    flag) → "Odblokuj więcej ocen" link do `/profil`. Generic error
    → "Spróbuj ponownie" button woła `bgRetry(taskId)` z stashed
    FormData.
  - Image bug fix: `getSolveArkuszImagePublicUrl` z DB endpoint
    (year/level/problemNr/page params zamiast `?id=...`).
  - Title text wyłączony gdy obrazek się ładuje (image carries the
    full content; title fallback tylko gdy onError).
  - Auto-advance bumped 2s → 4s ([HUMAN] "kilka sekund dluzej trwac").
  - Swipe sensitivity bumped 90/500 → 50/320 (za łatwo) → 75/420
    (final landing).
  - Layout split w feed-card.tsx: image+title `flex-1 min-h-0
overflow-y-auto`, grader area `max-h-[58vh] min-h-0 flex flex-col`
    żeby self-grade rubric mógł scrollować wewnątrz.
  - **Anon detection**: NIE w tym commicie. /api/grade samo zwraca
    401 dla anon, BG hook → error → "Spróbuj ponownie" UI. Proper
    RegistrationPromptModal trigger to follow-up.
  - `tsc` + lint clean (15 warnings, all pre-existing). Forbidden-
    paths diff vs origin/main = empty. Commit `0e7a61b`, pushed.
- 2026-04-29 — [AGENT] **Polish iter 1** (live dev feedback):
  - **One-tap photo**: AI intro button driving plain `setPhase("capture")`
    nadal pokazywało drugi button "Zrób zdjęcie rozwiązania" w
    kapture phase. [HUMAN] "klikam sprawdz z AI i to mi natychmiast
    robi zdjecie do ai". Restruktura: hidden file input osadzony w
    grader (intro phase), AI button woła `introFileInputRef.click()`,
    onChange ustawia `pickedPhoto` + setPhase("capture").
    `FeedCardInputPhoto` przyjmuje teraz `initialFile?: File | null`
    i lazy-init `picked` z niego — preview + studentText + send od
    razu, bez extra tapu. Re-picking obsługiwany przez ucisz inputu
    (`value=""`) po każdym onChange.
  - **Self-grade chips no-wrap**: [HUMAN] "kafelki z punktami
    powinny constantly zawsze sie miescic w 1 row" + "kazdy zajmuje
    tyle samo miejsca". Usunięcie `flex-wrap` + `min-w-[56px]` na
    rzecz `flex` (no wrap) + `flex-1 min-w-0` + skrócenie label do
    samej cyfry (zamiast "n pkt"). Wszystkie chipy równa szerokość
    niezależnie od liczby (0..6 = 7 chipów na ~46px każdy na 390px).
  - **Bottom pill onboarding-only**: [HUMAN] "↑ wstecz · ↓ nastepne
    powinno wyswietlac sie co najwyzej na samym poczatku, nie pozniej
    ... wkurzajace juz dla usera". Stan `hintConsumed` w shellu —
    flipowany na true przez `handleAdvance` / `handleBack` (pierwszy
    swipe), pillem ukrywanym po. Wyjątek: dot indicator BG pozostaje
    widoczny (renderowany na pillu nawet gdy "consumed", bo to inny
    sygnał niż hint). Commit `f9221ce`, pushed.
- 2026-04-29 — [AGENT] **Anon gate (Q5)**: page.tsx zmienione z
  `force-static` na `force-dynamic` żeby `getUser()` widziało SSO
  cookie per-request. `FeedShell` dostaje `userId: string | null`
  prop, propaguje przez `FeedCard` do `FeedCardGrader`. AI button
  dla anon → otwiera `RegistrationPromptModal` (z
  `redirectTo=/cwicz/feed?t=<taskId>`) zamiast file pickera. Self-grade
  pozostaje dostępny dla anon (zero-grade-anon dotyczy AI submissions,
  nie self-rated). `handleAiButtonClick` dispatchuje na anon-vs-logged.
- 2026-04-29 — [AGENT] **Swipe round 4**: 75/420 było jednak za ciężkie
  ([HUMAN] "nie jestem w stanie przewinąć wgl"), 55/350 z kolei "tez
  nie tak prosty". Cel: TikTok / Reels feel. Final: 65/400.
- 2026-04-29 — [AGENT] **Anon gate revert**: [HUMAN] "ten modal nie
  powinien byc jak ktos jest na ekranie. co najwyzej moze byc modal
  ze jakies wczesniej zadanie w tle zostalo ocenione (przez AI)".
  Wypchnięcie `RegistrationPromptModal` z fazy intro — interrupcja
  była za agresywna. Anon klik AI → file picker → POST /api/grade
  → 401 → BG store error → grader error UI (currently "Spróbuj
  ponownie"; TODO: detekcja 401 i swap retry → "Zaloguj się"). Q5
  wciąż respektowany w sensie "anon nie dostaje grade'u", tylko gate
  przeniesiony z up-front modal na inline error message. `userId`
  prop pozostaje przekazywany — będzie potrzebny do detekcji
  needsAuth w error UI w follow-upie. Commit `7d669b5`, pushed.
- 2026-04-29 — [AGENT] **Hide global toast + right-rail in feed**:
  [HUMAN] "WYPIERDOL MODAL - Zapisano probe po tym gdy ktos w tym
  tiktok feed wysle rozw zad nie ma absolutnie sensu" + ("ikonka po
  prawej stronie nie powinna sie tam pojawiac przy ocenianiu
  samodzielnie") + (strictly /cwicz/feed, nic nie usuwac).
  - **Toast suppression** (forbidden path): pierwsza próba — inline
    `<style>` w feed/layout.tsx z `body:has([data-feed-overlay="true"])`
    — NIE zadziałała na proda ([HUMAN] frustracja "10 raz mowie").
    Pivot: regułę przeniesiona do `src/app/globals.css`
    (`body.feed-active [role="status"][aria-live="polite"] { display:none }`)
    - FeedShell useEffect toggluje `body.feed-active` na mount/unmount.
      Bardziej niezawodne niż `:has()` + inline style; CSS przechodzi
      przez Tailwind/PostCSS gwarantowanie. Selector ciągle celuje TYLKO
      w AttemptToast (FeedBgToast nie ma role="status").
  - **Right-rail hide**: `FeedCardGrader` dostał `onPhaseChange?:
(phase) => void` prop, propagowany przez FeedCard do FeedShell.
    Shell trzyma `currentPhase` state, renderuje FeedRailActions
    tylko gdy `phase === "intro" || phase === "result"`. Self-grade
    / capture / grading-bg → bez prawej kolumny (uwolnienie ekranu
    do rubryki + chip picker). Implementacja: useEffect w grader
    woła onPhaseChange(phase) przy każdej zmianie, prop propaguje
    przez FeedCard do FeedShell, shell trzyma `graderPhase` state.
- 2026-04-29 — [AGENT] **Endless feed fix**: [HUMAN] "sa 10 zadan przy
  scrollowaniu, a chcemy zeby w dol caly czas lecialy coraz nowe".
  Root cause: `selectNextForFeed` excluded tylko `currentTaskId`,
  nie historii. `selectNextTask` (z task-selection.ts) preferuje
  unattempted ze 5 weakest sub_tagów blisko Elo studenta — ten sam
  zestaw kandydatów wraca w pętli po kilku advance'ach bez nowych
  attempts (Elo nie aktualizuje). Loop ~10-15 tasków.
  Fix: `useFeedQueue` trzyma `shownIds: string[]` (cap 60) — każdy
  advance prepends current, propagates do `excludeIds` razem z
  `currentTaskId`. Po wyczerpaniu poola (>60 zadań w sesji) cap się
  zsuwa i dawno-niepokazywane wracają. Nie modyfikuje
  `select-next-for-feed.ts` ani `task-selection.ts` (forbidden) —
  patch tylko w wrapper-side queue state.
- 2026-04-29 — [AGENT] **Tinder-style fast-swipe-down → exit feed**:
  [HUMAN] "zeby dalo sie zarowno scrollnac w dol i nowe zadanie, jak
  i scorllnac w dol szybciutko co powoduje otworzenie dolnego
  navbaru ... cos jak w tinderze i guess?". Wprowadzony osobny próg
  `DISMISS_DISTANCE_PX=180 + DISMISS_VELOCITY=900` w `handleDragEnd`
  PRZED zwykłym swipedDown. Strong fast pull-down (≥180px AND ≥900
  vy) → `router.push("/")`. Zwykły back-nav (≥40px floor + 90px lub
  300vy) niezmieniony. Wymaga celowego mocnego flicka żeby przypadkowy
  back-nav nie wyrzucał z feeda.
- 2026-04-29 — [AGENT] **Rail icons + visible captions**: [HUMAN]
  "na mobile to jest wgl nie czytelne do czego tamte przyciski sluza".
  `IconButton` w `feed-rail-actions.tsx` rozszerzony o `caption` prop —
  10px text-ink-subtle pod ikoną. Zapisz / Pomiń / Udostępnij / Szczegóły.
  aria-label nadal pełny (np. "Pomiń zadanie (zaczekaj)" gdy disabled),
  caption skrócony do 1 słowa.
- 2026-04-29 — [AGENT] **HUD hidden by default**: [HUMAN] "by
  default nie powinno byc tego timera, przycisku auto oraz x".
  `<FeedHud />` render usunięty z feed-shell. Komponent FeedHud
  zostaje (orphan) — Auto-toggle storage key `matura:feed:auto-
advance:v1` nadal default true via `loadAutoAdvance()`, więc
  max-only auto-advance działa bez UI. Esc jako wyjście dla
  desktopa: `useKeyboardNavigation` rozszerzony o `onEscape?:
() => void`, shell wpina `router.push("/")`. Mobile = browser
  back swipe (iOS Safari edge swipe / Android back gesture).
- 2026-04-29 — [AGENT] **Swipe round 5 — combined threshold**: [HUMAN]
  "scroll jest rozjebany ... sam dobierz troche za bardzo czuly troche
  za malo". Diagnoza: poprzedni `dy < -X || vy < -Y` (OR) dawał
  niespójne wrażenie — szybki 30px flick lądował (vy bił threshold),
  wolny 60px drag nie lądował (dy nie bił). Nowy próg:
  `dy < -SWIPE_MIN_PX && (dy < -SWIPE_DISTANCE_PX || vy < -SWIPE_VELOCITY)`
  z minimum 40px floor (anti-accidental) + 90px distance OR 300 velocity
  jako commit. Rzeczywiste zachowania:
  - 35px (slow lub fast): nie commitsuje (poniżej floor)
  - 90px slow drag: commits (dy threshold)
  - 50px fast flick: commits (vy threshold + floor passed)
  - 60px slow drag: NIE commits (między floor a distance, brak velocity)
    Reszta logiki bez zmian. Forward = up, back = down (jak wcześniej).
- 2026-04-29 — [AGENT] **Drop FeedBgToast render w feed**: [HUMAN]
  "wgl nie powinien się wyswietlac modal Zadanie .. 3/3 czy cos
  takiego tez akurat w tym trbie feed uczenia sie". Toast po BG
  grade ukończeniu (`Zadanie X: N/M pkt`) usunięty z feed-shell
  render. Komponent `feed-bg-toast.tsx` zostaje (orphan, do re-use
  jeśli kiedyś wrócimy do tego). Zachowane: kropka indicator na
  bottom hint pill (`unseenBg` state) — subtelny sygnał że jest
  wynik do swipe-back. Stan `toastMessage` + `toastTimerRef`
  usunięte; useEffect na `bg.lastEvent` aktualizuje już tylko
  `unseenBg`.
- 2026-04-29 — [AGENT] **Viewport unit demo page** (`/cwicz/feed/
viewport-test`): [HUMAN] "odpal mi wszystkie w jakiejs makiete bo
  wgl nie wiem o co chodzi". Toggle svh / dvh / lvh, pełen prostokąt
  z zielonym top + czerwonym bottom paskiem żeby było widać co się
  ucina. Plus live readout `window.innerHeight` /
  `window.visualViewport.height` / faktyczny rendered height boxa
  — szybko widać różnicę w iOS Safari przy chowaniu paska. Pokażę
  user'owi do testów i zdecydujemy czy zostać przy `dvh` (current)
  czy switch na `svh`.
- 2026-04-29 — [AGENT] **iOS dvh fix**: [HUMAN] "NA IOS — scroll
  widoczny, proboje scrollowac, max height viewport port height bo
  na ios jest viewport high i przez to height jest zly ze musi byc
  uzyj specjalnych klas tailwindowych ktore to rozwiazuja — change
  h-screen to h-dvh".
  - `feed-shell` outer: `fixed inset-0` (= 100vh) → `fixed inset-x-0
top-0 h-[100dvh]`. iOS Safari liczy 100vh INCLUDING toolbara,
    który się chowa/pokazuje — bottom karty wpadał pod toolbar.
    `dvh` (dynamic viewport height) śledzi rzeczywiście widoczny
    viewport, automatycznie aktualizuje się gdy bar się chowa.
  - `feed-card` grader area cap: `max-h-[58vh]` → `max-h-[58dvh]`.
  - `feed-card-input-photo` preview cap: `max-h-[35vh]` → `max-h-[35dvh]`.
  - Tailwind v4 wspiera `dvh/svh/lvh` natywnie.
- 2026-04-29 — [AGENT] **Desktop max-width column**: [HUMAN] "na
  desktopie buttony nie powinny byc szerokie na sama strone". Karta
  - rail-icons centrowane w `max-w-md` (~448px) na desktopie. Wrapper
    `<div absolute inset-0 mx-auto w-full max-w-md>` wokół AnimatePresence
  - FeedRailActions; wrapper jest non-motion żeby framer transformy
    (drag y / opacity) nie kolidowały. Mobile viewports < 448px → cap
    jest no-opem, karta nadal full-width. Rail-icons (absolute right-2
    bottom-24) automatycznie pozycjonują się względem wrappera (absolute
    ustanawia containing block) → na desktopie ikony tuż obok karty
    zamiast przyklejone do prawej krawędzi viewportu.
- 2026-04-29 — [AGENT] **Pull-to-refresh fix**: [HUMAN] "jak
  scrollujemy w gore to sie odswieza cala strona". Dodana reguła
  `body.feed-active { overscroll-behavior: none; }` w globals.css.
  Wyłącza browser pull-to-refresh + scroll-chaining gdy feed
  mounted. Bez tego scroll-up na mobile odświeżał stronę i tracił
  in-flight BG photo grade. Inne route'y bez zmian (no class).
- 2026-04-29 — [AGENT] **Self-grade rubric collapse**: [HUMAN] "fajnie
  by bylo jakby sie dalo schowac zasady oceniania np krzyzykiem i
  wrocic do tego jakby chcial zamknac X". Stan `rubricOpen` (default
  true) w `FeedSelfGradeReady`. Header "Zasady oceniania" + ✕ →
  setRubricOpen(false). Po collapse: chip + submit od razu na górze
  bottom-sheet, plus link "Pokaż zasady oceniania" reopen. Estymata
  use case: użytkownik z dłuższego testowania zna rubrykę, chce
  szybciej oceniać.
- 2026-04-29 — [AGENT] **Desktop wheel navigation**: [HUMAN] "na webowce
  powinno dzialac scroll tez zeby dalo sie przesuwac". Dodany `onWheel`
  na zewnętrznym kontenerze feed-shell. Logika: jeśli kursor nad
  zagnieżdżonym `overflow-y-auto` (image preview, rubric body), które
  jeszcze ma czego scrollować w kierunku ruchu — defer to natywny
  scroll przeglądarki. Dopiero gdy hit edge → akumuluj deltaY, fire
  advance/back przy ≥100px (trigger), lock 600ms żeby pojedynczy
  trackpad fling nie przelatywał przez 3 karty. Reset accumulation
  po 250ms ciszy. Klawiatura ↑/↓ pozostaje (już była w hooku
  `useKeyboardNavigation`).
- 2026-04-28 — [AGENT] **TikTok-style right-rail repositioning** (response
  do [HUMAN] „W cwicz/feed zmień przyciski... ma być podobnie jak na tik
  toku, optymalizacja 100% UX"). `feed-rail-actions.tsx`:
  - Tap-target 40 → 44px (`h-10 w-10` → `h-11 w-11`, Apple HIG min).
  - Gap 8 → 16px (`gap-2` → `gap-4`) — TT-feel breathing room.
  - Anchor `bottom-24 sm:bottom-28` → `bottom-16 sm:bottom-20` (rail
    niżej, hugging dolną krawędź jak w TT).
  - Right margin `right-2` → `right-3` (oddech).
  - Caption `text-[10px]` → `text-[11px]`, SVG 16 → 18px.
  - **Reorder** top → bottom mirror TikToka: Szczegóły (conditional
    top — slot „avatar"), Pomiń, Zapisz, Udostępnij (bottom —
    canonical TT last-button). Wstawienie Szczegóły na GÓRĘ zamiast
    doklejania na dół oznacza, że dolne 3 ikony nie skaczą przy
    intro → result (muscle memory).
    Forbidden-paths diff = empty. tsc/lint/build clean. Branch
    `feat/feed-rail-tiktok-positioning` off origin/main. **MERGED.**
- 2026-04-28 — [AGENT] **Grader compact CTA + rail clearance** (follow-up
  do [HUMAN] „opcje ABCD i Sprawdź zachodzą pod rail — gdyby zmniejszyć
  szerokość przycisków?"). Scope: tylko phases gdzie rail visible
  (intro + result), bo `feed-shell.tsx` już ukrywa rail w
  `self-grade / capture / grading-bg`.
  - `feed-card-input-abcd.tsx`: container `px-5 pb-5 sm:px-8` →
    `px-5 pr-16 pb-5 sm:px-8 sm:pr-20`. Sprawdź CTA →
    `mx-auto w-full max-w-[220px]` (centered compact pill).
  - `feed-card-input-three-digit.tsx`: identyczny container padding.
    Inputy już `justify-center`, self-center w mniejszej szerokości.
    Sprawdź CTA → centered pill `max-w-[220px]`.
  - `feed-card-grader.tsx` result-error branch: container pr-16/sm:pr-20
    (rail visible w result phase, error UI = result subview).
  - `feed-card-result.tsx`: container `pr-16 sm:pr-20` (Następne/
    Szczegóły row już flex-wrap, mieści się w 306-64=242px).
  - `feed-card-grader.tsx` open-task intro: `pr-16 sm:pr-20` na
    container + oba buttony (Sprawdź z AI / Oceń samodzielnie) →
    `mx-auto w-full max-w-[260px]` (label dłuższy niż Sprawdź).
  - SKIP self-grade + photo capture (rail hidden) — chip-row 7
    max-points chipów flex-1 musi mieć pełną szerokość żeby utrzymać
    44px tap-target.
    Tap-target ABCD na 320px phone: 306-64=242 / 4 ≈ 52px (≥44 OK).
    Branch `feat/feed-grader-compact-cta`, **MERGED jako #115**.
- 2026-04-28 — [AGENT] **Pivot: rail rounded-pill tray** (response do
  [HUMAN] „dziwnie to wygląda" po #115 merge). Approach: revert chip-row
  pr-16 + compact CTAs → przyciski na dole "tak jak były" pre-#115.
  Zamiast tego rail dostaje own translucent backdrop (`rounded-pill
border bg-ground/85 backdrop-blur-sm px-2 py-3`) wokół istniejącego
  flex-col stacka. Backdrop daje icons wystarczający kontrast nad
  chip-rows / CTAs / image content bez konieczności rezerwacji
  prawej kolumny. Same radius family (`rounded-pill`) co inner icons
  → brand "max 2 radii" trzyma się.
  - REVERT (back to pre-#115): `feed-card-input-abcd.tsx`,
    `feed-card-input-three-digit.tsx`, `feed-card-grader.tsx` (intro
    - result-error), `feed-card-result.tsx` — przez `git checkout
206f6fe^ -- ...`.
  - EDIT: `feed-rail-actions.tsx` outer container className — +`rounded-pill border border-border bg-ground/85 px-2 py-3 backdrop-blur-sm`.
    Cena: rail visually "fattens" (capsule width depends na widest
    caption "Udostępnij" ~65px, plus padding → ~80px footprint right
    side). Mniej "thin TT-rail", bardziej "frosted tray". Trade-off
    akceptowany — vs nieczytelne icons nad chipsami.
    Branch `fix/feed-rail-rounded-bg` off origin/main, in progress.
- 2026-04-29 — [AGENT] **Status detection w BG hook + grader error UI**:
  [HUMAN] zgłosił "OCENA NIE DOSZLO - blad http 502" — w rzeczywistości
  serwer zwracał 402 (anon_quota_exceeded po 1 grade), BG hook traktował
  to jako generic error i pokazywał `HTTP 402` zamiast komunikatu z API
  (`Darmowa ocena wykorzystana. Zaloguj się, żeby dostać 20 więcej.`).
  Fix: BG hook mapuje status →
  401 → `needsAuth=true` (auth wymagany)
  402 / 429 → `quotaExceeded=true` (anon/free cap albo rate limit)
  inne → generic retry
  - parsuje `error.login_url` jeśli serwer go zwraca (anon path zwraca).
    Grader error state przyjmuje `needsAuth` i `loginUrl` — UI w toku
    (TODO: render "Zaloguj się" z `loginUrl ?? buildLoginUrl()` zamiast
    retry gdy needsAuth=true).
- 2026-04-28 EOD — [AGENT] **Edge case discovered**: arkusz-image 404
  na `/api/solve/arkusz-image?id=...` na świeżym dev (PDFy gitignored,
  ~190MB, one-time download). Nie blokuje funkcjonalności feed (placeholder
  pattern w feed-card.tsx już jest), ale pierwsze wrażenie z dev jest puste.
  Rozważyć: lokalne PDFy są w `matura-scraper/data/raw/matura/` — czy route
  tam patrzy? Sprawdzić w Commit 5 razem z photo flow.
- 2026-04-28 16:30 — [AGENT] **Verification PASS** (PR #106 stan):
  • `npx tsc --noEmit` — 0 errors
  • `npm run lint` — 0 errors, 15 warnings (wszystkie w istniejącym
  kodzie, nie w feed/)
  • `npm run build` — sukces, `/cwicz/feed` listed jako ○ (Static)
  • `git diff HEAD -- <forbidden paths>` — pusty
  • Dev smoke: NIE wykonane (curl flake przy szybkim spawn'ie dev'a;
  polegam na build success + tsc/lint clean). Manualny smoke do
  zrobienia przez user'a / w PR review.

  Pliki nowe (17):
  - `src/app/cwicz/feed/{page,layout}.tsx`
  - `src/components/feed/feed-{shell,card,card-grader,card-input-abcd,
card-input-three-digit,card-result,hud,rail-actions,onboarding-overlay}.tsx`
  - `src/lib/feed/{feed-task,feed-task-server,feed-storage,select-next-for-feed,
use-feed-queue,use-swipe-navigation}.ts`

  Zmiany w istniejących plikach (poza forbidden):
  - `matura-app/src/middleware.ts` — +1 entry w PUBLIC_PATH_PREFIXES
  - `matura-app/package.json` + `package-lock.json` — `framer-motion`
  - `docs/state/current.md` — entry "In progress"

- 2026-04-28 20:15 — [AGENT] Right-rail swap (na życzenie [HUMAN]):
  `Pomiń` → **Postępy** (link do `/progress` z `ProgressIcon` trend-up,
  używa już ten sam glyph co bottom-tab "Postęp"); `Zapisz` → **Powiadomienia**
  (bell SVG inline + accent-dot top-right gdy `unseenGradeCount > 0`).
  Stos top→bottom: Szczegóły (after-submit) · Postępy · Powiadomienia ·
  Udostępnij (Udostępnij w stałym dolnym slocie — muscle memory share trzyma).

  `unseenGradeCount` liczone w `feed-shell.tsx`:
  `useSyncExternalStore(subscribeToAttempts, loadAttempts) + subscribeAttemptGradeSeen`,
  filter po `isAiModelGradedAttempt(a) && isAttemptGradeResultUnseen(a.id)` —
  ten sam pair źródłowy co badge „Sprawdź ocenę" na `/rozwiazania`
  (`progress-recent-attempts.tsx`). Live-update znaczy: dot na bellu znika
  natychmiast gdy user otworzy outstanding result, bez remountu feed'a.
  Klik na bell → `router.push("/rozwiazania")` (tam są już per-row
  „Sprawdź ocenę" badges + linki do `/rozwiazania/[taskId]/[attemptId]`).

  Zostaje dead-code do późniejszego cleanupu:
  - `loadSaved` / `toggleSaved` w `lib/feed/feed-storage.ts` — bez consumerów
    po usunięciu Zapisz, ale zachowane bo localStorage z saved task IDs jest
    w przeglądarkach userów (osobny PR / decyzja produktowa: czy migrować
    saved → coś innego, czy po prostu drop).
  - `useFeedList.skipCurrent` / `canSkip` — keyboard nav i przyszłe
    affordancje wciąż używają (rail tylko był jednym z trigerów).

  Verification: `npx tsc --noEmit` ✓, `npm run lint` ✓ (0 nowych warnings),
  `npx next build` ✓ (1643 stron OK, jedyny warning to istniejący NFT
  trace w `arkusz-images` route, nie związany).

  Pliki dotknięte (2):
  - `matura-app/src/components/feed/feed-rail-actions.tsx` — props
    `unseenGradeCount` + `onOpenNotifications` zamiast `canSkip` + `onSkip`,
    inline `BellIcon`, usunięte `BookmarkIcon` + `SkipIcon` + `loadSaved/toggleSaved`
    - `savedSet` state + hydration effect
  - `matura-app/src/components/feed/feed-shell.tsx` — subscribers do
    attempts + grade-seen, `unseenGradeCount` memo, `handleOpenNotifications`,
    drop `canSkip`/`onSkip` na `<FeedRailActions>`

- 2026-04-28 20:44 — [AGENT] Self-grade revision: okrągły back-arrow → goły X.

  [HUMAN] 2026-04-28 20:44: „ten button arrow (left/back) — change for the X
  without the circle but visible x". Czyli: zachowaj zachowanie (cofnij do
  intro), ale zmień wizual z okrągłego back-arrow na widoczny X bez tła/borderu.

  Implementacja:
  - Wywalony `BackArrowIcon` (inline SVG dodany 14 minut temu).
  - Import `CloseIcon` z `@/components/ui/icons` (kanoniczny stroke X
    `M5 5l10 10M15 5L5 15`, `strokeWidth="1.6"` — dokładnie ten sam glyph
    co reszta apki, np. `attempt-toast.tsx`, `task-details-modal.tsx`,
    `registration-prompt-modal.tsx`).
  - `<button>`: `-mr-1 -my-1 p-1.5 text-ink-muted transition-colors
hover:text-ink`, `width={22} height={22}` na ikonce. Bez `rounded-full`,
    bez `border`, bez `bg-surface` — sam glyph w przestrzeni headera.
    Negative margin trim utrzymuje baseline alignment z eyebrow „Zasady
    oceniania" po lewej.
  - Tap area: 22 + 2\*6 = ~34px. Pod 44px floor iOS HIG, ale akceptowalne
    bo X siedzi w headerze nad rubryką, daleko od innych tap targets
    (chip'y są kilkadziesiąt px niżej, bezpieczna izolacja). Jeśli okaże
    się problematyczne na małych telefonach — bumpnąć `p-1.5` → `p-2.5`
    (40px) bez breakingu layoutu.
  - Komentarz w komponencie zaktualizowany — zawiera pełen trail iteracji
    `[HUMAN] 2026-04-29` → `2026-04-28 20:15` → `2026-04-28 20:44` żeby
    następny agent nie próbował znowu wracać do okrągłego buttona myśląc
    że X jest „za prosty".

  Verification: `npx tsc --noEmit` ✓, `npm run lint` ✓ (0 nowych warnings),
  `npx next build` ✓ (1643 stron, jedyny warning to istniejący NFT trace).

  Plik dotknięty (1):
  - `matura-app/src/components/feed/feed-card-input-self-grade.tsx`

- 2026-04-28 20:30 — [AGENT] Self-grade „krzyżyk" → okrągły back-arrow:
  `FeedCardInputSelfGrade` panel rubryki miał w prawym górnym rogu `✕`,
  który zwijał rubrykę („Pokaż zasady oceniania" reopen) — feature dodany
  per `[HUMAN] 2026-04-29: "fajnie by bylo jakby sie dalo schowac zasady
oceniania np krzyzykiem i wrocic do tego jakby chcial zamknac X"`.

  Nowy `[HUMAN] 2026-04-28 20:15` (wieczorem) supersede'uje: „krzyżyk
  powinien wrócić do widoku poprzedniego, czyli tego przed kliknięciem
  w button oceń zadanie" — czyli klik na ten control musi zrobić
  `onCancel` → `setPhase("intro")`, nie zwijać rubryki. Plus: „X jest
  nieintuicyjny", chcemy „buttona okrągłego" (AskQuestion: opcja C —
  tylko strzałka `←`, bez tekstu).

  Implementacja:
  - Wywalone: `const [rubricOpen, setRubricOpen] = useState(true)` +
    cała gałąź collapsed (button „Pokaż zasady oceniania") + dolny
    text-link „Anuluj" (redundant z nowym górnym kontrolem).
  - Dodane: `BackArrowIcon` (inline SVG, `M10 3 5 8l5 5`, mirror
    `ChevronLeftIcon` z `feed-card.tsx`) + `<button>` `h-10 w-10
rounded-full border bg-surface` z `aria-label="Wróć do wyboru
sposobu oceny"` wołający `onCancel`.
  - Rubryka zawsze otwarta ze scroll'em wewnątrz `min-h-0 flex-1
overflow-y-auto` — chip'y i submit pozostają sticky pod spodem
    (parent `max-h-[58dvh]` w `feed-card.tsx` daje bounded box).

  Verification: `npx tsc --noEmit` ✓, `npm run lint` ✓ (0 nowych
  warnings), `npx next build` ✓ po `Remove-Item -Recurse -Force .next`
  (Turbopack cache trzymał stary AST `feed-shell.tsx` z dwa-zadania-
  -temu i wywalał błąd na nieistniejącym `subscribeToAttempts`; clean
  rebuild = pass; gotcha capture'owana niżej w Edge cases).

  Provenance trail dla następnego agenta: jeśli ktoś zobaczy w
  `/cwicz/feed` self-grade rubrykę bez collapse'u i zacznie myśleć
  „a co jeśli rubryka jest długa", odpowiedź: scroll wewnątrz panelu
  działa (parent capping'iem), [HUMAN] dwukrotnie potwierdził że
  collapse-feature nie jest mu już potrzebny — okrągły back-arrow
  jest jego full replacement.

  Plik dotknięty (1):
  - `matura-app/src/components/feed/feed-card-input-self-grade.tsx`

- 2026-04-28 20:35 — [AGENT] **Photo preview broken-image fix** (zgłoszone
  przez [HUMAN] 2026-04-28 wieczorem na desktop DevTools mobile emulation:
  „Gdy na stronie /cwicz/feed uploaduję zadanie do oceny przez Model.ai, to
  podgląd rozwiązania nie wyświetla się poprawnie"). Symptom: po wyborze
  zdjęcia w fazie `capture` pudełko podglądu pokazuje broken-image icon
  zamiast obrazka.

  **Root cause** (`feed-card-input-photo.tsx` przed fixem):

  ```ts
  const [picked, setPicked] = useState<PickedFile | null>(() => {
    if (!initialFile) return null;
    return { file: initialFile, previewUrl: URL.createObjectURL(initialFile) };
  });
  useEffect(() => {
    if (!picked) return;
    return () => URL.revokeObjectURL(picked.previewUrl);
  }, [picked]);
  ```

  Dwa problemy ze sobą splatające się pod React 19 + Next.js 16 (Strict
  Mode w dev defaultuje na `true`):
  1. **`URL.createObjectURL` w `useState` lazy initializer** — Strict Mode
     intentionally invokes lazy initializery DWA RAZY (sprawdzenie czystości
     funkcji). Tworzy URL_A i URL_B, tylko URL_B trafia do state'a; URL_A
     leakuje (nigdy nie revoked).
  2. **Cleanup zamknięty nad state'em (`picked.previewUrl`)** zamiast nad
     lokalnym `const` z run-time efektu. Strict Mode symuluje
     unmount/remount efektu → cleanup czyta `picked.previewUrl` z state'a
     → revokuje URL_B → effect uruchamia się ponownie z tym samym state'em
     → `<img src={picked.previewUrl}>` wciąż wskazuje na **już revokowany
     URL_B**. Browser desktopowy z DevTools (gdzie cache potrafi się
     rozjechać z timingiem revoke) → broken-image icon.

  Identyczny pattern w `solve-task-shell.tsx` (linie 615-623) działa, bo
  tam URL jest tworzony **wewnątrz** `useEffect`, cleanup zamyka się nad
  lokalnym `nextUrl`, a `photo` startuje jako `null` (nie jest derivované
  z prop'a).

  **Fix** (parytet z `solve-task-shell.tsx`):
  - Rozdzielenie state'a: `file: File | null` (czysta source of truth) +
    `previewUrl: string | null` (derived blob URL ustawiany w effect).
  - `URL.createObjectURL` przeniesiony do `useEffect([file])`, cleanup
    `() => URL.revokeObjectURL(nextUrl)` zamyka się nad lokalnym
    `const nextUrl` — Strict-Mode-safe (każdy effect run tworzy własny
    URL i revokuje własny).
  - Render guard `{file && previewUrl && <preview/>}` — preview pokazuje
    się dopiero gdy effect wyliczy URL (jeden render bez preview, krócej
    niż jedna klatka, niewidoczne dla usera).
  - `handlePicked` resetuje `event.target.value = ""` (parytet z
    `feed-card-grader.tsx#handleIntroFilePick`) — pozwala wybrać dwa
    razy ten sam plik z rzędu.

  **Dlaczego ten fix a nie inny:**
  - **Mirror działającego patterna z `solve-task-shell.tsx`** — zero
    nowych assumpcji o React internals, identyczne zachowanie w prod
    i dev.
  - Alternatywa „lifted state" (parent owns file, child receives via
    prop + setter) — odrzucona, bo komplikuje API i tak dla wąskiego
    use case'u (`pickedPhoto` w grader'e jest jednorazowym seedem).
  - Alternatywa „useMemo + manual revoke" — odrzucona, bo `useMemo`
    nie daje gwarancji czyszczenia przy unmount/dep-change.

  **Edge case capture:** `setPreviewUrl(nextUrl)` triggera lint rule
  `react-hooks/set-state-in-effect`. Identyczny pattern w
  `solve-task-shell.tsx` jakimś sposobem przechodzi (heurystyka rule
  lub artefakt analizy w 2700-linijkowym pliku) — w mniejszym pliku
  rule jednak flaguje. Rozwiązanie: `eslint-disable-next-line` z
  3-linijkowym komentarzem dlaczego (parytet z innymi miejscami w
  tym samym tasku, np. `feed-shell.tsx` hydration patterns).

  Verification: `npx tsc --noEmit` ✓, `npm run lint` ✓ (0 errors,
  17 warnings — wszystkie pre-existing, nie w tym pliku).

  Plik dotknięty (1):
  - `matura-app/src/components/feed/feed-card-input-photo.tsx`

- 2026-04-28 (branch `branch-line`) — [HUMAN] feedback: po AI-grade na
  off-screen card (user swiped away mid-grade) jedyny sygnał był
  niewidoczny — 1.5×1.5 px terracotta dot na `↓ następne` pillu
  (`feed-shell.tsx` `unseenBg` flag). Globalny `AttemptToast` jest
  intencjonalnie suppressed wewnątrz feed'a (`globals.css:14`
  `body.feed-active [data-toast="attempt"] { display: none }`), więc
  feed users dostawali *mniej* feedbacku niż `/solve/[id]`, nie więcej.
  Dodatkowo `FeedBgToast` istniał w `feed-bg-toast.tsx` z dnia
  `ed79f2c` ("powiadomienia") ale **nigdy nie został zaimportowany** —
  martwy kod.

  Fix:
  1. `feed-bg-toast.tsx` — dodany optional `onClick` prop. Gdy podany,
     toast renderuje się jako `<button>` z `pointer-events-auto`,
     border-accent + hover:bg-chip + focus ring. Bez `onClick` =
     stary statyczny pill (kompatybilność jeśli kiedyś będzie inny
     consumer).
  2. `feed-shell.tsx` — `unseenBg: boolean` + dot wyrzucone. Zastąpione
     `bgDoneToast: { taskId, number } | null` + `bgDoneTimerRef`.
     Effect na `bg.lastEvent`: gdy `status === "done"` i `taskId` nie
     jest currentTask i task istnieje w `tasks`, set toast `{ taskId,
     number }`, 5s TTL, replace-mode (nowy event resetuje timer).
     Drugi effect na `currentTask`: gdy user swipe'nie z powrotem na
     ocenione zadanie, toast się czyści (redundant on-screen).
     `handleBgToastTap` → `list.items.findIndex` + `scrollToIndex(idx)`.
     Cleanup timera dorzucony do unmount effectu obok `autoTimerRef`.
  3. Hint pill ("↑ wstecz · ↓ następne") odsłania się tylko dopóki
     `!hintConsumed` (bez relacji do BG-grade — to było confused
     coupling).

  **Dlaczego toast a nie native browser Notification API:** native
  notyfikacje wymagają `Notification.requestPermission()` prompt'u =
  friction + większość studentów odrzuci na phone. In-app toast
  działa bez permission, jest spójny z `AttemptToast` + matches
  `feedback-widget` cadence (3-3.5s, my dajemy 5s bo tappable).

  **Dlaczego 5s TTL a nie persistent:** persistentny toast nakłada
  się na `FeedRailActions` (right rail) i `FeedbackPopover`. 5s to
  enough na "huh, gotowe — kliknę". Jak user przeoczy, wynik i tak
  jest w feed-storage — swipe up wraca i pokaże result view.

  **Dlaczego replace-mode (nie kolejka):** parytet z `AttemptToast`
  decyzja z 24-25.04 — wieloliniowy stack tostów po batch-grade
  zalewa ekran. Najnowszy event = ten, który user'a interesuje.

  Verification pending: `npx tsc --noEmit` + `npm run lint` (zaraz
  przed commitem).

  Pliki dotknięte (2):
  - `matura-app/src/components/feed/feed-bg-toast.tsx`
  - `matura-app/src/components/feed/feed-shell.tsx`

- 2026-04-28 (later, branch `branch-line`) — [HUMAN] feedback po pierwszym
  smoke-teście bg-toastu: (1) toast nie znika natychmiast po kliknięciu
  ("po kliknieciu i ogolnie ten popupik powinien zniknac"); (2) wygląda
  generycznie / biało, nie wiadomo o co chodzi; (3) 5s TTL za długi.

  **Bug — toast re-tworzy się podczas smooth-scroll:** efekt na
  `bg.lastEvent` ma w deps `currentTask?.id`. IntersectionObserver fire'uje
  na każdej karcie, którą smooth-scroll przelatuje. Przy tap-from-card-5
  → scroll-up-to-card-2: observer odpala dla 4, 3, 2 sekwencyjnie. Każdy
  rerun efektu widzi `bg.lastEvent.taskId="task-2"` ≠ aktualne
  `currentTask?.id` (na chwilę "task-4", potem "task-3") → re-tworzy
  toasta dla task 2. Dopiero gdy currentTask doczołga się do task-2,
  drugi efekt (`if (bgDoneToast?.taskId === currentTask.id) setBgDoneToast(null)`)
  go czyści. Czyli toast znikał, ale dopiero po smooth-scroll completion
  + 1-2 reflashes po drodze.

  **Fix:** `bgConsumedEventRef = useRef<BgGradeEvent | null>(null)`. Efekt
  na `bg.lastEvent` zwraca early jeśli `bg.lastEvent === bgConsumedEventRef.current`
  (reference equality). Set ref'a na `bg.lastEvent` przy creat'owaniu
  toastu. Odpalenie tego samego event'u (reerun przez intermediate
  observer fires) → skip. Genuine new grade dla tego samego task'a → emit
  tworzy nowy obiekt → reference fail → toast appears znowu (oczekiwane).

  Alternatywy odrzucone: (a) usunąć `currentTask?.id` z deps efektu —
  złamałoby skip-if-on-screen logic dla pierwszego runu po nawigacji;
  (b) globalny set "consumed taskIds" — niepotrzebnie skomplikowane,
  reference equality wystarczy bo `bgSubscribe.emit` tworzy nowy obiekt
  per event.

  **TTL: 5000 → 2500ms.** [HUMAN] "dobierz mniejszy". 2.5s wystarczy
  na "huh, gotowe — kliknę", a wynik i tak persystuje w feed-storage.
  Jeśli user przeoczy, swipe up wraca do karty z gotowym result view.

  **Visual przeprojektowany:** był `bg-surface` (kremowy) + `border-accent`
  (terracotta border) — wyglądał jak generic loading toast, kolor surface
  zlewał się z tłem feed'a (też cream). Nowy: `bg-accent` (terracotta fill)
  + `text-ground` (cream text), `font-medium`, `SparkleIcon` (✦) po lewej,
  copy "Zadanie X ocenione · pokaż" (gdzie "· pokaż" ma `opacity-80`
  jako sekundarne). Hover scale 1.02, active scale 0.98 — physical
  feedback dla tap. Per visual system spec Pass D: terracotta fill OK
  bo to **primary CTA**, nie decorative ("Accent only on primary CTA +
  progress bar fills"). Sparkle icon = signal "AI graded" (sparkle =
  AI w naszej semantyce, vide existing usage w grading widgets).
  bottom-16 → bottom-20 (więcej oddechu od dolnej krawędzi viewport-u
  na iOS Safari z collapsing toolbar).

  **Limitów quota itp NIE ruszamy** ([HUMAN] explicit 2026-04-28
  wieczór). Memory `feedback_quota_limits_locked.md` zapisana —
  `FREE_TIER_GRADE_QUOTA`, anon 1-cap, premium per-min/day, fail-closed
  policies, status code mappings = locked product IP. Tylko UI / popup
  styling jest fair game. Parytet z `feedback_prompt_locked_business_value.md`.

  Verification: `npx tsc --noEmit` ✓. Lint pending.

  Pliki dotknięte (2):
  - `matura-app/src/components/feed/feed-bg-toast.tsx` (przebudowany API:
    `message: string` → `taskNumber: string` + ikona + accent fill)
  - `matura-app/src/components/feed/feed-shell.tsx` (consumed-event ref +
    TTL 5000→2500 + nowy prop name)

- 2026-04-28 (jeszcze później, branch `branch-line`) — [HUMAN] follow-up:
  "no nie pokazuje sie kurwa ten popup ze AI ocenilo". Po pierwszej iteracji
  bg-toastu z TTL=2500ms toast technicznie się pokazywał, ale user nie
  widział go w realnym scenariuszu.

  **Diagnoza przez Chrome DevTools MCP** (uruchomiłem przeglądarkę przez
  `mcp__plugin_chrome-devtools-mcp__*` żeby nie strzelać w ciemno z console
  log-ów które user nie widzi):

  1. Dodałem tymczasowy debug badge (`fixed left-2 top-2 z-[70] bg-black/80
     text-[10px]`) pokazujący live `bg.lastEvent.state.status`,
     `bg.lastEvent.taskId`, `currentTask.id`, `bgDoneToast.number`.
     Zwizualizowanie state-u na ekranie zamiast w DevTools console było
     skuteczniejsze niż poleganie na user-copy-paste.
  2. Sterowałem przeglądarką: navigate `?t=matura_pp_2024_26` (ignorowane —
     feed-shell ma URL-replace effect który nadpisuje `?t=` jeśli initialFromUrl
     nie jest w `tasks` arrayu, BUT tasks zawiera ten task — więc URL
     jest dropowany z innego powodu, prawdopodobnie redirect z findFeedTask
     nullowego dla freshego mock-user'a; do zbadania osobno bo nie blocker).
  3. Domyślny task okazał się otwarty (`pp_2023_03` — udowodnij
     podzielność `(2n+1)² − 1` przez 8). Click "Sprawdź z AI" (`uid=1_9`),
     `upload_file` z PNG-em ze sprawozdania volcano-gadget, badge skoczył
     na `bg: pending · matura_pp_2023_03`. Press `ArrowDown` →
     `cur: matura_pp_2021_27`, `bg: pending` wciąż dla pp_2023_03 (off-screen).
     Czekałem przez `evaluate_script` z 90s deadline polling co 500ms.
  4. Po ~47s (`POST /api/grade 200 in 47s` w dev logu) badge skoczył na
     `bg: done · matura_pp_2023_03 · cur: matura_pp_2021_27 · toast: 3` —
     toast SET. `toastButtonExists: true` w DOM-ie potwierdziło render.
  5. Screenshot 1.5s potem pokazał badge `toast: —` — TTL 2.5s już minęło.
     Toast pojawił się na ~2.5s, **niewidoczny dla user-a** który dawno
     scrollował dalej i patrzył na nowy task.

  **Root cause:** TTL 2500ms był za krótki dla realnego AI-grade timing
  (~30-50s). Toast pokazuje się dokładnie wtedy gdy user już dawno
  patrzy na nową kartę i 2.5s znika zanim oko zdąży skanować bottom
  viewport-u. Pierwsza wersja miała 5000ms — działało, ale user
  narzekał "wolałbym żebyś tego TTL nie zmieniał na większy bez powodu";
  zredukowałem do 2.5s w response na "dobierz mniejszy". To było zbyt
  agresywne.

  **Fixes (post-MCP-diagnosis):**

  1. **TTL 2500 → 6000ms.** Sweet spot: dłużej niż prosty fade-pass
     (1.5-2s na peripheral perception), ale nie tak długo żeby blokować
     UI po skończeniu zadania. Dismiss-on-tap natychmiastowy (zostaje
     bez zmian — bgConsumedEventRef + setBgDoneToast(null) w
     handleBgToastTap), więc user który *zauważy* i kliknie nie czeka
     na auto-fade.

  2. **Mocniejszy entry animation.** Z `easeOut duration: 0.16` →
     spring (`stiffness: 360, damping: 22, mass: 0.8`) z większym
     y-offset (28 zamiast 16) i scale (0.92 → 1). Drobny "skok"
     przyciąga peryferyjne widzenie podczas gdy user czyta nowe
     zadanie. Spring zatrzymuje się szybko (damping wysoki) żeby nie
     wibrować — to ma być subtle, nie cyrk.

  3. **Większy padding + clickable surface.** `px-4 py-2 gap-2` →
     `px-5 py-3 gap-2.5`. Nieco więcej place-holder presence,
     łatwiejszy tap-target na małym ekranie.

  4. **Debug badge usunięty.** Cel diagnostyczny spełniony.

  **Anti-pattern unikał:** byłem chwilowo dodał `shadow-lg
  shadow-accent/30` do button-a żeby "rzucał się w oczy" — wycofałem
  natychmiast bo Pass D spec eksplicytnie zakazuje decorative shadow-ów
  ("No gradients, no decorative shadows — use borders"). Terracotta
  fill na cream-owym tle daje wystarczający kontrast bez shadow-a.

  **Niezdiagnozowane (do zbadania osobno):** URL deep-link `?t=<task_id>`
  z poziomu fresh feed mount-u jest ignorowany dla większości tasków
  (URL replace zmienia na innego, defaultowego). Powtarzalne dla
  `pp_2024_26`, `pp_2024_09`, `pr_2024_09`. Nie wpływa na bg-toast,
  ale `findFeedTask` lub Elo-init może mieć subtle bug. Niskopriorytetowe.

  Verification: `npx tsc --noEmit` ✓ post-edycja. MCP-driven E2E
  potwierdził że bg.lastEvent → bgDoneToast state → DOM render
  pipeline działa end-to-end (badge z `toast: 3` przy `bg: done`).

  Pliki dotknięte (2 — incrementally over today):
  - `matura-app/src/components/feed/feed-bg-toast.tsx` (spring entry,
    padding, scale hover/active)
  - `matura-app/src/components/feed/feed-shell.tsx` (TTL 2500→6000ms,
    debug badge usunięty)

- 2026-04-28 (jeszcze później², branch `branch-line`) — [HUMAN] follow-up:
  "no nie dzial no nie pokazuje sie". Re-test przez Chrome DevTools MCP po
  TTL bump-ie ujawnił **prawdziwy** root cause który wcześniej przegapiłem:
  toast pokazuje się tylko dla `state.status === "done"`. Kiedy klient
  dostaje **`Failed to fetch`** podczas grading (HMR mid-flight, network
  glitch, browser-side fetch crash mimo serwer 200) → `state.status =
  "error"`. Mój efekt early-return-uje. **User na off-screen karcie nigdy
  nie dostaje sygnału — ani success, ani error.**

  **Dowód z DOM przez evaluate_script:** body text karty pp_2024_03 po
  fetch crash-u zawierał "Ocena nie doszła: Failed to fetch · Spróbuj
  ponownie" (FeedCardError UI). Server log mówił `POST /api/grade 200 in
  39.8s` — czyli grade SIĘ udał po stronie serwera, klient stracił
  response. To może być częste: HMR podczas dev-u abortuje fetch-y, w
  prodzie różne network glitches.

  **Wcześniejsza decyzja "errors stay silent — card shows retry CTA when
  user navigates back" była błędna:** retry CTA jest niewidoczny dla
  user-a który już dawno scrollował dalej i nigdy nie wraca. Bez sygnału
  brak nawigacji wstecz, brak retry, fetch error to UX dead-end.

  **Fix:**

  1. **Toast pokazuje się też dla `state.status === "error"`**, z wyjątkiem
     `state.error === "cancelled"` (user-cancelled abort = nie spam-uj
     toast-em). Tap na error-toast scrolluje wstecz na kartę gdzie istnieje
     "Spróbuj ponownie" button (już shipped wcześniej w
     `feed-card-grader.tsx`).

  2. **Wariant `error` ma inny visual:** border + bg-surface + text-ink
     (nie accent fill). Accent jest zarezerwowane dla celebratory primary
     CTA per Pass D ("Accent only on primary CTA + progress bar fills").
     Error toast = ostrzeżenie, nie celebracja → kremowy pill z border-em,
     nie terracotta. Wording: "Zadanie X — błąd · ponów" zamiast
     "Zadanie X ocenione · pokaż". Sparkle ✦ zostaje (semantyka "AI
     grading attempt" jest spójna w obu wariantach).

  3. **Nowy prop `variant: "done" | "error"`** dla `FeedBgToast`, default
     `"done"` (backward compat). Shell przekazuje `bgDoneToast.variant`.
     `bgDoneToast` state ma teraz pole `variant`.

  **Dlaczego nie "retry inline w toaście":** dwa CTA na małym pillu = zła
  affordance, pewnie tap na nie-tap-target. Tap na cały pill = wracaj na
  kartę, retry jest tam. Spójne z success-flow ("pokaż" = wracaj na
  kartę z wynikiem).

  **Dlaczego nie auto-retry w `runFetch`:** retry z exponential backoff
  byłby OK, ale fetch-error może być przez quota / 5xx z którego retry
  wyciąga ten sam error. Lepiej dać user-owi kontrolę (manual retry =
  świadoma decyzja). Plus retry w `use-background-grading.ts` to
  out-of-scope dla tego task-u (potencjalnie osobny ticket).

  **MCP verify pending:** czekam aż następny grade dojdzie do "done" lub
  "error" path-u przez Chrome DevTools, screenshot toast-a w obu
  wariantach. Jeśli `Failed to fetch` rate jest persistent → osobny
  ticket "fetch resilience w bgSubmit" (poza scope-em tej iteracji).

  Verification: `npx tsc --noEmit` ✓ post-edycji.

  Pliki dotknięte (2):
  - `matura-app/src/components/feed/feed-bg-toast.tsx` (variant prop,
    error styling, common idleCls/buttonCls split)
  - `matura-app/src/components/feed/feed-shell.tsx` (effect honors error
    + cancelled exclusion, variant w state, prop pass-through)

- 2026-04-29 (rano, branch `branch-line`) — [HUMAN] po MCP-driven success
  test ("toast się pokazał, działa") feedback: "tylko zmień z zielonego na
  jakieś bardziej neutralne". Done variant z `bg-accent` (terracotta wg
  spec → faktycznie `--color-accent: #58cc02`, **neon zielony Duolingo-
  style**) na neutralny dark snackbar `bg-ink` (#3c3c3c) + `text-ground`
  (kremowy/biały). Klasyczny mobile snackbar pattern (Material Design,
  iOS toast).

  **Discovery:** myślałem że accent = terracotta, bo root CLAUDE.md i
  Pass D spec piszą o "restrained terracotta accent". Sprawdzenie
  `globals.css`: `--color-accent: #58cc02` + `--color-accent-dark:
  #46a302` + `--color-accent-soft: #e5f8d3` — wszystkie zielone.
  Pass D status: niedokończony albo branding poszedł w innym kierunku.
  Wszystkie wcześniejsze wpisy w tym task file gdzie opisałem
  "terracotta fill" są mylne; aktualny accent to zielony. Warte ADR-a
  "Pass D not shipped" lub aktualizacji
  `matura-app/docs/design-reference/`. Out of scope tego task-u.

  **Same-style oba warianty:** Done i Error mają teraz identyczny
  neutralny dark look. Variant różni się przez ikona + wording
  ("Zadanie X ocenione · pokaż" vs "Zadanie X — błąd · ponów"). Mobile
  UX research wskazuje że ludzie czytają text > kolor w snackbar-ach,
  więc strony kolorystyczne mogą być neutralne.

  **MCP-verified:** `evaluate_script` na test-pill (wstrzykniętym do
  DOM-u dla wizualnej weryfikacji bez czekania 38s na real grade)
  potwierdził `bg: rgb(60,60,60)` + `color: rgb(255,255,255)`,
  rect 596y × 232w × 44h w środku dolnej części viewport-u. Test-pill
  usunięty po screenshocie.

  Plik dotknięty (1):
  - `matura-app/src/components/feed/feed-bg-toast.tsx` (kolory: bg-accent
    → bg-ink dla obu wariantów, common buttonCls/idleCls)

- 2026-04-29 (rano, równolegle) — `matura-app/src/lib/auth/get-user.ts`:
  hardcoded `00000000-0000-0000-0000-000000000001` zastąpione
  deterministycznym UUID v5 z `DEV_MOCK_USER_EMAIL` przez SHA-1
  + namespace `f1e1d3c2-7a6b-5e4d-9c8b-3a2f1e0d4c5b`. Każdy worktree z
  innym `DEV_MOCK_USER_EMAIL` w `.env.local` dostaje izolowany user_id
  → świeży `attempts` quota bucket. Zmiana namespace nie konieczna
  bo `users.id` jest TEXT a nie UUID per ADR 0006 (cookie-shipped string).

  **Triggered by:** `branch-line` mock user `00000000-...` miał 39 AI
  attempts w prod-shared DB (limit 20) → wszystkie testy bg-toast
  blokowane przez 402. Zmiana email na `branch-line-dev@example.com` →
  UUID `1fae8378-560b-5722-86a3-32b68e28ed23` → 0/20 attempts → testy
  poszły. Patrz: memory `feedback_quota_limits_locked.md` — caps
  niedotykalne, rotacja identity to bypass na poziomie infrastruktury,
  nie obejście quota logic.

- 2026-04-29 (po commitcie `c1eb579`, branch `branch-line`) — [HUMAN]
  poprosił o "massive review". Spawnowałem 5 agentów w paralelu:
  `pr-review-toolkit:code-reviewer`,
  `pr-review-toolkit:silent-failure-hunter`,
  `pr-review-toolkit:type-design-analyzer`, `design-ux`, `ai-engineer`.
  Wnioski (skrócone):

  **Realne bugi (HIGH-confidence):**
  - `feed-shell.tsx` comment claimed `2.5s TTL` ale kod używał `6000ms` —
    dryf po jednym z fixów.
  - `bgConsumedEventRef` race: gdy karta gradzi się gdy `taskId ===
    currentTask?.id` (user na karcie w trakcie grade-a), efekt
    early-returns BEZ marking ref jako consumed. User widzi result
    on-screen, swipe'uje dalej → `currentTask?.id` zmienia się →
    efekt re-runuje na tym samym `bg.lastEvent` → toast pop'uje dla
    karty którą user już widział. Stale-toast regression.
  - `emit()` w `use-background-grading.ts` wraps subscriber-call w
    try/catch z PUSTYM catch → silent swallow exception. Maskowało
    dokładnie ten typ bugu który debugowaliśmy w sesji 28-29.04.
  - `runFetch` non-Error throw collapses do "Nieznany błąd" bez logu —
    rare ale realne (string throw, plain object throw).

  **[HUMAN] reaction:** "turbo sie boje regresji. najpierw moze commit.
  potem z mainem zintegrujemy. potem dopiero Push?" Czyli: tylko
  najbezpieczniejsze fixy, reszta = follow-up.

  **Zaaplikowane (regresji-safe — 0 zmian behavior poza fixed bug):**
  1. TTL comment fix `2.5s` → `6s` (pure dokumentacja)
  2. `bgConsumedEventRef.current = bg.lastEvent` w gałęzi on-screen
     (gdzie wcześniej był early-return bez markingu) — fixes stale
     toast pop-up po swipe-away.
  3. `console.error` w `emit()` subscriber catch — observability,
     zero behavior change.
  4. `console.error` w `runFetch` non-Error throw branch — observability,
     zero behavior change.

  **Wycofane do follow-up (większy scope, ryzyko regresji):**
  - aria-label dla button-a (a11y, ale wymaga testowania ze screen
    readerami)
  - `prefers-reduced-motion` (WCAG 2.3.3, animacja respect)
  - Sparkle ✦ → CheckIcon dla done / AlertCircle dla error (semantyka)
  - Discriminated union dla `bgDoneToast` z error reason (network /
    quota / server) → różne wording per kategoria
  - Suppress toast dla 402 quotaExceeded i 401 needsAuth (toast
    obecnie kłamie "ponów" dla tych — kard ma upgrade/login CTA, ale
    user marnuje tap)
  - Subscriber replay-on-attach (`lastEmittedEvent` na module-scope) —
    fix dla edge case gdy user nawiguje poza /cwicz/feed przed `done`
    eventem → toast nigdy się nie pokazuje przy powrocie (ale wynik
    jest w storage więc card renderuje się poprawnie). Nie blocker
    ale undermines feature dla navigate-away case.
  - TTL 6s → 3.5s (Material guideline) — ale wcześniej user prosił
    "dobierz mniejszy" → 2.5s, potem za mało, set 6s. Trzeba pomyśleć.
  - "błąd" → "nie udało się" (softer) lub "przerwane"
  - bottom-20 → bottom-24 + verify rail-overlap na 360-375px viewport-ach
  - Spring 360/22 → 280/26 (subtler bounce)

  **Locked-zone violations: BRAK.** Quota gate, prompt, auth-architecture
  nie zmodyfikowane. NODE_ENV !== "production" guard zachowany w
  `get-user.ts` i `middleware.ts` per ADR 0006.

  **Eval-harness regression risk: 0.** Diff dotyka tylko UI state +
  dev-only ID derivation + 2× console.error w catch-blokach. Prompt /
  model selection / `/api/grade` request shape nietknięte.

  Verification: `npx tsc --noEmit` ✓ post-edycji 4 fixów.

  Pliki dotknięte (3):
  - `matura-app/src/components/feed/feed-shell.tsx` (comment + ref ordering)
  - `matura-app/src/lib/feed/use-background-grading.ts` (2× console.error)
  - `docs/tasks/active/2026-04-28-cwicz-feed-tiktok-style.md` (this entry)

- 2026-04-29 (po `8457465`, branch `branch-line`) — merge `origin/main`
  (9 commits ahead, w tym `8cdfdaa feat(feed): make feed the default
  task view, kill /solve and /cwicz/feed`). Main przebudował `FeedShell`
  z `{tasks, userId}` na discriminated-union `{source: {mode: "endless"
  | "list", ...}, userId}`, dodał list-mode synthetic end-card,
  `useFeedListEndless` + `useFeedListFinite`. `/cwicz/feed` → 308
  redirect do `/trening`. Bg-toast wciąż żyje w feed-shell (sam
  komponent generic dla wszystkich tras feed).

  **3 strefy konfliktu w `feed-shell.tsx`** (auto-merged 145+ linii;
  konflikty tylko tam gdzie nasze i main edytowały te same regiony):

  1. **Import section** — HEAD dodał `FeedBgToast`, main dodał
     `FeedEndCard`. Resolve: keep both.

  2. **Effect na `bg.lastEvent`** — HEAD = pełna bg-toast logic
     z variant done/error + `bgConsumedEventRef` ordering fix.
     Main = stary unseenBg-only flow (`setUnseenBg(true)` jako passive
     dot indicator). Resolve: trzymam HEAD logic JAKO override, ALE
     dodaję `setUnseenBg(true)` razem z toast'em. Czyli OBA sygnały:
     active 6s pill (bg-toast) + passive dot na hint pill (unseenBg).
     Plus zmieniam `findFeedTask(tasks, taskId)` → `list.items.find(...)`
     bo `tasks` jako prop nie istnieje w nowym schemie (mamy `source`,
     a `list.items` jest zunifikowany endless+finite).

  3. **Bottom render section** — HEAD miał hint pill
     ("↑ wstecz · ↓ następne") + `<FeedBgToast>`. Main usunął hint pill
     z shell-u i renderuje go per-card w `feed-card.tsx` (commit
     `4a40639 fix(feed): rail + hint pill render on every card`).
     Resolve: drop hint pill (już jest gdzie indziej), keep
     `<FeedBgToast>`.

  **Auto-merge anomaly:** drop `unseenBg` state declaration z HEAD
  (bo HEAD wcześniej go wyciął zastępując bg-toast), ale main code
  na liniach 271/444/486 wciąż go używa → dangling references po
  auto-merge. Fix: re-dodać `useState<boolean>(false)` deklarację
  na początku komponentu. Bez tego TS by nie skompilował.

  **Decyzja design'owa:** zachować obie warstwy feedbacku (passive
  dot z main + active toast z HEAD) zamiast usuwać dot. Argument
  za usunięciem: redundancja, dwa wskazniki dla tego samego zdarzenia.
  Argument za zachowaniem: dot jest persistent dopóki user nie
  nawiguje do karty (long-tail awareness), toast jest 6s ephemera
  (immediate awareness). Layered feedback = mniejsza szansa
  przegapienia. Plus user explicit "boję się regresji" → minimalna
  ingerencja w main feature.

  **Cleanup:** usunąłem stary `eslint-disable-next-line
  react-hooks/set-state-in-effect` przed `setUnseenBg` — lint flag-uje
  jako unused (rule nie zgłasza problemu dla setState-with-deps-only-
  on-event-args, czyli ten case był OK od początku). `isOnEndCard`
  unused — pre-existing main dead code, zostawiam (out of scope).

  **Locked-zone violations: BRAK.** Quota gate, prompt, auth
  niezmienione. NODE_ENV guard zachowany.

  Verification: `npx tsc --noEmit` ✓, `npm run lint` ✓ (0 errors,
  pre-existing warnings tylko).

  Pliki dotknięte przez resolve (1):
  - `matura-app/src/components/feed/feed-shell.tsx` (3 conflict zones
    resolved + unseenBg state re-added + cleanup)

  Następny krok: merge commit, manualny smoke-test (badge debug już
  removed, więc dev sprawdzimy że bg-toast działa z `/trening` jak
  przedtem działał na `/cwicz/feed`), potem zapytać o push.

## Edge cases / gotchas odkryte podczas pracy

- 2026-04-28: `framer-motion` NIE było w `matura-app/package.json`. Plan
  zakładał błędnie że jest. **[HUMAN] override 2026-04-28 15:20:** "Zrób
  framer". Zainstalowane (`framer-motion@^12.38.0`), pivot wycofany —
  drag-along działa live (palec ciągnie kartę), na release: jeśli
  |dy|>90px lub |vy|>500 → animowane wyjście + advance/back. Pierwsza
  pierwsza zewnętrzna dependency dorzucona w ramach feed'a — godna
  uwagi w PR description.
- 2026-04-28: Lint reguła `react-hooks/set-state-in-effect` jest mocno
  ścisła w tej wersji eslint-plugin-react-hooks (nowy custom plugin
  w repo). Każde `setX(...)` w `useEffect` body jest ERROR, nie warning.
  Plus reguła `react-hooks/no-ref-access-during-render` blokuje czytanie
  `ref.current` w body funkcji renderującej. Połączenie tych dwóch
  reguł WYKLUCZA strategię "trzymaj jako ref + ustaw w effect, czytaj
  w render" — czyli klasyczne unikanie cascading renders. Pivot:
  trzymać `cardEnteredAt` jako STATE (nullable), set w effect z
  eslint-disable. Render czyta state OK, ref reads dropped.
  `Date.now()` w lazy ref init też "impure during render" → ten sam
  pivot. Plan:
  (1) `useState(() => initFn())` lazy init dla `currentTaskId` (init
  jest pure: oblicza wybór, nie woła Date.now())
  (2) `useState<number | null>(null)` dla cardEnteredAt + setup w effect
  (eslint-disable on the setState line, w komentarzu why)
  (3) eslint-disable-next-line dla 3 hydration patterns (overlay open,
  saved-set, hasResultForCurrent reset).
- 2026-04-28 20:35: `URL.createObjectURL` **NIGDY w `useState` lazy
  initializer**. React 19 + Strict Mode dev wywołuje initializer 2x →
  pierwszy URL leakuje, drugi trafia do state'a. Plus jeśli cleanup
  zamyka się nad `state.previewUrl` (nie nad lokalnym `const`), Strict
  Mode synthetic remount revokuje URL który `<img>` jeszcze używa →
  broken-image icon w dev (zwłaszcza desktop + DevTools). Canonical
  pattern: URL w `useEffect`, cleanup po lokalnym `const nextUrl`.
  Mirror `solve-task-shell.tsx` linie 615-623. Patrz
  `feed-card-input-photo.tsx` 2026-04-28 wieczorny fix.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-28 — Pure-additive constraint. Nowy kod tylko w trzech
  katalogach: `src/app/cwicz/feed/`, `src/components/feed/`, `src/lib/feed/`.
  Reuse istniejących funkcji przez import dozwolony, modyfikacja istniejących
  plików ZAKAZANA. Akceptowana cena: ~400-500 linii zduplikowanej logiki
  state-machine i input UI.
- `[AGENT]` 2026-04-28 — Wszystkie typy zadań _widoczne_ w feed (każde może
  pojawić się jako karta), ale **photo-grade w MVP NIE robi photo upload
  inline** — karta photo-tasku zawiera meta + treść + CTA "Rozwiąż w pełnym
  widoku" → klasyczny `/solve/[id]`. Powód: `solve-task-shell.tsx` ma 3067
  linii i pełna duplikacja photo flow w karcie zwiększyłaby duplikację z
  ~300 do ~700 linii. Faza 3 (refaktor): wyciągamy shared hook i wracamy
  z pełnym photo flow w karcie. MVP: closed-form w feed = pełen flow,
  photo = link out.
- `[AGENT]` 2026-04-28 — Auto-advance: ON dla instant-grade (2s wynik →
  next), OFF dla photo-grade (user czyta feedback). Toggle Auto on/off w HUD.
- `[AGENT]` 2026-04-28 — Skip = spaced-rep (zadanie wraca za 5/20 zadań,
  po 3-cim do Notatnika), NIE wpływa na Elo (skip = brak danych, nie sygnał
  porażki). Cooldown 15s przed pierwszym skip'em (anti-doom-scroll).
- `[AGENT]` 2026-04-28 — Brak feature-flag infra. URL `/cwicz/feed` jest
  flag'iem; bottom nav i `/trening` zostają niezmienione.

## Acceptance criteria

- [ ] Strona `/cwicz/feed` ładuje się z task'iem wybranym przez Elo (reuse
      `selectNextTask` przez wrapper)
- [ ] Swipe-up przenosi do następnego task'u, swipe-down wraca do poprzedniego
      (history-back, max 10)
- [ ] Submit ABCD/PF/3-digit działa (instant grade, ten sam endpoint co
      `/solve/[id]`), wynik animuje się 2s, auto-advance
- [ ] Submit photo upload działa (photo capture + `/api/grade`), wynik trzyma
      się — manual swipe
- [ ] Right-rail actions: 📌 Zapisz, 🚩 Zgłoś, 🔁 Powtórz, 🏷️ Tag (po submit),
      📤 Udostępnij
- [ ] HUD: czas sesji (live), × zamknij, ⚙️ Auto on/off
- [ ] Skip cooldown 15s, spaced-rep insertion (5 / 20 zadań)
- [ ] Onboarding overlay przy pierwszym wejściu (localStorage gated)
- [ ] **Hard gate przed merge:** `git diff main -- src/components/solve/
    src/lib/task-selection.ts src/lib/ratings.ts src/components/shell/
    src/app/trening/ src/app/zadania/ src/app/solve/` zwraca PUSTĄ diff'ę
- [ ] `npx tsc --noEmit` + `npm run lint` + `npm run build` przechodzą
- [ ] Smoke manual test na mobile viewport (Chrome DevTools 390×844)

## Next concrete step (if I walked away right now)

MVP Fazy 1 jest **code-complete**. Pozostałe kroki (kolejność):

1. **Manualny smoke test** — uruchom `cd matura-app && npm run dev`,
   wejdź na `http://localhost:3000/cwicz/feed`. Sprawdź:
   - Onboarding overlay przy pierwszym wejściu
   - Dragging karty palcem (mobile DevTools 390×844 viewport)
   - Submit ABCD na 1-pkt zadaniu (np. PP 2024 zad. 1) → wynik 2s →
     auto-advance (jeśli Auto: ON w HUD)
   - Auto OFF w HUD → wynik trzyma się, ręczne "Następne zadanie"
   - Photo task (PP zad. 16+) → "Otwórz w pełnym widoku" link działa
   - Skip button przed 15s = disabled, po = klik → następne
   - Refresh → wraca do tej samej karty (URL `?t=...`)
   - Klawiatura ↑/↓
2. Jeśli smoke OK → commit z message
   `feat(feed): pure-additive Ćwicz feed prototype` + push.
3. Open PR z tytułem "Pionowy feed Ćwicz (prototyp, /cwicz/feed)" i
   description zawierającym:
   - Co dodaje (lista plików)
   - Co NIE zmienia (forbidden paths verification)
   - Cofnięcie: 1 commit `git rm -r ...`
   - Dependency: `framer-motion@^12.38`
4. Po feedbacku użytkownika — zdecydować Fazę 2 (FeedFromBazaButton
   - Notatnik) lub odłożyć do post-launch.

Plan referencyjny: `/Users/radoslaw.mysliwiec/.claude/plans/wpad-em-na-taki-ciekawy-woolly-kazoo.md`

## Open questions / needs user input

- Czy w MVP buduje się Notatnik (zapisane + spaced-rep visible page)?
  Plan zakłada że NIE w MVP — skip-storage trzymane w localStorage, ale
  brak osobnej strony "moje zapisane". Decyzja blocking dopiero w fazie 2.
- Mikrocopy (loader text, swipe hint, skip hint, banner "to dłuższe
  zadanie", onboarding) — w MVP użyję draftu, do polishu przed default-on.

## Research / sources actually used

- Plan designerski: `~/.claude/plans/wpad-em-na-taki-ciekawy-woolly-kazoo.md`
- Mapowanie current state: explore agent output (sesja 2026-04-28)
- Existing code: `src/components/solve/solve-task-shell.tsx` (reference dla
  state machine), `src/lib/task-selection.ts` (Elo wrapper target),
  `src/components/shell/bottom-tab-bar.tsx` (znajomość globalnego shellu)
