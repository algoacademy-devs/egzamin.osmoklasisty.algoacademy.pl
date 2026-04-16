"use client";

import { useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";

function formatTimestamp(timestamp: string): string {
  try {
    return new Intl.DateTimeFormat("pl-PL", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp));
  } catch {
    return timestamp;
  }
}

function scoreColorClass(awarded: number, max: number): string {
  const ratio = awarded / max;
  if (ratio >= 0.8) return "text-emerald-700 bg-emerald-50 border-emerald-200";
  if (ratio >= 0.5) return "text-amber-800 bg-amber-50 border-amber-200";
  return "text-rose-800 bg-rose-50 border-rose-200";
}

type NormalizedResult = {
  pointsAwarded: number | undefined;
  maxPoints: number | undefined;
  summary: string | undefined;
  errors: string[];
  strengths: string[];
};

function normalizeResult(raw: unknown): NormalizedResult {
  if (typeof raw !== "object" || raw === null) {
    return {
      pointsAwarded: undefined,
      maxPoints: undefined,
      summary: undefined,
      errors: [],
      strengths: [],
    };
  }

  const r = raw as Record<string, unknown>;

  function asNumber(v: unknown): number | undefined {
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  }

  function asString(v: unknown): string | undefined {
    return typeof v === "string" && v.trim().length > 0 ? v : undefined;
  }

  function asStringArray(v: unknown): string[] {
    if (!Array.isArray(v)) return [];
    return v.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  }

  return {
    pointsAwarded: asNumber(r.points_awarded ?? r.pointsAwarded ?? r.awarded_points),
    maxPoints: asNumber(r.max_points ?? r.maxPoints),
    summary: asString(r.summary),
    errors: asStringArray(r.mistakes_found ?? r.errors),
    strengths: asStringArray(r.strengths),
  };
}

function AttemptCard({
  attempt,
  defaultOpen,
}: {
  attempt: StoredAttempt;
  defaultOpen: boolean;
}) {
  const result = normalizeResult(attempt.result);
  const hasScore =
    typeof result.pointsAwarded === "number" &&
    typeof result.maxPoints === "number";

  const scoreText = hasScore
    ? `${result.pointsAwarded}/${result.maxPoints} pkt`
    : "— pkt";

  const colorClass =
    hasScore && result.maxPoints! > 0
      ? scoreColorClass(result.pointsAwarded!, result.maxPoints!)
      : "text-zinc-700 bg-zinc-100 border-zinc-200";

  return (
    <details
      className="group rounded-[1.25rem] border border-zinc-200 bg-zinc-50 px-4 py-4"
      open={defaultOpen}
    >
      <summary className="cursor-pointer list-none">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-medium text-zinc-950">
              {formatTimestamp(attempt.createdAt)}
            </div>
            <div className="mt-1 text-sm text-zinc-500">{attempt.fileName}</div>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${colorClass}`}
          >
            {scoreText}
          </span>
        </div>
      </summary>

      <div className="mt-4 space-y-3 text-sm leading-7 text-zinc-700">
        {result.summary ? (
          <div className="rounded-[1rem] bg-white px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Podsumowanie
            </div>
            <p className="mt-1">{result.summary}</p>
          </div>
        ) : null}

        {result.errors.length > 0 ? (
          <div className="rounded-[1rem] bg-white px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Błędy
            </div>
            <ul className="mt-2 space-y-1">
              {result.errors.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.strengths.length > 0 ? (
          <div className="rounded-[1rem] bg-white px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Co było dobre
            </div>
            <ul className="mt-2 space-y-1">
              {result.strengths.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </details>
  );
}

export function TaskAttempts({ taskId }: { taskId: string }) {
  const allAttempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const attempts = allAttempts
    .filter((attempt) => attempt.taskId === taskId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (attempts.length === 0) {
    return null;
  }

  return (
    <details className="group rounded-[1.75rem] border border-zinc-200/70 bg-white px-6 py-5 shadow-[0_30px_80px_-56px_rgba(15,23,42,0.4)]">
      <summary className="cursor-pointer list-none text-lg font-semibold text-zinc-950">
        Poprzednie próby
        <span className="ml-3 text-sm font-medium text-zinc-500 transition group-open:text-zinc-700">
          {attempts.length} {attempts.length === 1 ? "ocena" : "ocen"}
        </span>
      </summary>

      <div className="mt-4 space-y-3">
        {attempts.map((attempt, index) => (
          <AttemptCard
            key={attempt.id}
            attempt={attempt}
            defaultOpen={index === 0}
          />
        ))}
      </div>
    </details>
  );
}
