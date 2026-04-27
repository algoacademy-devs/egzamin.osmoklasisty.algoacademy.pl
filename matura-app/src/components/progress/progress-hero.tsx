"use client";

import { useMemo, useSyncExternalStore } from "react";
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

/**
 * Top-of-fold summary shown above the view toggle: hero card with
 * headline pills + 3 stat cards (Rozwiązane / Średni wynik / Najsłabszy temat).
 *
 * Uses `useTargetLevel()` so PP/PR filter carries through from home.
 */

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

function computeStats(
  tasks: TaskListItem[],
  attempts: StoredAttempt[],
): HeroStats {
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

  // Weakest sub-tag: only among sub-tags with at least one attempt —
  // otherwise every untouched sub-tag ties at 0% and picking a "weakest"
  // would be arbitrary.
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

  return { solved, total, solvedPercent, avgPercent, weakestSubTag, weakestElo };
}

const PILL_BY_BAND = {
  none: "bg-chip text-ink-muted",
  bad: "bg-bad-soft text-bad",
  warn: "bg-warn-soft text-warn",
  high: "bg-highlight-soft text-[#8a6d00]",
  ok: "bg-ok-soft text-ok",
} as const;

export function ProgressHero({ tasks }: ProgressHeroProps) {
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
  const levelAttempts = useMemo(() => {
    if (level === "all") return attempts;
    const ids = new Set(levelTasks.map((t) => t.id));
    return attempts.filter((a) => ids.has(a.taskId));
  }, [attempts, levelTasks, level]);

  const stats = useMemo(
    () => computeStats(levelTasks, levelAttempts),
    [levelTasks, levelAttempts],
  );

  const pill = PILL_BY_BAND[percentBand(stats.solvedPercent)];

  return (
    <div className="hidden sm:block sm:space-y-4">
      <section
        aria-label="Podsumowanie postępu"
        className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-surface p-5 sm:p-6"
      >
        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
            Twój postęp
          </div>
          <h2 className="mt-1 font-serif text-2xl leading-tight tracking-tight text-ink">
            Podsumowanie nauki
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-pill bg-chip px-3 py-1 text-xs font-medium text-ink-muted tabular-nums">
            {stats.solved}/{stats.total} zadań
          </span>
          <span
            className={`rounded-pill px-3 py-1 text-xs font-semibold tabular-nums ${pill}`}
          >
            {stats.solvedPercent}%
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard eyebrow="Rozwiązane">
          <div className="flex items-baseline gap-1">
            <span className="font-serif tabular-nums text-3xl leading-none text-ink">
              {stats.solved}
            </span>
            <span className="text-base text-ink-subtle tabular-nums">
              /{stats.total}
            </span>
          </div>
        </StatCard>

        <StatCard eyebrow="Średni wynik">
          <span className="font-serif tabular-nums text-3xl leading-none text-ink">
            {stats.avgPercent !== null ? `${stats.avgPercent}%` : "—"}
          </span>
        </StatCard>

        <StatCard eyebrow="Najsłabszy temat">
          {stats.weakestSubTag ? (
            <>
              <div className="font-serif text-base leading-tight text-ink text-pretty">
                {formatSubTag(stats.weakestSubTag)}
              </div>
              {stats.weakestElo !== null ? (
                <div className="mt-1 text-[11px] text-ink-subtle tabular-nums">
                  Elo: {stats.weakestElo}
                </div>
              ) : null}
            </>
          ) : (
            <span className="font-serif text-base text-ink-subtle">—</span>
          )}
        </StatCard>
      </div>
    </div>
  );
}

function StatCard({
  eyebrow,
  children,
}: {
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-surface p-4 sm:p-5">
      <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        {eyebrow}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}
