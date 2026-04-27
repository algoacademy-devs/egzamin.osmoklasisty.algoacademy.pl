"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import ProgressBar from "@/components/ui/progress-bar";
import {
  TaskTileStrip,
  buildTaskTileData,
} from "@/components/progress/task-tile";
import type { MegaTag, SubTag, TaskListItem } from "@/lib/types";

// PP/PR level filter shared with home's next-task-button via the same
// localStorage key. Exported hook — consumed by matura-progress-grid +
// progress-hero. Same signature as pre-redesign.
type LevelFilter = "PP" | "PR" | "all";
const LEVEL_KEY = "matura:target-level";

function loadLevel(): LevelFilter {
  if (typeof window === "undefined") return "all";
  const stored = window.localStorage.getItem(LEVEL_KEY);
  if (stored === "PP" || stored === "PR") return stored;
  return "all";
}

function getLevelServerSnapshot(): LevelFilter {
  return "all";
}

function subscribeToLevel(cb: () => void): () => void {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

export function useTargetLevel(): LevelFilter {
  return useSyncExternalStore(
    useCallback((cb: () => void) => subscribeToLevel(cb), []),
    loadLevel,
    getLevelServerSnapshot,
  );
}

/**
 * Progress tracker — "Wg tematu" view.
 *
 * Restored to match the pre-redesign production shape: for each mega-tag
 * render a serif H2 header and a card per sub-tag containing the full
 * task-tile strip (every task in that sub-tag, coloured by latest-attempt
 * band). Empty state falls through to the parent page.
 */

export interface ProgressTrackerProps {
  tasks: TaskListItem[];
  years: number[];
  megaTags: MegaTag[];
  subTagsByMega: Record<MegaTag, SubTag[]>;
}

function latestByTask(
  attempts: StoredAttempt[],
): Map<string, StoredAttempt> {
  const map = new Map<string, StoredAttempt>();
  for (const a of attempts) {
    const existing = map.get(a.taskId);
    if (!existing || a.createdAt > existing.createdAt) map.set(a.taskId, a);
  }
  return map;
}

export function ProgressTracker({
  tasks,
  years,
  megaTags,
  subTagsByMega,
}: ProgressTrackerProps) {
  // years is part of the data contract but not needed here — every task
  // already carries source_year so we don't filter by a per-year checkbox.
  void years;

  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );
  const level = useTargetLevel();

  const levelTasks = useMemo(
    () =>
      level === "all" ? tasks : tasks.filter((t) => t.source_level === level),
    [tasks, level],
  );

  const latest = useMemo(() => latestByTask(attempts), [attempts]);

  const tasksBySubTag = useMemo(() => {
    const map = new Map<SubTag, TaskListItem[]>();
    for (const t of levelTasks) {
      let bucket = map.get(t.sub_tag);
      if (!bucket) {
        bucket = [];
        map.set(t.sub_tag, bucket);
      }
      bucket.push(t);
    }
    // Order inside a sub-tag: newest year first, PP before PR within a
    // year, then by task number. Keeps the tile strip scannable year-by-year.
    for (const bucket of map.values()) {
      bucket.sort((a, b) => {
        if (a.source_year !== b.source_year) return b.source_year - a.source_year;
        if (a.source_level !== b.source_level)
          return a.source_level === "PP" ? -1 : 1;
        return Number.parseFloat(a.number) - Number.parseFloat(b.number);
      });
    }
    return map;
  }, [levelTasks]);

  return (
    <div className="space-y-8">
      {megaTags.map((mega) => {
        const subTags = subTagsByMega[mega] ?? [];
        const activeSubs = subTags.filter(
          (s) => (tasksBySubTag.get(s)?.length ?? 0) > 0,
        );
        if (activeSubs.length === 0) return null;
        return (
          <section
            key={mega}
            aria-label={formatMegaTag(mega)}
            className="space-y-3"
          >
            <h2 className="font-serif text-xl leading-tight tracking-tight text-ink">
              {formatMegaTag(mega)}
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
              {activeSubs.map((sub) => {
                const subTasks = tasksBySubTag.get(sub) ?? [];
                let awardedPoints = 0;
                const maxPoints = subTasks.reduce((sum, t) => sum + t.max_points, 0);
                const tiles = subTasks.map((task) => {
                  const attempt = latest.get(task.id);
                  const score = attempt ? extractScore(attempt) : null;
                  if (score) awardedPoints += score.awarded;
                  return {
                    ...buildTaskTileData(task, score),
                    href: `/solve/${task.id}?sub_tag=${encodeURIComponent(sub)}&from=progress`,
                  };
                });
                const subHref = `/zadania?mega_tag=${encodeURIComponent(mega)}&sub_tag=${encodeURIComponent(sub)}`;
                return (
                  <article
                    key={sub}
                    className="rounded-md border border-border bg-surface p-4 sm:p-5"
                  >
                    <Link
                      href={subHref}
                      aria-label={`Otwórz bazę zadań z tematem ${formatSubTag(sub)}`}
                      className="mb-2 flex items-center justify-between gap-3 rounded-sm hover:bg-chip/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <h3 className="text-sm font-medium text-ink hover:text-accent-ink">
                        {formatSubTag(sub)}
                      </h3>
                      <span className="text-sm font-semibold tabular-nums text-ink">
                        {maxPoints > 0
                          ? `${Math.round((awardedPoints / maxPoints) * 100)}% pkt.`
                          : "—"}
                      </span>
                    </Link>
                    <ProgressBar
                      value={maxPoints > 0 ? (awardedPoints / maxPoints) * 100 : 0}
                      variant="accent"
                      height="sm"
                      aria-label={`Postęp punktowy w temacie ${formatSubTag(sub)}`}
                      className="mb-3"
                    />
                    <TaskTileStrip tiles={tiles} showContext />
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
