# Pre-redesign feature archaeology

Produced 2026-04-22 by audit agent 3. Read-only git-based diff of `main` vs `feat/ui-redesign-handoff` (commit 742b420 + Phase 4a).

## Conclusion: GAP_AUDIT.md is authoritative

The deeper archaeology pass **confirmed** every claim in `GAP_AUDIT.md` against git history. No false-positives were found. GAP_AUDIT is the gold standard for this redesign's feature/regression tracking.

**Files audited:** 28 files modified on `feat/ui-redesign-handoff`.

## Verified findings (consolidated)

**Total confirmed user-visible losses:** 12 items.

### Must-restore (data/functionality loss) — 2 items

1. **[B-003] PP/PR level toggle on home recommendations** — localStorage key `matura:target-level` still holds user preference but no code reads it. PP-only students receive PR tasks in suggestions. 30 min fix.
2. **[B-004] Student-notes textarea** — `studentText` state variable still exists in solve-task-shell.tsx, formData still threads it to `/api/grade`, but the UI (textarea) is gone. Dead code in grading path. Either restore textarea or remove the wiring cleanly.

### Should-restore (user-experience loss) — 3 items

1. **[B-002] 4-card suggestion grid** — redesign replaced multi-task suggestion grid with single recommendation card.
2. **[B-001] ProgressSummary dashboard on `/zadania`** — per-tag stats on the home dashboard were removed; progress info only visible on `/progress` now.
3. **[B-005] Desktop table density** — pre-redesign `/zadania` had a proper desktop table view (per CLAUDE.md "mobile card view + desktop table view"). Current implementation is list-only at all viewports.

### Should-verify/fix (semantic/labeling drift) — 4 items

1. **[A-002] Dashboard WBITE/PUNKTY sublabels** — say "w tym tygodniu" on 7-day window; handoff prescribed cumulative "z 541 zadań" / "łącznie". 15 min fix.
2. **[B-025] "X prób" on /progress** — actually counts distinct tasks, not raw attempts. Copy should read "X zadań". 5 min fix.
3. **[B-016/B-017]** — Phase 4a Playful palette never re-QA'd. Orange warn + green readiness hero together create confusing semantic (15% gotowość on calm green reads "you're fine").
4. **[A-007]** — Status row renderings drift from handoff in per-task metadata display.

### Accepted-simplifications — 3 items

1. **[B-006] Elo display removal from sub-tag rows** — intentional; Elo drives adaptive next-task but isn't exposed as a number to students (reduces cognitive load).
2. **[B-007] Worst-5-tags collapse removal** — the /progress page no longer collapses the mastery list; shows all 25 sub-tags ranked worst-first.
3. **[B-009] Secondary "Lista zadań" button removal** — back-nav lives in shell + breadcrumbs now.

## Confirmed intact (no regression)

- **Invariant A (Grading API):** Gemini→OpenAI fallback, request/response shape, structured output
- **Invariant B (Elo + localStorage):** K=40, start=1500, denom=400, `matura:grading-attempts:v1` key, `ATTEMPTS_UPDATED_EVENT`, cross-tab sync
- **Invariant C (Static generation):** 541 tasks × 2 routes + home + login + 404 pages = 1091 static pages still generated
- **Invariant D (Instant-grade):** 1pt ABCD client-side comparison, multi-version split, no `/api/grade` call on this path
- **Invariant E (URL filter params):** mega_tag, sub_tag, level, year, type, sort, dir, page, q — all preserved verbatim
- **Invariant G (File validation):** 15MB + 1600px + EXIF resize + `capture="environment"`
- **Invariant H (Polish locale search):** `toLocaleLowerCase("pl-PL")` preserved
- **Invariant I (Exact-% score badges):** `bestScorePercent()` returns exact integer percentage
- **Confetti on perfect score:** preserved

## Gaps GAP_AUDIT missed

None major. Archaeology found no additional user-visible regressions beyond GAP_AUDIT's catalogue.

## False-positives in GAP_AUDIT

None. All claimed removals verified against `git diff main..HEAD`.

---

**Recommendation:** use GAP_AUDIT.md as the canonical regression list. This archaeology report validates it.
