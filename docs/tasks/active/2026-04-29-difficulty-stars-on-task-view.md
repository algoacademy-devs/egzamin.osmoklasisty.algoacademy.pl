---
id: 2026-04-29-difficulty-stars-on-task-view
status: active
priority: P2
created: 2026-04-29
updated: 2026-04-29 12:00
blocks: []
blocked-by: []
owner: agent
---

# Stars difficulty scale shown on task detail + solve task-details modal

## Cel
Reuse the 5-star difficulty scale from `/zadania` browser cards on every
task-display surface — task detail page (`/task/[id]`) and the
`TaskDetailsModal` opened from the solve flow — so the trudność signal
is visually consistent and immediately recognisable across the app.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
`[HUMAN]` 2026-04-29 (devs@algoacademy.pl) — user feedback: the star
scale on browser cards is "pożyteczne i ładnie zrobione", asked to use
it also on the task display. Pre-launch UI consistency win, low-risk,
small surface area; lands in May-2026 window.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-29 12:00 — created worktree
  `03-matura.algoacademy.pl-stars` off `origin/main`
  (branch `feat/difficulty-stars-on-task-view`); main worktree carries
  unrelated `feat/unlimited-grading-logged-users` dirty state — kept
  isolated.
- 2026-04-29 12:05 — extracted reusable
  `src/components/ui/difficulty-stars.tsx` (props: `task`, `size`,
  `gap`); reads `difficultyClass`/`difficultyColor`/`difficultyLabel`
  from `task-presentation.ts`. Replaced inline 5-star block in
  `task-browser.tsx` with `<DifficultyStars task={task} />` (1:1 visual
  parity, same color tokens, same aria-label).
- 2026-04-29 12:10 — `/task/[id]/page.tsx`: dropped `difficultyTo100`
  import + `difficultyScore` const; MetaCard "Trudność" + sidebar
  "Statystyki CKE" Trudność row to be swapped to stars next.
- 2026-04-29 12:15 — `/task/[id]` MetaCard "Trudność" now renders
  `<DifficultyStars size={22} gap={1} />` above difficulty label;
  number/100 dropped. Sidebar + solve modal still pending.
- 2026-04-29 12:18 — `/task/[id]` sidebar "Statystyki CKE" Trudność
  row swapped to `<DifficultyStars size={14} />`; number dropped.
  `solve/task-details-modal.tsx` Trudność swapped to stars + label
  ("średnie", "trudne") inline; `difficultyTo100` import dropped,
  `difficultyLabel` added. Build verification next.
- 2026-04-29 12:25 — tsc surfaced gotcha: `Task` type does NOT have
  `difficulty_class` (only `TaskListItem` does); `getTaskById()` widens
  the return to `Task & { difficulty_class: DifficultyClass }` at load.
  Widened the prop types in `TaskDetailsModal` and
  `AttemptAnalysisClient` to match — both callers already feed
  `getTaskById()`'s output, so it's a no-op at the call site.

## Edge cases / gotchas odkryte podczas pracy
- `DifficultyInput` is `{ difficulty_class: DifficultyClass }` only —
  the helpers in `task-presentation.ts` rely on `difficulty_class`
  (computed at load via percentile bands), NOT the raw
  `difficulty_rating`. Stars component must take `DifficultyInput`,
  not `Task`, so callers in any future spot can pass either Task or a
  smaller projection.
- Browser uses `border-strong` token for empty stars via inline style
  (`var(--color-border-strong, #ccc)`) — kept identical in the shared
  component to match existing visuals exactly.
- `Task` type in `src/lib/types.ts` does NOT carry `difficulty_class`.
  Only `TaskListItem` does. `getTaskById()` returns the widened
  intersection `Task & { difficulty_class: DifficultyClass }` —
  components consuming a single full task must declare that intersection
  in their prop types, otherwise `<DifficultyStars task={task} />`
  fails type-check.

## Decyzje podjęte w trakcie (inline)
- `[AGENT]` Replaced the `/100` numeric display on `/task/[id]` MetaCard
  + sidebar with stars (instead of keeping both). Reason: the difficulty
  *band* is what users care about; the number was already echoed by the
  difficulty name ("średnie", "trudne") underneath. Two encodings of
  the same signal felt redundant.

## Acceptance criteria
- [x] `<DifficultyStars>` reusable component in `src/components/ui/`
- [x] task browser uses the shared component (no behaviour change)
- [x] `/task/[id]` MetaCard "Trudność" shows stars + label
- [x] `/task/[id]` sidebar "Statystyki CKE" Trudność row shows stars
- [x] solve `TaskDetailsModal` Trudność shows stars
- [x] tsc / lint / build clean (tsc clean; lint errors are pre-existing
  on `main` in `scripts/sync-data.js` — not introduced; build green,
  all routes generated)
- [ ] PR opened against `origin/main`

## Next concrete step (if I walked away right now)
All edits done, tsc/build clean. Commit on branch
`feat/difficulty-stars-on-task-view` and open PR to `origin/main`.
Worktree at
`/Users/radoslaw.mysliwiec/Desktop/matura.algoacademy.pl-hyperwork/03-matura.algoacademy.pl-stars`.

## Open questions / needs user input
- (none — UI surface, low risk)

## Research / sources actually used
- (none — visual reuse from existing browser implementation)
