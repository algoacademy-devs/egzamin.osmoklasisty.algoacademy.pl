# ADR 0010 — Three-tier grading quota with model differentiation

**Date:** 2026-04-25
**Status:** Accepted `[HUMAN]`
**Supersedes:** Partial supersede of [ADR 0006](0006-sso-via-algoacademy-better-auth.md) — anon-zero-DB-footprint clause only. Login-gating + cookie-verification rules from ADR 0006 remain authoritative.
**Superseded by:** n/a

## Context

`/api/grade` is the only revenue-generating surface in matura-app: every
graded attempt is a paid OpenAI call. Pre-launch, three competing
constraints met head-on:

1. **Acquisition.** Anonymous visitors landing from a Google search must
   be able to feel the product without signing in — but every anon
   request is also a billed OpenAI call we cannot recover from a
   non-customer.
2. **Conversion.** Logged-in free users need enough volume to do real
   prep work (matura arkusze are 12-15 zadań each), but few enough that
   engaged students hit a wall and have a reason to upgrade.
3. **Premium economics.** Paid users get the best grading we have, but a
   single account uploading scripts at high QPS would burn margin
   instantly.

CEO directive on 2026-04-25 (verbatim Polish, paraphrased from a longer
exchange):

> „1 zadanie dla niezalogowanego. 20 zadań [dla zalogowanego free].
> Jak złe oceniło → kup. Jak ktoś czeka na rozwiązanie i chce mieć 3×
> szybsze → kup. Dla płacących rate limiting: max 5 sprawdzeń na minutę,
> 50 dziennie."

Translation: "1 task for anon. 20 tasks for logged-in free. If grading
went badly → buy. If someone is waiting for a result and wants 3× faster
→ buy. For paying users rate limiting: max 5 checks per minute, 50 daily."

Follow-up `[HUMAN]` 2026-04-25 (bypass posture, verbatim):

> „jakos to ma byc tak zeby sie nie dalo obchodzic tych dokladnie
> limitów które podałem"

Translation: "this needs to be set up so that the exact limits I gave
cannot be circumvented" — explicitly closing the door on client-side-only
enforcement (LS flags, cookies set by us, etc.) as the primary mechanism.

This ADR formalizes the resulting policy. It supersedes the
"anon = browse + manual self-grade only, zero DB footprint" clause from
[ADR 0006](0006-sso-via-algoacademy-better-auth.md), because anon now
gets one AI grade per hashed IP recorded in a dedicated table. All other
rules from ADR 0006 (login + cookie verification, no in-app auth) remain
authoritative.

## Decision

**Three tiers. Server-side enforcement. Model differentiation as a
strategic conversion lever.**

| Tier               | Lifetime cap | Per-min | Per-day | Model      | Enforcement key                          |
| ------------------ | ------------ | ------- | ------- | ---------- | ---------------------------------------- |
| **Anon** (no cookie) | **1**       | n/a     | n/a     | `gpt-5.4`  | SHA-256(IP + secret-pepper) row in `anon_grade_counters` |
| **Logged free**    | **20**       | n/a     | n/a     | `gpt-5-mini` | SQL `COUNT(*)` over `attempts` by `user_id` |
| **Logged premium** | unlimited    | **5**   | **50**  | `gpt-5.4`  | SQL `COUNT(*)` over `attempts` by `user_id` with time-window filter |

**Strategic asymmetry by design:**

- **Anon = quality teaser.** Best model, single shot. Goal: convert to
  signup ("see the best grading we have").
- **Logged free = quantity teaser.** Cheaper model, 20 lifetime grades.
  Goal: enough volume for a real study session, then conversion to
  premium when the user hits the wall or hits a thumbs-down moment.
- **Logged premium = both.** Best model AND comfortable rate limit.
  Goal: retain paid users with no friction during honest use; block
  scripted abuse via the per-minute/per-day caps.

**All enforcement is server-side.** Client-side LS flags as the primary
mechanism were explicitly rejected per the founder bypass directive
above. Anon enforcement is the lone fail-closed dependency on
`X-Forwarded-For` extraction (already a pre-launch-critical item per
`launch-readiness-ops`); without a usable client IP, anon requests
fail with 503 — the system never falls open to "unlimited free anon".

**Anon footprint is intentionally minimal.** Anon attempts are NOT
persisted to the `attempts` table — only the `anon_grade_counters` row
(hashed IP + count) plus the standard `events` audit trail per
[ADR 0008](0008-observability-postgres-only.md). Raw IP is never stored
(GDPR posture; pepper rotation = effective amnesia for the counter
table without a migration).

**Premium daily window** is `Europe/Warsaw` 00:00 (locked Q2). SQL
filter: `created_at >= date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')`.
Polish students intuitively read "do końca dnia" as local midnight, not
UTC.

## Locked rules

1. **Anon = exactly 1 lifetime AI grade per hashed IP.** No exceptions,
   no reset, no daily window. The grade uses `gpt-5.4`. After the cap,
   the route returns 402 with `type: "anon_quota_exceeded"` and the
   client renders a soft modal pointing to signup.

2. **Logged free = exactly 20 lifetime AI grades per `user_id`.**
   Counted via `COUNT(*) FROM attempts WHERE user_id = $1`. Counts
   include ALL rows — successful grades AND rejects with
   `rejection_reason ≠ "none"` (blank, unreadable, wrong_task,
   figure_missing). Locked Q1: tokens were paid, system already
   incurred cost — uczciwie wobec kosztów. UX mitigation lives in
   pre-upload photo guidance, not in quota leniency. After the cap,
   402 with `type: "free_tier_quota_exceeded"` → soft modal +
   Stripe CTA. Free uses `gpt-5-mini`.

3. **Logged premium = unlimited lifetime, rate-limited 5/min + 50/day
   per `user_id`.** Counted via two SQL queries with time-window
   filters; daily window resets at `Europe/Warsaw` 00:00. Premium uses
   `gpt-5.4`. Over the per-minute limit returns 429 with
   `type: "premium_rate_limit"` and `window: "minute"`; over the daily
   limit returns 429 with `window: "day"`. Both include a numeric
   `retry_after_seconds` hint.

4. **Tier-to-model mapping is locked.** Anon → `gpt-5.4`. Free →
   `gpt-5-mini`. Premium → `gpt-5.4`. The anon → `gpt-5.4` choice is
   intentional: a 1-grade teaser is cost-bounded, and the highest
   conversion signal comes from showing the best output we have.
   Reordering this mapping requires a superseding ADR — it is the
   core of the conversion funnel design.

5. **Two upgrade triggers in the UI, never merged into one.**
   Quality trigger fires on `grade-feedback.tsx` thumbs-down submit and
   advertises "premium ocenia trafniej (gpt-5.4)". Speed trigger fires
   during the grading loader once `elapsed >= 8000 ms` and advertises
   "premium 3× szybciej". Both are hidden for users where
   `useIsPremium() === true`. Collapsing both into one generic "buy
   premium" CTA loses the distinct signal each surface carries
   (post-grade dissatisfaction vs. mid-loader impatience) and is
   forbidden.

6. **Anon attempts are NOT persisted to the `attempts` table.** Only
   the `anon_grade_counters` increment + `events` audit trail. This
   keeps the `attempts` table semantically clean (every row → one
   identified user). When an anon visitor signs up, they get a fresh
   20-grade allowance — the prior anon grade is NOT transferred or
   credited. Logging in is a new contract.

7. **VPN / Tor / mobile NAT bypass on anon = accepted.** Single-IP NAT
   (school WiFi, mobile carriers) means multiple legitimate users on
   the same exit IP block each other after the first grade. Acceptable
   trade-off, mitigated by encouraging signup. Do NOT add UA
   fingerprinting, device IDs, or canvas fingerprints as a second
   anti-bypass layer — privacy weight outweighs the marginal benefit
   for a 1-grade teaser.

8. **`X-Forwarded-For` is a hard pre-launch dependency.** Anon
   enforcement requires a usable client IP. Behind any proxy /
   load balancer / Traefik that does not forward the original client
   IP, the anon path fails closed with 503 (event:
   `grading.rejected_no_ip`). The route never silently falls open to
   "unlimited anon".

## Consequences

### Good

- **Bypass-resistant for the funnel.** Free and premium quotas are
  server-side via DB count keyed on `user_id`. Anon is server-side via
  hashed IP. The only client-side state is UI hints, never enforcement.
- **Clean conversion ladder.** Anon "wow" → free "convert" → premium
  "upgrade for quality + rate-limit comfort" is three distinct value
  propositions, each addressing the user's state at that moment.
- **GDPR-safe.** Raw IP is never persisted. Hashing uses a secret
  pepper; rotating the pepper effectively wipes anon counters without
  a migration. No UA / device fingerprint stored.
- **Unit-economics protection.** Per-minute cap on premium hard-blocks
  scripted abuse. Per-day cap caps the worst-case OpenAI bill from a
  single compromised account.
- **Observability via ADR 0008.** Every quota rejection emits a typed
  `events` row (`grading.rejected_anon_quota_exceeded`,
  `grading.rejected_quota_exceeded`,
  `grading.rejected_premium_rate_limit`). Pull-model SQL is the entire
  monitoring surface — no separate quota dashboard needed.

### Neutral / accepted costs

- **Single-IP NAT collateral damage.** Schools, mobile carriers, and
  shared workspaces will have multiple anon users blocked after the
  first grade. Accepted. The signup CTA is the mitigation.
- **Premium 5/min may friction legitimate bursts.** A user
  uploading 6 photos rapidly will see one 429. Accepted; revisit if
  user feedback shows real pain on honest use.
- **Anon `gpt-5.4` cost > anon `gpt-5-mini` cost.** A teaser grade is
  more expensive per unit than a free grade. Accepted as a conversion
  expense — anon volume is bounded by IP coverage, and the quality
  signal is what drives signup.
- **Pepper rotation = silent counter wipe.** Operational footgun: if
  the secret pepper is changed without coordination, all anon users
  effectively get a fresh teaser. Documented as a feature for incident
  recovery (intentional wipe) but not for routine ops.

## How to revisit

This ADR should be superseded (not amended) only when one of the
following conditions becomes true. Anything else — rephrase the ask
to fit within the locked rules above.

- **Funnel collapse.** Conversion data shows the anon → free → premium
  ladder is broken — e.g., < 5% of anon users who consume their teaser
  grade convert to signup, suggesting the asymmetric-model strategy is
  not landing.
- **Cost shock on `gpt-5.4`.** OpenAI pricing on the premium model
  jumps and the 1-grade anon teaser stops being cost-bounded for the
  acquisition value.
- **Premium friction on honest use.** > 10% of premium users hit
  5/min or 50/day on legitimate study sessions (not abuse). Per-minute
  more likely to surface first; revisit by raising or windowing the
  cap.
- **GDPR / ePrivacy regulatory change.** New legal requirement that
  affects IP hashing, pepper rotation policy, or the
  `anon_grade_counters` table itself.

Until one of those is true: **if an agent or engineer proposes
adjusting any quota number, model assignment, or enforcement
mechanism — point them to this ADR and require explicit `[HUMAN]`
override.**

## Implementation pointers

- Quota constants and tier-aware provider config:
  [`matura-app/src/lib/grading.ts`](../../matura-app/src/lib/grading.ts).
- IP hashing helper:
  [`matura-app/src/lib/grading-quota.ts`](../../matura-app/src/lib/grading-quota.ts)
  + [`matura-app/src/lib/client-ip.ts`](../../matura-app/src/lib/client-ip.ts).
- DB schema (`anon_grade_counters` table) + query helpers:
  [`matura-app/src/db/schema.ts`](../../matura-app/src/db/schema.ts),
  [`matura-app/src/db/queries.ts`](../../matura-app/src/db/queries.ts).
- Route dispatch:
  [`matura-app/src/app/api/grade/route.ts`](../../matura-app/src/app/api/grade/route.ts).
- Upgrade-trigger components:
  [`matura-app/src/components/solve/speed-upgrade-card.tsx`](../../matura-app/src/components/solve/speed-upgrade-card.tsx),
  [`matura-app/src/components/solve/quality-upgrade-card.tsx`](../../matura-app/src/components/solve/quality-upgrade-card.tsx).
- Canonical spec memory:
  `~/.claude/projects/-Users-mcjmk-matura-algoacademy-pl/memory/project_grading_quota_spec.md`.
- Related ADRs: [ADR 0006](0006-sso-via-algoacademy-better-auth.md)
  (auth model — partially superseded here),
  [ADR 0008](0008-observability-postgres-only.md) (events table is
  the audit trail), [ADR 0009](0009-openai-direct-only.md) (locks
  the OpenAI-direct path that this ADR's tier-to-model mapping
  depends on).
