"use client";

import { useMemo, useSyncExternalStore } from "react";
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
import { useTargetLevel } from "@/components/progress/progress-tracker";

/** Readiness tone derivation — shared with ReadinessSidebar.
 *
 * Per GAP_AUDIT B-016: a pale-green readiness at 15% reads "you're fine",
 * which is emotionally wrong 16 days before the exam. Shift to warn (amber)
 * in the 40-79 band and bad (terracotta) below 40. Green is reserved for
 * ≥80% — the goal band.
 */
export type ReadinessTone = "bad" | "warn" | "ok";

export function readinessTone(percent: number): ReadinessTone {
  if (percent < 40) return "bad";
  if (percent < 80) return "warn";
  return "ok";
}

export function readinessToneClasses(tone: ReadinessTone): {
  bg: string;
  num: string;
  pct: string;
  variant: "accent" | "ok" | "warn" | "bad";
} {
  switch (tone) {
    case "bad":
      // bad-ink not in token set; text-bad on bad-soft is AA readable.
      return {
        bg: "bg-bad-soft",
        num: "text-bad",
        pct: "text-bad",
        variant: "bad",
      };
    case "warn":
      return {
        bg: "bg-warn-soft",
        num: "text-warn",
        pct: "text-warn",
        variant: "warn",
      };
    case "ok":
    default:
      return {
        bg: "bg-ok-soft",
        num: "text-accent-ink",
        pct: "text-accent-ink",
        variant: "ok",
      };
  }
}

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
export function ProgressSummary({ tasks }: ProgressSummaryProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );
  const level = useTargetLevel();

  // Filter attempts by the selected PP/PR/All target level. Attempts whose
  // taskId isn't in the filtered task set are dropped. This mirrors the
  // tracker's behaviour so hero, sidebar, and mastery list stay in sync.
  const filteredAttempts = useMemo(() => {
    if (level === "all") return attempts;
    const allowed = new Set(
      tasks.filter((t) => t.source_level === level).map((t) => t.id),
    );
    return attempts.filter((a) => allowed.has(a.taskId));
  }, [attempts, tasks, level]);

  // Latest attempt per task → overall %.
  const latestByTask = new Map<string, StoredAttempt>();
  for (const attempt of filteredAttempts) {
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
  const streak = computeStreak(filteredAttempts);
  const hasAttempts = filteredAttempts.length > 0;
  const gap = Math.max(0, READINESS_GOAL - readiness);

  // Before any attempts exist we keep the old neutral accent-soft tone —
  // switching directly to "bad" tone at 0% would feel hostile for a new
  // user who hasn't solved anything yet.
  const tone: ReadinessTone | "neutral" = hasAttempts
    ? readinessTone(readiness)
    : "neutral";
  const toneClasses =
    tone === "neutral"
      ? {
          bg: "bg-accent-soft",
          num: "text-ink",
          pct: "text-ink-muted",
          variant: "accent" as const,
        }
      : readinessToneClasses(tone);

  return (
    <section
      aria-label="Gotowość do matury"
      className={`rounded-md p-5 sm:p-7 ${toneClasses.bg}`}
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
        {hasAttempts ? (
          <>
            <span
              className={`font-serif tabular-nums text-4xl leading-none sm:text-5xl lg:text-6xl ${toneClasses.num}`}
            >
              {readiness}
            </span>
            <span className={`font-serif text-xl sm:text-2xl lg:text-3xl ${toneClasses.pct}`}>
              %
            </span>
          </>
        ) : (
          // Before any attempts: show a dashed placeholder instead of "0%"
          // so the surface doesn't read as "you tried and failed".
          <span
            aria-label="Brak danych — rozwiąż pierwsze zadanie"
            className={`font-serif tabular-nums text-4xl leading-none sm:text-5xl lg:text-6xl ${toneClasses.num}`}
          >
            —
          </span>
        )}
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
          variant={toneClasses.variant}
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
          <>
            <b className="text-ink">Gotów na pierwszą próbę?</b> Wybierz
            zadanie i sprawdź, gdzie już jesteś.
          </>
        )}
      </p>
    </section>
  );
}
