"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  getServerSnapshot,
  loadAttempts,
  subscribeToAttempts,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { formatSubTag } from "@/lib/task-presentation";
import type { MegaTag, SubTag, TaskListItem } from "@/lib/types";
import { ChevronRightIcon } from "@/components/ui/icons";

/**
 * WorstTopicsWidget — Restores the pre-redesign "worst 3 tags" signal on the
 * `/zadania?view=home` dashboard (GAP_AUDIT B-001).
 *
 * Mastery formula mirrors `progress-tracker.tsx`: for each sub-tag, walk the
 * LATEST attempt per task, sum awarded/max points (via `extractScore`), and
 * divide. Sub-tags without any scored attempts are skipped. The widget hides
 * itself entirely when nothing qualifies (zero attempts OR all attempts were
 * instant-graded and produced no points_awarded/max_points keys).
 *
 * The row link goes to `/zadania?view=browser&sub_tag=<tag>&sort=worst_score`
 * so tapping a worst tag drops the student into the filtered+sorted browser,
 * weakest score first, ready to retry.
 *
 * Per-row color is derived from the mega-tag of the sub-tag (matches
 * progress-tracker's MEGA_COLOR). Done inline — the constant lookup is too
 * small to warrant sharing, and `src/lib/**` is out of scope for this agent.
 */

const MEGA_COLOR: Record<MegaTag, string> = {
  Algebra: "oklch(0.70 0.14 55)",
  Funkcje_i_Ciągi: "oklch(0.62 0.13 230)",
  Geometria: "oklch(0.65 0.14 155)",
  Dyskretna: "oklch(0.60 0.15 310)",
};

type WorstRow = {
  subTag: SubTag;
  megaTag: MegaTag;
  percent: number;
  tasks: number;
};

function computeWorstTopics(
  attempts: StoredAttempt[],
  tasks: TaskListItem[],
  limit: number,
): WorstRow[] {
  if (attempts.length === 0 || tasks.length === 0) return [];

  // Latest attempt per task (mastery = current, not historical).
  const latestByTask = new Map<string, StoredAttempt>();
  for (const attempt of attempts) {
    const existing = latestByTask.get(attempt.taskId);
    if (!existing || attempt.createdAt > existing.createdAt) {
      latestByTask.set(attempt.taskId, attempt);
    }
  }

  const subTagToMega = new Map<SubTag, MegaTag>();
  const tasksBySubTag = new Map<SubTag, string[]>();
  for (const task of tasks) {
    subTagToMega.set(task.sub_tag, task.mega_tag);
    const bucket = tasksBySubTag.get(task.sub_tag);
    if (bucket) {
      bucket.push(task.id);
    } else {
      tasksBySubTag.set(task.sub_tag, [task.id]);
    }
  }

  const rows: WorstRow[] = [];
  for (const [subTag, taskIds] of tasksBySubTag) {
    let awarded = 0;
    let max = 0;
    let tasksWithScore = 0;
    for (const taskId of taskIds) {
      const latest = latestByTask.get(taskId);
      if (!latest) continue;
      const score = extractScore(latest);
      if (!score) continue;
      awarded += score.awarded;
      max += score.max;
      tasksWithScore += 1;
    }
    if (max === 0 || tasksWithScore === 0) continue;
    rows.push({
      subTag,
      megaTag: subTagToMega.get(subTag)!,
      percent: Math.round((awarded / max) * 100),
      tasks: tasksWithScore,
    });
  }

  rows.sort((a, b) => {
    if (a.percent !== b.percent) return a.percent - b.percent;
    return b.tasks - a.tasks;
  });

  return rows.slice(0, limit);
}

function buildDrilldownHref(subTag: SubTag): string {
  // Invariant E — only canonical param names (`sub_tag`, `sort`, `view`).
  const params = new URLSearchParams();
  params.set("view", "browser");
  params.set("sub_tag", subTag);
  params.set("sort", "worst_score");
  return `/zadania?${params.toString()}`;
}

function toneClasses(percent: number): { bg: string; text: string } {
  if (percent < 40) return { bg: "bg-bad-soft", text: "text-bad" };
  if (percent < 70) return { bg: "bg-warn-soft", text: "text-warn" };
  return { bg: "bg-ok-soft", text: "text-ok" };
}

export interface WorstTopicsWidgetProps {
  tasks: TaskListItem[];
}

export function WorstTopicsWidget({ tasks }: WorstTopicsWidgetProps) {
  const attempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const rows = computeWorstTopics(attempts, tasks, 3);
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="worst-topics-heading" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div
          id="worst-topics-heading"
          className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle"
        >
          Słabe tematy · do powtórki
        </div>
        <Link
          href="/progress"
          className="text-[12px] text-ink-muted transition hover:text-ink"
        >
          Postępy →
        </Link>
      </div>
      <div className="overflow-hidden rounded-md border border-border bg-surface">
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const tone = toneClasses(row.percent);
            const subLabel = formatSubTag(row.subTag);
            return (
              <li key={row.subTag}>
                <Link
                  href={buildDrilldownHref(row.subTag)}
                  aria-label={`Rozwiąż zadania z tematu ${subLabel}`}
                  className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-chip focus-visible:bg-chip focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-md ${tone.bg}`}
                  >
                    <span
                      className={`font-serif tabular-nums text-sm font-semibold leading-none ${tone.text}`}
                    >
                      {row.percent}
                    </span>
                    <span className={`mt-0.5 text-[9px] ${tone.text}`}>%</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: MEGA_COLOR[row.megaTag] }}
                      />
                      <span className="truncate text-sm font-medium text-ink">
                        {subLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-ink-subtle tabular-nums">
                      {row.tasks} {row.tasks === 1 ? "zadanie" : "zadań"} ·
                      poniżej celu
                    </div>
                  </div>
                  <span className="text-[12px] font-medium text-accent-ink">
                    Rozwiąż
                  </span>
                  <ChevronRightIcon
                    width={14}
                    height={14}
                    className="shrink-0 text-ink-subtle transition-colors group-hover:text-ink"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
