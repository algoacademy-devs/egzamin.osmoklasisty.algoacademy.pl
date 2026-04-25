---
id: 2026-04-25-three-tier-grading-quota
status: active
priority: **P0 — najwazniejsze grading per [HUMAN] 2026-04-25**
created: 2026-04-25
updated: 2026-04-25
blocks: [launch]
blocked-by: []
owner: agent + [HUMAN] decisions on Q1-Q4
---

# Three-tier grading quota + premium rate limiting + dual upgrade triggers

## Cel

Zaszyć w kodzie + UI trzytierowy model AI grading dokładnie według spec'a
z `[HUMAN]` 2026-04-25. Spec source-of-truth: memory
`project_grading_quota_spec.md` (ten sam canonical content, copia tutaj
dla agentów którzy nie wczytują memory).

| Tier | Lifetime | Per-min | Per-day | Model | Enforcement |
|---|---|---|---|---|---|
| Anon (no cookie) | **1** | — | — | **gpt-5.4** (good) | **Server-side, by hashed IP** (DB row) |
| Logged free | **20** | — | — | **gpt-5-mini** | DB `attempts` count by `user_id` |
| Logged premium | unlimited | **5** | **50** | **gpt-5.4** | DB rate-limit by `user_id` + day window |

**Bypass-proof requirement** (`[HUMAN]` 2026-04-25 explicit): „jakos to ma być
tak żeby się nie dało obchodzic tych dokładnie limitów" → wszystko serwer-side,
żadnych client-side flagów jako primary enforcement. VPN/Tor/mobile-NAT
bypass anon-IP = accepted trade-off (motivated bypass = lead).

**Dwa triggery upgrade w UI** (osobne CTA, NIE łączyć):
- Quality (post-grade thumbs-down) → „kup premium, gpt-5.4 ocenia trafniej"
- Speed (during grading loader) → „kup premium, 3× szybciej"

## Dlaczego TERAZ

Founder explicitly powiedział „takie sa najwazniejsze grading, to jest
absolutnie najwazniejsze" 2026-04-25. To gating decision dla launch:
freemium → premium konwersja jest jedynym revenue stream. Numbery były
wcześniej rozmyte (30 vs 20 vs nieograniczone) — teraz są zalockowane i
muszą wejść w kod ZANIM ktoś zacznie się rejestrować.

## Acceptance criteria

- [ ] **Const update**: `FREE_TIER_GRADE_QUOTA = 20` w `matura-app/src/lib/grading.ts`
      (obecny WIP ma 30 — błąd). `ANON_TIER_GRADE_QUOTA = 1` (już jest).
- [ ] **Anon enforcement**: client-side LS flag na 1 grade, bez DB row.
      Po wyczerpaniu: SOFT modal „zaloguj się, dostaniesz 20 więcej".
      Bypass przez clear-storage = akceptowalny.
- [ ] **Free user enforcement**: server-side count w `attempts` table.
      Query: `SELECT COUNT(*) FROM attempts WHERE user_id = $1`. Po 20 → 402.
- [ ] **Premium rate limit**: 5/min + 50/day per `user_id`. Implementacja:
      query attempts table z time window filter
      (`created_at > NOW() - INTERVAL '1 minute'` itd.) — nie potrzebny
      Redis, Postgres robi.
- [ ] **Dual upgrade UI**:
  - Quality CTA — w `grade-feedback.tsx` po thumbs-down submit.
  - Speed CTA — w `solve-task-shell.tsx` w trakcie grading loader,
    po np. 8s (próg do potwierdzenia).
- [ ] **402 response shape** dla free user'a po 20: `{ error: { type:
      "free_tier_quota_exceeded", message: "...", upgrade_cta: "...",
      stripe_checkout_url: "..." } }`. UI rysuje soft modal.
- [ ] **429 response shape** dla premium nad rate limit: `{ error:
      { type: "premium_rate_limit", message: "...", retry_after_seconds: N } }`.
- [ ] **Event observability** (per ADR 0008): nowe event types
  - `grading.rejected_quota_exceeded` — już istnieje, użyć dla free + premium
  - `grading.rejected_anon_quota_exceeded` (nowy) — dla anon LS hit
  - `grading.rejected_premium_rate_limit` (nowy) — z payload `window:
    "minute" | "day"`, current count, limit
- [ ] **Memory + ADR**: `project_grading_quota_spec.md` już lokuje. Nowy
      ADR 0010 (lub supersede ADR 0006 amendment) dokumentujący trzy-tier
      jako permanent.
- [ ] Smoke test wszystkich 3 ścieżek na localhost po implementacji.

## Locked decisions (Q1-Q4 — answered `[HUMAN]` 2026-04-25)

**Q1 — Reject counting** = `[HUMAN]` **A: TAK liczymy**.
Grade z `rejection_reason ≠ "none"` (blank/unreadable/wrong_task/figure_missing)
liczy się do limitu 20 free. Tokeny były wydane → uczciwie liczymy.
Mitigacja UX: clear photo-quality guidance PRZED upload, nie quota leniency.

**Q2 — Premium daily reset clock** = `[HUMAN]` **A: `Europe/Warsaw` 00:00**.
SQL: `created_at >= date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')`.

**Q3 — Anon enforcement** = `[HUMAN]` 2026-04-25 FINAL LOCKED **server-side,
po IP, hashowane**. SUPERSEDES dwa wcześniejsze interim w tej rozmowie
(„LS-only, bypassable akceptowalne" + „przy requescie nie ma IP"). Founder
explicit: „jakos to ma być tak żeby się nie dało obchodzić tych limitów".
Implementation: SHA-256(IP + secret-pepper) → DB row (anon_attempts table
albo events.ip_hash field). Raw IP nie zapisywany. VPN/Tor/NAT bypass
remains possible — accepted, motivated bypass = lead. NIE dodawać UA
fingerprint ani device-id jako second line — privacy weight zbyt duży.
X-Forwarded-For extraction (PRE-LAUNCH CRITICAL z `launch-readiness-ops`)
staje się hard dependency tej feature.

**Q4 — 21st grade UI flow** = `[HUMAN]` **A: soft modal**.
Komunikat „Limit wyczerpany, możesz dalej rozwiązywać i self-grade'ować;
AI grading wraca z premium" + Stripe CTA. NIE redirect-to-paywall, NIE
hard 402. Pasuje do base-value principle.

## Edge cases / gotchas

- **Anon → logged migration**: gdy anon-user (z LS flag = 1 grade used)
  loguje się pierwszy raz, czy dostaje 20 grades fresh? Albo „tracimy"
  ten 1 anon grade? Logical: fresh 20 (bo logowanie = nowy kontrakt).
  Konfirmacja open Q (potencjalnie Q5).
- **Premium downgrade**: jeśli ktoś anuluje premium, czy zostaje z
  użytymi grade'ami (nadal 0 lifetime cap usage bo był premium) lub
  nagle dostaje cap 20? Logical: spadnie do tier free, jego dotychczasowe
  grades w premium NIE liczą się do 20 (były unlimited), ale od teraz
  każdy grade liczy → 20 lifetime. Wymaga implementacji „premium_started_at"
  / „last_active_period" w queries — flaguję jako gotcha.
- **Rate limit per-account vs per-IP**: 5/min + 50/day jest per `user_id`
  (premium). Per-IP rate limit (30/h) z `launch-readiness-ops` jest
  separate anti-abuse layer. Oba muszą działać równolegle — premium
  user nie obchodzi anti-abuse, ale anti-abuse nie obchodzi premium quota.
  Implementacja: 2 osobne checki, w kolejności anti-abuse → quota.
- **Tokeny jakości grade'a (errors / quality)**: `errors[]` field w
  `GradingResult` zawiera nieoptymalności rozwiązania ucznia. NIE
  myliłem ich z `rejection_reason` — to odrębne. „Bad grade" trigger
  upgrade CTA słucha thumbs-down feedbacku, NIE samego score.
- **Anon slot-burn na STAGE 3-5 fails (F6 LOCKED)**: anon reservation
  happens BEFORE body parse / task lookup / photo check. Malformed
  multipart, missing taskId, blank photo → still consume the lifetime
  grade. Per ADR 0010 Q1 ("counts ALL attempts including rejects")
  this is policy-consistent. The alternative (reserve after STAGE 5)
  would open a DoS surface where anons spam cheap validation requests
  at no quota cost — strictly worse. UX mitigation lives in the
  upload-form copy, not in the gate placement. DO NOT move the
  reservation later without superseding ADR 0010 Q1.
- **`tryReserveAnonGrade` is INSERT-OR-NOTHING (F6 LOCKED)**: counter
  never exceeds 1. Rejection path does a follow-up SELECT to read the
  existing count for the observability event — non-atomic vs a
  hypothetical concurrent decrement, but we never decrement so the
  read is sound. Trade-off: `last_grade_at` is NOT updated on the
  second attempt (DO NOTHING leaves the row alone). Audit signal
  comes from `events.grading.rejected_anon_quota_exceeded` rows
  instead. The F1 CHECK constraint `count <= 1` is now structurally
  guaranteed, so the 2nd anon attempt returns a clean 402, not a
  503 from a CHECK violation (which was the F5 blocker).

## Stan pracy

- 2026-04-25 — task opened. Memory `project_grading_quota_spec.md`
  zalockuje spec. MEMORY.md index zaktualizowany — quota spec wpisany
  pierwszą linią (top priority).
- 2026-04-25 — Q1-Q4 odpowiedzi: Q1=A (count rejects), Q2=A (Warsaw 00:00),
  Q3 = `[HUMAN]` server-side IP-hash, Q4=A (soft modal). Spec w pełni zalockowany.
- 2026-04-25 Tasks 1-2 completed: ADR 0009 restored, FREE_TIER_GRADE_QUOTA updated 30→20.
- 2026-04-25 11:58 Task 3 (client-ip.ts) completed: TDD, 6/6 tests pass, tsc/lint green, committed.
- 2026-04-25 Task 4 (grading-quota.ts hashClientIp) completed: TDD, 6/6 tests pass, tsc/lint green, committed.
  Gotcha: `import "server-only"` blew up vitest at resolve time (no Node resolvable export). Fix:
  added an alias in `vitest.config.ts` mapping `server-only` → `src/test/server-only-stub.ts`
  (empty stub). This is a one-time infra cost paid by the first server-only-importing module
  that has unit tests; future tests (events.ts, queries.ts, get-user.ts) get it for free.
- 2026-04-25 Task 5 (anon_grade_counters schema): schema TS appended to `src/db/schema.ts`
  (lines 152-177). NO migration file — `[HUMAN]` 2026-04-25 explicitly preferred raw SQL paste
  into Drizzle Gateway over migration tooling. Auto-generated `drizzle/` artifacts removed
  because they regenerated entire schema (no prior migrations baseline). Founder must paste
  the CREATE TABLE statement (handed inline in chat) into `db.algoacademy.pl` Drizzle Gateway
  BEFORE Task 6 query helpers run against prod DB.
- 2026-04-25 Task 6 (queries.ts quota helpers) completed: 4 functions added
  (countUserGradesLastMinute, countUserGradesToday with Warsaw TZ, countAnonGradesByIpHash,
  incrementAnonGradeCounter UPSERT). No unit tests — repo has no DB test infra; correctness
  verified by tsc + manual code read. Integration test deferred to Task 8 (route.ts wiring) +
  Task 13 (smoke test).
- 2026-04-25 Task 7 (tier-aware getProviderConfigsWithFallback) completed:
  signature changed `{ premium: boolean }` → `{ tier: "anon" | "free" | "premium" }`
  in `matura-app/src/lib/grading.ts`. Mapping: anon + premium → gpt-5.4
  (strategic „wow teaser" + paid quality), free → gpt-5-mini (cost control
  for 20-grade allowance). Single caller updated in `route.ts` line 192 with
  provisional `tier: isPremium ? "premium" : "free"` — Task 8 will wire the
  proper anon path. tsc + lint green. No unit tests added (pure env-reading
  function; type union catches typos, Task 13 smoke test covers end-to-end).
- 2026-04-25 Task 8 (route.ts three-tier dispatch) completed: middleware
  opens `/api/grade` to anon (`PUBLIC_API_PREFIXES` += `/api/grade`), route
  handler now dispatches on tier with quota checks (anon by ip_hash, free
  20-lifetime via new `countUserGrades`, premium 5/min + 50/day). Anon gets
  gpt-5.4 / free gets gpt-5-mini / premium gets gpt-5.4 (via Task 7
  tier-aware provider config). New event types: `grading.rejected_no_ip`,
  `grading.rejected_no_pepper`, `grading.rejected_anon_quota_exceeded`,
  `grading.rejected_quota_exceeded`, `grading.rejected_premium_rate_limit`
  (with `window: "minute" | "day"`), `grading.quota_count_failed`,
  `grading.anon_counter_increment_failed`. Removed
  `grading.rejected_unauthenticated` (no longer reachable post-anon-open).
  Anon attempts are NOT persisted to `attempts` table (skipped via
  `tier !== "anon"` guard) — anon footprint = `anon_grade_counters` row +
  `events` audit trail. `countUserGrades` helper added to `queries.ts`
  (lifetime count, no time filter). All `safeLogEvent(..., user.id, ...)`
  calls migrated to `safeLogEvent(..., userId, ...)` since `userId` can be
  null for anon path. tsc + lint + build green (1096 static pages).
- 2026-04-25 Wave F4 (route.ts integration after F1/F2/F3) completed — single commit:
  - F4.1 — anon path uses `tryReserveAnonGrade` (atomic UPSERT) replacing
    count-then-increment; closes the 2-tab race window. Removed both
    `countAnonGradesByIpHash` + `incrementAnonGradeCounter` calls.
    Reservation failure is fail-CLOSED 503 `anon_quota_unavailable`.
  - F4.2 — free path uses `checkFreeQuotaWithLock`; count-failure is now
    fail-CLOSED 503 `free_quota_unavailable` (was fail-open — DoS surface).
  - F4.3 — `isUserPremium()` failure is fail-CLOSED 503
    `premium_check_unavailable`. Silent demotion of paying customers
    during a DB hiccup (gpt-5-mini + 20-cap + upgrade CTA) was trust-fatal.
  - F4.4 — premium per-day cap checked BEFORE per-minute cap. Day cap is
    the harder constraint (longer reset window); user who hit 50/day
    getting "spróbuj za moment" was misleading.
  - F4.5 — added STAGE 0: cheap content-type validation BEFORE tier
    dispatch. Bots sending GET-via-POST no longer burn DB queries on
    every hit. Renumbered stages 0..8 monotonically.
  - F4.6 — anon response strips `attempt_id`. Anon has no `attempts` DB
    row (per ADR 0010); returning a phantom UUID misled the LS-side
    feedback widget which keys off attempt_id.
  - F4.7 — `tier` field added to ALL rejection events (no_ip, no_pepper,
    anon_quota_exceeded, quota_exceeded, premium_rate_limit,
    invalid_body, invalid_content_type, task_not_found, no_photo,
    db_persist_failed). Sentinel `"unknown"` for STAGE-0
    invalid_content_type. SQL filter `WHERE payload->>'tier' = X`
    aggregates cleanly across the funnel.
  - F4.8 — dropped redundant `is_premium` from events that carry `tier`
    (grading.requested, grading.succeeded, grading.failed,
    grading.provider_error). `tier === "premium"` is canonical.
  - F4.9 — replaced `temperature_sent: boolean` with
    `temperature_param_value: 0 | null` on grading.provider_error.
    null = param OMITTED (gpt-5-mini), 0 = sent. Future locked models
    won't silently lie via the derived boolean.
  - F4.10 — `GradingProviderError.toJSON()` (added in F2) replaces the
    manual instanceof spread of 4 fields on grading.provider_error.
  - F4.11 — copy fix: per-day 429 message "Reset o północy CET" →
    "Reset o północy (czas polski)". Matura is in May (CEST, not CET).
  - F4.12 — imported `GradingTier` type from grading.ts; replaced the
    inline `"anon" | "free" | "premium"` union.
  - F4.13 — stage numbering monotonically renumbered: STAGE 0 (content
    type) → 1 (tier+quota) → 2 (provider) → 3 (body) → 4 (task) → 5
    (photo) → 6 (mark started) → 7 (grading loop) → 8 (all failed).
    Removed unused imports (`countAnonGradesByIpHash`, `countUserGrades`,
    `incrementAnonGradeCounter`). Verification: `tsc --noEmit` clean,
    `npm run lint` clean, `npm run build` clean (1096 static pages),
    `npx vitest run` 43/43 pass after `rm tsconfig.tsbuildinfo` +
    `rm -rf .next`.

## Decyzje podjęte w trakcie

- `[HUMAN]` 2026-04-25 anon=1, free=20, premium unlimited+5/min+50/day —
  cytat źródłowy w memory.
- `[HUMAN]` 2026-04-25 dwa upgrade-trigger UX: quality + speed (osobne CTA)
- `[AGENT]` 4 provisional defaults na Q1-Q4 — patrz wyżej, wymaga
  potwierdzenia zanim wjedzie do prod kod
- `[AGENT]` Implementacja rate-limit'u premium będzie SQL (`COUNT(*)
  WHERE created_at > ...`), nie Redis — Postgres wystarczy na pre-launch
  scale, refaktoring można odsunąć do post-launch jeśli QPS zjada DB CPU
- `[AGENT]` Soft modal po 21. grade (zamiast hard 402 paywall) — pasuje
  do base-value principle, do potwierdzenia w Q4

- 2026-04-25 Task 9 (SpeedUpgradeCard) completed: new component
  `src/components/solve/speed-upgrade-card.tsx` shown during the grading
  loader once `elapsed >= 8000ms`. Hidden for premium via `useIsPremium()`
  (no nag for users already on gpt-5.4). Click → POST `/api/payment` with
  current pathname as `return_url` → redirect to Stripe Checkout. Inline,
  non-modal — rendered inside the SolveGrading section after the progress
  bar so the loader's perceived progress isn't broken. Pass D visual
  tokens: `bg-chip` surface, `rounded-sm` card, `border-border`, accent
  (terracotta) ONLY on the CTA button (`bg-accent text-surface
  rounded-pill`). New constant `SPEED_UPGRADE_THRESHOLD_MS = 8_000` in
  solve-task-shell.tsx. tsc + lint + build green (1096 static pages).
  Premium status sourced from existing `useIsPremium()` hook — no auth
  refactor needed.

- 2026-04-25 Task 10 (QualityUpgradeCard) completed: new component
  `src/components/solve/quality-upgrade-card.tsx` mirrors SpeedUpgradeCard's
  Stripe-checkout flow (POST `/api/payment` with current pathname as
  `return_url`, redirect on `{ url }`, inline error toast on failure).
  Hidden for premium via `useIsPremium()`. Wired into
  `grade-feedback.tsx` SUBMITTED phase: when the user's rating is
  "down", the card mounts beneath the "Dzięki, sprawdzimy to" toast
  AND persists past the toast's TOAST_DISMISS_MS auto-dismiss so the
  user has time to click. Thumbs-up path unchanged (toast then
  nothing). `paymentErrorMessage` helper duplicated inline (2nd
  copy, intentional — distinct lifecycles, threading a shared util
  through 2 components is over-engineering pre-launch). Pass D
  visual: `bg-chip` surface, `rounded-sm` card, `border-border`,
  accent ONLY on the CTA button (`bg-accent text-surface
  rounded-pill`). Polish copy: „Złe oceniło? Premium ocenia
  mocniejszym modelem — większa trafność na trudnych zadaniach.
  [Sprawdź premium]". tsc + lint + build green (1096 static
  pages).

- 2026-04-25 Task 11 (ADR 0010 + amend ADR 0006) completed: ADR 0010 written with full three-tier policy + 8 numbered locked rules; ADR 0006 anon-zero-DB clause noted as partially superseded; state/current.md refreshed.

- 2026-04-25 Fix-wave F2 (grading lib + events hardening) completed:
  F2.1 strip OpenAI body from `GradingProviderError.message` — was embedding
  up to 500 chars of `responseText` into the error message via fallback,
  which lands in `events.error` field through `errorPayload(error)`.
  Direct ADR 0008 violation (banned: "API response bodies from OpenAI
  may echo prompt text"). New shape: `openaiError?.message ?? "OpenAI
  request failed with status N"` — structured fields (httpStatus,
  openaiErrorType, openaiErrorCode, openaiRequestId) carry diagnostics.
  F2.2 length-cap `errorPayload.error` at 1000 chars (defense-in-depth
  vs future contributors bundling user input into Error.message).
  F2.3 `GradingProviderError` got `toJSON()` (so JSON.stringify keeps
  structured fields) + `Object.setPrototypeOf` (instanceof survival
  under ES5 transpilation). F2 will use `...error.toJSON()` in route.ts.
  F2.4 `GradingTier` type now `export`ed (was module-private; route.ts
  re-declared inline → drift risk). F4 will import.
  F2.5 (drop dead `AnonGradeCounter`/`NewAnonGradeCounter` schema exports)
  DEFERRED — schema.ts is F1's territory; flagged for them.
  F2.6 (`temperature_sent` boolean → `temperature_param_value`) DEFERRED —
  lives in route.ts payload, F4's territory; flagged for them.
  Verification: tsc + lint + build green.

- 2026-04-25 Fix-wave F3 (UI + boot infrastructure) completed:
  F3.1 — qa-engineer flagged that commit `0c82365` shipped dead code:
  `QualityUpgradeCard` was mounted inside `grade-feedback.tsx`, but
  `GradeFeedback` had been unmounted 2026-04-23 in favour of
  `GradingDisputeButton`. The card was unreachable; ADR 0010 §5 quality
  upgrade trigger inert. Fix (Pattern A — co-locate the card with the
  dissatisfaction signal): moved `QualityUpgradeCard` mount from
  `grade-feedback.tsx` (dead component) into `grading-dispute-button.tsx`'s
  `submitted` phase. Renamed terminal phase `dismissed` → `upgrade-only`:
  after THANKS_TTL_MS the toast disappears but `<QualityUpgradeCard />`
  stays mounted so the user has a clickable Stripe path. Premium users
  hit the existing `useIsPremium()` short-circuit inside the card → it
  renders null → visually identical to the prior "auto-vanish" behaviour.
  Free-tier sees the upgrade CTA persist past the toast.
  Cleanup: removed the dead `QualityUpgradeCard` import + thumbs-down
  branch from `grade-feedback.tsx`. File kept on disk (lib/grading-feedback.ts
  too) per the existing 2-week-review comment in `solve-task-shell.tsx`,
  but a banner JSDoc comment in grade-feedback.tsx now warns against
  re-mounting (revival = ADR; refactor → no longer reintroduces dead-code).
  F3.2 — Speed card timer cleanup VERIFIED OK in code; no fix needed.
  `<SpeedUpgradeCard visible={...} />` is only rendered inside
  `SolveGrading`, which is itself conditionally rendered via
  `phase === "grading"` in solve-task-shell.tsx (line ~783). The
  `setInterval` that drives `elapsed` lives in `SolveGrading`'s
  `useEffect` and has a `clearInterval` cleanup, so when grading
  completes the entire subtree unmounts and the timer is GC'd. The
  card cannot persist past the grading phase.
  F3.3 — created `matura-app/src/instrumentation.ts` with `register()`
  exporting boot-time env-var assertions. Required: OPENAI_API_KEY,
  GRADING_IP_PEPPER, DATABASE_URL. In production missing vars throw
  → Dokploy surfaces crash loop. In dev missing vars only `console.warn`
  → partial-env workflows unaffected. Guarded with
  `NEXT_RUNTIME !== "nodejs"` early-return so Edge instances don't
  trigger crashes (we don't deploy any Edge routes today; pattern
  from official Next.js docs §"Importing runtime-specific code"). File
  lives in `src/` (not repo root) because this app uses the `src/`
  convention — Next.js docs §Convention explicitly say to place it
  inside `src` when that folder is in use.
  F3.4 — added a 5-line header block to `.env.local.example` listing
  the three boot-asserted vars and the dev-vs-prod semantic difference.
  Verification: tsc + lint + build green (1096 static pages, Next.js 16.2.3).
  Did NOT touch route.ts / queries.ts / schema.ts / middleware.ts /
  grading.ts / events.ts (parallel fix-wave scope discipline).

- 2026-04-25 Fix-wave F1 (DB layer + middleware hardening) completed:
  F1.1 — added `tryReserveAnonGrade(ipHash, cap)` in `src/db/queries.ts`:
  single-statement UPSERT…RETURNING count; concurrent calls from same
  ip_hash now serialize on the row PK lock instead of racing through the
  count-then-increment window. Legacy `countAnonGradesByIpHash` +
  `incrementAnonGradeCounter` retained for compat (F4 will migrate
  route.ts to the new helper). Pre-increment-then-check semantic
  documented in JSDoc — counter not decremented on refusal per ADR 0010
  Q1 lock.
  F1.2 — added `checkFreeQuotaWithLock(userId, cap)` returning
  `{ allowed, count }`. Accepted residual race: kept simple COUNT (no pg
  advisory lock) — pool-scoped advisory locks are non-trivial across
  Drizzle's connection pool and the bounded overshoot per concurrency
  burst is at most 1 attempt (ADR 0010 Q1 makes it policy-consistent).
  Tradeoff documented inline in the JSDoc; revisit if cost data
  post-launch shows real overshoot abuse.
  F1.3 — DB CHECK constraint on `anon_grade_counters.count` (>= 0 AND <=
  1) added to `schema.ts`; raw SQL written to
  `matura-app/migrations/manual/2026-04-25-anon-count-check.sql` (idempotent
  DO block — safe to re-paste). Founder must paste into Drizzle Gateway
  before F4's route.ts integration ships, otherwise tryReserveAnonGrade's
  defense-in-depth is purely TS-level.
  F1.4 — new `src/lib/rate-limit.ts` module: in-memory fixed-window per-key
  rate limit, namespace-scoped, MAX_ENTRIES bound + on-overflow stale
  prune. Wired into `middleware.ts` BEFORE the public-prefix bypass: 30
  req/h/IP for anything matching `/api/grade*` (counts anon AND logged
  callers identically — IP-keyed). 429 with proper `Retry-After`. Single-
  replica caveat documented; horizontal scaling = Redis OR accept the
  multiplier.
  F1.5 — CORS lock on `/api/grade` in `middleware.ts`: rejects 403
  `cors_blocked` when `Origin` header is set and not `MATURA_ORIGIN`
  (with dev escape: localhost-self-origin allowed when NODE_ENV !==
  "production"). Missing-Origin requests (curl/Postman/server-to-server)
  preserved. Runs before the rate limit so cheaper check fails first.
  Verification: `npx tsc --noEmit` clean (after wiping stale
  tsbuildinfo), `npm run lint` 0 errors (1 pre-existing F3-territory
  warning in grading-dispute-button.tsx unused import — not in F1 lane),
  `npm run build` green (1096 static pages). `npx vitest run` 43/43
  pass. Build initially picked up a stale `.next` Turbopack cache
  pointing at "dismissed" Phase enum — `rm -rf .next` fixed it; gotcha
  for next agent: when build complains about a Phase value that's no
  longer in source, blow away `.next`. F4 (route.ts integration) will
  wire `tryReserveAnonGrade` + `checkFreeQuotaWithLock` into the actual
  gate.

- 2026-04-25 Fix-wave F6 (CHECK+UPSERT collision fix) completed:
  F5's final code-review found a HIGH bug — the F1 CHECK constraint
  `count <= 1` collides with the F1 `tryReserveAnonGrade` post-
  increment-then-test semantic. The 2nd anon request from the same IP
  triggered `count = count + 1 = 2`, which violates the CHECK; Postgres
  threw, route.ts caught the throw and returned 503
  `anon_quota_unavailable` instead of the expected clean 402
  `anon_quota_exceeded`. Quota-exhausted anons saw a server error
  instead of "you used your free grade".
  Fix: rewrote `tryReserveAnonGrade` as `ON CONFLICT DO NOTHING
  RETURNING count` + a follow-up SELECT inside the same function for
  the rejection-path count. First attempt INSERTs (`count=1`,
  `reserved=true`). Subsequent attempts hit DO NOTHING — RETURNING is
  empty — and we SELECT the existing count for the observability
  event (`reserved=false`, `count=1`). Counter NEVER exceeds 1, CHECK
  constraint is structurally guaranteed, 2nd anon returns clean 402.
  `cap` parameter retained for signature stability; documented as
  unused in JSDoc with `void cap` to satisfy lint.
  Secondary: renamed `checkFreeQuotaWithLock` → `checkFreeQuota` in
  queries.ts + route.ts call site (F5 code-review: name promised a
  lock that doesn't exist; misleading for future readers). The
  +1-overshoot tradeoff JSDoc kept verbatim.
  Tertiary: added inline comment block in route.ts STAGE 1 anon
  branch documenting the slot-burn-on-STAGE-3-5-fails as accepted
  ADR 0010 Q1 policy. Order of stages NOT changed — moving
  reservation post-STAGE-5 opens a DoS surface where anons spam
  cheap validation requests at no quota cost.
  Verification: `tsc --noEmit` clean, `npm run lint` clean,
  `npm run build` green (1096 static pages), `npx vitest run` 43/43
  pass after `rm tsconfig.tsbuildinfo` + `rm -rf .next`. Curl
  reproduction skipped — dev server requires DATABASE_URL +
  GRADING_IP_PEPPER which weren't loaded in this session; flagged
  as residual verification gap.

- 2026-04-25 Wave G9 (post-G-wave consolidated hardening) completed:
  - G9.1 — `client-ip.ts` comment rewritten to call out Traefik APPENDS
    by default (not strips), with hard requirement on
    `forwardedHeaders.trustedIPs` config at the proxy. Plus
    `grading-quota.ts` `hashClientIp` now canonicalizes IPv6 to its /64
    prefix before hashing — closes the residential-/64 rotation bypass
    where attacker cycles host bits to get fresh quotas. IPv4 unchanged
    (full address). IPv4-mapped-IPv6 (`::ffff:1.2.3.4`) unwraps to its
    IPv4 form so dual-stack networks share the same quota slot. 3 new
    unit tests added (different /64, same /64 different host,
    v4-mapped equivalence).
  - G9.2 — middleware CORS now also requires `Sec-Fetch-Site === "same-origin"`
    when `Origin` is missing in production. Closes the cross-site
    `<form method=POST enctype=multipart/form-data>` CSRF gap where
    browsers omit Origin but always set Sec-Fetch-Site. curl/Postman
    don't send Sec-Fetch-Site at all → still allowed.
  - G9.3 — `rate-limit.ts` `pruneStale` now logs a Dokploy-stdout
    `[rate-limit] prune_starved` breadcrumb when pruned=0 AND
    map.size > MAX_ENTRIES (sustained burst with all windows fresh).
    Cannot use safeLogEvent — Edge runtime can't reach `server-only`
    DB module; console.warn is the only viable channel.
  - G9.4 — added `tier: "resolving"` to grading.upsert_user_failed +
    grading.is_premium_check_failed events (fired before tier resolution
    in STAGE 1). Restores SQL `GROUP BY payload->>'tier'` aggregation
    coverage — these events were silently NULL-bucketed.
  - G9.5 — deleted dead `incrementAnonGradeCounter` and
    `countAnonGradesByIpHash` helpers from queries.ts (zero callers
    post-F4+F6). Also dropped now-unused `anonGradeCounters` import —
    `tryReserveAnonGrade` uses raw `sql` template, not the typed table.
  - Verification: `tsc --noEmit` clean, `npm run lint` clean,
    `npm run build` green (1096 static pages), `npx vitest run`
    46/46 pass (43 prior + 3 new IPv6 cases). Empirical curl smoke
    test deferred — local dev server on :3001 returns 500 on all
    routes (env not loaded; same gap flagged in F6 entry). The IPv6
    /64 hardening is covered by unit tests in grading-quota.test.ts;
    the CORS Sec-Fetch-Site path lacks unit coverage but the matter
    is verifiable via prod logs (browser-issued cross-site POST →
    cors_blocked event in `events` table).
  - G9.6 — middleware now `import { getClientIp } from "@/lib/client-ip"`;
    deleted local `extractClientIp` (was duplicate). client-ip.ts has no
    `server-only` directive so Edge runtime imports cleanly.

## Edge cases / gotchas

- IPv6 /64 canonicalization: standard end-user allocation per RFC 6177
  is /64. /48 and /56 exist too but are ISP-level — aggregating those
  would block too many legit users on shared mobile/coffee-shop
  networks. /64 = "1 grade per household-shaped network" matches IPv4
  "1 grade per address" semantics.
- `Sec-Fetch-Site` is only set by browsers — non-browser clients (curl,
  Postman, server-to-server) don't send it. The G9.2 logic preserves
  the existing "no Origin header = legit non-browser request" semantic
  for those; only browser-issued cross-site requests (where the header
  IS present and != "same-origin") get rejected.
- `pruneStale` runs in middleware/Edge runtime — `import "server-only"`
  is unreachable from there. console.warn is the ONLY observability
  channel; structured event logging (safeLogEvent) cannot be added
  here without refactoring the rate-limit module out of Edge.

## Next concrete step

Finish G9.5 (delete dead helpers) + G9.6 verification, run full
verification (`tsc --noEmit && lint && build && vitest run`), commit
the wave, smoke-test the IPv6 /64 hardening empirically via curl
(third request from same /64 should 402, not 200). Once G9 lands:
smoke test all 3 tiers on localhost (Task 13) once founder pastes
the F1 CHECK SQL (`migrations/manual/2026-04-25-anon-count-check.sql`)
into Drizzle Gateway. Curl-level repro of the F5→F6 fix (anon hits
cap → 402, not 503) is the single most important post-deploy check
— verify in prod logs after first anon abuser shows up. Then:
production env verification (OPENAI_API_KEY, GRADING_IP_PEPPER,
DATABASE_URL all set per F3.3 instrumentation), Stripe checkout
end-to-end, then launch.
