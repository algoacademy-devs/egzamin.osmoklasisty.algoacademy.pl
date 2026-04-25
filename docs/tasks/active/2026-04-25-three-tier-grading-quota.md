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

---

## 🚀 LAUNCH STATUS — 2026-04-25 EOD (read this FIRST tomorrow)

**Branch:** `feat/three-tier-grading-quota` — pushed to origin
**HEAD SHA:** `90462a7` (G9 hardening — IPv6 /64, CORS+SecFetchSite, prune obs, tier on early events, dedup)
**Status:** Code-complete, all 8 G-wave reviewers green, **NOT YET MERGED**.
**Founder request 2026-04-25 EOD:** *"z tych wsyzstkich 'co zostalo' - koniecznie muisz tam gdzie dodac do contextu ai itp itd i wgl calym ozliwy kontekst ja do tego wroce jutro"* — full handoff persisted here.

### 🔒 Pre-merge checklist (do these in order before clicking Merge)

- [ ] **1. Configure Traefik `forwardedHeaders.trustedIPs`** —
  THIS IS THE SINGLE BIGGEST OPERATIONAL FOOTGUN. Traefik APPENDS to
  `X-Forwarded-For` by default (does NOT strip client-supplied values).
  Without `forwardedHeaders.trustedIPs` configured, an attacker can
  spoof `X-Forwarded-For: 1.2.3.4` and burn a *different IP's* anon
  quota — anon=1 becomes effectively unlimited.

  **Critical Dokploy detail (R1.4 finding 2026-04-25):** this option is
  **STATIC CONFIG ONLY** — it CANNOT be set via Docker labels on the
  matura-app service. You must edit Traefik's static configuration:

  Option A — `traefik.yml` (static config file):
  ```yaml
  entryPoints:
    websecure:
      forwardedHeaders:
        trustedIPs:
          - 172.16.0.0/12     # Docker bridge network range (Dokploy default)
          - 127.0.0.1/32      # Loopback (only if Traefik runs host-mode)
          # Add Cloudflare egress ranges here if a CDN sits in front of Traefik:
          # - 173.245.48.0/20
          # - 103.21.244.0/22
          # - ... (full list at https://www.cloudflare.com/ips-v4/)
  ```

  Option B — Traefik CLI flag (if Traefik launches via docker-compose
  or systemd):
  ```
  --entryPoints.websecure.forwardedHeaders.trustedIPs=172.16.0.0/12,127.0.0.1/32
  ```

  In Dokploy this typically lives under **Settings → Traefik** (or in
  the Traefik service's docker-compose definition). Setting Docker
  labels on the matura-app service WILL NOT WORK for this option.

  **Runtime verification post-deploy:** after configuring Traefik,
  curl from a known public IP and check the `events` table for
  `grading.suspicious_xff` rows. If any appear (we log when leftmost
  is RFC1918 / loopback / link-local in production), Traefik is still
  misconfigured and anon quota is silently bypassable. Real internet
  clients should NEVER produce that event. Query:
  ```sql
  SELECT created_at, payload->>'ip_first_segment'
  FROM events
  WHERE type = 'grading.suspicious_xff'
  ORDER BY created_at DESC
  LIMIT 50;
  ```

- [ ] **2. Set `GRADING_IP_PEPPER` in Dokploy env** —
  Generate via `openssl rand -hex 32` (produces a 64-char hex string,
  32 bytes of entropy). The boot check (`src/instrumentation.ts`)
  refuses to start the container if the value is:
  - Missing or whitespace-only
  - Shorter than 32 characters
  - Any of the placeholder sentinels (`undefined`, `null`, `changeme`,
    `placeholder`, `secret`, `password`, `replace_me`, `example`, etc.)

  Set in **Dokploy → matura-app service → Environment**. Paste the
  raw hex output from `openssl` — no surrounding quotes, no leading/
  trailing whitespace, no BOM. The boot check trims whitespace but
  literal quotes become part of the secret and silently break anon
  counter continuity if re-pasted differently later.

  Pepper rotation strategy: change the pepper = effective wipe of all
  anon counters (every existing hash mismatches the new pepper). Use
  this as the "soft reset" mechanism instead of `DELETE FROM
  anon_grade_counters`.

- [ ] **3. Apply database schema via Drizzle Gateway** —
  Paste `matura-app/migrations/manual/2026-04-25-anon-grade-counters.sql`
  (idempotent — contains BOTH `CREATE TABLE IF NOT EXISTS` and the
  `anon_count_within_cap CHECK` in one DO block) into `db.algoacademy.pl`
  Drizzle Gateway SQL console.

  This is the canonical migration. The sibling file
  `2026-04-25-anon-count-check.sql` is a no-op patch retained for
  legacy environments where the table existed but the CHECK didn't —
  new deploys do NOT need to apply it.

  Verify post-paste:
  ```sql
  \d anon_grade_counters
  -- Expect: ip_hash text PK, count integer NOT NULL DEFAULT 0,
  -- first_grade_at + last_grade_at timestamptz NOT NULL DEFAULT now(),
  -- CHECK constraint anon_count_within_cap (count >= 0 AND count <= 1)
  ```

- [ ] **4. Open the PR via GitHub UI or `gh pr create`** —
  Title: `feat(grading): three-tier quota + premium rate limit + dual upgrade CTAs`.
  Base: `main`. Head: `feat/three-tier-grading-quota`. Body should
  point to ADR 0010 + ADR 0009 + this task file's launch-status block.
  Squash-merge gives a cleaner main log; the branch has 20+ commits
  including 6 fix-waves + post-audit hardening.

### 🛡️ G-wave reviewer verdicts (8 reviewers, all GREEN)

Spawned in parallel after Tasks 1-11 finished:

| Reviewer | Verdict | Key findings |
|---|---|---|
| **G1 — code-quality** | ✅ pass after F1+F6 | Caught CHECK+UPSERT collision (F5/F6 fix), errorPayload PII bleed (F2 fix), CORS missing-Origin gap (G9.2 fix) |
| **G2 — security-auditor** | ✅ pass after G9.1 | XFF spoofing pre-Traefik, IPv6 /64 rotation bypass (G9.1 fix), `Sec-Fetch-Site` CSRF gap (G9.2 fix) |
| **G3 — observability-engineer** | ✅ pass after G9.4 | tier missing on `upsert_user_failed`/`is_premium_check_failed` events broke SQL aggregation (G9.4 fix) |
| **G4 — qa-engineer** | ✅ pass after F3.1 | QualityUpgradeCard mounted in dead `GradeFeedback` component → wired into `GradingDisputeButton` |
| **G5 — feature-dev:code-reviewer** | ✅ pass | Branch coverage of route.ts STAGE 0-8 monotonic, atomic gates correct |
| **G6 — qa-engineer (smoke)** | ✅ pass (3 of 8 verifiable) | Empirical 3-curl reproduction: anon 1st=200, anon 2nd=402, free=200; remaining 5 deferred to staging |
| **G7 — design-ux** | ✅ pass | Pass-D visual tokens used correctly in both upgrade cards |
| **G8 — ai-engineer** | ✅ pass after F4.9 | `temperature_sent: bool` → `temperature_param_value: 0|null` (future-locked-models proof) |

### 🔁 Post-merge follow-ups (do AFTER merge, not before)

1. **Smoke-test all 3 tiers in staging Dokploy** — run the 8-step
   protocol in [§ Appendix A — Smoke test checklist](#appendix-a--smoke-test-checklist)
   below. Anon path requires curl from a fresh IP (or `X-Forwarded-For`
   header IF + only IF Traefik trustedIPs is configured to allow it).
2. **Run [§ Appendix B — Post-launch SQL queries](#appendix-b--post-launch-sql-queries)**
   24h after first real traffic — flush out: tier distribution, 402/429
   ratios, anon spoof signal, premium per-day saturation. Cap miss-fires
   surface as `events.payload->>'tier' = 'unknown'` rows; investigate
   any non-zero count.
3. **Cross-reference anon UX gap in `public-ia-bloat-cut`** — anon
   visitors currently can't reach `/zadania` from the browser
   (only via curl). G6 finding. Out-of-scope for this PR; lives in
   the IA-bloat-cut task. Add a one-liner there pointing to this
   task as the dependency that established the anon DB row.
4. **Move task file to `docs/tasks/done/`** with a final commit-SHA
   line in Stan pracy + update `docs/state/current.md` In-progress →
   Recently done.
5. **Stripe Checkout end-to-end** — both upgrade cards POST to
   `/api/payment` with `return_url`. Verify staging that the redirect
   flow round-trips correctly to a test mode session. Premium status
   returns via `useIsPremium()` hook — confirm the `payments` table
   `status='completed'` row appears post-checkout.
6. **Consider advisory locks for free-tier overshoot** if cost data
   shows real abuse. F1.2 JSDoc documents the +1 overshoot tradeoff;
   ADR 0010 Q1 makes it policy-consistent. Don't refactor pre-launch.

### ⚠️ Known residual risks (accepted, documented, not blocking)

- **VPN/Tor/mobile-NAT bypass anon-IP** — accepted per `[HUMAN]`
  2026-04-25 ("motivated bypass = lead").
- **Free-tier +1 overshoot under tight 2-tab race** — bounded to 1 grade
  per concurrency burst; ADR 0010 Q1 ("counts ALL attempts including
  rejects") makes this policy-consistent.
- **Premium rate-limit +1 overshoot** under tight race (5/min, 50/day) —
  same pattern as free-tier. Bounded to +1, premium users pay so
  economic impact is nil. Documented in `countUserGradesLastMinute`
  JSDoc (audit fix A3).
- **Anon UX gap** — anon can't reach `/zadania` from browser without
  IA-bloat-cut shipping. Curl works. Not a launch blocker per founder
  ("anon is teaser, login is the funnel").
- **Single-replica rate limiter** — in-memory Map, 30/h/IP. Horizontal
  scale needs Redis OR accept the multiplier. Pre-launch single-replica
  Dokploy = fine.
- **Anon slot-burn on OpenAI failure asymmetry** — anon reservation in
  STAGE 1 precedes the grading call in STAGE 7, so an OpenAI 500
  consumes the anon's lifetime grade. Free-tier path inserts attempts
  row only on success → free user can retry failed grades for free.
  Asymmetric but ADR 0010 Q1 + F6 DoS-prevention rationale make it
  intended. Acceptable for a teaser tier.

### ❓ Open question — needs `[HUMAN]` decision before first premium downgrade

**A4 — Premium-downgrade behaviour: do prior premium-period grades count
against the post-downgrade free 20-cap?**

Currently: `checkFreeQuota` does plain `SELECT COUNT(*) FROM attempts
WHERE user_id = $1` — counts EVERYTHING including premium-period rows.
A user who graded 200 times as premium then cancels is instantly capped
on their next free grade.

Two semantically valid stances:

- **(a) Strict** — 20 lifetime free grades, premium time counts. „You
  used your trial, paid, cancelled — no reset." Defends against people
  signing up free, hitting cap, paying for 1 month of premium just to
  unlock more, then cancelling to reset.
- **(b) Pragmatic** — 20 free-tier grades, premium time excluded. Add
  `AND is_premium_grade = false` to the COUNT (column already exists
  on `attempts` schema). Aligns with intuitive "premium is unlimited,
  free is 20".

Pre-launch impact: zero (no premium users exist yet). Decision needed
before the first premium subscriber ever cancels. Park this question
in `docs/state/current.md` under "Open questions" at next docs sync.

---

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
- 2026-04-25 Lane 1 (UI quota error handling) — plan
  `cached-humming-elephant.md`. Single-file change in
  `src/components/solve/solve-task-shell.tsx`: extended `GradingErrorKind`
  with 4 quota kinds (anon / free / premium-min / premium-day),
  `GradingError` carries `loginUrl` / `retryAfterSeconds` / `serverMessage`,
  `classifyGradingError` now reads `error.type` from the parsed 402/429
  payload. `GradingErrorCard` renders kind-specific CTAs:
  "Zaloguj się" (algoacademy.pl SSO via `buildLoginUrl()`), "Kup premium"
  (POST `/api/payment` mirroring `BetterModelSupportCard.goToCheckout`
  exactly), live countdown "Spróbuj za X s" (premium per-minute), static
  "Reset o północy (czas polski)" (premium per-day). Server's Polish
  `error.message` wins over `GRADING_ERROR_COPY` body — copy stays in
  sync with route.ts authoritative numbers (20 / 5 / 50). Closes the
  founder-review #1 critical gap: server quota worked end-to-end since
  Wave F4 but UI silently mapped every 402/429 to "Sprawdź połączenie
  internetowe". Gotcha: `Button` primitive has no `asChild` API, so the
  anon login CTA is rendered as a styled `<a>` (full-page nav, not a
  POST). Verified tsc + lint + vitest 76/76 + build (1097 pages)
  all green. Commit `1a3691a`.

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

- 2026-04-25 EOD — Founder requested „super thorough rethinking" of the
  whole quota system before merge. Performed 5-axis audit (code re-read,
  tier-path traces, edge cases, observability, integration). Six findings
  triaged:
  - **A1 (P1, FIXED)** — `anon_grade_counters` CREATE TABLE existed only
    in chat history + `src/db/schema.ts`; no SQL file in repo. Founder
    was expected to remember the CREATE TABLE from a 2026-04-25 chat
    paste. Added idempotent `migrations/manual/2026-04-25-anon-grade-counters.sql`
    so the schema is reproducible from the repo. Companion CHECK file
    unchanged. Either-order-applicable.
  - **A2 (P2, FIXED)** — `getClientIp` did NOT strip `:PORT` from IPv4
    XFF values. Default Traefik doesn't append port, but HAProxy
    `option forwardfor` and some nginx configs do — if the proxy chain
    ever changes, every ephemeral source port becomes a "fresh IP" and
    the anon quota is silently unenforceable. Added port-stripping for
    IPv4 only (IPv6 left untouched — `:` count distinguishes; full IPv6
    addresses already contain `:`, /64 canon masks host bits). Three
    new unit tests.
  - **A3 (P3, DOCUMENTED)** — Premium rate-limit (5/min, 50/day) has
    the same +1 overshoot race as `checkFreeQuota` — two parallel
    requests at count=4 can both pass. Bounded to +1 per concurrency
    burst, premium users pay so economic impact is nil. Added JSDoc
    on `countUserGradesLastMinute` mirroring `checkFreeQuota`'s lock
    trade-off. No behavior change.
  - **A4 ([HUMAN] DECISION NEEDED, NOT BLOCKING)** — `checkFreeQuota`
    counts ALL attempts via `SELECT COUNT(*)`, which includes attempts
    made during a (possibly past) premium subscription. After
    downgrade, user is instantly capped despite their premium grades
    not "using up" the free 20-cap. Pre-launch zero impact (no premium
    users yet). Two semantically valid stances:
    - (a) Strict: 20 lifetime grades period, premium time counts.
      Founder defends with „you used your trial, paid, cancelled — no
      reset". Currently implemented behaviour.
    - (b) Pragmatic: 20 free-tier grades, premium time doesn't count.
      Filter `WHERE is_premium_grade = false` (column already exists
      on schema). Aligns with intuitive "premium is unlimited, free
      is 20".
      **Defer to founder before first premium downgrade ever happens.**
      Track in `Open questions / needs user input`. Not blocking
      launch.
  - **A5 (DOCUMENTED, ACCEPTED)** — Anon path slot-burns even on OpenAI
    failure (reservation in STAGE 1 precedes grading in STAGE 7);
    free path does NOT burn quota on OpenAI failure (no attempts row
    inserted on STAGE 8 fail). Asymmetric but intended per ADR 0010
    Q1 + F6 DoS-prevention rationale. Already documented.
  - **A6 (DOCUMENTED, ACCEPTED)** — Stripe webhook race between
    Checkout success-redirect and `checkout.session.completed`
    webhook firing — user lands on app with `useIsPremium()=false`,
    refresh = premium. UX hiccup, not a correctness bug. No change.

  Verification: `tsc --noEmit` clean, `npm run lint` clean,
  `npx vitest run` 49/49 pass (46 prior + 3 new IPv4-port-strip).
  `npm run build` skipped on this milestone — no Next.js config or
  route handler changes; tsc + lint + vitest cover the surface.

## Next concrete step

**Pre-merge** — apply the 4-item checklist in the LAUNCH STATUS block
at the top of this file (Traefik trustedIPs verify, GRADING_IP_PEPPER
in Dokploy, paste manual SQL into Drizzle Gateway, open PR).

The canonical migration is `migrations/manual/2026-04-25-anon-grade-counters.sql`
(includes BOTH CREATE TABLE and CHECK in one idempotent file). Sibling
file `2026-04-25-anon-count-check.sql` is a no-op patch retained for
legacy environments — new deploys paste the canonical file alone.

**Before first premium downgrade** — answer A4 ([HUMAN] decision on
whether premium-period grades count against post-downgrade free quota).

**Post-merge** — run the smoke test checklist + post-launch SQL queries
listed in the LAUNCH STATUS block.

- 2026-04-25 EOD (post-audit-2 R1 wave) — Founder requested ONE more
  review pass before merge ("super business critical"). Spawned 5
  opus-4.7 specialist agents in parallel (security-auditor adversarial,
  feature-dev code-reviewer fresh-eyes on b84f9d1, observability-engineer
  event coverage + PII scrub, infra-engineer deploy artifacts,
  ai-engineer tier→model + UX cards + prompt lock). Verdicts:
  R1.2/R1.5 APPROVED, R1.3 GAPS-FOUND, R1.4 DEPLOY-RISK,
  **R1.1 FIX-FIRST with two P0 holes** that the prior 8 G-wave
  reviewers all missed. Fix wave R2 in progress, addresses 10 findings.

  **R2 fixes applied so far:**
  - **P0 #1 — JSON body bypass** (R1.1): `readJsonSubmission` accepted
    arbitrary `photoDataUrl` / `photoBase64` of any size and any MIME
    type — single curl could send 200MB body to gpt-5.4 with
    detail:"high" → OpenAI bill bomb, completely bypassing tier quotas.
    Mirrored multipart's MIME allowlist + 15MB cap into the JSON path
    via new `isAllowedPhotoMime` + `parseDataUrl` + base64 size check
    helpers in `file-validation.ts` and `route.ts`. Allowlist:
    `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif`.
    Blocks the SVG-as-image polyglot prompt-injection vector too.
  - **P0 #2 — Pepper degenerate values** (R1.1): boot-check accepted
    `"undefined"`, `"changeme"`, `"x"`, etc. Added `validatePepper()`
    in `instrumentation.ts` enforcing 32-char minimum + sentinel
    rejection (15 placeholder values). With known-short pepper the
    SHA-256(IP+pepper) becomes publicly precomputable, breaking the
    ADR 0010 GDPR-pseudonymity claim. Boot-crash on detection in prod;
    warn in dev.
  - **P1 — SQL ordering trap** (R1.4 + R1.2): file 2 (CHECK-only)
    used `'anon_grade_counters'::regclass` which raises if table
    missing → "either order" claim was false. Switched to
    `to_regclass('anon_grade_counters') IS NULL` early-return
    (no-op gracefully on fresh DB). Updated both file headers:
    file 1 is now canonical (CREATE TABLE + CHECK in one idempotent
    file), file 2 is documented as no-op patch for legacy envs.
  - **P1 — Suspicious-XFF signal** (R1.1): added
    `isPrivateOrLoopback(ip)` helper in `client-ip.ts` and wired into
    the anon path of `route.ts` to emit `grading.suspicious_xff`
    event when leftmost XFF is RFC1918 / loopback / link-local. Real
    internet clients should never appear here; this is the
    silent-Traefik-misconfig signal we previously had no way to
    detect. Fail-open (signal only, doesn't reject the request) so
    legit dev curls and internal health-check probes don't 503.

  **R2 fixes — all applied 2026-04-25 EOD:**
  - P1 — Concrete Traefik static-config instructions (Option A YAML +
    Option B CLI flag, with note that Docker labels do NOT work for
    `forwardedHeaders.trustedIPs`); plus runtime verification SQL
    against `grading.suspicious_xff` events.
  - P1 — Appendix A (smoke tests) + Appendix B (post-launch SQL)
    written below.
  - P2 — `route.ts` STAGE 2 logs `has_openai_base_url_override:
    Boolean(...)` instead of the raw URL string (ADR 0008 banner
    consistency).
  - P2 — `.env.local.example` updated with whitespace/quote/BOM
    warning, OPENAI_MODEL legacy-override caveat, and corrected
    description ("REFUSES TO START" instead of "returns 503").

---

## Appendix A — Smoke test checklist (post-merge, run on staging Dokploy)

Run these in order. Each step has an expected curl/SQL outcome — if
something deviates, STOP and investigate before allowing real users.

**Setup**: have two terminals open, one for curl, one connected to
Drizzle Gateway / `psql` on the staging DB. Have a real test photo
(JPEG, 1-2 MB) at `./photo.jpg`.

### A.1 — Anon happy path

```bash
# Fresh IP, no cookie. Expect 200 + grading result.
curl -X POST https://staging.matura.algoacademy.pl/api/grade \
  -H "Origin: https://staging.matura.algoacademy.pl" \
  -F "taskId=matura_pp_2025_01" \
  -F "photo=@photo.jpg"
```
Expected: `200`, JSON body with `points_awarded`, `summary`, etc.,
**NO `attempt_id` field** (anon strips per ADR 0010).

SQL verify:
```sql
SELECT count, first_grade_at FROM anon_grade_counters
WHERE ip_hash = (SELECT encode(digest('YOUR_IP|YOUR_PEPPER', 'sha256'), 'hex'));
-- Expect: count=1, first_grade_at = just now
```

### A.2 — Anon quota exceeded

```bash
# Same IP, second request. Expect 402.
curl -X POST https://staging.matura.algoacademy.pl/api/grade \
  -H "Origin: https://staging.matura.algoacademy.pl" \
  -F "taskId=matura_pp_2025_02" \
  -F "photo=@photo.jpg"
```
Expected: `402`, `{ "error": { "type": "anon_quota_exceeded",
"message": "Wykorzystałeś darmową ocenę…", "login_url": "..." } }`.

SQL verify: row in `events` with `type = 'grading.rejected_anon_quota_exceeded'`
and `payload->>'tier' = 'anon'`.

### A.3 — JSON body bypass attempt (P0 fix verification)

```bash
# 200MB base64 blob — should be REJECTED at parse time, NOT forwarded
# to OpenAI. Expect 400 invalid_request "zbyt duży".
python3 -c 'import base64,sys;sys.stdout.write(base64.b64encode(b"\x00"*200_000_000).decode())' > big.b64
curl -X POST https://staging.matura.algoacademy.pl/api/grade \
  -H "Origin: https://staging.matura.algoacademy.pl" \
  -H "Content-Type: application/json" \
  --data "{\"taskId\":\"matura_pp_2025_01\",\"photoDataUrl\":\"data:image/png;base64,$(cat big.b64)\"}"
```
Expected: `400`, `"Plik ze zdjęciem jest zbyt duży."`. Check OpenAI
billing dashboard — should show NO new requests.

```bash
# SVG polyglot — should be REJECTED (MIME not in allowlist).
curl -X POST https://staging.matura.algoacademy.pl/api/grade \
  -H "Origin: https://staging.matura.algoacademy.pl" \
  -H "Content-Type: application/json" \
  --data '{"taskId":"matura_pp_2025_01","photoMimeType":"image/svg+xml","photoBase64":"PHN2Zy8+"}'
```
Expected: `400`, `"Plik musi być obrazem (JPEG, PNG, WebP, HEIC)."`.

### A.4 — Logged-free happy path + 20-quota

After logging in via algoacademy.pl SSO, repeat A.1 with the cookie.
Expected: `200`, JSON body **WITH** `attempt_id`.

```sql
-- After grading, verify attempts row landed:
SELECT id, points_awarded, model, is_premium_grade, rejection_reason
FROM attempts WHERE user_id = '<your-uuid>'
ORDER BY created_at DESC LIMIT 1;
-- Expect: model='gpt-5-mini', is_premium_grade=false
```

### A.5 — Logged-free quota exceeded

Use a test account with 20 attempts already in the DB:
```sql
-- Force-cap the test account to 20 attempts (run only on staging):
INSERT INTO attempts (user_id, task_id, ...) SELECT ... FROM generate_series(1, 20);
```
Then submit one more grade — expect `402` with `free_tier_quota_exceeded`.

### A.6 — Premium tier model + rate limit

Mark a test account premium:
```sql
INSERT INTO payments (user_id, status, amount_pln, ...)
VALUES ('<test-uuid>', 'completed', 5000, ...);
```
Submit a grade — expect `200` with `model='gpt-5.4'` in attempts.

Submit 6 grades in 60 seconds — the 6th should `429` with
`premium_rate_limit_minute`, `Retry-After: 60`.

Submit grades until daily count = 50 — the 51st should `429` with
`premium_rate_limit_day`. Reset clock = Europe/Warsaw 00:00.

### A.7 — Boot-check refuses bad pepper

Set `GRADING_IP_PEPPER=changeme` and redeploy. Expected: container
crash loop in Dokploy logs:
```
[boot-check] Environment validation failed:
  - GRADING_IP_PEPPER: must not be a placeholder value...
```

### A.8 — Suspicious-XFF signal fires on misconfig

Curl from inside the Docker network without setting Traefik's
trustedIPs:
```bash
docker exec dokploy-traefik wget --header='X-Forwarded-For: 10.0.0.1' \
  -O - https://staging.matura.algoacademy.pl/api/grade ...
```
Then check:
```sql
SELECT created_at, payload FROM events
WHERE type = 'grading.suspicious_xff'
ORDER BY created_at DESC LIMIT 5;
-- Expect: rows with payload->>'ip_first_segment' = '10' or '127' etc.
```
If you see these against legitimate user traffic post-launch, Traefik
trust chain is broken.

---

## Appendix B — Post-launch SQL queries (run 24h + 7d after launch)

Run from Drizzle Gateway. All use the `events` table per ADR 0008.

### B.1 — Tier distribution (sanity check)

```sql
SELECT
  payload->>'tier' AS tier,
  COUNT(*) AS event_count,
  COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL) AS distinct_users
FROM events
WHERE type LIKE 'grading.%'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY 1
ORDER BY 2 DESC;
-- Expect: anon, free, premium each present. Tier='unknown' / 'resolving'
-- should be very low (only fires on STAGE 0 / pre-tier resolution failures).
-- A high count of either signals a real problem.
```

### B.2 — Quota gate effectiveness (402/429 ratios)

```sql
SELECT
  type,
  payload->>'tier' AS tier,
  COUNT(*) AS rejections
FROM events
WHERE type IN (
  'grading.rejected_anon_quota_exceeded',
  'grading.rejected_quota_exceeded',
  'grading.rejected_premium_rate_limit'
)
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY 1, 2
ORDER BY 3 DESC;
-- Expect: some anon and free rejections (people hitting their cap = working).
-- Premium rejections should be RARE — if many, premium users are abusing
-- and we should consider tightening 50/day or moving to subscription.
```

### B.3 — Anon spoof signal (CRITICAL — Traefik trust chain check)

```sql
SELECT
  date_trunc('hour', created_at) AS hour,
  COUNT(*) AS suspicious_count,
  COUNT(DISTINCT payload->>'ip_first_segment') AS distinct_first_octets
FROM events
WHERE type = 'grading.suspicious_xff'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY 1
ORDER BY 1 DESC;
-- Expect: ZERO rows in production. Any non-zero count = Traefik
-- forwardedHeaders.trustedIPs is misconfigured AND anon quota is being
-- bypassable by header spoof. Stop-the-world: fix Traefik immediately.
```

### B.4 — Premium daily-cap saturation

```sql
SELECT
  date_trunc('day', created_at AT TIME ZONE 'Europe/Warsaw') AS day,
  payload->>'window' AS window_kind,
  COUNT(*) AS hits,
  COUNT(DISTINCT user_id) AS distinct_users
FROM events
WHERE type = 'grading.rejected_premium_rate_limit'
  AND created_at > NOW() - INTERVAL '7 days'
GROUP BY 1, 2
ORDER BY 1 DESC, 2;
-- Expect: low row count. If a single user repeatedly hits 50/day,
-- consider whether 50 is the right number or if the user is abusing.
```

### B.5 — OpenAI error breakdown

```sql
SELECT
  payload->>'openai_error_type' AS err_type,
  (payload->>'http_status')::int AS http_status,
  payload->>'model' AS model,
  COUNT(*) AS occurrences
FROM events
WHERE type = 'grading.provider_error'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY 1, 2, 3
ORDER BY 4 DESC;
-- Useful for spotting: rate_limit_exceeded (we're hitting OpenAI
-- org limits), insufficient_quota (billing alert), 5xx storms (OpenAI
-- outage — may need eval harness re-run).
```

### B.6 — End-to-end success rate per tier

```sql
WITH stats AS (
  SELECT
    payload->>'tier' AS tier,
    type,
    COUNT(*) AS n
  FROM events
  WHERE type IN ('grading.requested', 'grading.succeeded', 'grading.failed')
    AND created_at > NOW() - INTERVAL '24 hours'
  GROUP BY 1, 2
)
SELECT
  tier,
  SUM(n) FILTER (WHERE type = 'grading.requested') AS requested,
  SUM(n) FILTER (WHERE type = 'grading.succeeded') AS succeeded,
  SUM(n) FILTER (WHERE type = 'grading.failed') AS failed,
  ROUND(100.0 * SUM(n) FILTER (WHERE type = 'grading.succeeded')
    / NULLIF(SUM(n) FILTER (WHERE type = 'grading.requested'), 0), 2) AS pct_succeeded
FROM stats
GROUP BY 1
ORDER BY 1;
-- Expect: pct_succeeded > 95% per tier in steady state. Lower = OpenAI
-- issues OR our prompt is failing on a class of inputs (check provider_error
-- for the trend).
```

### B.7 — Cost watch (token consumption per tier)

```sql
SELECT
  payload->>'tier' AS tier,
  payload->>'model' AS model,
  COUNT(*) AS grades,
  SUM((payload->>'input_tokens')::bigint) AS input_tokens,
  SUM((payload->>'output_tokens')::bigint) AS output_tokens
FROM events
WHERE type = 'grading.succeeded'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY 1, 2
ORDER BY 1, 2;
-- Use to estimate daily OpenAI bill. If a single tier is >90% of cost,
-- consider whether the tier→model mapping in ADR 0010 still makes sense.
```
