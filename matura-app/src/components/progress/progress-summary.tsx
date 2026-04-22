"use client";

import { useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import ProgressBar from "@/components/ui/progress-bar";
import { FireIcon } from "@/components/ui/icons";
import type { TaskListItem } from "@/lib/types";

/**
 * Readiness hero — Chunk 3-E.
 *
 * Flat `bg-accent-soft` per MISMATCH-005 (Pass D no-gradient rule). Displays:
 * - Large serif % "gotowość"
 * - ProgressBar with goalMarker at 80%
 * - "Cel: 80% · do celu brakuje X pp" caption
 * - Streak row (MISMATCH-010, additive, pure function over attempts)
 *
 * "Gotowość" is derived from overall % across latest attempt per task —
 * reuses the same `extractScore` field-name invariants that drive the old
 * summary and the Elo system. This is presentation of existing numbers,
 * not a new formula.
 */

const READINESS_GOAL = 80;

export interface ProgressSummaryProps {
  tasks: TaskListItem[];
}

// Pure helper: count consecutive days up to today with >=1 attempt.
// Local to this file per Chunk 3-E spec (no src/lib/stats.ts yet).
function computeStreak(attempts: StoredAttempt[]): number {
  if (attempts.length === 0) return 0;

  const days = new Set<string>();
  for (const attempt of attempts) {
    const date = new Date(attempt.createdAt);
    if (Number.isNaN(date.getTime())) continue;
    // Local date yyyy-mm-dd — don't cross midnight UTC.
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    days.add(key);
  }

  const today = new Date();
  let streak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Allow today to be absent; start counting from yesterday if today has nothing.
  // (Otherwise solving at 23:59 vs 00:01 feels unfair.)
  const todayKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
  if (!days.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  for (let i = 0; i < 365; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (!days.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

// `tasks` kept in the prop interface for caller compatibility with the
// previous API; the readiness metric is derived purely from attempts.
export function ProgressSummary(_props: ProgressSummaryProps) {
  void _props;
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  // Latest attempt per task → overall %.
  const latestByTask = new Map<string, StoredAttempt>();
  for (const attempt of attempts) {
    const existing = latestByTask.get(attempt.taskId);
    if (!existing || attempt.createdAt > existing.createdAt) {
      latestByTask.set(attempt.taskId, attempt);
    }
  }

  let awarded = 0;
  let max = 0;
  for (const attempt of latestByTask.values()) {
    const score = extractScore(attempt);
    if (score) {
      awarded += score.awarded;
      max += score.max;
    }
  }

  const readiness = max > 0 ? Math.round((awarded / max) * 100) : 0;
  const streak = computeStreak(attempts);
  const hasAttempts = attempts.length > 0;
  const gap = Math.max(0, READINESS_GOAL - readiness);

  return (
    <section
      aria-label="Gotowość do matury"
      className="rounded-md bg-accent-soft p-5 sm:p-7"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Szacowana gotowość
        </span>
        <span className="text-[11px] text-ink-muted tabular-nums">
          Cel:{" "}
          <span className="font-medium text-ink">{READINESS_GOAL}%</span>
        </span>
      </div>

      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="font-serif tabular-nums text-5xl leading-none text-ink sm:text-6xl">
          {readiness}
        </span>
        <span className="font-serif text-2xl text-ink-muted sm:text-3xl">
          %
        </span>
        {streak > 0 && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-accent-ink tabular-nums">
            <FireIcon width={14} height={14} />
            {streak} {streak === 1 ? "dzień" : "dni"} z rzędu
          </span>
        )}
      </div>

      <div className="mt-4">
        <ProgressBar
          value={readiness}
          variant="accent"
          height="md"
          goalMarker={READINESS_GOAL}
          aria-label={`Gotowość: ${readiness} procent, cel ${READINESS_GOAL} procent`}
        />
      </div>

      <p className="mt-3 text-xs leading-snug text-ink-muted">
        {hasAttempts ? (
          gap > 0 ? (
            <>
              Do celu brakuje{" "}
              <b className="tabular-nums text-ink">{gap} pkt procentowych</b>.
              Skup się na najsłabszych tematach poniżej.
            </>
          ) : (
            <>Osiągnięto cel — trzymaj tempo i rozwiązuj codziennie.</>
          )
        ) : (
          <>Rozwiąż pierwsze zadanie, żeby zobaczyć swoją gotowość.</>
        )}
      </p>
    </section>
  );
}
