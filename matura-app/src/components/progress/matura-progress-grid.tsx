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
import ProgressBar from "@/components/ui/progress-bar";
import {
  TaskTileStrip,
  buildTaskTileData,
  type TaskTileData,
} from "@/components/progress/task-tile";
import { levelLabel } from "@/lib/task-presentation";
import type { Level, TaskListItem } from "@/lib/types";

/**
 * Per-matura progress — restored to match the pre-redesign production shape
 * referenced in `docs/tasks/active/2026-04-23-progress-page-restore.md`.
 *
 * One card per (level, year). Card header: `{PP|PR} {year}` + right-aligned
 * `solved/total`. Body: task-number tile strip, each tile coloured by the
 * latest-attempt score band (see `task-tile.tsx`).
 */

export interface MaturaProgressGridProps {
  tasks: TaskListItem[];
}

type GroupKey = `${Level}-${number}`;

interface MaturaGroup {
  year: number;
  level: Level;
  tasks: TaskListItem[];
}

function groupTasks(tasks: TaskListItem[]): MaturaGroup[] {
  const groups = new Map<GroupKey, MaturaGroup>();
  for (const task of tasks) {
    const key: GroupKey = `${task.source_level}-${task.source_year}`;
    let group = groups.get(key);
    if (!group) {
      group = { year: task.source_year, level: task.source_level, tasks: [] };
      groups.set(key, group);
    }
    group.tasks.push(task);
  }
  // Task numbers can be dotted ("12.1", "14.2") — parseFloat sorts them
  // in the order students see them on the arkusz PDF.
  for (const g of groups.values()) {
    g.tasks.sort(
      (a, b) => Number.parseFloat(a.number) - Number.parseFloat(b.number),
    );
  }
  return Array.from(groups.values());
}

function sortGroups(groups: MaturaGroup[]): MaturaGroup[] {
  return [...groups].sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    if (a.level === b.level) return 0;
    return a.level === "PP" ? -1 : 1;
  });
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

interface MaturaRow {
  year: number;
  level: Level;
  total: number;
  solved: number;
  awardedPoints: number;
  maxPoints: number;
  tiles: TaskTileData[];
}

function buildRows(
  groups: MaturaGroup[],
  latest: Map<string, StoredAttempt>,
): MaturaRow[] {
  return groups.map((group) => {
    let solved = 0;
    let awardedPoints = 0;
    const maxPoints = group.tasks.reduce((sum, t) => sum + t.max_points, 0);
    const tiles: TaskTileData[] = group.tasks.map((task) => {
      const attempt = latest.get(task.id);
      const score = attempt ? extractScore(attempt) : null;
      if (score && score.max > 0 && score.awarded === score.max) solved += 1;
      if (score) awardedPoints += score.awarded;
      return { ...buildTaskTileData(task, score), href: `/solve/${task.id}?from=progress` };
    });
    return {
      year: group.year,
      level: group.level,
      total: group.tasks.length,
      solved,
      awardedPoints,
      maxPoints,
      tiles,
    };
  });
}

export function MaturaProgressGrid({ tasks }: MaturaProgressGridProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );
  const level = useTargetLevel();

  const rows = useMemo(() => {
    const filtered =
      level === "all" ? tasks : tasks.filter((t) => t.source_level === level);
    const groups = sortGroups(groupTasks(filtered));
    return buildRows(groups, latestByTask(attempts));
  }, [tasks, attempts, level]);

  if (rows.length === 0) return null;

  return (
    <section
      aria-label="Postęp wg arkusza"
      className="space-y-4"
    >
      {rows.map((row) => {
        // Mirrors the Wg-tematu card pattern in progress-tracker.tsx:
        // header links to the baza pre-filtered to this arkusz, while
        // the individual task tiles keep going straight to /solve/[id].
        const maturaHref = `/zadania?level=${row.level}&year=${row.year}`;
        return (
          <article
            key={`${row.level}-${row.year}`}
            className="rounded-md border border-border bg-surface p-4 sm:p-5"
          >
            <Link
              href={maturaHref}
              aria-label={`Otwórz bazę zadań z arkusza ${levelLabel(row.level)} ${row.year}`}
              className="mb-2 flex items-center justify-between gap-3 rounded-sm hover:bg-chip/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <h3 className="text-sm font-semibold text-ink hover:text-accent-ink">
                {levelLabel(row.level)} {row.year}
              </h3>
              <span className="text-sm font-semibold tabular-nums text-ink">
                {row.maxPoints > 0
                  ? `${Math.round((row.awardedPoints / row.maxPoints) * 100)}% pkt.`
                  : "—"}
              </span>
            </Link>
            <ProgressBar
              value={row.maxPoints > 0 ? (row.awardedPoints / row.maxPoints) * 100 : 0}
              variant="accent"
              height="sm"
              aria-label={`Postęp punktowy w matura ${row.level} ${row.year}`}
              className="mb-3"
            />
            <TaskTileStrip tiles={row.tiles} />
          </article>
        );
      })}
    </section>
  );
}

export default MaturaProgressGrid;
