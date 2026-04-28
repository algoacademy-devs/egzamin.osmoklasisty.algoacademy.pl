"use client";

import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { FeedCardGrader } from "./feed-card-grader";

const LEVEL_LABEL: Record<string, string> = {
  PP: "poziom podstawowy",
  PR: "poziom rozszerzony",
};

const TYPE_LABEL: Record<string, string> = {
  closed_abcd: "ABCD",
  closed_tf: "Prawda / Fałsz",
  open: "otwarte",
};

export interface FeedCardProps {
  task: FeedTaskItem;
  onAdvance?: () => void;
  onSolved?: (opts: { isMax: boolean }) => void;
}

export function FeedCard({ task, onAdvance, onSolved }: FeedCardProps) {
  const cke = Math.round(task.cke_percent);
  const cropImg =
    task.arkusz_pdf_page > 0
      ? `/api/solve/arkusz-image?id=${encodeURIComponent(task.id)}`
      : null;

  return (
    <article className="flex h-full flex-1 flex-col overflow-hidden">
      <header className="flex items-baseline justify-between gap-3 px-5 pt-6 pb-3 sm:px-8">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs uppercase tracking-wide text-ink-subtle">
            Zadanie {task.number} · {task.source_year} ·{" "}
            {LEVEL_LABEL[task.source_level] ?? task.source_level}
          </span>
          <span className="text-xs text-ink-muted">
            {TYPE_LABEL[task.task_type] ?? task.task_type} · {task.max_points} pkt
          </span>
        </div>
        <span className="rounded-pill border border-border bg-chip px-2 py-0.5 text-xs tabular-nums text-ink-muted">
          {cke}% maturzystów
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pb-4 sm:px-8">
        {cropImg && (
          <div className="mb-4 overflow-hidden rounded-sm border border-border bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cropImg}
              alt={`Treść zadania ${task.number}`}
              className="block w-full"
            />
          </div>
        )}
        <p className="font-serif text-base leading-relaxed text-ink whitespace-pre-wrap">
          {task.title}
        </p>
      </div>

      <FeedCardGrader
        task={task}
        onAdvance={onAdvance}
        onSolved={onSolved}
      />
    </article>
  );
}

export default FeedCard;
