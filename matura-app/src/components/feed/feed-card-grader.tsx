"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { saveAttempt, type StoredAttempt } from "@/lib/attempts";
import { getInstantThreeDigitAcceptedAnswers, instantThreeDigitSummary } from "@/lib/instant-three-digit-answer";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import type { Task } from "@/lib/types";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { getResult, saveResult, type FeedResultSource } from "@/lib/feed/feed-storage";
import { FeedInputAbcd } from "./feed-card-input-abcd";
import { FeedInputThreeDigit } from "./feed-card-input-three-digit";
import { FeedCardResult } from "./feed-card-result";

export type FeedGradePhase = "intro" | "result";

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

function buildAttempt(
  task: FeedTaskItem,
  result: NormalizedGradeResult,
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
    source: "instant",
    result,
  };
}

function persist(
  task: FeedTaskItem,
  result: NormalizedGradeResult,
  source: FeedResultSource,
): void {
  saveAttempt(buildAttempt(task, result));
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
      persist(task, normalized, "instant");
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
      persist(task, normalized, "instant");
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

  if (isInstantAbcd) {
    return <FeedInputAbcd onSelect={handleAbcd} />;
  }

  if (isInstantThreeDigit) {
    return <FeedInputThreeDigit onSubmit={handleThreeDigit} />;
  }

  return (
    <div className="flex flex-col items-stretch gap-3 px-5 pb-5 sm:px-8">
      <p className="text-xs text-ink-muted">
        To zadanie wymaga rozwiązania na papierze. Otwórz w pełnym widoku, żeby
        wgrać zdjęcie i otrzymać ocenę.
      </p>
      <Link
        href={`/solve/${task.id}`}
        className="inline-flex items-center justify-center rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
      >
        Otwórz w pełnym widoku
      </Link>
    </div>
  );
}

export default FeedCardGrader;
