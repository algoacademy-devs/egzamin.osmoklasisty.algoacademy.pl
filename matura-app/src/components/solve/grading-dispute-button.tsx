"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { QualityUpgradeCard } from "@/components/solve/quality-upgrade-card";
import { getBreadcrumb } from "@/lib/feedback/breadcrumb";
import {
  getFriendlyHandle,
  readStoredEmail,
  readStoredNickname,
} from "@/lib/feedback/identity";
import { getOrCreateSessionId } from "@/lib/feedback/session-id";
import type { Task } from "@/lib/types";

/**
 * GradingDisputeButton — "Nie zgadzam się z oceną" expander.
 *
 * UX:
 * - Default (closed): a subtle link-styled button under the result. Doesn't
 *   compete visually with the score or the feedback panel.
 * - Click → expands inline to a card with an OPTIONAL textarea ("dlaczego")
 *   + Wyślij / Anuluj. User can submit with empty text (1-click flow) or
 *   add context (2-click flow, richer debug signal).
 * - On submit: spinner → "Dzięki, sprawdzimy to. 💚" (closed state with
 *   confirmation text replacing the button).
 * - Error: inline red text, form stays open so user can retry.
 *
 * Single source of truth for "user disagrees with AI grade" signal — we
 * used to have a thumbs-up/down widget here too (src/components/solve/
 * grade-feedback.tsx) but it only wrote to localStorage and duplicated
 * the dispute intent, so it was unmounted. The component file remains
 * on disk for a possible revival, orphaned pending 2-week signal review.
 *
 * Hidden when photo isn't in memory (historical attempts) or the grade
 * was instant-local (closed_abcd 1-pkt, PR three-digit kratki — no AI call
 * to dispute).
 */

export interface DisputeContext {
  task: Task;
  attemptId: string;
  photo: File;
  studentText: string | null;
  result: {
    pointsAwarded?: number;
    maxPoints?: number;
    summary?: string;
    keyMistake?: string;
    scoreRationale?: string;
    matchedRubricClause?: string;
    confidence?: number;
    rejectionReason?: string;
  };
}

export interface GradingDisputeButtonProps {
  context: DisputeContext;
  /** True when viewing a historical attempt — we don't have the photo in
   *  memory any more, so we hide the button. */
  isHistorical?: boolean;
}

/**
 * Phases:
 * - closed: subtle "Nie zgadzam się z oceną" link (default)
 * - open: textarea + Wyślij/Anuluj
 * - submitting: spinner
 * - submitted: "Dzięki, sprawdzimy to" confirmation toast + QualityUpgradeCard
 * - upgrade-only: toast auto-dismissed, QualityUpgradeCard remains so the
 *   user has time to click through to Stripe checkout. For premium users
 *   QualityUpgradeCard self-renders `null`, so this state visibly equals
 *   "fully dismissed" — preserves the prior behaviour where premium saw
 *   the toast briefly and then nothing.
 * - error: submit failed, form stays open with retry CTA
 *
 * Why no terminal "dismissed" state any more: per ADR 0010 §5, the
 * dispute submit IS the moment to surface the quality-upgrade CTA. If
 * we unmount the whole component after the toast clears, the upgrade
 * trigger never reaches the user. Free-tier users on gpt-5-mini see
 * the card; premium short-circuits to null inside the card itself.
 */
type Phase =
  | "closed"
  | "open"
  | "submitting"
  | "submitted"
  | "upgrade-only"
  | "error";

const MAX_LEN = 2000;
const THANKS_TTL_MS = 2500;

export function GradingDisputeButton({
  context,
  isHistorical = false,
}: GradingDisputeButtonProps) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [disputeText, setDisputeText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (phase === "open" || phase === "error") {
      textareaRef.current?.focus();
    }
  }, [phase]);

  // Auto-dismiss the "Dzięki, sprawdzimy to" confirmation after a short
  // window, BUT keep the component mounted so QualityUpgradeCard stays
  // visible (free tier) — the dispute is the trigger for the quality
  // upgrade CTA. Duplicate submits for the same attempt are still
  // unwanted (Discord noise), so we don't reopen the form. A re-grade
  // creates a new attemptId which remounts this component fresh.
  useEffect(() => {
    if (phase !== "submitted") return;
    const timeoutId = window.setTimeout(
      () => setPhase("upgrade-only"),
      THANKS_TTL_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [phase]);

  if (isHistorical) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (phase === "submitting") return;
    setPhase("submitting");

    const sessionId = getOrCreateSessionId();
    const payload = {
      taskId: context.task.id,
      taskNumber: context.task.number,
      taskMaxPoints: context.task.max_points,
      taskSubTag: context.task.sub_tag,
      taskMegaTag: context.task.mega_tag,
      attemptId: context.attemptId,
      studentText: context.studentText,
      disputeText: disputeText.trim() || null,
      aiPointsAwarded: context.result.pointsAwarded,
      aiSummary: context.result.summary,
      aiKeyMistake: context.result.keyMistake,
      aiScoreRationale: context.result.scoreRationale,
      aiMatchedRubricClause: context.result.matchedRubricClause,
      aiConfidence: context.result.confidence,
      aiRejectionReason: context.result.rejectionReason,
      sessionId,
      nickname: readStoredNickname() || undefined,
      email: readStoredEmail() || undefined,
      handle: getFriendlyHandle(sessionId),
      pathname: typeof window !== "undefined" ? window.location.pathname : "",
      breadcrumb: getBreadcrumb(),
      viewport:
        typeof window !== "undefined"
          ? { w: window.innerWidth, h: window.innerHeight }
          : { w: 0, h: 0 },
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
      timestamp: new Date().toISOString(),
    };

    const formData = new FormData();
    formData.append("photo", context.photo, context.photo.name || "solution.jpg");
    formData.append("payload", JSON.stringify(payload));

    try {
      const response = await fetch("/api/grading-dispute", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        setPhase("error");
        return;
      }
      setPhase("submitted");
    } catch {
      setPhase("error");
    }
  }

  // After the toast TTL elapses, the dispute UI itself is gone but the
  // QualityUpgradeCard stays mounted (free tier) so the user still has
  // a clickable upgrade path. For premium users the card returns `null`
  // and this branch is effectively empty.
  if (phase === "upgrade-only") {
    return <QualityUpgradeCard />;
  }

  // Brief confirmation window — after THANKS_TTL_MS the effect above
  // transitions to "upgrade-only" which keeps QualityUpgradeCard mounted
  // for free-tier users. The card itself short-circuits to `null` for
  // premium, so premium sees the toast and then nothing (matching the
  // old "auto-disappear" behaviour).
  if (phase === "submitted") {
    return (
      <div className="space-y-2">
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-ink-muted"
        >
          Dzięki, sprawdzimy to. 💚
        </p>
        <QualityUpgradeCard />
      </div>
    );
  }

  // CLOSED — subtle entry point. Deliberately link-styled (not a bordered
  // button) so it reads as a secondary/optional action under the result
  // rather than a primary CTA competing with "Next task" etc.
  if (phase === "closed") {
    return (
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setPhase("open")}
          className="text-sm text-ink-muted underline decoration-dotted underline-offset-4 transition-colors hover:text-ink"
        >
          Nie zgadzam się z oceną
        </button>
        <p className="text-[11px] leading-snug text-ink-subtle">
          Każdy feedback pomaga nam poprawiać jakość aplikacji.
        </p>
      </div>
    );
  }

  // OPEN / SUBMITTING / ERROR — inline expand with an optional textarea.
  const isSubmitting = phase === "submitting";
  const isError = phase === "error";

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-sm border border-border bg-surface p-4"
    >
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-ink">
          Nie zgadzam się z oceną
        </h4>
        <button
          type="button"
          aria-label="Anuluj"
          onClick={() => {
            setPhase("closed");
            setDisputeText("");
          }}
          disabled={isSubmitting}
          className="text-xs text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          Anuluj
        </button>
      </div>

      <p className="text-xs leading-snug text-ink-muted">
        Każdy feedback pomaga nam poprawiać jakość aplikacji — zgłoszenia
        czytamy i wykorzystujemy przy dopracowywaniu oceniania.
      </p>

      <div className="relative">
        <textarea
          ref={textareaRef}
          value={disputeText}
          onChange={(event) => setDisputeText(event.target.value.slice(0, MAX_LEN))}
          placeholder="Napisz dlaczego uważasz, że ocena jest niepoprawna (opcjonalne)."
          rows={3}
          maxLength={MAX_LEN}
          disabled={isSubmitting}
          className="w-full resize-none rounded-sm border border-border bg-surface p-2.5 pr-14 text-sm text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none disabled:opacity-60"
        />
        <span
          className="pointer-events-none absolute right-2 bottom-2 text-[11px] tabular-nums text-ink-subtle"
          aria-hidden="true"
        >
          {disputeText.length}/{MAX_LEN}
        </span>
      </div>

      <p className="text-[11px] leading-snug text-ink-muted">
        Wysyłamy też: Twoje zdjęcie rozwiązania, identyfikator zadania,
        werdykt AI i Twoje wcześniejsze notatki (jeśli były). Bez danych
        osobowych.
      </p>

      {isError ? (
        <p role="alert" className="text-xs text-bad">
          Nie udało się wysłać — spróbuj za chwilę.
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-pill bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink-on-solid shadow-btn transition-transform active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Spinner />
              <span>Wysyłanie…</span>
            </>
          ) : (
            <span>Wyślij zgłoszenie</span>
          )}
        </button>
      </div>
    </form>
  );
}

function Spinner() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="animate-spin"
    >
      <circle
        cx="10"
        cy="10"
        r="7"
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="2"
      />
      <path
        d="M10 3a7 7 0 0 1 7 7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
