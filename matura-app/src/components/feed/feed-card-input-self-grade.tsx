"use client";

import { useEffect, useMemo, useState } from "react";
import type { SelfGradeResult } from "@/lib/attempts";
import cleanedRubrics from "@/data/cleaned-rubrics-v2.json";
import { FeedRubricBody } from "./feed-rubric-body";

const CLEANED: Record<string, string> = cleanedRubrics as Record<string, string>;

interface FeedSelfGradeTask {
  id: string;
  number: string;
  title: string;
  max_points: number;
  grading_rubric: string;
  zasady_pdf_page: number | null;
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
      <div className="px-5 pb-5 sm:px-8">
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
    <FeedSelfGradeReady
      task={state.task}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
  );
}

function FeedSelfGradeReady({
  task,
  onSubmit,
  onCancel,
}: {
  task: FeedSelfGradeTask;
  onSubmit: (result: SelfGradeResult) => void;
  onCancel?: () => void;
}) {
  const [selectedPoints, setSelectedPoints] = useState<number | null>(null);
  // Collapsible rubric ([HUMAN] 2026-04-29: "fajnie by bylo jakby sie
  // dalo schowac zasady oceniania np krzyzykiem i wrocic do tego jakby
  // chcial zamknac X"). Default open; X collapses to chips-only,
  // "Pokaż zasady" reopens.
  const [rubricOpen, setRubricOpen] = useState(true);
  const chipValues = useMemo(
    () => Array.from({ length: task.max_points + 1 }, (_, i) => i),
    [task.max_points],
  );
  const rubricText = CLEANED[task.id] ?? task.grading_rubric;

  function handleSubmit() {
    if (selectedPoints === null) return;
    onSubmit({
      points_awarded: selectedPoints,
      max_points: task.max_points,
      note: "",
      rubric_tier_index: null,
      graded_at: new Date().toISOString(),
    });
  }

  // Layout per [HUMAN] 2026-04-29: rubric occupies a const-height
  // scrollable middle region, chips + submit are sticky at the bottom of
  // the card. The PARENT (feed-card / feed-card-grader) gives us a
  // bounded box; we fill it with column-flex and let `min-h-0` propagate
  // so the rubric's own overflow-y-auto actually works.
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pb-4 sm:px-8">
      {rubricOpen ? (
        <>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wide text-ink-subtle">
              Zasady oceniania
            </span>
            <button
              type="button"
              onClick={() => setRubricOpen(false)}
              aria-label="Schowaj zasady oceniania"
              className="text-ink-subtle hover:text-ink-muted"
            >
              ✕
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-sm border border-border bg-surface px-3 py-2 text-[12.5px] leading-relaxed font-sans">
            <FeedRubricBody
              rubricText={rubricText}
              selectedPoints={selectedPoints}
            />
            {task.pdf_urls.zasady && (
              <a
                href={
                  task.zasady_pdf_page && task.zasady_pdf_page > 0
                    ? `${task.pdf_urls.zasady}#page=${task.zasady_pdf_page}`
                    : task.pdf_urls.zasady
                }
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block text-[11px] text-ink-subtle underline decoration-dotted hover:text-ink-muted"
              >
                Otwórz oryginalne zasady (PDF CKE)
              </a>
            )}
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setRubricOpen(true)}
          className="self-start text-[12px] text-ink-muted underline decoration-dotted hover:text-ink"
        >
          Pokaż zasady oceniania
        </button>
      )}

      {/* Equal-width chips, single row regardless of count. flex-1 +
          min-w-0 + flex (no wrap) gives every chip the exact same
          fraction of the row, so 5/6 don't suddenly grow when the
          earlier chips fit one set of widths and 5/6 wrap to a wider
          second row ([HUMAN] 2026-04-29). */}
      <div className="flex gap-1.5">
        {chipValues.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setSelectedPoints(n)}
            className={[
              "flex-1 min-w-0 rounded-md border py-2.5 text-[13.5px] font-bold transition-colors",
              selectedPoints === n
                ? "border-[#16a34a] bg-[#16a34a] text-white"
                : "border-border bg-surface text-ink",
            ].join(" ")}
          >
            {n}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={handleSubmit}
        disabled={selectedPoints === null}
        className="rounded-pill bg-[#16a34a] py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {selectedPoints === null
          ? "Wybierz liczbę punktów"
          : `Zapisz ocenę ${selectedPoints}/${task.max_points}`}
      </button>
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
