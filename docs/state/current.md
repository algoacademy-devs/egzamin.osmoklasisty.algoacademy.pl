# Current state — what's in flight right now

_Updated: 2026-04-29 (feed jako standardowy widok zadania — `/trening{,/[id]}`
+ `/zadania/[id]` mountują FeedShell, `/solve/[id]` i `/cwicz/feed` to 308
redirecty, target_level respektowany w endless, position chip + end-card w
list mode — branch `feat/feed-as-default-task-view` ready to PR)_

> This file is the 30-second brief on what's happening. Every session should
> read this BEFORE touching code, and update it whenever in-progress / blocked /
> done / next-up state changes. It's the index into `docs/tasks/active/*.md`
> where the real detail lives.
>
> **Rule:** when a commit changes in-flight state (new task started, task
> moved to blocked, task finished), this file must be updated in the same
> commit. Enforced by `scripts/check-docs-discipline.sh`.

## Recently done (7-day rolling window — additions)

- 2026-04-30 — [`onboarding-copy-pass`](../tasks/active/2026-04-30-onboarding-copy-pass.md):
  cztery onboarding surfaces (`/onboarding` intro subhead + register
  H2 + register feature #4 title + register feature #3 body)
  tightened per Krug + Zinsser audit + founder voice. A/B/C aprobata
  `[HUMAN]` 2026-04-30 → commit `512e52f`. D pierwsze odrzucony
  ("nie ta wersja"), druga iteracja wariant C (tytuł nietknięty,
  body w founder pitch voice „celuje w twoje słabe strony — żeby
  jak najszybciej podbić wynik") zaaprobowany → commit `88e6a83`.
  Następnie scope expand: anon na `/profil` widział "Wyloguj się"
  (trust-killer). Fix swap Wyloguj↔Zaloguj zaaplikowany — `src/app/profil/page.tsx`
  conditional render z lucide log-in iconem dla anon → commit `547ee4d`.
  Po live-review na dev 3003 founder dorzucił dwa follow-upy:
  (1) hide `BetterModelSupportCard` dla anon ("absurdalne kazac
  niezalogowanemu placic"), (2) revert H2 "Załóż konto, żeby
  zapisać postępy" → "Załóż konto, żeby otrzymać pełen dostęp"
  (original "duzo lepsze" subiektywnie po przejściu flow). Voice
  principle stoi, to punktowy `[HUMAN]` override, nie unfix. E (landing subhead rewrite)
  odsunięte do osobnej landing redo. Zapis
  `memory/feedback_landing_human_voice.md` (z pkt 7 o rejekcie ≠ close)
  + verbatim founder pitch (`memory/project_founder_pitch_2026_04_30.md`)
  + `feedback_polish_chat_no_anglicisms.md`. Branch
  `fix/onboarding-copy-pass`, PR pending.

- 2026-04-29 — [`landing-redirect-to-zadania`](../tasks/active/2026-04-29-landing-redirect-to-zadania.md):
  authed `/` middleware redirect target zmieniony z `/trening` na
  `/zadania` (Baza zadań). `[HUMAN]` request — Baza zadań to
  domyślny landing dla zalogowanych, endless feed (`/trening`) zostaje
  jako jeden z trybów, nie default. Branch
  `fix/landing-redirect-to-zadania`, PR pending.

- 2026-04-29 — [`instant-result-show-solution-toggle`](../tasks/active/2026-04-29-instant-result-show-solution-toggle.md):
  Karta wyniku dla instant-grade (ABCD / closed_tf / 3-cyfrowe „kratki")
  ukrywa `result.summary` (które zawiera reveal poprawnej odpowiedzi)
  domyślnie i wystawia toggle „Pokaż rozwiązanie" → osobna sub-card
  z `Rozwiązanie` headerem i pełnym summary. Onboarding ABCD na
  `/onboarding` (krok 2 we `OnboardingFlow`) używa tej samej `FeedCard`
  → dziedziczy zachowanie. Drop'd `resultSource !== "instant"` gate na
  `onRetry` w `feed-card-grader.tsx` — przycisk „Spróbuj jeszcze raz"
  teraz renderuje się też dla instant gdy `!isMax`. Branch
  `feat/abcd-pf-coding-show-solution-toggle`. tsc + build zielone.
  PR pending.

- 2026-04-29 — [`difficulty-stars-on-task-view`](../tasks/active/2026-04-29-difficulty-stars-on-task-view.md):
  reusable `<DifficultyStars>` ekstraktowany z `/zadania` i podpięty na
  `/task/[id]` (MetaCard "Trudność" + sidebar "Statystyki CKE") oraz w
  `solve/TaskDetailsModal`. Number /100 wycofany — band już echem
  podpisu ("średnie", "trudne"). Branch
  `feat/difficulty-stars-on-task-view`, PR pending.

- 2026-04-29 — [`grading-result-details-sheet`](../tasks/active/2026-04-29-grading-result-details-sheet.md):
  V1 (PR #132, in-card phase swap) zmergowany. V2 follow-up po
  `[HUMAN]` "wyjeżdża z dołu i scrollable" feedback: refactor na
  prawdziwy slide-up overlay portal-rendered do `document.body`,
  framer-motion spring slide + drag-down dismiss + backdrop click +
  Esc + body scroll-lock. Phase `"result-details"` cofnięte z
  grader/shell/card; `FeedCardResult` trzyma local `showDetails` +
  renderuje overlay. Branch `feat/grading-result-details-overlay`,
  PR pending.

- 2026-04-29 — [`feed-elo-repick-no-restore`](../tasks/active/2026-04-29-feed-elo-repick-no-restore.md):
  feed `/trening` przestał pokazywać archiwalną submisję ("Błąd, prawidłowa
  to D") gdy Elo wrzuca już rozwiązane zadanie do feeda jako re-pick. Origin-aware
  restoration: `FeedListState.restorationAllowed: Set<string>` populowany w
  `useFeedListEndless` z URL-base + HISTORY_PREFILL (scroll-back territory),
  Elo lookahead/extend/pickInitial-without-URL excluded → render jako fresh
  intro. `useFeedListFinite` (Baza zadań) zachowuje status quo (wszystkie
  items eligible). Nowy prop `allowRestore` na `FeedCard`/`FeedCardGrader`
  (default `true`), guarduje jedynie blok `getResult()` — BG-pending reattach
  niezmieniony. Reload `/trening/[id]=X` nadal preserwuje wynik X (URL-base
  jest w Set od `useState` initial init, więc pierwszy mount nie widzi
  pustego seta). tsc/build zielone, lint state niezmieniony. Doc:
  [`matura-app/docs/FEED_RESULT_RESTORE.md`](../../matura-app/docs/FEED_RESULT_RESTORE.md).

- 2026-04-29 — [`feed-as-default-task-view`](../tasks/active/2026-04-29-feed-as-default-task-view.md):
  branch `feat/feed-as-default-task-view`. Feed = jedyny widok zadania.
  `useFeedList` split na endless (z target_level subscribe) + finite;
  `FeedShell` discriminated union mode; nowy `/zadania/[id]` (feed list-mode
  z `buildFilteredOrderedList` z URL-a + LS attempts), `/trening{,/[id]}`
  na FeedShell endless, `/solve/[id]` + `/cwicz/feed` to 308 permanent
  redirects (zachowują querystring). Position chip "X / Y" + FeedEndCard w
  list-mode, AppShell + nav-items + feedback-widget rozszerzone o
  feed-overlay routes. Skasowane `solve-task-shell{,-trening}.tsx`,
  `trening-redirect.tsx`, `app/cwicz/feed/{layout,viewport-test}`.
  tsc/lint/build zielone. PR pending.

- 2026-04-28 — [`feed-header-polish`](../tasks/active/2026-04-28-feed-header-polish.md):
  branch `feat/feed-header-polish`. Header karty `/cwicz/feed`: jawny przycisk
  "← Baza zadań" top-left (zamiast `✕` top-right), chip `X% maturzystów rozwiązało`,
  tytuł `Matura Podstawowa YYYY` / `Rozszerzona YYYY`, wyrzucona linia "otwarte · 2 pkt".
  `handleClose` + `Esc` przerouted na `/zadania`. tsc/lint/build zielone.

- 2026-04-29 — [`fix-feed-ios-swipe`](../tasks/active/2026-04-29-fix-feed-ios-swipe.md):
  PR #111 merged (60b0c26). Wykluczenie `/cwicz/feed` z shellu, niżej swipe thresholdy,
  inner scroll containment. **NOTE:** quick fix nie wystarczył — `touch-pan-y` zablokował
  swipe-up wewnątrz inner div na iOS. Superseded przez `feed-scroll-snap` (real fix).

- 2026-04-28 — [`solve-browser-nav-ux`](../tasks/active/2026-04-28-solve-browser-nav-ux.md):
  duplikat "Sprawdź statystyki zadania" usunięty; chipy PP·rok/Zadanie N/N pkt wyrzucone
  z SolveIntro; link "Treść zadania" dodany top-left w solve shell; "Lista zadań" widoczny
  na mobile w /task/[id]. tsc/lint zielone.

## In progress (active work, parallelised across branches/worktrees)
- [`trening-exclude-mastered`](../tasks/active/2026-04-30-trening-exclude-mastered.md) —
  **P1 2026-04-30**, branch `fix/trening-exclude-mastered-tasks`. Fix `/trening`
  re-surfacing tasks the user already maxed (founder Discord report 00:30,
  user 4c0a / mcj.mezyk@gmail.com after 129 attempts). Root cause:
  `task-selection.ts:106-116` sorted attempted tasks ascending by score
  without an upper bound, so `bestScore === 1.0` survived as a retry
  candidate. Fix: skip-mastered filter in both `selectNextTask` and
  `selectNextTasks` retry blocks, plus new "Utrwalenie — wszystko już
  zaliczone" last-resort branch in `selectNextTask` so the feed never
  goes empty for power users. `MASTERY_SCORE = 1.0` strict (`[HUMAN]`
  2026-04-30). 3 new vitest cases. ALGORITHMS.md updated.
  Verification + commit pending.

- [`kill-feed-autoscroll`](../tasks/active/2026-04-30-kill-feed-autoscroll.md) —
  **P1 retention fix, 2026-04-30**, branch
  `feedback-autoscroll-feed-frustruje-uytkownika`. `[HUMAN]` direct
  feedback: "autoscroll w dół w tym feed STRASZLIWIE WKURWIA USERA".
  Opcja A (kill switch) zatwierdzona — wycina cały auto-advance
  4s-po-max-points mechanizm w `feed-shell.tsx` + kasuje dead
  `feed-hud.tsx` (chip "Auto: ON/OFF" nigdy nie był renderowany,
  `loadAutoAdvance` default ON, userzy bez UI do wyłączenia → frustracja).
  `onSolved?` callback chain w `feed-card.tsx`/`feed-card-grader.tsx`
  zachowany jako optional API bez konsumenta (5 ścieżek gradingu, łatwiej
  dopisać konsumenta jutro niż wycinać+dopisywać). tsc + build zielone,
  lint state niezmieniony (4 warnings + 2 errors pre-existing). PR pending.

- [`feedback-screenshot-upload`](../tasks/active/2026-04-29-feedback-screenshot-upload.md) —
  **P2 2026-04-29 CEO request**: opcjonalny załącznik zdjęcia w widgecie
  "Co możemy poprawić?". Klient: file picker + preview + clear, submit
  przez `multipart/form-data` gdy plik obecny (JSON path bez zmian gdy
  brak). Serwer: parsuje multipart, waliduje MIME (PNG/JPEG/WebP/GIF) +
  size (≤5 MB), forwarduje do Discord webhooka jako native attachment
  (`payload_json` + `files[0]` + `attachment://<filename>` w embed
  image — inline preview na kanale). Logowane meta: `has_screenshot`,
  `screenshot_size_bytes`, `screenshot_mime`; content pliku NIE
  logowany (zgodnie z observability rules). Branch
  `feat/feedback-screenshot-upload`, tsc/lint/build zielone, PR #140.

- [`onboarding-feed-flow`](../tasks/active/2026-04-29-onboarding-feed-flow.md) —
  **2026-04-29**, branch `feat/onboarding-feed-flow`. Replaces modal
  `OnboardingOverlay` with `/onboarding` route — 4-card vertical
  scroll-snap (intro → ABCD `matura_pp_2017_24` instant → open
  `matura_pp_2019_27` AI photo via anon-1-grade quota → register card).
  Landing CTA repointed from `/trening?onboarding=1` to `/onboarding`.
  FeedCard gets new optional `closeLabel` prop (default unchanged). PR
  pending.

- [`feedback-prefill-email-from-session`](../tasks/active/2026-04-29-feedback-prefill-email-from-session.md) —
  branch `feat/feedback-prefill-email-from-session`. Feedback popover
  (`feedback-widget.tsx`) reads `useSession()`; authed users no longer
  see the email field — submission attaches `session.user.email`
  automatically. Anon path unchanged (input + LS persist). tsc + build
  zielone, lint state niezmieniony (pre-existing errors). PR pending.

- [`quota-flatten-per-task-caps`](../tasks/active/2026-04-29-quota-flatten-per-task-caps.md) —
  **P0 pre-launch, 2026-04-29**, branch `feat/quota-flatten-per-task-caps`.
  Supersedes ADR 0010 with [ADR 0011](../adr/0011-flatten-quota-per-task-caps.md):
  drops free-20-lifetime cap and premium-50/day cap, adds per-user
  5/min for ALL logged-in users (was premium-only) and two per-task
  caps (20 AI submissions, 2 max-scoring AI grades). Anon path
  unchanged (1 lifetime by hashed IP, gpt-5.4). Free vs premium model
  split preserved (gpt-5-mini vs gpt-5.4). No schema migration — uses
  existing `provider <> 'self'` filter + `idx_attempts_user_task`.
  Code-complete: `lib/grading.ts` constants, `db/queries.ts` helpers,
  `route.ts` STAGE 1 + new STAGE 5b, `feed-card-grader.tsx`
  per-quotaReason error branches, `use-background-grading.ts`
  `BgGradeQuotaReason` enum. tsc + lint green; build + manual smoke
  pending.

- [`feed-scroll-snap`](../tasks/active/2026-04-29-feed-scroll-snap.md) —
  **P1, 2026-04-29**, branch `feat/feed-scroll-snap`. Real fix dla iOS swipe —
  zamienia framer-motion drag na native CSS `scroll-snap-type: y mandatory`.
  Każda karta `h-dvh snap-start snap-always`; IntersectionObserver detect
  active card. Drop framer drag, dragElastic, swipe thresholds, dismiss
  gesture (zastąpiony explicit X close button w header). Restored inner
  `overflow-y-auto` (działa natywnie bo parent to scroll container, nie
  drag handler). Nowy hook `useFeedList` (indexed list shape; reuse
  `selectNextForFeed` 1:1). 5 kart pocz. (history-2 + current + 3 lookahead),
  auto-extend. PR pending.

- [`cwicz-feed-tiktok-style`](../tasks/active/2026-04-28-cwicz-feed-tiktok-style.md) —
  **P2 retention play, 2026-04-28**, branch `feat/cwicz-feed-tiktok-style`.
  **Code-complete, awaiting PR review.** Pure-additive prototyp `/cwicz/feed`
  — pionowy swipe-feed kart z framer-motion drag-along. Closed-form
  (ABCD/3-digit) instant grade w karcie, photo/open → CTA do `/solve/[id]`.
  HUD (czas + Auto on/off + close), right-rail (save/skip/share + tag),
  onboarding overlay, skip cooldown 15s + spaced-rep 5/20/hidden. Auto-advance
  2s po submit gdy Auto ON. 17 nowych plików w
  `src/{app/cwicz/feed,components/feed,lib/feed}` + `framer-motion@^12.38`.
  Zero modyfikacji w `solve/**`, `task-selection.ts`, `ratings.ts`,
  `shell/**`, `app/{trening,zadania,solve}/**`. tsc/lint/build clean.
  Plan: `~/.claude/plans/wpad-em-na-taki-ciekawy-woolly-kazoo.md`.

- [`instant-result-ux`](../tasks/active/2026-04-28-instant-result-ux.md) —
  **2026-04-28**, branch `feat/onboarding-step1-profil-hint`. UX wyników dla
  ABCD/TF/kratki: ukrycie prev/next nav, accent CTA (Spróbuj ponownie / Następne
  zadanie), modal "Szczegóły zadania", ukrycie "Prawidłowa odpowiedź" przy sukcesie.
  Dotyczy obu widoków: Baza Zadań + Ćwicz. tsc/lint/build zielone. PR pending.

- [`landing-single-viewport`](../tasks/active/2026-04-28-landing-single-viewport.md) —
  **2026-04-28**, branch `feat/task-card-v2`. Strona główna w jednym viewporcie; compact
  countdown (text-2xl) PP + PR stacked pod CTA; footer jednolinijkowy. PR #69.

- [`cwicz-endless-trening`](../tasks/active/2026-04-28-cwicz-endless-trening.md) —
  **P1 pre-launch**, 2026-04-28: usuwa `?view=trening` z `/zadania`, tworzy
  dedykowane `/trening` (auto-redirect przez Elo `selectNextTask`) +
  `/trening/[id]` (kopia `solve-task-shell.tsx` z linkami przerouted na
  `/trening/...` + przyciskiem „Pomiń" w intro phase wpisującym task do
  sessionStorage skip set). Landing CTA + sidebar „Ćwicz" → `/trening`.
  Branch `feat/cwicz-endless-trening`. Ready for build verification +
  PR-do-main.

- [`fix-rozwiazania-nav-from-param`](../tasks/active/2026-04-28-fix-rozwiazania-nav-from-param.md) —
  **DONE 2026-04-28**: kliknięcie rozwiązania z `/rozwiazania` aktywowało tab "Postępy"
  zamiast "Rozwiązania" (link generował `from=progress`). Fix: `from=rozwiazania`,
  rozszerzony matcher w nav-items. Branch `fix/rozwiazania-nav-from-param`, PR #73 pending.

- [`onboarding-exam-level-step`](../tasks/active/2026-04-28-onboarding-exam-level-step.md) —
  **2026-04-28**, branch `feat/onboarding-exam-level-step`. Nowy krok 1 w onboardingu: pytanie
  o poziom matury (PP/PR) z zapisem do localStorage. Overlay rozszerza się z 4 do 5 kroków.
  PR pending.

- [`browser-score-no-attempt`](../tasks/active/2026-04-28-browser-score-no-attempt.md) —
  **DONE 2026-04-28**: w task browser, brak próby → „2 pkt" zamiast „0/2 pkt";
  po próbie → „wynik/max pkt". Branch `fix/browser-score-display-no-attempt`, PR pending.
- [`filter-aware-nav`](../tasks/active/2026-04-28-filter-aware-nav.md) —
  **2026-04-28**, branch `feat/task-card-v2`. Dwie poprawki do prev/next na
  `/solve/[id]`: (1) mobile icon-only (`hidden sm:inline` na tekstach), (2) nav
  respektuje wszystkie filtry z Bazy zadań (level, year, mega_tag, sub_tag,
  task_type, attempt_status, rating_min/max, q, sort, dir). Ekstrakcja
  shared utilities do `src/lib/task-filter.ts`. Kod kompletny — tsc/lint/build
  pending, potem PR do main.

- [`self-grade`](../tasks/active/2026-04-26-self-grade.md) —
  **P1 pre-launch**, 2026-04-26 CEO request. Self-grade dla zadań
  wielopunktowych jako secondary CTA pod „Sprawdź AI" (zielony, primary).
  Branch `feat/self-grade` code-complete + audited (35+ commits, 218/222
  cleaned rubryk = 98%, 127/127 testów zielone). Spec:
  [`2026-04-26-self-grade-design.md`](../superpowers/specs/2026-04-26-self-grade-design.md).
  PR pushed, ready to merge — pending real-mobile + anon flow validation.
  **2026-04-27**: merged origin/main (public-onboarding-trening-redo +
  round-2 polish + Maja's payment fix + postepy update) — auto-resolved
  3 src files (solve-task-shell, task page, progress-recent-attempts),
  manual fold for current.md state. Pending: anon-flow check that
  self-grade button is anon-friendly (manual rating = like ABCD/P-F,
  no AI, no backend); founder confirmed earlier in onboarding work
  that closed-form + manual-rating paths should NOT trigger the
  RegistrationPromptModal — only photo upload does.
- [`public-onboarding-trening-redo`](../tasks/active/2026-04-27-public-onboarding-trening-redo.md) —
  **DONE 2026-04-27**: shipped via PR to main. landing redo (CTA "Zobacz jak
  to działa" → `/zadania?view=trening&onboarding=1`, no login affordance,
  no "startujemy" framing); middleware opens `/zadania` `/solve/*` `/task/*`
  - `/api/solve/arkusz-image` to anon; new `RegistrationPromptModal`
    (anon-gate ONLY on photo upload per founder reversal — closed forms
    ABCD/P-F/3-digit ungated, save to localStorage); 4-step `OnboardingOverlay`
    with static mock result; `TreningSingleTask` replaces 3-card recommendation
    surface; `formatTaskIdentity()` swept across solve/task/recommended/attempt-toast;
    solve-shell grading-status + result-hero use round-2 verbose form
    ('Zadanie N · year levelLabel'); gendered-string sweep
    → 2nd-person neutral. tsc/lint/build clean. Branch retained for
    reference; archive after self-grade integration completes.
- [`katex-rubrics-grading-display`](../tasks/active/2026-04-27-katex-rubrics-grading-display.md) —
  branch `katex`: KaTeX w `/solve` + historii, LaTeX w promptach, opcjonalny
  `src/data/rubrics-katex/<id>.txt` na `/task`, dev `?exemplary=1` + wspólny mock
  payload; handoff + `GRADING_FLOW.md` changelog 2026-04-27.
- [`pr-three-digit-instant`](../tasks/active/2026-04-26-pr-three-digit-instant.md) —
  PR „kratki" (3 cyfry, 2 pkt) — instant lokalna ocena w `/solve`, lista lat
  2015–2022 wg spec użytkownika; PR 2019 = wiele kodowań z zasad CKE.
- [`three-tier-grading-quota`](../tasks/active/2026-04-25-three-tier-grading-quota.md) —
  **SUPERSEDED 2026-04-29** by `quota-flatten-per-task-caps` (above) +
  [ADR 0011](../adr/0011-flatten-quota-per-task-caps.md). Lifetime
  caps (free=20, premium=50/day) removed; per-task caps replace them.
  ADR 0010 marked superseded; the original task file remains for
  history but is no longer the active spec. The deferred A4 question
  (premium-downgrade behaviour) is now moot — there's no per-user
  lifetime cap to carry over.
- [`postgres-oauth-persistence`](../tasks/active/2026-04-24-postgres-oauth-persistence.md) —
  **P0 pre-launch, late 2026-04-24 CEO-driven pivot**: attempts z localStorage
  → Postgres na Dokployu (Drizzle Gateway na `db.algoacademy.pl`), 4 tabele
  (users/attempts/subscriptions/events) — SQL wklejony do Gateway i potwierdzony.
  SSO auth przez `better-auth` na algoacademy.pl (PR #4 zmerge'owany, `45b33cc`).
  **Current state**: schema w prod DB, trwa local Drizzle ORM setup.
  ADR [0006](../adr/0006-sso-via-algoacademy-better-auth.md).
- [`public-ia-bloat-cut`](../tasks/active/2026-04-23-public-ia-bloat-cut.md) —
  **Radek + multi-person feedback 2026-04-24**: `/` staje się public task
  browser, tylko "Sprawdź AI" za loginem; równolegle cut info-overwhelm
  na każdej stronie. `[HUMAN]` Shape A locked 2026-04-23 (grading gated,
  reszta widoczna od razu). Next: Q2 scope → spawn design-ux +
  product-designer agentów. **Blokuje landing-page task** (semantyka `/`
  się zmienia). Public-page approval gate obowiązuje przed commit.
- **`feat/ui-redesign-handoff`** — UI redesign handoff pass. Owner: user.
  Recent commits on main: `f0b7be4`, `d628e19`, `b066136`, `2e46131`,
  `e848704` — progress tracker rework, Tematy/Matury view toggle, per-matura
  grid, various UI waves. **No task file yet** — consider backfilling one
  in `docs/tasks/active/` if this work continues past this week.
- [`openrouter-migration`](../tasks/active/2026-04-22-openrouter-migration.md) —
  **active on a separate worktree** (user-driven, not this agent). "Prawie
  zmigrowane". When it lands, move task file to `docs/tasks/done/` and
  record commit SHA in Stan pracy. Default model: **Sonnet 4.6** (not
  Flash — see task file + `docs/capacity-and-cost-model.md`).

## Next up (priority-ordered — pick top of queue)

**P0 pre-launch blockers (nothing ships without these):**

1. [`dokploy-dockerfile`](../tasks/active/2026-04-22-dokploy-dockerfile.md) —
   containerise `matura-app` so Dokploy can serve it. Gates everything else
   that requires a live URL. Note: root-level `Dockerfile` already exists,
   verify it matches standalone-build shape before writing new.
2. [`geometry-multimodal-crops`](../tasks/active/2026-04-22-geometry-multimodal-crops.md) —
   wire figure crops into grading for 49 blind geometry tasks. Trust-killer
   if skipped. **Scope needs clarification** — see task's Open questions
   (grading input vs mobile task display — probably both, but split).
3. [`landing-page`](../tasks/active/2026-04-22-landing-page.md) —
   free-try CTA into task browser. **Public-page approval gate applies.**
   Blocked-by (1).
4. [`launch-readiness-ops`](../tasks/active/2026-04-22-launch-readiness-ops.md) —
   monitoring / contact / kill switch / rate limit / staging / changelog.
   Sentry + in-memory rate limit decided. **🚨 X-Forwarded-For setup is
   PRE-LAUNCH CRITICAL** — see task + `docs/capacity-and-cost-model.md`.

**P1 pre-launch must-haves:**

5. [`cost-efficiency-eval`](../tasks/active/2026-04-22-cost-efficiency-eval.md) —
   **repointed**: prove Sonnet 4.6 worth the cost premium, or find cheaper
   model holding ≥90% agreement. Blocked-by openrouter-migration +
   geometry-crops. Not a launch blocker (launch ships on Sonnet).
6. [`e2e-verification`](../tasks/active/2026-04-22-e2e-verification.md) —
   Playwright critical-path spec against Dokploy staging with real keys.
   Blocked-by (1) + openrouter-migration.

## Blocked

_(none right now — every blocker has a clear `blocked-by` chain above and
the unblocking task is either in progress or on the Next-up queue)_

## Recently done (7-day rolling window)

_Move closed tasks here with date + commit short-SHA._

- 2026-04-28 — fix: `/trening` brak w `PUBLIC_PATH_PREFIXES` → "Zobacz jak to działa"
  przekierowywało na login zamiast onboarding. Dodano `/trening` do listy w
  `src/middleware.ts`. Task:
  [`docs/tasks/active/2026-04-28-fix-trening-public-middleware.md`](../tasks/active/2026-04-28-fix-trening-public-middleware.md).
- 2026-04-26 — fix login redirect z chronionych tras (`/zadania`,
  `/progress`, `/task/*`, `/solve/*`, `/profil`) — middleware
  emitował `redirectTo=https://0.0.0.0:3000/<path>` (Docker bind
  leak przez `request.nextUrl.href` w Next.js standalone), www proxy
  odrzucał, fallback `/app`. Fix: `MATURA_ORIGIN` env (z NODE_ENV-aware
  default) zamiast `request.nextUrl.href`, mirror do `auth-urls.ts` dla
  spójności. Commit `fb7ff5c`, merge `b0de808` (PR #12), curl prod 7/7
  zielone, manual round-trip user-confirmed. Task:
  [`docs/tasks/done/2026-04-26-fix-middleware-redirect-origin.md`](../tasks/done/2026-04-26-fix-middleware-redirect-origin.md).
- 2026-04-24 — PR difficulty bands: klasyfikacja z `cke_percent` (<15/30/50/70
  → 5 band). Zunifikowane przez `difficultyClass/Label/Color` w
  `task-presentation.ts` + rewrite desktop 4-tier pill na 5-tier (`task-browser.tsx`).
  PP zostaje na logicie. Rozkład 163 PR: 7/46/58/33/19. Task:
  [`docs/tasks/done/2026-04-24-pr-difficulty-bands-from-cke-percent.md`](../tasks/done/2026-04-24-pr-difficulty-bands-from-cke-percent.md).
- 2026-04-24 — SSO via algoacademy.pl better-auth shipped (PR #4, `45b33cc`):
  `getUser()` helper, middleware rewrite, `auth-urls.ts`, login page removed,
  dev port 3000→3001. `[ADR 0006](../adr/0006-sso-via-algoacademy-better-auth.md)`.
- 2026-04-23 — declutter audit across every student-facing surface.
  26 findings, 1 cross-cutting pattern (`Zadanie N. (0–M)` prefix
  duplication on 5 surfaces), recommended first commit: add
  `stripTaskPrefix(title)` helper in `src/lib/task-presentation.ts`.
  Report:
  [`matura-app/docs/declutter-audit-2026-04-23.md`](../../matura-app/docs/declutter-audit-2026-04-23.md).
  Fixes queued under public-ia-bloat-cut clutter pass — not P0, but
  the `stripTaskPrefix` commit is cheap and high-signal (do first).
- 2026-04-23 — in-app feedback widget shipped end-to-end (commits
  `51d0f46`, `705c40e`). Persistent bottom-right "Feedback" pill → popover
  (bug/idea/other, nickname + email persist w localStorage, friendly
  handle "🦊 a4f2") → POST `/api/feedback` → Discord webhook z bogatym
  kontekstem (pathname + docTitle, breadcrumb, viewport + screen + DPR,
  locale + timezone, connection type, session duration + attempt count,
  ostatnie JS errors, email, referrer). Middleware fix (`/api/feedback`
  przepuszczone bez auth). Live na prod `matura.algoacademy.pl`, external
  curl: 200 OK. Task:
  [`docs/tasks/done/2026-04-23-feedback-widget.md`](../tasks/done/2026-04-23-feedback-widget.md).
- 2026-04-23 — progress page restored to pre-redesign production shape
  (H1 "Postęp nauki", hero + 3-stat + 5-tone legend, `Wg arkusza /
Wg tematu` toggle, per-matura + per-sub-tag tile strips). Founder
  confirmed "zajebiscie" in Chrome. Task
  [`docs/tasks/active/2026-04-23-progress-page-restore.md`](../tasks/active/2026-04-23-progress-page-restore.md).
- 2026-04-22 — handoff-first docs + enforcement hooks shipped (commit
  `a253542`). See
  [`docs/adr/0005-handoff-first-docs-enforcement.md`](../adr/0005-handoff-first-docs-enforcement.md).

## Open questions needing a user / CEO decision

_Things agents flagged as "don't pick silently". Move to a task's
'Decyzje podjęte w trakcie' once the user answers._

### Escalated to CEO (blocking landing-page SLA copy)

- **Contact channel + SLA commitment for launch week.** Email
  `kontakt@matura.algoacademy.pl` with <1h reply vs <24h reply vs a
  form+Slack setup. Email to CEO proposed — copy draft:

  > **Temat:** Decision needed: contact channel + SLA promise na launch
  > matura.algoacademy.pl
  >
  > Ship do studentów maturalnych jest planowany przed maj 2026
  > (panic-study peak to ostatnie 2 tygodnie przed egzaminem).
  > Launch-readiness checklist wymaga jednego widocznego kanału kontaktu
  > z promowanym SLA — inaczej użytkownicy których coś zablokuje po
  > cichu odpadają i nie wiemy o tym.
  >
  > Do decyzji — wybierz jedno:
  >
  > 1. email `kontakt@matura.algoacademy.pl`, SLA <1h launch week,
  >    <24h normalnie. Plus: zero nowego software. Minus: wymaga że
  >    ktoś realnie sprawdza przez launch week.
  > 2. email j.w. ale SLA <24h cały czas. Łatwiejszy commitment.
  > 3. formularz na stronie + backend do Slacka/Linear, SLA <1h launch
  >    week. Więcej setupu, nikt nie musi skrzynki pilnować.
  >
  > Kto dowozi SLA? Ja (devs@) mogę launch week pilnować w 9–23.
  > Potrzebuję decyzji czy tego chcesz, czy rozdzielamy dyżur.
  >
  > Termin odpowiedzi: do [data].

### Pending user decision (non-escalated)

- ~~A4 — Premium-downgrade behaviour~~ → **CLOSED 2026-04-29 by ADR
  0011 supersede.** No per-user lifetime cap remains, so prior
  premium-period grades have nothing to "carry over" against.
- **Cost-eval accuracy floor** (`cost-efficiency-eval`) — 90% human
  agreement. If no cheaper model hits it, stick with Sonnet 4.6 as
  launched. Decision revisited post-eval, not pre-launch.
- **Scope of `geometry-multimodal-crops`** — is this task covering grading
  input only, mobile task display only, or both? User hinted "both share
  infra" — needs confirmation to avoid parallel-work collisions with
  `feat/mobile-task-images`.
- **Countdown target** on landing — fixed "do matury 2026-05-07" vs rolling
  "dni do następnej matury". Park until landing work starts.
- **First-fold on landing** — proof-driven (stats, logos) vs
  emotion-driven (stakes, promise). Park until landing work starts.

### Decisions locked in 2026-04-22 round — see source task(s)

_Tagged with provenance (see `docs/tasks/README.md` § Provenance markers).
`[HUMAN]` facts have overriding authority — do not silently change._

- `[HUMAN]` Monitoring: Sentry cloud EU ("tak mamy gdzie indziej" — 2026-04-22) → `launch-readiness-ops`
- `[HUMAN]` Rate limit: in-memory single replica 30 req/h/IP ("tez seems" after cost analysis — 2026-04-22) → `launch-readiness-ops`
- `[AGENT]` Kill switch: `GRADING_ENABLED` env flag. Not user-confirmed; agent picked based on simpler attack surface. → `launch-readiness-ops`
- `[HUMAN]` Default model: `anthropic/claude-sonnet-4-6` ("chyba grading default chcielismy sonneta 4.6 bo zajebiscie ocenia" — 2026-04-22) → `openrouter-migration`
- `[AGENT]` Deprecate `GEMINI_API_KEY` / `OPENAI_API_KEY` env vars: hard break. No user confirmation; pre-launch low-cost call. → `openrouter-migration`
- ~~`[HUMAN]` Freemium: 30 free graded/account then paywall ("per konto 30 ocen za free a potem paywall zrobimy" — 2026-04-22)~~ → **SUPERSEDED 2026-04-25** by ADR 0010 (three-tier model), then **SUPERSEDED AGAIN 2026-04-29** by [ADR 0011](../adr/0011-flatten-quota-per-task-caps.md): no per-user lifetime cap; logged-in 5/min + per-task 20-AI + per-task 2-max-AI; anon=1 unchanged; model split (free=gpt-5-mini, premium=gpt-5.4) preserved.
- `[INFERRED]` Crops format: PNG, stored at `matura-app/public/task-figures/`. Derived from "model-friendly + Next static serve". User did not explicitly pick format. → `geometry-multimodal-crops`
- `[HUMAN]` Postgres for persistence (user accounts + attempts): confirmed ("na pewno postgres uzywamy" — 2026-04-22). Task data stays in JSON files (unchanged from prior decision).
- `[HUMAN]` X-Forwarded-For extraction is PRE-LAUNCH CRITICAL — user flagged "koniecznie musisz to tam gdzieś dopisać" 2026-04-22. → `docs/capacity-and-cost-model.md`, `launch-readiness-ops`

### Decisions locked in 2026-04-24 round — see [`launch-plan.md`](../launch-plan.md)

- `[HUMAN]` **Ship approach**: ship-today, iterate-live. Zero multi-week critical path. Feedback loop already działa (Discord webhook z feedback widget + dispute button + grading rejection pipeline). → `launch-plan.md`
- `[HUMAN]` **Base value principle**: app must be useful first-visit even when AI layer fails. Base = baza + progress + self-grade; AI grading = upgrade on top, not baseline. Triage: base-layer bugs P0, AI-layer bugs P1. → memory `project_base_value_non_ai.md` + `launch-plan.md`
- ~~`[HUMAN]` **Anon flow**: 3 AI grades/IP lifetime~~ → **SUPERSEDED late 2026-04-24** by ADR 0006 (login-gated only, zero DB footprint), then **SUPERSEDED AGAIN 2026-04-25** by ADR 0010 (anon = 1 by hashed IP on `gpt-5.4`). Anon path **preserved verbatim** by [ADR 0011](../adr/0011-flatten-quota-per-task-caps.md) 2026-04-29 (only logged-in tiers changed).
- `[HUMAN]` **Contact channel locked**: `kontakt@algoacademy.pl` w footer każdej publicznej strony, bez sztywnego <1h SLA (closes escalation from 2026-04-22 round). → `launch-plan.md`
- `[AGENT]` **Landing relocation** (rec C): current countdown + hero content → `/o-projekcie` (link w footer + nav); thin countdown-only strip PP/PR nad task browserem na `/`. Resolves countdown-target + first-fold open questions from 2026-04-22 round.
- `[HUMAN]` **Sentry out of MUST** — Discord webhook z feedback + disputów + grading-call logs wystarczają na starcie. Post-launch zostaje jako SHOULD. → `launch-plan.md`
- ~~`[HUMAN]` **Backend/DB + SSO + admin panel out of MUST**~~ → **PARTIALLY SUPERSEDED late 2026-04-24**. Backend/DB i SSO promoted to MUST (ADR 0006 + postgres-oauth-persistence task). Admin panel nadal out of MUST.
- `[AGENT]` **"Moje zgłoszenia"** = rebrand istniejącej attempts list → tab na `/progress`. Nie nowa strona. → `launch-plan.md`
- `[AGENT]` **Geometry crops scope split**: grading input dla 49 blind tasks + mobile whole-task images = dwa osobne task files, oba SHOULD (nie MUST — trust-mitigated przez `need_human_review` flag już w prod).
- `[HUMAN]` **Filter UX fix** w task browser to MUST — user-flagged frustrujące 2026-04-24. Self-assigned.
- `[HUMAN]` **Public-IA Shape A'** locked: `/` = task browser, `/task/[id]` public (rubryka + odpowiedź), tylko `/solve/[id]` za gate. Resolves Q1 z [`public-ia-bloat-cut`](../tasks/active/2026-04-23-public-ia-bloat-cut.md). **NOTE late 2026-04-24**: gate zmienił się z "email-capture" na "verified algoacademy.pl SSO cookie" (ADR 0006). Anon może widzieć `/solve/*` ale przycisk "Oceń AI" → redirect do login. Self-grade zawsze dostępny.

### Decisions locked late 2026-04-24 round — DB-pivot (see [ADR 0006](../adr/0006-cross-domain-shared-cookie-auth.md) + [spec](../superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md))

- `[HUMAN]` **Auth model** = cross-domain HMAC cookie z `algoacademy.pl` main. Matura-app **NEVER** performs login. ADR 0006 = permanent lock. Any future PR introducing Auth.js / OAuth / passwords / magic links = reject unless supersedes ADR 0006. → `CLAUDE.md § Auth model` + `memory/project_auth_model.md`
- `[HUMAN]` **V1 Postgres schema** = 3 tabele (users, attempts, events). Not 4, not 5. No accounts/sessions (auth external), no email_captures (folded into events), no subscriptions (V2). → spec.
- ~~`[HUMAN]` **AI grading login-gated** z pierwszego dnia. Anon = browse + manual self-grade (localStorage, unchanged). `/api/grade` 401 + redirect gdy brak cookie.~~ → **SUPERSEDED 2026-04-25** by [ADR 0010](../adr/0010-three-tier-grading-quota.md): anon now gets 1 AI grade lifetime on `gpt-5.4` (server-enforced by hashed IP). Login + cookie-verification rules from ADR 0006 unchanged.
- `[HUMAN]` **Stripe** jako payment provider (V2, deferred — nie blokuje V1 schematu).
- `[AGENT]` **Drizzle ORM** + **Drizzle Gateway na `db.algoacademy.pl`** jako admin UI. `generate` + `migrate` workflow (nie `push`) docelowo. Push jednorazowo przy setupie.
- `[AGENT]` **HMAC SHA-256** (nie JWT) dla cookie verification — user said "nie wiem", default safe pick. Format cookie: `base64(userId).base64(name).hex(hmac)` (needs confirmation with algoacademy.pl owner).
- `[AGENT]` **`users.id TEXT PRIMARY KEY`** (nie UUID) — cookie ships opaque string, nie generujemy go tu.
- `[AGENT]` **`raw_response_text` wywalone** z `attempts.result JSONB` — 20-50 KB/row niepotrzebne, logi grading-call idą do `events`.
- `[AGENT]` **Bez anon-to-auth merge logic** — anon nigdy nie ma DB row, jak loguje się pierwszy raz to czysta karta.

## How to use this file

**Agents at session start** — read this top to bottom. Then open the
relevant task file in `docs/tasks/active/*.md`. Don't start coding cold.

**Agents when in-flight state changes** — amend the relevant section
(move a task from Next-up to In-progress, from In-progress to Recently
done, etc.) in the same commit as the code change.

**Humans doing `git pull` after a break** — read this file, then the top
of `docs/changelog-daily.md` for the prose log of recent days, then the
task file(s) you're picking up.
