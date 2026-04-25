"use client";

import { useCallback, useEffect, useState, type MouseEvent } from "react";
import Button from "@/components/ui/button";
import {
  saveFeedback,
  useFeedbackForAttempt,
  type FeedbackReason,
} from "@/lib/grading-feedback";

/**
 * GradeFeedback — thumbs-up / thumbs-down signal on a graded attempt.
 *
 * STATUS (2026-04-25): UNMOUNTED in production. `solve-task-shell.tsx`
 * renders `GradingDisputeButton` instead. This file is kept on disk for
 * a 2-week signal review window (see comment at solve-task-shell.tsx
 * ~line 41) before deletion. DO NOT re-mount without an ADR — the
 * dispute button is the locked-in dissatisfaction signal. The
 * `QualityUpgradeCard` that used to mount here on thumbs-down has
 * moved to `GradingDisputeButton`'s submitted-phase per Fix-wave F3.1
 * (2026-04-25); rewiring it back here would re-introduce the dead-code
 * issue qa-engineer flagged in commit `0c82365`.
 *
 * Original design notes (kept for the revival decision):
 *
 * Pre-launch this stores signals in localStorage only (see
 * `src/lib/grading-feedback.ts`). The goal was to close the
 * user→product-team feedback loop that was missing pre-2026-04-23:
 * without it, there was no way for students to flag a bad grading, and
 * no way for us to audit prompt quality at scale.
 *
 * Design motivation + spec: `matura-app/docs/prs/pr-i-feedback-loop.md`.
 *
 * UX decisions baked in:
 * - Thumbs-up is 1-click, zero friction. Thumbs-down opens an inline
 *   expander (not modal) with an optional reason picker.
 * - Reasons are a structured radio group so the feedback is usable as
 *   analytics. Free text is accepted only on "Inne".
 * - When viewing a historical attempt (reached from history list, not a
 *   fresh grade), we hide the controls so historical views don't
 *   collect retroactive — likely noisy — feedback.
 * - Feedback is attached to the specific `attempt_id`; a retry of the
 *   same task produces a new attempt and therefore a new feedback slot.
 */

export interface GradeFeedbackProps {
  attemptId: string;
  taskId: string;
  /**
   * True when showing a previously-graded attempt (e.g. reached from the
   * history list). Feedback controls are hidden so historical views
   * don't collect retroactive signals.
   */
  isHistorical?: boolean;
}

const REASON_OPTIONS: ReadonlyArray<{
  value: FeedbackReason;
  label: string;
}> = [
  { value: "score_too_low", label: "Ocena za niska" },
  { value: "score_too_high", label: "Ocena za wysoka" },
  { value: "bad_transcription", label: "Źle odczytał moje pismo" },
  { value: "rubric_error", label: "Błąd w rubryce, nie u mnie" },
  { value: "other", label: "Inne" },
];

type Phase = "idle" | "reasonForm" | "submitted";

const TOAST_DISMISS_MS = 3_500;

export function GradeFeedback({
  attemptId,
  taskId,
  isHistorical = false,
}: GradeFeedbackProps) {
  const existing = useFeedbackForAttempt(attemptId);
  const [phase, setPhase] = useState<Phase>(existing ? "submitted" : "idle");
  const [pendingRating, setPendingRating] = useState<"up" | "down" | null>(
    null,
  );
  const [reason, setReason] = useState<FeedbackReason | null>(null);
  const [reasonText, setReasonText] = useState("");
  // True only for the brief "toast" window right after the user votes in
  // THIS session — distinguishes a fresh vote (show celebratory banner,
  // auto-dismiss) from a stale vote recovered from localStorage (show
  // nothing, user already rated this attempt).
  const [justSubmitted, setJustSubmitted] = useState(false);

  const submit = useCallback(
    (rating: "up" | "down", withReason?: FeedbackReason, text?: string) => {
      saveFeedback({
        attemptId,
        taskId,
        rating,
        reason: withReason,
        reasonText:
          withReason === "other" && text && text.trim().length > 0
            ? text.trim()
            : undefined,
        submittedAt: new Date().toISOString(),
      });
      setPendingRating(rating);
      setPhase("submitted");
      setJustSubmitted(true);
    },
    [attemptId, taskId],
  );

  // Auto-dismiss the "dzięki" toast after TOAST_DISMISS_MS. The scheduling
  // lives in an effect so re-renders while the toast is up don't reset the
  // timer, and the cleanup cancels the timeout if the component unmounts.
  useEffect(() => {
    if (!justSubmitted) return;
    const id = setTimeout(() => setJustSubmitted(false), TOAST_DISMISS_MS);
    return () => clearTimeout(id);
  }, [justSubmitted]);

  if (isHistorical) return null;

  // SUBMITTED — celebratory toast (auto-dismiss after TOAST_DISMISS_MS).
  // Once the toast clears, renders nothing: the user already voted for
  // this specific attempt; asking again is noise. A retry creates a new
  // attemptId and therefore a fresh feedback slot.
  //
  // Note: `QualityUpgradeCard` used to mount here on thumbs-down per
  // Task 10. Fix-wave F3.1 (2026-04-25) moved that mount to
  // `GradingDisputeButton` after qa-engineer flagged this whole
  // component as unmounted (dead code). The upgrade trigger lives in
  // the active dissatisfaction-signal component now, not here.
  if (phase === "submitted") {
    if (!justSubmitted) return null;
    const givenRating = existing?.rating ?? pendingRating;
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-3 text-sm text-ink"
      >
        <span aria-hidden="true">🎉</span>
        <span>
          {givenRating === "up"
            ? "Dzięki! To pomaga nam doskonalić AI."
            : "Dzięki, sprawdzimy to."}
        </span>
      </div>
    );
  }

  // REASON FORM — thumbs-down, reason picker open.
  if (phase === "reasonForm") {
    const handleSubmitReason = (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      submit("down", reason ?? undefined, reasonText);
    };

    const handleSkip = (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      submit("down");
    };

    return (
      <div className="space-y-3 rounded-sm border border-border bg-surface p-4">
        <div className="text-[13px] font-medium text-ink">
          Co było nie tak?{" "}
          <span className="font-normal text-ink-subtle">(opcjonalne)</span>
        </div>
        <div
          role="radiogroup"
          aria-label="Powód niskiej oceny"
          className="space-y-2"
        >
          {REASON_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-muted hover:text-ink"
            >
              <input
                type="radio"
                name="feedback-reason"
                value={opt.value}
                checked={reason === opt.value}
                onChange={() => setReason(opt.value)}
                className="h-4 w-4 accent-accent"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
        {reason === "other" ? (
          <textarea
            aria-label="Opisz powód"
            className="w-full min-h-[72px] rounded-sm border border-border bg-ground px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:outline focus:outline-2 focus:outline-offset-[-2px] focus:outline-accent"
            maxLength={200}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Opisz krótko, maks. 200 znaków"
            value={reasonText}
          />
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="md" onClick={handleSubmitReason}>
            Wyślij
          </Button>
          <Button variant="ghost" size="md" onClick={handleSkip}>
            Pomiń
          </Button>
        </div>
      </div>
    );
  }

  // IDLE — invitation to rate.
  const handleUp = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    submit("up");
  };

  const handleDown = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setPendingRating("down");
    setPhase("reasonForm");
  };

  return (
    <div className="rounded-sm border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] font-medium text-ink">
          Czy ocena jest trafna?
        </div>
        <div className="flex gap-2">
          <ThumbButton onClick={handleUp} label="Tak" direction="up" />
          <ThumbButton onClick={handleDown} label="Nie" direction="down" />
        </div>
      </div>
    </div>
  );
}

function ThumbButton({
  onClick,
  label,
  direction,
}: {
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  label: string;
  direction: "up" | "down";
}) {
  return (
    <button
      type="button"
      aria-label={
        direction === "up"
          ? "Tak, ocena jest trafna"
          : "Nie, ocena nie jest trafna"
      }
      onClick={onClick}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border bg-ground px-3 py-2 text-sm text-ink-muted transition-colors hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {direction === "up" ? <ThumbsUpIcon /> : <ThumbsDownIcon />}
      <span>{label}</span>
    </button>
  );
}

function ThumbsUpIcon() {
  return (
    <svg
      aria-hidden="true"
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H7a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L15 2a3.13 3.13 0 0 1 3 3.88Z" />
    </svg>
  );
}

function ThumbsDownIcon() {
  return (
    <svg
      aria-hidden="true"
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H17a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L9 22a3.13 3.13 0 0 1-3-3.88Z" />
    </svg>
  );
}
