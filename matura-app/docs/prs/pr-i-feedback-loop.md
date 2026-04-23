# PR-I — Grade-result feedback loop (thumbs up/down)

**Status:** DRAFT · 2026-04-23
**Effort:** M (estimated 6–8 h) · **Impact:** HIGH (pre-launch blocker)
**Pains addressed:** #25
**Branch target:** `feat/ui-redesign-handoff`

---

## Problem

The grade-result view currently ends at the rubric: user sees score +
rubric + diagnostic fields, then nothing. There is **no mechanism for
the user to signal whether the grading was good or bad**.

Founder observation during audit:
> *"wgl nie ma tego buttona 'nie zgadzam się z oceną', a chyba tam
> kiedyś chcieliśmy thumbs up i thumbs down żeby wykrywać anomalie
> i cleary niedziałające rzeczy w prompcie"*

Two compounding failures:

1. **User side:** when a grading is wrong or unfair, the user's only
   option is to close the tab. This is a **silent churn trigger** —
   no vent, no appeal, no recourse. Peak-End memory = unfair grade,
   nothing to do about it → *"AI od matury nie działa"* word-of-mouth.

2. **Product side:** zero signal for the team about grading quality.
   Which prompts fail? Which edge cases break? Which task types
   under/over-grade? Without this signal, **prompt quality cannot
   be monitored at scale** — latamy ślepo.

Pre-launch blocker because: first user that gets a bad grade +
no vent = permanent trust loss + zero diagnostic data to improve.

---

## Goal

Every fresh grade-result invites a **single-tap feedback signal**
(thumbs up / thumbs down). Thumbs-down opens a minimal structured form
to catch common failure modes. Data persists locally now, ready for a
backend pipeline when auth + DB land (Phase 2+ in roadmap).

---

## Laws this satisfies

| Law / heuristic | How this design satisfies it |
|---|---|
| **Norman §2 Feedback — reverse direction** | Completes the user → product feedback channel currently missing. This is the *system's* equivalent of the feedback Norman demands of *interfaces* — both directions must work. |
| **Hooked §4 Investment phase** | Thumbs-click = tiny investment action that compounds into the habit loop. Student who rates 10 graded attempts has invested in the product's quality. |
| **Peak-End Rule (Kahneman)** | Bad grading without recourse = negative peak. Offering thumbs-down + reason form redirects frustration into constructive signal. Converts a potential peak-end disaster into an agency moment. |
| **Jakob's Law** | Thumbs up/down is universally recognized (YouTube, ChatGPT, Claude.ai, all review systems, all chatbots since 2022). Zero cognitive overhead to understand the affordance. |
| **DMMT §2 (mindless click)** | Thumbs-up = 1-click, no thought. Thumbs-down expansion is progressive — user can give signal without committing to a full form. |
| **Progressive disclosure (correct use)** | Inputs (reason dropdown, free text) are hidden until user signals intent (thumbs-down). This is the *correct* application — hide input, not motivation. Compare with Pain #22 where motivation was wrongly hidden. |

---

## Current state

After `POST /api/grade` resolves, `solve-task-shell.tsx` renders the
result phase which shows:

- Score (4/6, with percent)
- Tone indicator (pass / warn / fail based on percent)
- Rubric breakdown — per-item result + CKE reasoning text
- Diagnostic fields (AI transcription, matched rubric, model
  confidence) — these will be handled by PR-H
- Navigation: *"Rozwiąż jeszcze raz"*, *"Zobacz historię prób"*,
  *"Następne zadanie"*

**Nothing between the result and the nav.** User's only exit paths are
retry, history, or next — none of which capture their opinion.

---

## Target state

Immediately below the rubric, above the navigation block, a new
feedback surface:

```
┌───────────────────────────────────────────┐
│                                           │
│   Czy ocena jest trafna?                  │
│                                           │
│        [ 👍 Tak ]    [ 👎 Nie ]           │
│                                           │
└───────────────────────────────────────────┘
```

### On 👍 click
- Buttons transition to "given" state (filled style + checkmark).
- Inline toast 3 s: *"Dzięki! To pomaga nam doskonalić AI."*
- Signal persisted to localStorage.

### On 👎 click
- Buttons transition to "given" state (checked, darker).
- Inline expander reveals minimal structured form (no modal):

```
┌───────────────────────────────────────────┐
│   Co było nie tak? (opcjonalne)           │
│                                           │
│   ○ Ocena za niska                        │
│   ○ Ocena za wysoka                       │
│   ○ Źle odczytał moje pismo               │
│   ○ Błąd w rubryce, nie u mnie            │
│   ○ Inne: [________________]              │
│                                           │
│                         [Wyślij] [Pomiń]  │
└───────────────────────────────────────────┘
```

- `[Wyślij]` — records reason + closes the form with toast
  *"Dzięki, sprawdzimy to."*.
- `[Pomiń]` — closes the form, signal stays recorded as
  thumbs-down without reason.

### Post-feedback state
- Buttons become non-interactive ("given").
- Hovering shows tooltip: *"Oceniono — retry zadanie, żeby ocenić
  ponownie"*.
- Feedback is **attached to the specific `attempt_id`** — if user
  retries the task, new grade = new feedback opportunity.

### Not shown on historical views
- When viewing a past attempt (e.g., from attempt history click),
  feedback controls are **hidden** — either show the prior feedback
  as read-only, or nothing at all. Only fresh graded attempts get
  interactive controls.

---

## Files changed

### New files

**`src/lib/grading-feedback.ts`** (~80 lines)
- Type definitions:
  ```typescript
  export type FeedbackRating = "up" | "down";
  export type FeedbackReason =
    | "score_too_low"
    | "score_too_high"
    | "bad_transcription"
    | "rubric_error"
    | "other";

  export type GradingFeedback = {
    attempt_id: string;          // ties to attempts.ts schema
    task_id: string;
    rating: FeedbackRating;
    reason?: FeedbackReason;
    reason_text?: string;        // when reason === "other"
    submitted_at: string;        // ISO
  };
  ```
- LocalStorage persistence:
  - `saveFeedback(feedback: GradingFeedback): void`
  - `getFeedback(attempt_id: string): GradingFeedback | null`
  - `getAllFeedback(): GradingFeedback[]` (for future backend sync)
- Cross-tab sync via `storage` event (same pattern as `attempts.ts`).
- Custom event emitter: `"grading-feedback-submitted"` with detail
  `{ attempt_id, rating, reason }` — observability hook for later.
- Storage key: `"matura.grading-feedback.v1"` (versioned for future
  schema migrations).
- Retention policy: keep last 500 feedbacks, rotate older out (rare
  case — most users won't hit this).

**`src/components/solve/grade-feedback.tsx`** (~180 lines)
- Client component (`"use client"`).
- Props: `{ attempt_id: string; task_id: string; isHistorical: boolean }`.
- State machine: `idle → votedUp | votedDown (+ reasonForm) → submitted`.
- Uses `grading-feedback.ts` for persistence.
- Respects `prefers-reduced-motion` for transitions.
- Accessibility:
  - Buttons: `role="button"`, `aria-pressed={isVoted}`, focus rings
  - Radio group: `role="radiogroup"`, `aria-labelledby`
  - Keyboard navigation: Tab + Enter/Space for voting
  - Live region for toast (`aria-live="polite"`)
- Icons: uses existing `src/components/ui/icons.tsx` (if has thumb
  icons; otherwise adds `ThumbUpIcon`, `ThumbDownIcon`, `CheckIcon`).

### Modified files

**`src/components/solve/solve-task-shell.tsx`** (~10 lines changed)
- Import `<GradeFeedback>`.
- Render below rubric, above nav block.
- Pass `attempt_id` + `task_id` + `isHistorical` props.
- `isHistorical = true` when viewing a past attempt from history
  (not the fresh grading just computed).

**`src/lib/types.ts`** (~15 lines added)
- Re-export `GradingFeedback`, `FeedbackRating`, `FeedbackReason`
  types for consumers outside `grading-feedback.ts`.

### Estimated diff

- **Added:** ~275 lines (new files + re-exports)
- **Modified:** ~10 lines (solve-task-shell integration)
- **Deleted:** 0

---

## Polish copy drafts (for founder review)

### Primary question
> **Czy ocena jest trafna?**

Alt: *"Jak oceniłbyś tę ocenę?"* — rejected, too meta.
Alt: *"Czy ocena wygląda dobrze?"* — rejected, subjective framing.
Picked: direct binary on correctness.

### Button labels
- 👍 **Tak**
- 👎 **Nie**

Rejected alternatives: *"Git / Słabo"* (too casual), *"Zgadzam się / Nie
zgadzam się"* (too long + legalistic).

### Thumbs-up toast
> **Dzięki! To pomaga nam doskonalić AI.**

Alt: *"Super, dzięki!"* — rejected, doesn't explain *why* it matters.
Alt: *"Zapisano."* — rejected, too sterile.
Picked: warm + informative in one sentence.

### Thumbs-down inline form header
> **Co było nie tak?** *(opcjonalne)*

### Reason labels
- **Ocena za niska** — grade lower than deserved
- **Ocena za wysoka** — grade higher than deserved
- **Źle odczytał moje pismo** — OCR / transcription failure
- **Błąd w rubryce, nie u mnie** — rubric mismatch, not user error
- **Inne:** *[textarea placeholder: "Opisz krótko, maks. 200 znaków"]*

### Action buttons in form
- **Wyślij** (primary)
- **Pomiń** (secondary, tertiary-demoted)

### Thumbs-down toast
> **Dzięki, sprawdzimy to.**

Alt: *"Dzięki za zgłoszenie."* — rejected, sounds like bug-tracker.
Picked: implies action on our side.

### Post-vote tooltip (hover over disabled button)
> **Oceniono. Zrób zadanie ponownie, żeby ocenić od nowa.**

---

## Out of scope (deferred to future PRs)

> ⚠️ STRICT TODO IMPORTANT — two items here are **scaled-launch
> blockers**, not "nice to have." See full spec in
> [`docs/product-backlog.md`](../../../docs/product-backlog.md) →
> "STRICT TODO IMPORTANT — AI grading thumbs-down: model fallback +
> diagnostic pipeline". Referenced by TODO comments in
> `src/lib/grading.ts` and `src/lib/grading-feedback.ts`. Captured
> 2026-04-23 per founder explicit ask *"chcę żeby to nie przepadło
> generalnie"*.

- **⚠️ Backend pipeline** for shipping feedback to product team — needs
  auth + Postgres (Phase 2 in roadmap). Interim `exportAllFeedback()`
  JSON dump + manual email export is acceptable until then. STRICT
  TODO — without this, every 👎 is silent churn data we can't learn
  from. **Ship before opening to scaled users.**
- **⚠️ Model fallback on thumbs-down** — re-run `/api/grade` with a
  stronger model (Gemini Pro / Claude Sonnet) gated by the student's
  explicit "Poproś o ponowną ocenę" action after 👎 with structured
  reason. STRICT TODO — without this, every 👎 is a dead-end for the
  student. **Ship AFTER the pipeline** so we can measure whether it
  actually improves agreement rates before the cost blows up.
- **Admin dashboard** for reviewing feedback — Phase 2+. Gated by the
  backend pipeline above.
- **Anomaly detection** (auto-flag grading_ids with >30% thumbs-down
  rate or >2σ spike in last 24h) — requires the backend pipeline above.
- **Integration with eval harness** (correlate user feedback with eval
  benchmark) — separate PR once pipeline exists.
- **Email reply for "mam pytanie"** — separate channel (see
  `docs/user-feedback-strategy.md`).
- **Abuse prevention** (rate-limit feedback per user) — irrelevant at
  localStorage stage; becomes concern when backend lands.

---

## Open questions (decide before implementation)

1. **Inline expander vs modal for reason form?**
   Inline expander matches the notatka pattern (which is working well
   per audit). Modal is more focused but heavier. **Recommend: inline.**

2. **Reason: radio (one) or checkbox (multi)?**
   User rarely has multiple reasons simultaneously; multi-select adds
   complexity. **Recommend: radio (single choice) + optional free text.**

3. **When to show — immediately or with delay?**
   Showing feedback UI immediately with the result feels rushed. A
   subtle 2 s fade-in (starting after the score-reveal animation from
   PR-F completes) lets the user process first.
   **Recommend: 2 s delayed fade-in, respecting `prefers-reduced-motion`.**

4. **What about the "AI odczytał ze zdjęcia" disclosure?**
   When user clicks 👎 with reason *"Źle odczytał moje pismo"*, should
   we inline-show the AI transcription at that point so they can
   verify? **Recommend: yes.** Pair this PR cleanly with PR-H
   (diagnostic-fields-by-default fix) — thumbs-down becomes the
   correct trigger for revealing the transcription.

5. **Accept feedback on historical attempts or only fresh?**
   Fresh only is simpler and avoids retroactive data quality issues.
   **Recommend: fresh only.** Historical views may show *"oceniłeś
   jako: 👎 (za niska)"* as read-only info (nice-to-have, not MVP).

---

## Risk / rollback

### Risks

- **LocalStorage quota pressure** — 500 feedback entries × ~200
  bytes = ~100 KB. Well below 5 MB browser limit. Mitigated by
  rotation policy in `grading-feedback.ts`.
- **Accidental click / misclick** — mitigated by allowing "unvote"
  (click same button again) before submitting form. After submit,
  locked until retry.
- **Feedback fatigue** — if every single grading asks for feedback,
  users may start ignoring. Mitigated by subtle placement (not
  intrusive) + zero-friction on thumbs-up.
- **Privacy perception** — users may worry *"where does this go?"*.
  Mitigated by localStorage-only at this stage (no network send).
  When backend pipeline lands, add a one-line disclaimer.
- **Pre-mature signal interpretation** — first 100 feedbacks may be
  noisy / not representative. Handle on the team side (don't change
  prompts based on <50 samples), not in the UI.

### Rollback plan

- Delete `src/components/solve/grade-feedback.tsx`
- Delete `src/lib/grading-feedback.ts`
- Revert the `<GradeFeedback>` import + render in `solve-task-shell.tsx`
- Revert type re-exports in `lib/types.ts`
- **Zero data coupling** — no existing state depends on this feature.
  LocalStorage keys left behind are inert (will eventually rotate or
  be cleared).

---

## Implementation sequence (when approved)

1. Write + unit-test `grading-feedback.ts` (schema, persistence,
   cross-tab sync, rotation).
2. Build `grade-feedback.tsx` component, style against Pass-D visual
   system (serif sparingly, accent only on primary *Wyślij*).
3. Wire into `solve-task-shell.tsx` with `isHistorical` prop routing.
4. Manual verification: run `npm run dev`, click through all states
   (up, down-with-reason, down-pomiń, prefers-reduced-motion).
5. Verify a11y with `chrome-devtools-mcp:a11y-debugging` skill.
6. `npx tsc --noEmit && npm run lint && npm run build` before commit.
7. Document in `docs/changelog-daily.md` (one line per CLAUDE.md rule).

---

## Change log

### 2026-04-23 — Initial draft

Written as pilot for PR-plan format validation. Founder review
pending before continuing with PR-F, PR-H, PR-A, PR-C/D, PR-B, PR-E,
PR-G plans in same structure.
