# ADR 0011 — Flatten logged-in quota tiers, add per-task AI caps

**Date:** 2026-04-29
**Status:** Accepted `[HUMAN]`
**Supersedes:** [ADR 0010](0010-three-tier-grading-quota.md) — fully, except for the anon path (1 lifetime grade by hashed IP, `gpt-5.4`) which is preserved verbatim.
**Superseded by:** n/a

## Context

ADR 0010 (locked 2026-04-25) defined a three-tier funnel: anon=1 ·
logged-free=20 · logged-premium=unlimited+(5/min,50/day). Strategic
intent was wall-driven conversion ("hit 20 → buy premium"). Four days
of pre-launch iteration surfaced a different priority.

CEO directive on 2026-04-29 (verbatim Polish):

> „QUOTA REQUIREMENTS LIMITS CHANGES DLA ZALOGOWANYCH
>
> 5 na minute dla wszystkich
> Nie da się do zadania wysłać więcej niż 20 zgłoszeń i nie da się
> wysłać więcej niż 2 zgłoszenia AIowe na max punktów
>
> BRAK LIMITÓW PER user takich ogolnych innych"

Translation: "QUOTA LIMITS CHANGES FOR LOGGED-IN [users]. 5 per minute
for everyone. No more than 20 submissions per task and no more than 2
AI submissions [returning] max points. NO other general per-user
limits."

Follow-up `[HUMAN]` 2026-04-29 in the same conversation:

> „yes i know its kills free tier lifetime wall — we just do it for
> super mvp and qucik iteration"

> „will rpboably soon pricing etc according to business feedback"

Translation: "yes I know it kills the free-tier lifetime wall — we're
doing this for super-MVP / quick iteration. Pricing etc. will probably
[change] soon based on business feedback."

The shift is **from wall-driven conversion to preference-driven
conversion**. Free is no longer artificially capped at 20 lifetime
grades; the upgrade pitch becomes "premium grades better and faster"
rather than "free is exhausted, pay to continue." Per-task caps replace
per-user lifetime caps as the bypass-resistant token-conservation
mechanism.

This ADR formalises the new model and explicitly supersedes ADR 0010.

## Decision

**Two enforcement layers for logged-in users (free + premium share
both). Anon path unchanged. Model differentiation preserved.**

| Tier               | Per-min          | Per-day | Lifetime | Per-task AI submissions | Per-task max-scoring AI | Model        |
| ------------------ | ---------------- | ------- | -------- | ----------------------- | ----------------------- | ------------ |
| **Anon** (no cookie) | n/a            | n/a     | **1**    | n/a (only 1 grade total) | n/a                    | `gpt-5.4`    |
| **Logged free**    | **5/min**        | —       | none     | **20**                  | **2**                   | `gpt-5-mini` |
| **Logged premium** | **5/min**        | —       | none     | **20**                  | **2**                   | `gpt-5.4`    |

**Strategic intent:**

- **Friction is down.** No more "you've used 20" wall. Free users get
  to do as many study sessions as they want, capped only at the
  per-minute rate (anti-burst) and per-task caps (anti-grinding).
- **Upgrade triggers stay the same two surfaces.** Quality CTA on
  thumbs-down advertises "premium ocenia mocniejszym modelem"; speed
  CTA during loader advertises "premium 3× szybciej." Both still work
  because model differentiation (`gpt-5-mini` vs `gpt-5.4`) is
  preserved.
- **Per-task caps conserve tokens on already-mastered tasks.** Two
  max-scoring AI grades on a single task is enough proof of mastery —
  burning a 3rd is wasted spend. Self-grade and closed-form retry stay
  unlimited (zero-token paths).

**Anon path is unchanged.** Same 1-lifetime by hashed IP, same
`gpt-5.4`, same `tryReserveAnonGrade()` flow, same
`anon_grade_counters` table with `count <= 1` CHECK. Privacy posture
from ADR 0010 (SHA-256 with secret pepper, no raw IP, no UA
fingerprint) holds. The error message text was reworded to drop the
"20 więcej" promise that no longer holds — message is now
"Darmowa ocena wykorzystana. Zaloguj się, żeby kontynuować."

## Locked rules

1. **No per-user lifetime cap for logged-in users.** `attempts` row
   count without a time filter is no longer a gate. The
   `checkFreeQuota` and `countUserGrades` helpers and the
   `FREE_TIER_GRADE_QUOTA` constant are removed entirely.

2. **5 AI grades per minute per user, applied to BOTH free and
   premium.** Counted via
   `COUNT(*) FROM attempts WHERE user_id=$1 AND provider <> 'self' AND created_at > NOW() - INTERVAL '1 minute'`.
   Constant: `LOGGED_IN_PER_MINUTE = 5`. Over the cap returns 429 with
   `type: "per_minute_rate_limit"`, `retry_after_seconds: 60`, and
   `Retry-After: 60` header.

3. **20 AI submissions per (user_id, task_id).** Counted via
   `COUNT(*) FROM attempts WHERE user_id=$1 AND task_id=$2 AND provider <> 'self'`.
   Constant: `PER_TASK_AI_CAP = 20`. Counts ALL AI attempts including
   rejected grades (`rejection_reason ≠ 'none'`) per ADR 0010 Q1 lock —
   tokens were spent. Over the cap returns 402 with
   `type: "per_task_quota_exceeded"`. UX: self-grade + next-task CTAs.

4. **2 max-scoring AI grades per (user_id, task_id).** Counted via
   `COUNT(*) FROM attempts WHERE user_id=$1 AND task_id=$2 AND provider <> 'self' AND points_awarded = max_points`.
   Constant: `PER_TASK_MAX_SCORE_CAP = 2`. Over the cap returns 402
   with `type: "per_task_max_score_exceeded"`. UX: next-task CTA only.
   Self-grade still available (zero-token), closed-form retry still
   unlimited.

5. **No per-day cap.** `PREMIUM_PER_DAY = 50` and
   `countUserGradesToday` are removed entirely. Premium users have no
   daily safety net post-this-ADR. Accepted trade per founder
   directive ("BRAK LIMITÓW PER user takich ogolnych innych").

6. **Tier still drives model selection.** Free → `gpt-5-mini`,
   premium → `gpt-5.4`, anon → `gpt-5.4`. The
   `getProviderConfigsWithFallback({ tier })` call in route.ts STAGE 2
   is unchanged. This is the one differentiator that justifies premium
   in the new model.

7. **Per-task gates fire at STAGE 5b**, after STAGE 4 task lookup
   confirms the task exists and after STAGE 5 photo presence check.
   The 5/min per-user gate stays in STAGE 1 (cheapest gate; blocks
   rapid-fire abuse before any body parse). Per-task gates run as a
   single `Promise.all` of two count queries, both covered by the
   existing `idx_attempts_user_task (user_id, task_id, created_at)`
   composite index.

8. **Max-score cap is checked BEFORE the 20-AI cap.** If a user has 2
   max-score grades AND 19 submissions, the right error message is
   "rozwiązałeś idealnie 2×", not "20 wykorzystanych." Specificity
   wins.

9. **All gates fail-CLOSED.** Count-query exception → 503
   `rate_limit_check_unavailable`, recoverable. Same posture as ADR
   0010: a malicious retry during a DB hiccup must not bypass quota.

10. **`provider <> 'self'` is the AI-grade filter** for every quota
    query. Closed-form ABCD instant + manual self-grade write
    `provider='self'` (zero token cost), MUST NOT consume any AI
    quota. Bug-fix lineage from 2026-04-26 is preserved unchanged.

## Consequences

### Good

- **Lower friction = wider top-of-funnel.** Free users no longer hit
  a wall after a single mock arkusz. They can do unlimited study
  sessions across the 541-task corpus, gated only by 5/min (which
  honest study cannot reach — a single grade takes 10–25s) and
  per-task caps (which honest study cannot reach — 20 photo grades on
  one task is well past diminishing returns).
- **Bypass-resistant token conservation.** Per-task caps prevent
  spamming the same task 100× from a single account. Per-task caps
  also block the "grade until I get max" grinding pattern (capped at
  2 max-scores then AI is locked for that task forever).
- **Simpler enforcement.** Three count queries instead of three
  branches × two queries. One shared 5/min gate instead of free-vs-
  premium split. Less surface to test and reason about.
- **No schema migration.** `attempts.provider <> 'self'` already
  encodes "AI grade"; `points_awarded` and `max_points` are flat
  columns; `idx_attempts_user_task` covers the new per-task queries.
  Deployment is pure code, zero DB downtime.
- **Premium-downgrade question (ADR 0010 Q4) becomes moot.** No
  per-user lifetime cap to "carry over" post-downgrade.

### Neutral / accepted costs

- **Funnel pressure is meaningfully weaker.** Conversion now relies on
  preference (better grading, faster results) rather than friction
  (you've hit the wall, pay). Founder explicitly accepted for super-
  MVP / quick iteration; pricing iterates post-launch based on real
  data.
- **No per-day safety net for premium.** A compromised premium account
  can spend at the rate of 5 grades/min × N minutes. At ~$0.10/grade
  on `gpt-5.4`, sustained max-rate burn is ~$30/hour per account.
  Acceptable for the launch window; revisit if a premium account
  abuse incident actually occurs.
- **Race overshoot now applies to three caps.** Each cap can overshoot
  by +1 per concurrency burst (same as ADR 0010 trade-off; advisory
  locks not deployed). In the worst case, a user with 4 simultaneous
  in-flight requests at task-count=19 lands at 23 — bounded and rare.
- **Per-task gates run after the multipart parse** (STAGE 3 reads up
  to 15MB). A logged-in abuser still pays for that body parse before
  hitting per-task wall. Bounded; the 5/min gate in STAGE 1 prevents
  rapid-fire abuse from getting more than 5 of those parses through
  per minute.
- **Anon path UX message reworded.** No more "Zaloguj się, żeby
  dostać 20 więcej" because the 20 doesn't exist anymore. Now just
  "Zaloguj się, żeby kontynuować." Slightly weaker copy but factually
  correct.

## How to revisit

This ADR should be superseded (not amended) when one of the following
becomes true:

- **Bill shock from preference-driven funnel.** Free-user AI burn
  exceeds the budget headroom. Then either (a) introduce a soft
  monthly cap, or (b) bring back a lifetime cap with a higher number
  (e.g. 100 or 200) than the original 20.
- **Per-task abuse pattern observed.** Logs show users spamming a
  single task at 20 grades to grind through a thumbs-up signal, OR
  spamming many tasks at 1-2 grades each to game the daily total.
  Either pattern would warrant either a global per-day cap reinstating
  or stricter per-task caps.
- **Premium-account abuse incident.** A compromised premium account
  burns >$100 in a day. Per-day cap reinstates as a safety net.
- **Conversion data shows preference-driven funnel underperforms
  wall-driven funnel.** Premium conversion drops materially below
  pre-this-ADR baseline. Then pricing/limits iterate per founder's
  stated post-launch plan.
- **Pricing model changes.** Founder is explicitly anticipating
  pricing iteration ("pricing etc according to business feedback");
  any pricing change that reintroduces volume-based tiers (e.g.
  "200 grades for X PLN") should land as a superseding ADR with the
  new tier shape.

Until one of those is true: **if an agent or engineer proposes
changing a quota number, model assignment, or enforcement
mechanism — point them to this ADR and require explicit `[HUMAN]`
override.**

## Implementation pointers

- Quota constants and tier-aware provider config:
  [`matura-app/src/lib/grading.ts`](../../matura-app/src/lib/grading.ts).
- Per-user and per-task count helpers:
  [`matura-app/src/db/queries.ts`](../../matura-app/src/db/queries.ts)
  (`countUserGradesLastMinute`, `countPerTaskAiAttempts`,
  `countPerTaskMaxScoreAttempts`).
- IP hashing helper (anon path, unchanged):
  [`matura-app/src/lib/grading-quota.ts`](../../matura-app/src/lib/grading-quota.ts).
- DB schema (`anon_grade_counters` table, unchanged):
  [`matura-app/src/db/schema.ts`](../../matura-app/src/db/schema.ts).
- Route dispatch (STAGE 1 logged-in branch + new STAGE 5b):
  [`matura-app/src/app/api/grade/route.ts`](../../matura-app/src/app/api/grade/route.ts).
- Frontend error routing (per-quotaReason branches):
  [`matura-app/src/components/feed/feed-card-grader.tsx`](../../matura-app/src/components/feed/feed-card-grader.tsx).
- Frontend BG fetch helper (`quotaReason` mapping from API
  `error.type`):
  [`matura-app/src/lib/feed/use-background-grading.ts`](../../matura-app/src/lib/feed/use-background-grading.ts).
- Upgrade-trigger components (model-quality + speed CTAs, unchanged):
  [`matura-app/src/components/solve/quality-upgrade-card.tsx`](../../matura-app/src/components/solve/quality-upgrade-card.tsx),
  [`matura-app/src/components/solve/speed-upgrade-card.tsx`](../../matura-app/src/components/solve/speed-upgrade-card.tsx)
  (legacy `/solve` flow — orphaned by feed-as-default, kept for
  reference; no live traffic).
- Canonical spec memory:
  `~/.claude/projects/-Users-mcjmk-matura-algoacademy-pl/memory/project_quota_policy_2026_04_29.md`.
- Related ADRs: [ADR 0010](0010-three-tier-grading-quota.md)
  (superseded — kept on disk for history),
  [ADR 0006](0006-sso-via-algoacademy-better-auth.md) (auth model;
  anon-zero-DB-footprint clause was already partially superseded by
  0010, no further change here),
  [ADR 0008](0008-observability-postgres-only.md) (events table is
  the audit trail for all four quota-rejection event types),
  [ADR 0009](0009-openai-direct-only.md) (locks the OpenAI-direct
  path that this ADR's tier-to-model mapping depends on).
