---
id: 2026-04-29-onboarding-feed-flow
status: active
priority: P1
created: 2026-04-29
updated: 2026-04-29 14:00
blocks: []
blocked-by: []
owner: agent
---

# Onboarding feed flow — swipe intro → ABCD → AI-graded open → register

## Cel
Replace the current modal-based 5-step `OnboardingOverlay` (mounted on
`/trening?onboarding=1`) with a dedicated `/onboarding` route that walks an
anon visitor through a 4-card vertical scroll-snap feed:

1. Intro card — "Przesuń w górę, żeby zobaczyć zadanie."
2. ABCD task — easy PP closed-form, instant grade in-card.
3. Open task — easy PP open task, anon may submit ONE AI photo grade
   (covered by the existing 1-grade-per-IP anon allowance, ADR 0010).
4. Register card — explains "wszystko za darmo", links to register
   (`buildRegisterUrl(redirectTo='/zadania')`) + "Zaczynam przeglądać"
   secondary.

Landing CTA (`/` → "Zobacz jak to działa") points to `/onboarding`. The
old `OnboardingOverlay` is no longer linked from landing — kept in place
as a no-op (no entry path) so nothing else breaks while we converge on the
new flow.

## Dlaczego to się robi TERAZ
- **`[HUMAN]` 2026-04-29** request: the modal-based onboarding hides the
  product. New visitor lands on landing → modal → 5 static slides → modal
  closes → empty task browser. Zero "wow" moment, zero hands-on, zero
  reason to register.
- The new flow puts a real, gradable task in front of the user inside
  ~10 seconds. They get a correct/incorrect badge on Card 2 and a real
  AI-graded result on Card 3 BEFORE we ask for an account. That's the
  acquisition arc the May 2026 market window needs — students panic-study
  and bounce off any "register first" friction.
- Anon AI grade quota (ADR 0010, preserved by ADR 0011) was built for
  exactly this scenario: 1 free AI grade per hashed IP. We're putting it
  to its intended use.

## Stan pracy
- 2026-04-29 14:00 — task file created, branch `feat/onboarding-feed-flow`
  cut from main.
- 2026-04-29 14:10 — picked tasks: ABCD = `matura_pp_2017_24` (statystyka,
  94% solve rate), open = `matura_pp_2019_27` (nierówność kwadratowa,
  76% solve rate, 2 pkt — partial credit shows AI grading nuance).
- 2026-04-29 14:30 — built `/onboarding/page.tsx` (server, picks 2 tasks
  by id), `OnboardingFlow` (scroll-snap 4 cards), `OnboardingIntroCard`,
  `OnboardingRegisterCard`. Reused `FeedCard` with new `closeLabel` +
  `closeHref` props (default unchanged so existing /zadania + /trening
  callers don't break).
- 2026-04-29 14:40 — landing CTA `/trening?onboarding=1` → `/onboarding`.
- 2026-04-29 17:00 — second follow-up `[HUMAN]`: (a) logged-in
  visitors hitting `/onboarding` redirect to `/zadania` (server-side
  redirect in page.tsx, runs before fetching tasks — covers landing
  CTA AND any direct/share link), (b) intro card copy rewrite — H1
  "Zaraz pokażemy Ci dwa zadania z arkuszy CKE." + body explaining
  closed-instant + open-self-or-AI-CKE flow. Branch
  `fix/onboarding-logged-in-skip-and-intro-copy`.
- 2026-04-29 16:30 — follow-up `[HUMAN]` request: register card too
  busy on iOS. Trim — header → "Załóż konto, żeby otrzymać pełen
  dostęp.", drop sub-paragraph ("Bez konta widzisz tylko fragment…"),
  drop secondary CTA "Zaczynam przeglądać". Eyebrow + features list +
  primary "Załóż konto za darmo" + "Masz już konto? Zaloguj się"
  remain. Branch `fix/onboarding-register-card-trim`, PR pending.
- 2026-04-29 15:05 — `/onboarding/page.tsx` route added (server, picks
  the 2 hand-picked tasks via `find()` on `getFeedTaskItems()`, hands off
  to `OnboardingFlow`). Landing CTA repointed. tsc + lint green (only my
  one new lint warning was a false-positive set-state-in-effect for
  registering window.location.origin → fixed with same disable pattern
  that feed-card-grader.tsx uses).
- 2026-04-29 14:55 — built `OnboardingFlow` (scroll-snap container with
  IntersectionObserver, keyboard nav, body.feed-active class to hide
  global feedback widget), `OnboardingIntroCard` (animated bounce arrow +
  "Przesuń w górę" hint + tappable to advance), `OnboardingRegisterCard`
  (4-feature list, dynamic redirectTo from window.location.origin so dev
  port works, falls back to "Otwórz bazę zadań" if visitor is already
  logged in). Progress dots top of viewport.

## Edge cases / gotchas odkryte podczas pracy
- **FeedCard close affordance** — was hardcoded "Wróć do bazy zadań" with
  router.push to /zadania via the parent's `onClose`. For onboarding the
  semantics are different: "Pomiń" → /zadania (skip onboarding), not "back
  to baza". Added optional `closeLabel` + accept the parent-supplied
  `onClose` (which already worked) so the only change is the visible label.
- **Anon AI grade** — `/api/grade` route accepts anon requests via
  `tryReserveAnonGrade(ipHash)`; quota = 1 lifetime by IP (ADR 0010, kept
  by ADR 0011). Onboarding doesn't add a separate path — it relies on the
  existing FeedCardGrader → bgSubmit → /api/grade flow. If the visitor
  has already used their anon grade (e.g. on `/trening` earlier), Card 3
  will show the quotaReason="anon" branch with a "Zaloguj się" CTA, which
  is the right outcome.
- **Hand-picked task IDs** — both must remain valid in the static task
  data. If either is removed by a future scraper sync, build fails fast
  via `getTaskById` returning null in `/onboarding/page.tsx`. Acceptable
  tradeoff — easier than building generic "pick easiest unused task"
  logic for an onboarding flow.

## Decyzje podjęte w trakcie
- `[AGENT]` Build a NEW `/onboarding` route rather than overhaul the
  existing `OnboardingOverlay`. Rationale: the old overlay is a modal
  with very different shape (5 steps, static mock, no real task). Trying
  to morph it would be more risky than building fresh. The old overlay
  stays in `src/components/onboarding/onboarding-overlay.tsx` for now
  with no live entry path — safe to delete in a follow-up once we've
  proven the new flow.
- `[AGENT]` Picked `matura_pp_2017_24` (ABCD) and `matura_pp_2019_27`
  (open). Both PP, both easy enough that anon visitors actually
  complete them (high cke_percent). User can swap if they prefer
  different feel — single-line edit in `/onboarding/page.tsx`.
- `[AGENT]` After register, redirect to `/zadania` (task browser). User
  asked for this explicitly: "Przekierowanie powinno być na stronę z
  bazą zadań po tym jak ktoś się zarejestruje."
- `[AGENT]` "Zaczynam przeglądać" secondary on Card 4 also goes to
  `/zadania`. Anon may want to keep poking at the product before
  signing up — taking them to the task browser preserves momentum.
- `[INFERRED]` `markOnboarded()` is called when the user reaches Card 4
  (any direction) so reload of `/onboarding` doesn't repeat the flow
  for someone who already finished it. They land on Card 4 directly if
  they hit the URL again.

## Acceptance criteria
- [x] `/onboarding` route renders 4 vertical scroll-snap cards.
- [x] Card 1 has a clear "swipe up" hint.
- [x] Card 2 = `matura_pp_2017_24` ABCD with instant in-card grade.
- [x] Card 3 = `matura_pp_2019_27` open task; anon can upload one photo
      and get an AI grade (covered by ADR 0010 anon quota).
- [x] Card 4 explains the product is fully free, has a primary
      "Załóż konto" CTA → `buildRegisterUrl(redirectTo=/zadania)`, and
      secondary "Zaczynam przeglądać" → `/zadania`.
- [x] Landing page CTA points to `/onboarding`.
- [x] tsc / lint / build clean.
- [ ] PR opened against main.

## Next concrete step
tsc + lint + build all green (only pre-existing warnings remain, none from
this branch). Commit + push + open PR. After merge, smoke-test on a fresh
incognito (no localStorage) — verify Card 3 photo upload actually returns
a real anon AI grade end-to-end.

## Open questions / needs user input
- (none — task IDs picked, flow shape locked per user's explicit ask)

## Research / sources actually used
- `docs/adr/0010-three-tier-grading-quota.md` — anon = 1 grade per IP.
- `docs/adr/0011-flatten-quota-per-task-caps.md` — anon path preserved.
- `matura-app/src/components/feed/feed-shell.tsx` — scroll-snap + IO
  pattern for the new container.
- `matura-app/src/components/feed/feed-card-grader.tsx` — anon error
  branches (`needsAuth`, `quotaReason="anon"`) reused via FeedCard.
