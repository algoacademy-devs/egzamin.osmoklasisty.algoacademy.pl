"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  saveAttempt,
  type SelfGradeResult,
  type StoredAttempt,
} from "@/lib/attempts";
import { getInstantThreeDigitAcceptedAnswers, instantThreeDigitSummary } from "@/lib/instant-three-digit-answer";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import type { Task } from "@/lib/types";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { getResult, saveResult, type FeedResultSource } from "@/lib/feed/feed-storage";
import { FeedInputAbcd } from "./feed-card-input-abcd";
import { FeedInputThreeDigit } from "./feed-card-input-three-digit";
import { FeedCardInputSelfGrade } from "./feed-card-input-self-grade";
import { FeedCardResult } from "./feed-card-result";

export type FeedGradePhase = "intro" | "self-grade" | "result";

export interface FeedCardGraderProps {
  task: FeedTaskItem;
  onSolved?: (opts: { isMax: boolean }) => void;
  onAdvance?: () => void;
}

function newAttemptId(taskId: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${taskId}-${Date.now()}`;
}

// Storage `source` distinguishes attempts in history (instant=closed-form
// auto-grade, self=user judged from rubric, ai=photo→LLM). FeedResultSource
// uses "self-grade" / "ai-photo"; StoredAttempt.source uses "self" / "ai".
// Map between them at the boundary.
const ATTEMPT_SOURCE: Record<FeedResultSource, "instant" | "self" | "ai"> = {
  instant: "instant",
  "self-grade": "self",
  "ai-photo": "ai",
};

function buildAttempt(
  task: FeedTaskItem,
  result: NormalizedGradeResult,
  source: FeedResultSource,
  selfRaw: SelfGradeResult | null,
): StoredAttempt {
  return {
    id: newAttemptId(task.id),
    taskId: task.id,
    taskNumber: task.number,
    taskTitle: task.title,
    sourceYear: task.source_year,
    sourceLevel: task.source_level,
    fileName: "",
    fileSize: 0,
    createdAt: new Date().toISOString(),
    source: ATTEMPT_SOURCE[source],
    // For "self" the canonical attempt result is the SelfGradeResult shape
    // (matches solve/self-grade history). For other sources we store the
    // full normalized result.
    result: selfRaw ?? result,
  };
}

function persist(
  task: FeedTaskItem,
  result: NormalizedGradeResult,
  source: FeedResultSource,
  selfRaw: SelfGradeResult | null = null,
): void {
  saveAttempt(buildAttempt(task, result, source, selfRaw));
  saveResult({
    taskId: task.id,
    result,
    source,
    savedAt: Date.now(),
  });
}

function isMaxResult(result: NormalizedGradeResult): boolean {
  const max = result.maxPoints ?? 0;
  if (max <= 0) return false;
  return (result.pointsAwarded ?? 0) >= max;
}

export function FeedCardGrader({ task, onSolved, onAdvance }: FeedCardGraderProps) {
  // Mount-time storage probe: feed-shell remounts the grader per task (motion
  // div is keyed on task id), so this lazy init runs fresh whenever the user
  // swipes to a card we already have a result for. Both useState calls read
  // from the same underlying map; cheap localStorage reads, fine to repeat.
  const [phase, setPhase] = useState<FeedGradePhase>(() =>
    getResult(task.id) ? "result" : "intro",
  );
  const [result, setResult] = useState<NormalizedGradeResult | null>(
    () => getResult(task.id)?.result ?? null,
  );
  // Q12 [HUMAN] one-shot confetti. Toggled true alongside setResult on
  // THIS mount's grading action. Defaults false, so swipe-back (which fully
  // remounts the grader — feed-shell keys the card on task id) lands on a
  // stored result with no confetti. State, not ref, because lint forbids
  // ref reads during render and the result component needs the value at
  // render time.
  const [freshResult, setFreshResult] = useState<boolean>(false);

  const isInstantAbcd =
    task.task_type === "closed_abcd" && task.max_points === 1;

  const threeDigitAccepted = useMemo(() => {
    return getInstantThreeDigitAcceptedAnswers({
      id: task.id,
      answer_key: task.answer_key,
    } as Task);
  }, [task.id, task.answer_key]);

  const isInstantThreeDigit = threeDigitAccepted !== null;

  const handleAbcd = useCallback(
    (letter: string) => {
      const correct = letter === task.answer_key.trim().toUpperCase();
      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 1 : 0,
        maxPoints: 1,
        needHumanReview: false,
        summary: correct
          ? `Prawidłowa odpowiedź: ${task.answer_key.trim().toUpperCase()}.`
          : `Błąd — prawidłowa odpowiedź to ${task.answer_key.trim().toUpperCase()}.`,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 1 : 0,
          max_points: 1,
          selected_answer: letter,
          correct_answer: task.answer_key,
          instant_kind: "closed_abcd",
        },
      };
      persist(task, normalized, "instant", null);
      setFreshResult(true);
      setResult(normalized);
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task],
  );

  // Self-grade — user picks 0..max from chips after reading the rubric.
  // Mirrors solve-task-shell.handleSelfGradeSubmit (forbidden to modify so
  // we duplicate intentionally — Q3 [HUMAN] inline self-grade in card).
  const handleSelfGrade = useCallback(
    (selfResult: SelfGradeResult) => {
      const normalized: NormalizedGradeResult = {
        pointsAwarded: selfResult.points_awarded,
        maxPoints: selfResult.max_points,
        summary: selfResult.note,
        needHumanReview: false,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: selfResult.points_awarded,
          max_points: selfResult.max_points,
          note: selfResult.note,
          rubric_tier_index: selfResult.rubric_tier_index,
          graded_at: selfResult.graded_at,
          source: "self",
        },
      };
      persist(task, normalized, "self-grade", selfResult);
      setFreshResult(true);
      setResult(normalized);
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task],
  );

  const handleThreeDigit = useCallback(
    (digits: string) => {
      if (!threeDigitAccepted) return;
      const correct = threeDigitAccepted.includes(digits);
      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 2 : 0,
        maxPoints: 2,
        needHumanReview: false,
        summary: instantThreeDigitSummary(correct, threeDigitAccepted),
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 2 : 0,
          max_points: 2,
          selected_three_digit: digits,
          instant_kind: "three_digit",
        },
      };
      persist(task, normalized, "instant", null);
      setFreshResult(true);
      setResult(normalized);
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task, threeDigitAccepted],
  );

  if (phase === "result" && result) {
    return (
      <FeedCardResult
        result={result}
        onContinue={onAdvance}
        taskId={task.id}
        isFresh={freshResult}
      />
    );
  }

  if (phase === "self-grade") {
    return (
      <FeedCardInputSelfGrade
        taskId={task.id}
        onSubmit={handleSelfGrade}
        onCancel={() => setPhase("intro")}
      />
    );
  }

  if (isInstantAbcd) {
    return <FeedInputAbcd onSelect={handleAbcd} />;
  }

  if (isInstantThreeDigit) {
    return <FeedInputThreeDigit onSubmit={handleThreeDigit} />;
  }

  // Open task intro — Q3 [HUMAN]: two buttons inline. "Sprawdź z AI" still
  // links out to /solve/[id] in this commit; Commit 5 wires inline photo
  // capture and turns this into setPhase("capture"). "Oceń samodzielnie"
  // already works fully inline.
  return (
    <div className="flex flex-col items-stretch gap-2.5 px-5 pb-5 sm:px-8">
      <p className="text-xs text-ink-muted">
        Rozwiąż na papierze, potem wybierz, jak chcesz sprawdzić.
      </p>
      <Link
        href={`/solve/${task.id}`}
        className="inline-flex items-center justify-center rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
      >
        Sprawdź z AI
      </Link>
      <button
        type="button"
        onClick={() => setPhase("self-grade")}
        className="inline-flex items-center justify-center rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink"
      >
        Oceń samodzielnie
      </button>
    </div>
  );
}

export default FeedCardGrader;
