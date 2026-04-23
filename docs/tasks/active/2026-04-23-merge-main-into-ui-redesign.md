# Merge main into feat/ui-redesign-handoff

**Status:** in-progress (resolving, about to commit)
**Owner:** agent session 2026-04-23 / 2026-04-24 pickup
**Related:** PR for `feat/ui-redesign-handoff` — needs to merge quickly
so the UI redesign ships before the May 2026 market window.

## Cel

Reconcile 30+ UI commits on `feat/ui-redesign-handoff` with 20+ main
commits that landed after the branch diverged (scraper per-year
extractors, commentary-first extractor, grading rejection reasons,
EXIF preprocessing, rejection hardening, resync.sh tooling).

## Dlaczego to się robi TERAZ

Radek reviewed the branch and said *"imo znacznie lepiej"* — merge
approval granted. Founder's ask: *"zrob pull, merge i po prostu
shipnij ten UI błagam"*. Can't sit on this — users need the prototype
in front of them before panic-study season (late April).

## Stan pracy

- **2026-04-24 04:00** — `git merge origin/main --no-ff` initiated.
  Auto-merged most files, 2 conflicts:
  - `docs/changelog-daily.md` — both sides added different 2026-04-22
    entries (ours kept the old brand-playbook entry; main replaced
    it with product-backlog + rejection_reasons summary).
  - `matura-app/src/components/solve/solve-task-shell.tsx` — 3
    conflict regions across imports, ABCD handler, and the
    instant-grade render block.
- **2026-04-24 04:10** — changelog resolved. Took main's 2026-04-22
  (newer, more accurate) + kept our 2026-04-23 UX audit entry.
- **2026-04-24 04:20** — solve-task-shell.tsx conflict 1 resolved:
  both `GradeFeedback` (ours) and `prepareUploadImage` (main's)
  imports combined.
- **2026-04-24 04:25** — conflict 2 (ABCD path state). Kept our
  `setPhase("result")` state machine; main's `setFormOpen(false)` +
  blocking rejection early-return doesn't apply to ABCD (no
  rejection_reason possible from instant-grade), so only the comment
  explaining the choice remains.
- **2026-04-24 04:30** — conflict 3 (107 lines in the ABCD render
  block). Main refactored to inline `formOpen` form rendering; our
  architecture keeps the phase state machine with a separate
  `SolveCapturing` component. Conflict block deleted entirely (our
  side was empty; main's form belongs to their state model we don't
  have). Structure verified against `git show HEAD:solve-task-shell`
  — closing tags after the conflict properly close our earlier
  `<details>` (attempt history) etc.
- **2026-04-24 04:35** — ported main's safety logic into our
  architecture:
  1. `prepareUploadImage(file)` added at the top of
     `handleFileSelected` before `validateSubmissionFile`, with
     try/catch fallback to the original file on browser-API failure.
  2. FormData now uploads `uploadFile` (prepared) not `file` (raw).
  3. `BLOCKING_REJECTIONS` gate added before `saveAttempt` on the
     LLM path — blocking rejections still render in the result view
     so the student sees the scrubbed rejection message, but they
     don't persist as attempts (would pollute per-tag stats + Elo).
  4. Attempt's `fileName` / `fileSize` now read from `uploadFile`.
- **2026-04-24 04:40** — `npx tsc --noEmit` clean; `npm run lint` clean.
  Ready to commit merge.

## Edge cases / gotchas

- **Architectural divergence on solve-task-shell.tsx**: main refactored
  into `formOpen` boolean, we're on the `phase` state machine. Took
  our state model (user: *"wszystkie zmiany nasze clearly na UI
  chcemy"*), ported main's safety logic on top. Both sides' UI/UX
  intent preserved; pure state-machine shape is ours.
- **ABCD path and blocking rejections are logically disjoint**: ABCD
  is client-side letter-match, `rejectionReason` is never set — so
  main's gate on that path is dead code for us. Kept the comment in
  place as a breadcrumb for whoever wonders why it's different from
  the LLM path.
- **`fileName` / `fileSize` on the persisted attempt** now reflect
  the PREPARED file (post-EXIF-rotation, post-resize). This is a
  behavior change from pre-merge state for our branch — `file.size`
  will typically be smaller after resize. Acceptable: we validated
  the prepared file, we're uploading the prepared file, persisting
  the prepared file's metadata is consistent.
- **Brand playbook entry in changelog dropped** because main dropped
  it too (it was presumably superseded by `product-backlog.md` which
  main now references). If we want the brand-playbook work itself
  acknowledged, that's a separate doc task.

## Next concrete step

1. Create merge commit with a message that acknowledges both
   lineages.
2. Verify `npm run build` passes (not just tsc + lint).
3. `git push` → PR auto-updates, conflicts cleared, ready to merge.
4. After merge: Radek's feedback ("info przytłacza", "baza publicznie
   na main page") → new backlog entry + task files.

## Open questions / needs user input

- **None blocking the merge.** All resolutions were safety-preserving
  (main's security logic) + UI-preserving (our Wave 2 redesign).
