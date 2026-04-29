"use client";

import { useEffect, useState } from "react";
import Confetti from "react-confetti";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import type { FeedResultSource } from "@/lib/feed/feed-storage";
import {
  AttemptSourceBadge,
  type AttemptSource,
} from "@/components/ui/attempt-source-badge";
import { MathText } from "@/components/math-text";
import { FeedCardResultDetails } from "./feed-card-result-details";

// Mirrors the mapping in feed-card-grader.tsx — FeedResultSource uses
// "self-grade"/"ai-photo" while AttemptSourceBadge takes "self"/"ai".
const SOURCE_TO_ATTEMPT: Record<FeedResultSource, AttemptSource> = {
  instant: "instant",
  "self-grade": "self",
  "ai-photo": "ai",
};

export interface FeedCardResultProps {
  result: NormalizedGradeResult;
  /**
   * Provenance of the displayed result — drives the badge in the score
   * block's top-right. Critical on swipe-back / reload, where a stored
   * self-grade result otherwise looks like a broken AI response (no
   * model commentary). [HUMAN] 2026-04-29.
   */
  source: FeedResultSource;
  onContinue?: () => void;
  /**
   * `true` only on the mount where the result transitioned in from a fresh
   * submission (handleAbcd / handleThreeDigit / self-grade / AI). `false`
   * when the result was lazy-restored from feed-storage on swipe-back or
   * page reload — Q12 [HUMAN] 2026-04-28: confetti is one-shot.
   */
  isFresh?: boolean;
  /**
   * Optional escape hatch back to the rubric-based self-grade flow.
   * Passed in only when the displayed result came from AI photo grading
   * ([HUMAN] 2026-04-28) — gives the student a way to override the AI
   * verdict without leaving the feed. Hidden for instant / already-self
   * results where it would be redundant.
   */
  onSelfGrade?: () => void;
  /**
   * Reset the grader back to intro so the student can attempt the task
   * again. Wired for all sources; the button only renders when the score
   * is below max (perfect scores never show retry).
   */
  onRetry?: () => void;
  /**
   * When true, hides the "Następne zadanie" button. Used whenever the result
   * is terminal and non-AI — closed instant tasks (ABCD / T-F / three-digit)
   * AND self-grade results — where swipe is the natural navigation and a
   * button would just clutter the card.
   */
  hideNavButtons?: boolean;
}

function tone(awarded: number, max: number): "ok" | "warn" | "bad" {
  if (max === 0) return "warn";
  const pct = awarded / max;
  if (pct >= 0.8) return "ok";
  if (pct >= 0.4) return "warn";
  return "bad";
}

const TONE_BG: Record<"ok" | "warn" | "bad", string> = {
  ok: "bg-accent-soft text-accent-ink",
  warn: "bg-chip text-ink",
  bad: "bg-chip text-ink-muted",
};

function useViewportSize() {
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  useEffect(() => {
    const update = () =>
      setSize({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

export function FeedCardResult({
  result,
  source,
  onContinue,
  isFresh = false,
  onSelfGrade,
  onRetry,
  hideNavButtons = false,
}: FeedCardResultProps) {
  const awarded = result.pointsAwarded ?? 0;
  const max = result.maxPoints ?? 0;
  const t = tone(awarded, max);
  const isMax = max > 0 && awarded >= max;
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Instant (ABCD / T-F / three-digit) reveals the correct answer
  // inside `summary`. Hide by default so the student can re-attempt
  // without already seeing the key; "Pokaż rozwiązanie" reveals it
  // in a card.
  const isInstant = source === "instant";
  const [solutionOpen, setSolutionOpen] = useState(false);

  // Show "Zobacz szczegóły" only when there's actual AI commentary to
  // surface (covers ai-photo source — instant + self-grade carry none).
  const hasAiDetails =
    source === "ai-photo" &&
    (Boolean(result.summary) ||
      Boolean(result.keyMistake) ||
      result.criteria.length > 0 ||
      result.mistakesFound.length > 0 ||
      result.strengths.length > 0 ||
      Boolean(result.scoreRationale) ||
      Boolean(result.matchedRubricClause) ||
      Boolean(result.extractedSolution));

  // One-shot gate: only the very first render with isFresh=true is allowed
  // to spawn confetti. Setting active=false on completion keeps it off for
  // the rest of this mount, AND any future swipe-back arrives with
  // isFresh=false anyway (storage path = false).
  const [confettiActive, setConfettiActive] = useState<boolean>(
    () => isFresh && isMax,
  );
  const { w, h } = useViewportSize();

  return (
    <div className="flex flex-col gap-4 px-5 pb-5 sm:px-8">
      {confettiActive && w > 0 && (
        <Confetti
          width={w}
          height={h}
          recycle={false}
          numberOfPieces={240}
          gravity={0.65}
          initialVelocityY={{ min: 14, max: 32 }}
          tweenDuration={400}
          onConfettiComplete={() => setConfettiActive(false)}
          style={{
            position: "fixed",
            inset: 0,
            pointerEvents: "none",
            zIndex: 60,
          }}
        />
      )}
      <div
        className={`rounded-sm border border-border px-4 py-3 ${TONE_BG[t]}`}
      >
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl tabular-nums">
              {awarded}
              <span className="text-ink-subtle"> / {max}</span>
            </span>
            <span className="text-sm">pkt</span>
          </div>
          {source === "self-grade" && (
            <AttemptSourceBadge
              source={SOURCE_TO_ATTEMPT[source]}
              className="self-center"
            />
          )}
        </div>
        {result.summary && !isInstant && (
          <p className="mt-1 text-sm leading-relaxed">
            <MathText text={result.summary} />
          </p>
        )}
      </div>
      {isInstant && result.summary && solutionOpen && (
        <div className="rounded-sm border border-border bg-surface px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Rozwiązanie
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink">
            <MathText text={result.summary} />
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!hideNavButtons && !onRetry && (
          <button
            type="button"
            onClick={onContinue}
            className="rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
          >
            Następne zadanie
          </button>
        )}
        {hasAiDetails && (
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink"
          >
            <span aria-hidden="true">📋</span> Zobacz szczegóły
          </button>
        )}
        {onSelfGrade && (
          <button
            type="button"
            onClick={onSelfGrade}
            className="inline-flex items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink"
          >
            <span aria-hidden="true">✏️</span> Oceń samodzielnie
          </button>
        )}
        {!isMax && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="w-full inline-flex items-center justify-center rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
          >
            Spróbuj jeszcze raz
          </button>
        )}
        {isInstant && result.summary && !solutionOpen && (
          <button
            type="button"
            onClick={() => setSolutionOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink"
          >
            Pokaż rozwiązanie
          </button>
        )}
      </div>
      {hasAiDetails && (
        <FeedCardResultDetails
          open={detailsOpen}
          result={result}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </div>
  );
}

export default FeedCardResult;
