---
id: 2026-04-26-quota-ai-only-filter
status: active
priority: P0 — defect in three-tier quota, blocks real users from AI grading
created: 2026-04-26
updated: 2026-04-26
blocks: [launch]
blocked-by: []
owner: agent + [HUMAN] confirmed approach
---

# Quota counters must filter `provider <> 'self'` (AI-only)

## Cel
`/api/grade` quota gates (anon + free + premium per-min + per-day) count ONLY
AI-graded attempts. Closed-answer ABCD instant-grade rows and the upcoming
explicit self-grade UI rows (both `provider = 'self'`, zero token cost) MUST
NOT consume the AI quota.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

**Real users are already locked out of the killer feature.** Live DB snapshot
2026-04-26:

| user_id (last 8) | self_n | ai_n | total | what they see |
|---|---|---|---|---|
| `222609ff` | 18 | 6 | 24 | "Limit 20 wykorzystany" — but they only used 6 AI |
| `1a5a2721` |  6 | 3 |  9 | counts toward 20 even though 6 are free |

A free-tier user who solves 20 ABCD/closed tasks gets `402 free_tier_quota_exceeded`
on their first AI grading attempt. AI grading = acquisition killer feature
(per CLAUDE.md). Blocking it on free users who never used AI = trust-fatal +
self-inflicted demand suppression in the May 2026 market window.

Also forward-looks the upcoming **explicit self-grade UI** (student picks
their own points) — same `provider='self'` discriminator → fix is future-proof.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-26 — User reported: closed-answer ABCD attempts counted toward AI
  quota → blocks AI grading. Confirmed via live DB query against
  `178.104.151.17:5433/matura-algoacademy`:
  ```
  provider | model      |  n
  ---------|------------|----
  self     | self       | 57
  openai   | gpt-5-mini | 23
  openai   | gpt-5.4    |  1
  ```
  Schema: both `provider` and `model` are `text NOT NULL` — no NULL handling
  needed. Only `'self'` and `'openai'` exist (no legacy `'gemini'` rows).
- 2026-04-26 — `[HUMAN]` confirmed: cheap fix is fine, just count AI grading.
- 2026-04-26 — Patched four quota counters in `matura-app/src/db/queries.ts`:
  added `AND provider <> 'self'` to:
  - `countUserGrades` (line 98) — display helper, currently no callers but
    kept for future progress UI
  - `checkFreeQuota` (line 146) — gate for FREE_TIER_GRADE_QUOTA = 20
  - `countUserGradesLastMinute` (line 174) — gate for PREMIUM_PER_MINUTE = 5
  - `countUserGradesToday` (line 191) — gate for PREMIUM_PER_DAY = 50
  JSDoc updated on all four, citing this task file.

## Edge cases / gotchas odkryte podczas pracy

- **Schema is strict.** `attempts.provider` is `NOT NULL` (verified 2026-04-26
  via `information_schema.columns`). The `provider <> 'self'` filter is safe
  without NULL guards — Postgres three-valued logic doesn't bite us here.
- **`provider='self'` is the ONLY non-AI value today.** ABCD instant-grade
  goes via `/api/attempts` POST, which defaults `provider = "self"` when the
  client doesn't supply one (`src/app/api/attempts/route.ts:163`). The
  upcoming self-grade UI should follow the same convention.
- **Display UI not yet wired.** `countUserGrades` has zero callers right now
  — no UI shows "X / 20 used". When that lands (progress sidebar etc.), it
  will already filter correctly.
- **Race window unchanged.** The +1 overshoot documented in `checkFreeQuota`
  JSDoc (two parallel free requests at count=19 both pass) is unaffected by
  this change — same SQL pattern, just narrower predicate.
- **No data migration needed.** Existing rows already have correct provider
  values; the filter just changes how we read them.
- **ADR 0010 Q1 consistency.** Q1 says "count ALL attempts including rejects
  (tokens were spent)". Self-grades cost zero tokens → Q1's intent applies
  only to AI rows. Filtering `'self'` is consistent with the policy, not a
  deviation. Not blocking on a Q1 amendment — the JSDoc references suffice.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-26 — "agree just cheap change in code to only count ai
  grading and it will be good imo" → patch the WHERE clause, do NOT add a
  new column / migration / ADR amendment. Lowest-risk path that fixes the
  user-visible bug immediately.
- `[AGENT]` 2026-04-26 — Use `provider <> 'self'` (exclusion), not
  `provider IN ('openai', ...)` (allowlist). Reason: future provider names
  (e.g. when OpenRouter migration lands or new models are added) won't break
  the quota silently. The discriminator that matters is "did this cost
  tokens?", which maps to "not self".
- `[AGENT]` 2026-04-26 — Patch `countUserGrades` even though it has no
  callers. Reason: leaving it inconsistent with the other three would create
  a footgun for whoever wires the display UI later.

## Acceptance criteria

- [x] All four quota count helpers in `src/db/queries.ts` filter
      `provider <> 'self'`.
- [x] JSDoc on each helper documents the exclusion + rationale + this task
      reference.
- [ ] `npx tsc --noEmit && npm run lint && npm run build` clean.
- [ ] Verified before/after on live DB: user `222609ff`'s effective AI count
      goes from 24 → 6 (still under cap of 20).
- [ ] Manual verification: free-tier user with only `provider='self'`
      attempts can successfully POST `/api/grade` and get a 200 (not 402).
- [ ] Eventual: when explicit self-grade UI lands, confirm it writes
      `provider='self'` so this fix continues to apply.

## Next concrete step (if I walked away right now)

Run `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`
to confirm no regressions. Then re-run the live-DB diagnostic
(`SELECT user_id, COUNT(*) FILTER (WHERE provider<>'self') AS ai_n FROM
attempts GROUP BY user_id`) to compute who gets unblocked by this fix —
list them in the rolling log. Then commit + push.

## Open questions / needs user input

- (none — fix scope agreed, implementation matches)

## Research / sources actually used

- Live DB query `178.104.151.17:5433/matura-algoacademy` (2026-04-26):
  provider distribution + per-user mix.
- `matura-app/src/app/api/attempts/route.ts:163` — default `provider="self"`
  for client-side attempt POST.
- `matura-app/src/app/api/grade/route.ts:622-642` — `insertAttempt(...)`
  call site for AI grades, sets `provider: result.provider` (= "openai").
- `docs/tasks/active/2026-04-25-three-tier-grading-quota.md` — parent task
  that introduced the three-tier quota; this fix is a defect in that
  implementation.
