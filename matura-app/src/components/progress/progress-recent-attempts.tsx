"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { useTargetLevel } from "@/components/progress/progress-tracker";
import type { Level, TaskListItem, TaskType } from "@/lib/types";

function formatRelativeOrDate(timestamp: string): string {
  try {
    const then = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - then.getTime();
    const diffMin = Math.round(diffMs / 60_000);
    const diffHr = Math.round(diffMs / 3_600_000);
    const diffDay = Math.round(diffMs / 86_400_000);

    if (diffMs < 60_000) return "przed chwilą";
    if (diffMin < 60) return `${diffMin} min temu`;
    if (diffHr < 24) return `${diffHr} godz. temu`;
    if (diffDay === 1) return "wczoraj";
    if (diffDay < 7) return `${diffDay} dni temu`;

    return new Intl.DateTimeFormat("pl-PL", {
      day: "numeric",
      month: "short",
    }).format(then);
  } catch {
    return timestamp;
  }
}

function taskTypeLabel(type: TaskType | undefined): string {
  if (type === "open") return "Otwarte";
  if (type === "closed_abcd" || type === "closed_tf") return "Zamknięte";
  return "";
}

function levelShort(level: Level): string {
  return level === "PP" ? "PP" : "PR";
}

/** Left stripe on each row: green = max points, yellow = ≥50%, red = <50%. */
function leftStripeClass(attempt: StoredAttempt): string {
  const score = extractScore(attempt);
  if (!score || score.max <= 0) {
    return "border-l-2 border-l-border";
  }
  if (score.awarded >= score.max) {
    return "border-l-2 border-l-ok";
  }
  const ratio = score.awarded / score.max;
  if (ratio >= 0.5) {
    return "border-l-2 border-l-warn";
  }
  return "border-l-2 border-l-bad";
}

export interface ProgressRecentAttemptsProps {
  tasks: TaskListItem[];
  /** From URL `?filter=wszystkie` (default: only open tasks). */
  showOpenOnly: boolean;
}

export function ProgressRecentAttempts({
  tasks,
  showOpenOnly: openOnly,
}: ProgressRecentAttemptsProps) {
  const level = useTargetLevel();

  const taskById = useMemo(
    () => new Map(tasks.map((t) => [t.id, t])),
    [tasks],
  );

  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const rows = useMemo(() => {
    let list = attempts;

    if (level !== "all") {
      list = list.filter((a) => a.sourceLevel === level);
    }

    if (openOnly) {
      list = list.filter(
        (a) => taskById.get(a.taskId)?.task_type === "open",
      );
    }

    const openRank = (a: StoredAttempt) =>
      taskById.get(a.taskId)?.task_type === "open" ? 0 : 1;

    return [...list].sort((a, b) => {
      if (!openOnly) {
        const ro = openRank(a) - openRank(b);
        if (ro !== 0) return ro;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [attempts, level, openOnly, taskById]);

  return (
    <section
      className="space-y-4"
      aria-label="Ostatnie rozwiązania"
    >
      <p className="max-w-prose text-sm text-ink-muted text-pretty">
        {openOnly ? (
          <>
            Pasek boczny pokazuje jakość ostatniej oceny. Kliknij wiersz, aby
            wrócić do <span className="whitespace-nowrap">/solve</span> do
            Twojego wyniku.
          </>
        ) : (
          <>
            Wszystkie ostatnie oceny, także zamknięte (szybka ocena). Otwarte
            są wypchnięte na górę. Kliknij wiersz, aby otworzyć{" "}
            <span className="whitespace-nowrap">/solve</span>.
          </>
        )}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-sm border border-border bg-surface px-4 py-6 text-sm text-ink-muted">
          {openOnly
            ? "Brak ostatnich ocen zadań otwartych dla wybranego poziomu. Użyj „Wszystkie” u góry, aby zobaczyć inne typy zadań."
            : "Brak jeszcze ocenionych rozwiązań. Po ocenie AI w /solve pojawią się tutaj."}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-sm border border-border bg-surface">
          {rows.map((a) => {
            const task = taskById.get(a.taskId);
            const score = extractScore(a);
            const type = task?.task_type;
            const isOpen = type === "open";
            return (
              <li key={a.id} className={leftStripeClass(a)}>
                <Link
                  href={`/solve/${a.taskId}?attempt=${encodeURIComponent(a.id)}`}
                  className={
                    "flex flex-col gap-1 px-4 py-3 transition-colors sm:flex-row sm:items-baseline sm:justify-between " +
                    "hover:bg-chip/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  }
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-medium tabular-nums text-ink">
                        {a.taskNumber ? `Zad. ${a.taskNumber}` : a.taskId}
                        <span className="font-normal text-ink-muted">
                          {" "}
                          · {levelShort(a.sourceLevel)} {a.sourceYear}
                        </span>
                      </span>
                      {type ? (
                        <span
                          className={
                            "inline-flex rounded-pill border px-2 py-0.5 text-xs font-medium tabular-nums " +
                            (isOpen
                              ? "border-accent/40 bg-chip text-ink"
                              : "border-border text-ink-muted")
                          }
                        >
                          {taskTypeLabel(type)}
                        </span>
                      ) : null}
                    </div>
                    {a.taskTitle ? (
                      <p className="line-clamp-2 text-xs text-ink-muted">
                        {a.taskTitle}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 sm:flex-col sm:items-end sm:text-right">
                    {score ? (
                      <span className="font-serif text-lg tabular-nums text-ink">
                        {score.awarded}/{score.max} pkt
                      </span>
                    ) : (
                      <span className="text-xs text-ink-muted">Ocenione</span>
                    )}
                    <time
                      className="text-xs tabular-nums text-ink-muted"
                      dateTime={a.createdAt}
                    >
                      {formatRelativeOrDate(a.createdAt)}
                    </time>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
