"use client";

import { useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { FireIcon } from "@/components/ui/icons";

/**
 * Dashboard stats triptych — SERIA / WBITE / PUNKTY.
 *
 * Three stat cards rendered across the top of the Home dashboard view. Reads
 * attempts from localStorage via `useSyncExternalStore` so cross-tab sync
 * updates the numbers live.
 *
 * All three helpers are local to this file (per Chunk 3-B brief: do NOT create
 * a new src/lib/stats.ts). Phase 4 polish can factor out if shared with /progress.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toDayKey(iso: string): string {
  // Use local-date day key so "today" matches the user's wall clock.
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayKey(): string {
  return toDayKey(new Date().toISOString());
}

/**
 * SERIA — consecutive days (incl. today) with ≥1 attempt.
 * If today has no attempt but yesterday does, we still count from yesterday
 * (common UX: streak survives until the student misses a full day).
 */
function computeStreak(attempts: StoredAttempt[]): number {
  if (attempts.length === 0) return 0;

  const activeDays = new Set<string>();
  for (const a of attempts) {
    const key = toDayKey(a.createdAt);
    if (key) activeDays.add(key);
  }

  if (activeDays.size === 0) return 0;

  // Walk back from today; if today missing, start at yesterday.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = todayKey();

  let cursor = today;
  if (!activeDays.has(todayStr)) {
    cursor = new Date(today.getTime() - MS_PER_DAY);
  }

  let streak = 0;
  while (true) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    const key = `${y}-${m}-${day}`;
    if (!activeDays.has(key)) break;
    streak += 1;
    cursor = new Date(cursor.getTime() - MS_PER_DAY);
  }
  return streak;
}

/**
 * WBITE — count of distinct tasks the student has ever attempted.
 * Per GAP_AUDIT A-002: the handoff intent is cumulative ("z 541 zadań"), not
 * a 7-day rolling window. The 7-day variant undersold progress on day 1 and
 * drifted the dashboard's semantics from "how far am I in my journey" to
 * "how busy was this week."
 */
function computeDistinctTasksAttempted(attempts: StoredAttempt[]): number {
  const seen = new Set<string>();
  for (const a of attempts) {
    if (a.taskId) seen.add(a.taskId);
  }
  return seen.size;
}

/**
 * PUNKTY — sum of the student's best awarded points across every attempted
 * task (best-per-task, not total-attempts). Cumulative per GAP_AUDIT A-002.
 */
function computeBestPointsCumulative(attempts: StoredAttempt[]): number {
  const bestByTask = new Map<string, number>();
  for (const a of attempts) {
    if (!a.taskId) continue;
    const score = extractScore(a);
    if (!score) continue;
    const prev = bestByTask.get(a.taskId) ?? 0;
    if (score.awarded > prev) {
      bestByTask.set(a.taskId, score.awarded);
    }
  }
  let sum = 0;
  for (const v of bestByTask.values()) sum += v;
  return sum;
}

export function DashboardStats() {
  const attempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const streak = computeStreak(attempts);
  const tasksTotal = computeDistinctTasksAttempted(attempts);
  const pointsTotal = computeBestPointsCumulative(attempts);

  return (
    <div className="grid grid-cols-3 gap-2">
      <StatCard
        label={
          <span className="inline-flex items-center gap-1">
            <FireIcon
              width={12}
              height={12}
              className="text-accent"
              aria-hidden="true"
            />
            SERIA
          </span>
        }
        value={streak}
        sublabel="dni z rzędu"
      />
      <StatCard label="WBITE" value={tasksTotal} sublabel="z 541 zadań" />
      <StatCard label="PUNKTY" value={pointsTotal} sublabel="łącznie" />
    </div>
  );
}

function StatCard({
  label,
  value,
  sublabel,
}: {
  label: React.ReactNode;
  value: number;
  sublabel: string;
}) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
        {label}
      </div>
      <div className="mt-1 font-serif text-[22px] leading-none tabular-nums text-ink sm:text-[28px]">
        {value}
      </div>
      <div className="mt-1 text-[10px] text-ink-subtle">{sublabel}</div>
    </div>
  );
}
