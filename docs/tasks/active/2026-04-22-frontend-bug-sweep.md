---
id: 2026-04-22-frontend-bug-sweep
status: active
priority: P0
created: 2026-04-22
updated: 2026-04-22
blocks: [launch]
blocked-by: []
owner: —
---

# Frontend bug sweep — manual testing uncovered UX regressions

## Cel
Clear user-observable bugs from the manual pre-launch pass. Start with
the two bugs reported 2026-04-22 in the task browser, then open a
separate UX-audit task file for the broader "Don't Make Me Think" pass.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
User (2026-04-22): "samo przeklikanie immediately ujawnia mnóstwo
bugów", "core flow siada i psycha siada". Trust-killer: a landing page
that gets students to click into `/zadania` only to hit broken filters
loses them immediately. Fixing the visible filter breakage is the
lowest-hanging and most visible pre-launch win.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — fixes for both reported bugs landed in this same commit.
  `clampRating` in task-browser.tsx no longer step-rounds (just clamps
  to [800, 2200]). PP/PR segmented control active state switched to
  `bg-ink text-surface` matching Dział chip pattern. `npx tsc --noEmit`
  + eslint both clean. Manual verification still pending — user should
  pre-click once to confirm both symptoms are gone. Next up: new task
  file for the UX audit ("Don't Make Me Think" pass) captured under
  "Discovered problems" below.
- 2026-04-22 — task file created. Two concrete bugs reported + diagnosed
  from code inspection:
  1. **Trudność select nie checkuje się** — root cause:
     `task-browser.tsx::clampRating` step-rounds any rating value to
     multiples of 50. Preset boundaries are `1079 / 1429 / 1709 / 1989`
     (all non-multiples). URL round-trip shifts them to `1100 / 1450 /
     1700 / 2000`. `activeRatingPresetKey` then can't find a matching
     preset → falls back to `"0"` (Wszystkie). Filter actually applies
     with slightly shifted values, but the select UI lies about the
     selection. Fix: drop step-rounding from `clampRating`.
  2. **PP/PR segmented control — active state invisible.** `filter-bar.tsx`
     segmented control uses `bg-surface` vs `bg-ground` for active/inactive;
     in Pass D these are near-identical cream tones, making selection
     imperceptible. Dział chips below use `bg-ink text-surface` for active
     (full inversion) — clear. Fix: copy that pattern to PP/PR buttons.

## Edge cases / gotchas odkryte podczas pracy
- `RATING_STEP = 50` is shared constant. If removed entirely, any slider
  UI that uses it is affected. Grep first to confirm no other consumer
  depends on step-rounded values before gutting `clampRating`.
- Pass D visual system (matura-app/CLAUDE.md) says "Accent only on
  primary CTA + progress bar fills — never decorative". Using `bg-ink`
  for active tabs is compliant (not accent).
- User flagged (2026-04-22) that the broader UX has "mnóstwo przycisków,
  jest w huj nieintuicyjna, brakujące podstrony do których można
  kliknąć". That is OUT OF SCOPE for this bug-sweep task; captured in
  "Discovered problems" below so the next session can spin up
  `2026-04-22-ux-audit.md` properly.

## Decyzje podjęte w trakcie (inline)
- `[AGENT]` Active-state fix uses `bg-ink text-surface` (matching Dział
  chip pattern) rather than adding a border or boosting shadow. Reason:
  consistency with the pattern right below the segmented control — user
  eye already learned that shape for "selected".
- `[AGENT]` Drop `clampRating` step-rounding entirely rather than
  aligning preset boundaries to multiples of 50. Reason: preset
  boundaries (1079/1429/etc.) are business-meaningful bucket edges; we
  don't want them drifting for infrastructure reasons. If any slider
  later needs step-snapping, do it at the slider level, not at URL
  normalisation.

## Acceptance criteria
- [ ] `matura-app/src/components/task-browser/task-browser.tsx`
      `clampRating` no longer step-rounds; only clamps to [800, 2200].
- [ ] `matura-app/src/components/task-browser/filter-bar.tsx` PP/PR
      segmented buttons use `bg-ink text-surface` for active state.
- [ ] Selecting any Trudność preset updates the dropdown's visible
      selection to that preset (not "Wszystkie"). Manual test.
- [ ] PP/PR segmented control's active tab is clearly distinguishable
      from inactive at 375 px width. Manual test.
- [ ] `npx tsc --noEmit && npm run lint` passes.

## Next concrete step (if I walked away right now)
- Fixes are minimal 2-file edits. If interrupted mid-edit, continue
  with `filter-bar.tsx:166-170` (active class) and
  `task-browser.tsx:77-80` (clampRating body).
- After commit: open `docs/tasks/active/2026-04-22-ux-audit.md` per the
  `Discovered problems` list and start a surface-by-surface audit.

## Open questions / needs user input
- None for this task — bugs are concrete and fixes obvious. User has
  veto if active-state inversion feels too loud; happy to fall back to
  a bordered variant.

## Discovered problems (out-of-scope for this task — parent for new tasks)

Captured from user 2026-04-22 so next session doesn't lose them:

- **UX overhaul needed ("Don't Make Me Think" principles).** "Mnóstwo
  przycisków, jest w huj nieintuicyjna", "brakujące podstrony do
  których można kliknąć, nie jest to wygodne i wymaga licznych
  poprawek". Needs a structured audit: every page, every CTA, every
  dead link. One primary action per screen (Krug rule). → new task
  `docs/tasks/active/2026-04-22-ux-audit.md` when that work starts.

- **Matura distribution visualisation on `/progress`.** User said:
  "statystyki i trendy są w miarę spoko, ale powinny pokazywać rozkład
  tak na maturze — ogólnie średnio taki rozkład per matura, żeby po
  przeanalizowaniu serio wiedzieć jakie zadania i ile trzeba wbijać."
  I.e. calibrate the student's practice against the actual exam
  distribution (what topics / difficulty show up on a typical matura).
  Needs a data source (historical matura per-topic frequencies from
  scraper output) + a viz (likely a small-multiple: bars of "the
  matura" next to bars of "your practice"). → new task when prioritised.

## Research / sources actually used
- `matura-app/src/components/task-browser/task-browser.tsx` lines 38–90,
  420–470, 600–640 (rating preset + URL plumbing)
- `matura-app/src/components/task-browser/filter-bar.tsx` lines 146–177,
  250–274 (segmented control + Dział chip pattern)
- `matura-app/CLAUDE.md` § Visual system (Pass D rules)
