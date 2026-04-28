"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import { formatSubTag } from "@/lib/task-presentation";
import { useTargetLevel } from "@/components/progress/progress-tracker";
import { percentBand } from "@/components/progress/task-tile";
import type { SubTag, TaskListItem } from "@/lib/types";
import { ChevronDownIcon } from "../ui/icons";

export interface ProgressHeroProps {
  tasks: TaskListItem[];
}

interface HeroStats {
  solved: number;
  total: number;
  solvedPercent: number;
  avgPercent: number | null;
  weakestSubTag: SubTag | null;
  weakestElo: number | null;
}

/* ---------------- logic unchanged ---------------- */

function latestByTask(attempts: StoredAttempt[]) {
  const map = new Map<string, StoredAttempt>();
  for (const a of attempts) {
    const existing = map.get(a.taskId);
    if (!existing || a.createdAt > existing.createdAt) map.set(a.taskId, a);
  }
  return map;
}

function computeStats(tasks: TaskListItem[], attempts: StoredAttempt[]): HeroStats {
  const latest = latestByTask(attempts);
  const subCounts = new Map<SubTag, { total: number; solved: number }>();

  let solved = 0;
  let sumPct = 0;
  let pctCount = 0;

  for (const task of tasks) {
    const bucket = subCounts.get(task.sub_tag) ?? { total: 0, solved: 0 };
    bucket.total += 1;
    subCounts.set(task.sub_tag, bucket);

    const attempt = latest.get(task.id);
    if (!attempt) continue;
    const score = extractScore(attempt);
    if (!score) continue;

    if (score.awarded === score.max) {
      solved += 1;
      bucket.solved += 1;
    }

    sumPct += (score.awarded / score.max) * 100;
    pctCount += 1;
  }

  const total = tasks.length;
  const solvedPercent = total > 0 ? Math.round((solved / total) * 100) : 0;
  const avgPercent = pctCount > 0 ? Math.round(sumPct / pctCount) : null;

  const attemptedSubs = new Set<SubTag>();
  const tasksById = new Map(tasks.map((t) => [t.id, t]));

  for (const attempt of attempts) {
    const task = tasksById.get(attempt.taskId);
    if (task) attemptedSubs.add(task.sub_tag);
  }

  let weakestSubTag: SubTag | null = null;
  let weakestPct = Number.POSITIVE_INFINITY;

  for (const [sub, { total: t, solved: s }] of subCounts) {
    if (!attemptedSubs.has(sub) || t === 0) continue;

    const pct = (s / t) * 100;
    if (pct < weakestPct) {
      weakestPct = pct;
      weakestSubTag = sub;
    }
  }

  let weakestElo: number | null = null;
  if (weakestSubTag) {
    const lookup = buildTaskLookup(tasks);
    const elos = computeEloRatings(attempts, lookup);
    weakestElo = elos.get(weakestSubTag)?.rating ?? null;
  }

  return {
    solved,
    total,
    solvedPercent,
    avgPercent,
    weakestSubTag,
    weakestElo,
  };
}

/* ---------------- UI ---------------- */

export function ProgressHero({ tasks }: ProgressHeroProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const level = useTargetLevel();
  const [open, setOpen] = useState(false);

  const levelTasks = useMemo(
    () =>
      level === "all" ? tasks : tasks.filter((t) => t.source_level === level),
    [tasks, level],
  );

  const levelAttempts = useMemo(() => {
    if (level === "all") return attempts;
    const ids = new Set(levelTasks.map((t) => t.id));
    return attempts.filter((a) => ids.has(a.taskId));
  }, [attempts, levelTasks, level]);

  const stats = useMemo(
    () => computeStats(levelTasks, levelAttempts),
    [levelTasks, levelAttempts],
  );

  return (
    <div className="space-y-2 w-full">

      {/* HEADER (mobile toggle only) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="lg:hidden flex w-full items-center justify-between rounded-md border border-border bg-surface px-3 py-2.5"
      >
        <span className="text-[12px] font-medium uppercase tracking-[0.12em] text-ink">
          Podsumowanie nauki
        </span>

        <ChevronDownIcon
          className={`text-ink-muted transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* MOBILE DROPDOWN */}
      <div className={`lg:hidden ${open ? "block" : "hidden"}`}>
        <StatsContent stats={stats} />
      </div>

      {/* DESKTOP CARD (always visible) */}
      <div className="hidden lg:block">
        <StatsContent stats={stats} />
      </div>
    </div>
  );
}

/* ---------------- extracted UI (unchanged content) ---------------- */

function StatsContent({ stats }: { stats: HeroStats }) {
  return (
    <div className="rounded-md border border-border bg-surface p-3 flex flex-col sm:flex-row sm:justify-between gap-6">

      {/* 1. SOLVED */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          Rozwiązane zadania
        </span>

        <div className="flex items-baseline gap-2">
          <span className="font-serif text-2xl tabular-nums text-ink">
            {stats.solvedPercent}%
          </span>

          <span className="text-xs text-ink-subtle tabular-nums">
            ({stats.solved} / {stats.total})
          </span>
        </div>
      </div>

      {/* 2. AVG */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          Średni wynik
        </span>

        <span className="font-serif text-2xl tabular-nums text-ink">
          {stats.avgPercent !== null ? `${stats.avgPercent}%` : "—"}
        </span>
      </div>

      {/* 3. WEAKEST */}
      <div className="flex flex-col gap-1 sm:text-right">
        <span className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          Najsłabszy temat
        </span>

        <span className="font-serif text-lg text-ink">
          {stats.weakestSubTag ? formatSubTag(stats.weakestSubTag) : "—"}
        </span>
      </div>
    </div>
  );
}
