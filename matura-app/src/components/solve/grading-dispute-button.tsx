"use client";

import { useState } from "react";
import { getBreadcrumb } from "@/lib/feedback/breadcrumb";
import {
  getFriendlyHandle,
  readStoredEmail,
  readStoredNickname,
} from "@/lib/feedback/identity";
import { getOrCreateSessionId } from "@/lib/feedback/session-id";
import type { Task } from "@/lib/types";

/**
 * GradingDisputeButton — single-click "Nie zgadzam się z oceną" that posts
 * the student's photo + full grading context to the internal Discord
 * debug channel.
 *
 * Zero-friction by design: no text input, no confirm step, just one click.
 * Rationale: the debugging value lives in the *photo + AI verdict pair*, not
 * in the student's written explanation (which is often emotional venting
 * and can be inferred from the photo anyway). Once we have real data from
 * disputes we can decide whether adding an optional textarea would earn
 * its slot.
 *
 * Hidden when no photo is available (instant-grade tasks, historical
 * attempts reached from history list where the original File isn't in
 * memory any more).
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

type Phase = "idle" | "submitting" | "submitted" | "error";

export function GradingDisputeButton({
  context,
  isHistorical = false,
}: GradingDisputeButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");

  if (isHistorical) return null;

  async function handleClick() {
    if (phase !== "idle") return;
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

  if (phase === "submitted") {
    return (
      <p
        role="status"
        aria-live="polite"
        className="text-sm text-ink-muted"
      >
        Dzięki, sprawdzimy to. 💚
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={phase === "submitting"}
        className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:border-border-strong hover:bg-chip hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        {phase === "submitting" ? (
          <>
            <Spinner />
            <span>Wysyłanie…</span>
          </>
        ) : (
          <>
            <FlagIcon />
            <span>Nie zgadzam się z oceną</span>
          </>
        )}
      </button>

      {phase === "error" ? (
        <p role="alert" className="text-xs text-bad">
          Nie udało się wysłać — spróbuj za chwilę.
        </p>
      ) : null}
    </div>
  );
}

function FlagIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 17V3M4 13h10l-2-3 2-3H4" />
    </svg>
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
