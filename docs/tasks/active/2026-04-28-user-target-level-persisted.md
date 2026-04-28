---
id: 2026-04-28-user-target-level-persisted
status: active
priority: P1
created: 2026-04-28
updated: 2026-04-28 18:00
blocks: []
blocked-by: []
owner: Maciek
---

# Per-user matura level (PP / PR) persisted in `users.target_level`

## Cel
Logged-in user picks "matura podstawowa" or "matura rozszerzona" once in their
profile; choice survives device/browser switches by living in Postgres
`users.target_level` instead of localStorage. API endpoint reads/writes it.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
[HUMAN] 2026-04-28: target level drives the default task filter and Elo
recommender. Today it's localStorage-only — wipe browser → user re-picks every
time, and same student on phone + laptop sees inconsistent task pools. With
auth + DB shipped (ADR 0006 / Wave 2), there's no reason not to persist a
first-class user attribute alongside email/name/role. Required before launch
because mobile students are the primary cohort and they switch devices.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-28 17:50 — added `users.target_level` column to schema.ts
  (nullable, CHECK in `('PP','PR')`); wrote manual migration
  `migrations/manual/2026-04-28-users-target-level.sql` to paste into Drizzle
  Gateway.
- 2026-04-28 17:55 — pivot from earlier draft that included `'all'` value:
  [HUMAN] said "nie ma obie / podstawowa lub rozszerzona", so DB only stores
  PP or PR. NULL = "user has not picked yet"; client-side `TargetLevel = "PP"
  | "PR" | "all"` keeps "all" as a UI-only signal meaning "no preference
  saved yet".
- 2026-04-28 18:00 — added `getUserTargetLevel` / `setUserTargetLevel` to
  `src/db/queries.ts`. Critical: `upsertUser`'s `set:` clause does NOT touch
  `targetLevel` — it's user-owned, not SSO-sourced; including it would reset
  the choice on every authed request.
- 2026-04-28 18:30 — pivot: per user insight, moved target_level OUT of
  `users` (SSO cache) into new `user_settings` table (1:1, PK=user_id, FK
  ON DELETE CASCADE). Schema updated, migration SQL rewritten. `queries.ts`
  updated: `setUserTargetLevel` is now an UPSERT (INSERT ... ON CONFLICT DO
  UPDATE) not a blind UPDATE — handles first-time saves.
- 2026-04-28 18:35 — tsc + lint: 0 errors, 0 new warnings. All 4 new files
  compile cleanly. Implementation complete.
- 2026-04-28 19:10 — SQL pasted to DB by founder. Last sanity check before
  merge: parallelized layout DB calls (Promise.all premium+targetLevel),
  fixed misleading JSDoc in hydrator (referenced removed users.target_level
  column).
- 2026-04-28 19:20 — [HUMAN] "default matura rozszerzona": changed default
  level for unset users from "all"/"PP" to "PR" in 3 places: 
  `src/lib/target-level.ts` (canonical), profil/matura-goal-toggle.tsx
  (picker UI), task-browser/recommended-task-card.tsx (inline copy). Added
  exported `DEFAULT_TARGET_LEVEL` constant. In progress: hydrator must also
  write "PR" to LS for empty-LS case + mount unconditionally so anon visitors
  also see PR-default; task-browser inline `localStorage.getItem` needs to
  use helper or have own fallback so first /zadania visit auto-sets URL
  ?level=PR.

## Edge cases / gotchas odkryte podczas pracy
- **`upsertUser` runs on every authed request via middleware.** If
  `targetLevel` were in its `onConflictDoUpdate` set clause, every page load
  would silently reset the user's level to whatever was passed in (likely
  null, since SSO doesn't carry it). Must stay out of the `set:` payload —
  comment in `queries.ts` warns future readers.
- **Client `TargetLevel` retains `"all"`** even though DB doesn't.
  `"all"` means "user has not saved a choice" (anon users, or authed user
  pre-pick). When loading: authed + DB row has PP/PR → use it; otherwise
  fall back to localStorage / "all". When saving: `"all"` → DELETE/clear,
  PP/PR → POST to endpoint.
- **No "both" option** by [HUMAN] 2026-04-28: a real student studies for
  ONE matura level. If product later changes mind, supersede with a CHECK
  update + migration; don't add `"both"` to satisfy a hypothetical user.

## Decyzje podjęte w trakcie (inline)
- `[HUMAN]` only `'PP'` and `'PR'` valid in DB; no `'all'` / `'both'`. NULL
  = not picked yet.
- `[HUMAN]` source-of-truth: profile screen with explicit picker, calls a
  dedicated endpoint. Not auto-inferred from attempts.
- `[AGENT]` endpoint shape: `GET /api/profile/target-level` →
  `{ targetLevel: "PP"|"PR"|null }`; `POST /api/profile/target-level`
  body `{ targetLevel: "PP"|"PR" }`. Returns 401 unauthed, 400 invalid,
  200 on success. Confirm naming with user before merging.
- `[AGENT]` storage: column in `users` table. Alternative considered: a
  separate `user_preferences` table — rejected, only one preference today
  and `users` already serves as identity store; over-abstraction. If 3+
  prefs land later, lift then.

## Open questions / needs user input
- Should there be a default for unpicked authed users, or always show the
  profile prompt on first authed visit?
- Where does the picker UI live — dedicated `/profil` page or modal on
  first login? (deferred — backend lands first)

- 2026-04-28 19:35 — finished default-PR propagation:
  (a) `target-level-sync.tsx`: now mounts unconditionally; takes new
      `userIsAuthed` prop; on mount writes DEFAULT_TARGET_LEVEL ("PR") to
      LS when empty (3-tier priority: DB value > existing LS > default);
      POST listener attaches only when authed.
  (b) `layout.tsx`: TargetLevelSync moved out of `{user && ...}` gate, now
      always mounted, passes `userIsAuthed={!!user}`.
  (c) `task-browser.tsx`: inline `localStorage.getItem` replaced with
      canonical `loadTargetLevel()` import — first /zadania visit auto
      sets `?level=PR` even when LS empty.

## Next concrete step
Smoke-test in browser before commit:
1. Anon /zadania first visit (clear LS) → URL auto-redirects to ?level=PR
2. Authed user with no DB row → same behaviour
3. Pick "PP" in profile → /zadania filter switches to PP, network shows
   POST /api/profile/target-level 200
4. Logout, login on incognito → DB value seeds LS, all surfaces show PP
