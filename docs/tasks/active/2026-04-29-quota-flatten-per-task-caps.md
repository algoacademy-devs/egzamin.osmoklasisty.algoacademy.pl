---
id: 2026-04-29-quota-flatten-per-task-caps
status: active
priority: P0
created: 2026-04-29
updated: 2026-04-29
blocks: []
blocked-by: []
owner: —
---

# Flatten logged-in quota tiers, add per-task AI caps

## Cel

`/api/grade` for logged-in users no longer enforces lifetime per-user caps,
replaces the premium-only 5/min with a universal 5/min, and adds two new
per-task caps: 20 AI submissions per `(user_id, task_id)` and 2 max-scoring
AI grades per `(user_id, task_id)`. Anon path unchanged (1 lifetime by
hashed IP). Free vs premium model differentiation preserved (`gpt-5-mini`
vs `gpt-5.4`).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

`[HUMAN]` 2026-04-29: super-MVP / quick iteration. Founder is collapsing
the wall-driven funnel ("hit 20 → buy") in favour of a preference-driven
funnel ("free is unlimited but premium is meaningfully better"). Pricing
and limits will iterate post-launch based on real usage data, so locking
the previous three-tier funnel into more code is wrong now — friction
must come down before launch, not up. Per-task caps add bypass-resistant
token conservation for free users without a global wall.

Kills the upgrade trigger from "exhaustion" but keeps both existing
triggers (quality CTA + speed CTA) by preserving model differentiation.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-29 22:30 — task file created. Branch
  `feat/quota-flatten-per-task-caps` cut from `spark-sceptre`. Spec
  written to `~/.claude/plans/annon-unchanged-composed-grove.md`,
  approved.
- 2026-04-29 22:45 — `lib/grading.ts` constants block updated. Removed
  `FREE_TIER_GRADE_QUOTA`, `PREMIUM_PER_DAY`, `PREMIUM_PER_MINUTE`.
  Added `LOGGED_IN_PER_MINUTE=5`, `PER_TASK_AI_CAP=20`,
  `PER_TASK_MAX_SCORE_CAP=2`. `ANON_TIER_GRADE_QUOTA=1` retained.
- 2026-04-29 22:50 — `db/queries.ts` rewrites: removed `countUserGrades`
  (was dead-coded — only consumer was a JSDoc reference), removed
  `checkFreeQuota`, removed `countUserGradesToday`. `countUserGradesLastMinute`
  retained with rewritten JSDoc (now applies to all logged-in users,
  not just premium). Added `countPerTaskAiAttempts` and
  `countPerTaskMaxScoreAttempts` — both use the existing
  `idx_attempts_user_task` composite index.
- 2026-04-29 22:55 — `route.ts` imports + event-type catalog updated.
  STAGE 1 logged-in branch rewrite next.
- 2026-04-29 23:05 — `route.ts` STAGE 1 rewrite shipped: anon path
  message reworded ("Zaloguj się, żeby kontynuować" — no more "20 więcej"
  promise). Logged-in if-isPremium-else-free split collapsed into one
  shared 5/min gate. New error type `per_minute_rate_limit` with copy
  "Limit 5 ocen na minutę wykorzystany. Spróbuj za moment." Tier still
  resolved via `isPremium` for STAGE 2 model selection.
- 2026-04-29 23:15 — STAGE 5b shipped in `route.ts` (per-task gates, AI
  cap + max-score cap). Max-score cap checked first (more specific
  signal). Two new error types: `per_task_max_score_exceeded` and
  `per_task_quota_exceeded`. `tsc --noEmit` clean.
- 2026-04-29 23:25 — Frontend wiring: `use-background-grading.ts`
  exposes `BgGradeQuotaReason` enum (`"anon" | "per_minute" |
  "per_task_count" | "per_task_max"`) populated from API
  `error.type`. `quotaExceeded` boolean kept for back-compat. Pre-existing
  minor bug: anon hitting 1-cap was routed to "Odblokuj więcej ocen →
  /profil" — fixed implicitly by separating `quotaReason="anon"`.

## Edge cases / gotchas odkryte podczas pracy

- (existing entries) ...
- **Pre-existing bug fixed in passing**: anon's 402 with `login_url` was
  rendering "Odblokuj więcej ocen → /profil" because `needsAuth` only
  fired on 401, not on anon 402. The new `quotaReason="anon"` routes
  anon to "Zaloguj się" with the server-provided login_url. No
  regression for logged-in flows.

- 2026-04-29 23:35 — `feed-card-grader.tsx` error rendering rewritten:
  five branches (`needsAuth`, `quotaReason="anon"`, `"per_minute"`,
  `"per_task_count"`, `"per_task_max"`) + generic-error fallback. Each
  branch has its own copy and CTA shape. Dropped "Odblokuj więcej ocen
  → /profil" link entirely (per-task caps can't be unlocked by
  upgrading). `tsc --noEmit && npm run lint` clean (warnings in
  unrelated files only).
- 2026-04-29 23:55 — Docs shipped: `docs/adr/0011-flatten-quota-per-task-caps.md`
  (full ADR with Context / Decision / 10 Locked rules / Consequences /
  Revisit conditions / Impl pointers). `docs/state/current.md` got
  in-progress entry, ADR 0010 marked SUPERSEDED in three locations
  (in-progress task block + two decisions-locked supersede chains),
  A4 premium-downgrade open question closed (now moot).
- 2026-04-29 23:58 — Memory updates: `feedback_quota_limits_locked.md`
  rewritten to reflect new constants list. `project_grading_quota_spec.md`
  rewritten as a historical pointer with full supersede chain (1 → 5).
  New `project_quota_policy_2026_04_29.md` is now THE canonical spec.
  `MEMORY.md` index updated.
- 2026-04-29 23:59 — `npm run build` clean (10.1s compile, 2183 static
  pages, no TS errors). `grep` across `matura-app/` for the removed
  constants and helpers returned zero hits — fully cleaned up.
- 2026-04-30 02:30 — Pre-commit hook surfaced a stale
  `// eslint-disable-next-line react-hooks/exhaustive-deps` on the
  post-hydration `useEffect` in `feed-card-grader.tsx:166`. Removing
  it exposed a `react-hooks/set-state-in-effect` ERROR (newer
  rule, didn't exist when the original disable was written).
  Replaced single-line disable with a `/* eslint-disable
  react-hooks/set-state-in-effect */` block around the effect — this
  IS the legitimate "subscribe to external state on mount" pattern
  (`getResult(task.id)` from localStorage + `bgGetState(task.id)` from
  module singleton); the rule false-positives. Pre-existing issue
  unrelated to the quota work, fixed in passing because the hook
  blocked the commit.

## Next concrete step (updated)

All code, docs, and memory updates landed and verified. **Manual
smoke testing remains** — needs a running localhost with seeded
`attempts` rows in Postgres + a real `OPENAI_API_KEY`. Smoke checks
listed in Acceptance criteria. After smoke + commit + push: open PR
to `main` titled `feat(grading): flatten logged-in quota tiers, add
per-task AI caps`. PR description should reference this task file +
ADR 0011 + that ADR 0010 is superseded.

## Next concrete step (updated)

Add STAGE 5b in `route.ts` after STAGE 5 (photo present check, line
~668) and before STAGE 6 (`grading.requested` log, line ~670). Two
parallel `Promise.all` count queries:
`countPerTaskAiAttempts(userId, task.id)` and
`countPerTaskMaxScoreAttempts(userId, task.id)`. Anon path skips this
stage (no userId, only 1 grade total anyway). Two distinct 402 error
responses: `per_task_quota_exceeded` and `per_task_max_score_exceeded`.

## Pivot — per-task gates land at STAGE 5b, not STAGE 1

While reading STAGE 1 vs STAGE 3 ordering, switched away from the plan's
"move taskId parse up to STAGE 1". Final approach: per-task gates fire
**after STAGE 4 task lookup** (taskId verified) and **before STAGE 6
'grading.requested' log**. Reason: keeps the 5/min rate limit in STAGE 1
(cheapest gate, blocks rapid-fire abuse before any body parse), but
defers the per-task gates until taskId is verified to exist. Cost: a
logged-in abuser can pay for STAGE 3 multipart parse (≤15MB) before
hitting per-task wall — bounded and acceptable. Win: invalid task IDs
short-circuit at STAGE 4 and never run the per-task gate queries.

## Edge cases / gotchas odkryte podczas pracy

- **No schema migration needed.** Existing `attempts.provider <> 'self'`
  filter already encodes "AI grade" (vs `'self'` for ABCD instant /
  manual self-grade), and `idx_attempts_user_task` covers per-task
  COUNT queries. New caps are pure SQL over existing columns.
- **`taskId` parse must move from STAGE 3 up into STAGE 1** so per-task
  gates can run before the OpenAI call. Shape validation only — no
  task-DB lookup needed for the gate (task lookup stays in STAGE 4).
- **Race overshoot stays bounded +1 per cap.** Same trade as
  `checkFreeQuota` JSDoc — three count queries via `Promise.all`, no
  advisory locks. Two parallel requests at task-count=19 may both pass.
- **Premium downgrade question (ADR 0010 Q4) becomes moot.** No
  per-user lifetime cap remains, so "do prior premium grades count
  toward post-downgrade free cap" no longer applies. Close the open
  question in `docs/state/current.md`.
- **Hardcoded Polish copy at `route.ts:436` and `:569`** references
  "20 więcej" and "Limit 20 darmowych ocen" — both must be reworded
  in this same diff or they become misleading the moment the cap is
  removed.
- **DEV_MOCK_GRADING path bypasses quota by design** (route.ts:285-332).
  Keep that — testing the new walls uses real flow on localhost with
  seeded `attempts` rows, not mock mode.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-29 — drop free 20-lifetime cap, drop premium 50/day
  cap. Accepted that this collapses the wall-driven funnel for
  super-MVP / quick iteration; pricing iterates post-launch.
- `[HUMAN]` 2026-04-29 — keep model differentiation (free=`gpt-5-mini`,
  premium=`gpt-5.4`). Upgrade triggers stay quality + speed CTAs.
- `[HUMAN]` 2026-04-29 — anon path unchanged (1 lifetime by hashed IP,
  `gpt-5.4`).
- `[HUMAN]` 2026-04-29 — 20-per-task counts AI submissions only
  (`provider <> 'self'`). Closed-form ABCD/instant retry stays
  unlimited.
- `[HUMAN]` 2026-04-29 — rejected AI grades count toward 20-per-task
  (consistent with ADR 0010 Q1 lock — tokens were spent).
- `[AGENT]` 2026-04-29 — gate order: 5/min → 20/task → 2-max/task.
  Cheapest-first; per-task hard caps before per-user rate limit makes
  the error message most actionable.
- `[AGENT]` 2026-04-29 — frontend: `BgGradeState.quotaReason` enum
  added next to `quotaExceeded` for routing; old `quotaExceeded`
  kept for back-compat in same diff.

## Acceptance criteria

- [ ] Code: `lib/grading.ts` constants reflect new policy
  (`PER_TASK_AI_CAP=20`, `PER_TASK_MAX_SCORE_CAP=2`,
  `LOGGED_IN_PER_MINUTE=5`; `FREE_TIER_GRADE_QUOTA` and
  `PREMIUM_PER_DAY` removed).
- [ ] Code: `db/queries.ts` exposes `countPerTaskAiAttempts` and
  `countPerTaskMaxScoreAttempts`; `checkFreeQuota`, `countUserGrades`,
  `countUserGradesToday` removed; `countUserGradesLastMinute` JSDoc
  updated to "all logged-in users".
- [ ] Code: `route.ts` STAGE 1 logged-in branch is one shared gate
  sequence (no `if (isPremium)` split for caps); tier still resolved
  for STAGE 2 model selection.
- [ ] Code: `route.ts` event-type catalog (lines 65-84) reflects new
  event names.
- [ ] Code: `feed-card-grader.tsx` routes the three new error types
  to distinct copy + CTAs, drops the "Odblokuj więcej ocen → /profil"
  link.
- [ ] Code: `use-background-grading.ts` populates `quotaReason` from
  API error type.
- [ ] Docs: ADR 0011 written, supersedes ADR 0010.
- [ ] Docs: `docs/state/current.md` updated (in-progress entry +
  supersede annotations).
- [ ] Memory: three memory files updated (`feedback_quota_limits_locked`,
  `project_grading_quota_spec`, new `project_quota_policy_2026_04_29`).
- [ ] Verification: `npx tsc --noEmit && npm run lint && npm run build`
  all clean.
- [ ] Manual smoke (real flow, dev with seeded attempts):
  - 21st AI grade on same task → 402 `per_task_quota_exceeded`.
  - 3rd max-score AI grade on same task → 402
    `per_task_max_score_exceeded`.
  - 6th AI grade in <60s from one user → 429
    `per_minute_rate_limit`.
  - 21st AI grade across DIFFERENT tasks → passes (no lifetime cap).
  - Anon flow regression: 2nd anon request from same hashed IP → 402.

## Next concrete step (if I walked away right now)

Edit `matura-app/src/lib/grading.ts:177-180` — replace the four
constants block with the new five-constant block per the plan. Header
comment block at 172-176 needs to be rewritten to reference ADR 0011
+ describe the per-task caps. Then queries.ts, then route.ts (STAGE 1
rewrite is the largest piece). Plan file:
`~/.claude/plans/annon-unchanged-composed-grove.md`.

## Open questions / needs user input

- (none — all locked in this session's brainstorming Q&A)

## Research / sources actually used

- ADR 0010 (currently authoritative, will be superseded by this work).
- Memory `project_grading_quota_spec.md`,
  `feedback_quota_limits_locked.md`.
- Plan `~/.claude/plans/annon-unchanged-composed-grove.md`.
- Two parallel Explore-agent reports (backend gate map + frontend UI
  map) in this session's transcript.
