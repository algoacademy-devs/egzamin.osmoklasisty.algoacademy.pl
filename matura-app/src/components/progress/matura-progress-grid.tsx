"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { bestScorePercent } from "@/lib/score";
import Chip from "@/components/ui/chip";
import ProgressBar from "@/components/ui/progress-bar";
import { ChevronRightIcon } from "@/components/ui/icons";
import { useTargetLevel } from "@/components/progress/progress-tracker";
import type { Level, TaskListItem } from "@/lib/types";

/**
 * Per-matura progress grid — GAP_AUDIT residual.
 *
 * Restores the "Twoje matury" section dropped during the Chunk 3-E redesign.
 * Groups the 541 static tasks by `(source_year, source_level)` into 22 cards
 * (11 years × PP/PR), each showing solved/total + solved % + average best
 * score % across solved tasks. Whole card is a Link to `/zadania` with the
 * matching level + year filters pre-applied.
 *
 * Respects the shared `matura:target-level` localStorage key via
 * `useTargetLevel` (same hook used by ProgressSummary + ProgressTracker +
 * ProgressSidebar). Filtering is presentation-only — attempts are never
 * mutated, the task universe (`src/lib/tasks.ts`) is never modified.
 *
 * The grid ALSO functions as a browser: even with zero attempts, all cards
 * render in a "Nie zaczęto" state so students can discover which maturas
 * exist before they've solved anything.
 */

export interface MaturaProgressGridProps {
  tasks: TaskListItem[];
}

type GroupKey = `${Level}-${number}`;

interface MaturaGroup {
  year: number;
  level: Level;
  taskIds: string[];
}

interface MaturaStat {
  year: number;
  level: Level;
  total: number;
  solved: number;
  solvedPercent: number;
  avgPercent: number | null;
}

function groupTasks(tasks: TaskListItem[]): MaturaGroup[] {
  const groups = new Map<GroupKey, MaturaGroup>();
  for (const task of tasks) {
    const key: GroupKey = `${task.source_level}-${task.source_year}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        year: task.source_year,
        level: task.source_level,
        taskIds: [],
      };
      groups.set(key, group);
    }
    group.taskIds.push(task.id);
  }
  return Array.from(groups.values());
}

function sortGroups(groups: MaturaGroup[]): MaturaGroup[] {
  // Newest year first; within year, PP before PR.
  return [...groups].sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    if (a.level === b.level) return 0;
    return a.level === "PP" ? -1 : 1;
  });
}

function buildStats(
  groups: MaturaGroup[],
  attemptsByTask: Map<string, StoredAttempt[]>,
): MaturaStat[] {
  return groups.map((group) => {
    const total = group.taskIds.length;
    let solved = 0;
    let percentSum = 0;
    let percentCount = 0;

    for (const id of group.taskIds) {
      const taskAttempts = attemptsByTask.get(id);
      if (!taskAttempts || taskAttempts.length === 0) continue;
      solved += 1;
      const best = bestScorePercent(taskAttempts);
      // Skip tasks with no scoreable attempt (e.g., only attempts where
      // `max_points === 0` — bestScorePercent returns null).
      if (best !== null) {
        percentSum += best;
        percentCount += 1;
      }
    }

    const solvedPercent =
      total > 0 ? Math.round((solved / total) * 100) : 0;
    const avgPercent =
      percentCount > 0 ? Math.round(percentSum / percentCount) : null;

    return {
      year: group.year,
      level: group.level,
      total,
      solved,
      solvedPercent,
      avgPercent,
    };
  });
}

function buildHref(level: Level, year: number): string {
  const params = new URLSearchParams();
  params.set("view", "browser");
  params.set("level", level);
  params.set("year", String(year));
  params.set("sort", "year");
  params.set("dir", "desc");
  return `/zadania?${params.toString()}`;
}

export function MaturaProgressGrid({ tasks }: MaturaProgressGridProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );
  const level = useTargetLevel();

  const stats = useMemo(() => {
    // Level filter honoured at the task-universe level so "solved / total"
    // denominators stay honest (PP-only view hides PR maturas entirely).
    const filteredTasks =
      level === "all"
        ? tasks
        : tasks.filter((t) => t.source_level === level);

    // Bucket attempts by taskId ONCE for O(T + A) complexity.
    const attemptsByTask = new Map<string, StoredAttempt[]>();
    for (const attempt of attempts) {
      const bucket = attemptsByTask.get(attempt.taskId);
      if (bucket) {
        bucket.push(attempt);
      } else {
        attemptsByTask.set(attempt.taskId, [attempt]);
      }
    }

    const groups = sortGroups(groupTasks(filteredTasks));
    return buildStats(groups, attemptsByTask);
  }, [tasks, attempts, level]);

  if (stats.length === 0) {
    return null;
  }

  return (
    <section aria-label="Matury z poprzednich lat" className="space-y-3">
      {/* Heading + sub-label trimmed 2026-04-23 per founder feedback —
          "Twoje matury" was misleading (they're not the student's — they're
          past CKE matury available for practice) and "Postęp z każdej
          sesji CKE — PP + PR z lat 2015-2025" was CKE/metadata bloat
          restating info visible on each card. */}
      <h2 className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Matury z poprzednich lat
      </h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <MaturaCard key={`${stat.level}-${stat.year}`} stat={stat} />
        ))}
      </div>
    </section>
  );
}

function MaturaCard({ stat }: { stat: MaturaStat }) {
  const href = buildHref(stat.level, stat.year);
  const hasSolved = stat.solved > 0;

  return (
    <Link
      href={href}
      aria-label={`Matura ${stat.level} ${stat.year} — ${stat.solved} z ${stat.total} zadań rozwiązanych`}
      className="group flex flex-col gap-3 rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-visible:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <div className="flex items-center justify-between gap-2">
        <Chip variant={stat.level === "PP" ? "solid" : "neutral"} size="sm">
          {stat.level}
        </Chip>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {stat.year}
        </span>
      </div>

      <div className="flex items-baseline gap-1.5">
        <span className="font-serif tabular-nums text-2xl leading-none text-ink">
          {stat.solved}
        </span>
        <span className="text-sm text-ink-subtle tabular-nums">
          / {stat.total}
        </span>
        <span className="ml-1 text-xs text-ink-subtle">zadań</span>
      </div>

      <ProgressBar
        value={stat.solvedPercent}
        variant="accent"
        height="sm"
        aria-label={`${stat.solvedPercent} procent zadań rozwiązanych`}
      />

      <div className="text-xs text-ink-muted tabular-nums">
        {hasSolved && stat.avgPercent !== null ? (
          <>
            Średnio{" "}
            <span className="font-medium text-ink">{stat.avgPercent}%</span>
          </>
        ) : (
          <span className="text-ink-subtle">Nie zaczęto</span>
        )}
      </div>

      <div className="mt-auto flex items-center gap-1 pt-1 text-xs text-ink-subtle transition-colors group-hover:text-ink-muted">
        <span>Zobacz zadania</span>
        <ChevronRightIcon width={12} height={12} aria-hidden="true" />
      </div>
    </Link>
  );
}

export default MaturaProgressGrid;
