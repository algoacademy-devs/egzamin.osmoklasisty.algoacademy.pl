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

/** WBITE — count of distinct task attempts in last 7 days. */
function computeTasksLast7Days(attempts: StoredAttempt[]): number {
  const cutoff = Date.now() - 7 * MS_PER_DAY;
  return attempts.filter((a) => {
    const t = new Date(a.createdAt).getTime();
    return Number.isFinite(t) && t >= cutoff;
  }).length;
}

/** PUNKTY — sum of pointsAwarded in last 7 days. */
function computePointsLast7Days(attempts: StoredAttempt[]): number {
  const cutoff = Date.now() - 7 * MS_PER_DAY;
  let sum = 0;
  for (const a of attempts) {
    const t = new Date(a.createdAt).getTime();
    if (!Number.isFinite(t) || t < cutoff) continue;
    const score = extractScore(a);
    if (score) sum += score.awarded;
  }
  return sum;
}

export function DashboardStats() {
  const attempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const streak = computeStreak(attempts);
  const tasks7d = computeTasksLast7Days(attempts);
  const points7d = computePointsLast7Days(attempts);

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
      <StatCard label="WBITE" value={tasks7d} sublabel="w tym tygodniu" />
      <StatCard label="PUNKTY" value={points7d} sublabel="w tym tygodniu" />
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
      <div className="mt-1 font-serif text-[28px] leading-none tabular-nums text-ink">
        {value}
      </div>
      <div className="mt-1 text-[10px] text-ink-subtle">{sublabel}</div>
    </div>
  );
}
