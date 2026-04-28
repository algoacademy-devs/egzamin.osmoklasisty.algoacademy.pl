"use client";

import { useEffect, useState } from "react";
import type { Task } from "@/lib/types";
import type { SelfGradeResult } from "@/lib/attempts";
import { SelfGradeForm } from "@/components/solve/self-grade-form";

// Subset of Task that SelfGradeForm actually reads. Cast to Task at the
// boundary keeps the form's prop type strict without bloating the feed
// initial payload (full Task[] = ~2.3 MB; rubric text alone = ~1 MB).
interface FeedSelfGradeTask {
  id: string;
  number: string;
  title: string;
  max_points: number;
  grading_rubric: string;
  pdf_urls: { zasady: string };
}

export interface FeedCardInputSelfGradeProps {
  taskId: string;
  onSubmit: (result: SelfGradeResult) => void;
  onCancel?: () => void;
}

type FetchState =
  | { kind: "loading" }
  | { kind: "ready"; task: FeedSelfGradeTask }
  | { kind: "error"; message: string };

export function FeedCardInputSelfGrade({
  taskId,
  onSubmit,
  onCancel,
}: FeedCardInputSelfGradeProps) {
  const [state, setState] = useState<FetchState>({ kind: "loading" });

  useEffect(() => {
    // Component is freshly mounted whenever the user enters phase=self-grade
    // (parent grader keys/remounts on task id), so initial state already
    // is `{kind: "loading"}` — no need to reset it inside the effect.
    let cancelled = false;
    fetch(`/api/feed/task/${encodeURIComponent(taskId)}`, {
      headers: { Accept: "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as FeedSelfGradeTask;
      })
      .then((task) => {
        if (cancelled) return;
        setState({ kind: "ready", task });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : "Nie udało się pobrać rubryki.";
        setState({ kind: "error", message });
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (state.kind === "loading") {
    return (
      <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
        <p className="text-sm text-ink-muted">Ładowanie rubryki…</p>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
        <p className="text-sm text-ink-muted">
          Nie udało się pobrać rubryki ({state.message}).
        </p>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="self-start rounded-pill border border-border bg-surface px-4 py-2 text-sm text-ink-muted hover:text-ink"
          >
            Wróć
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
      <SelfGradeForm task={state.task as unknown as Task} onSubmit={onSubmit} />
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="self-start text-xs text-ink-subtle hover:text-ink-muted"
        >
          Anuluj
        </button>
      )}
    </div>
  );
}

export default FeedCardInputSelfGrade;
