"use client";

import { useSyncExternalStore } from "react";
import { AttemptSourceBadge } from "@/components/ui/attempt-source-badge";
import { MathText } from "@/components/math-text";
import Collapsible from "@/components/ui/collapsible";
import { StatusDot } from "@/components/ui/status-dot";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";

/**
 * Previous-attempts list on the task detail page.
 *
 * Chunk 3-C reskin: restyled to the handoff visual system (warm OKLCH cream,
 * token-driven surfaces, <StatusDot> per-attempt). The logic is untouched —
 * this still subscribes to the localStorage attempts store via
 * `useSyncExternalStore`, filters to this `taskId`, and renders newest first.
 * The cross-tab sync via `ATTEMPTS_UPDATED_EVENT` flows through unchanged.
 */

function formatRelativeOrDate(timestamp: string): string {
  try {
    const then = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - then.getTime();
    const diffMin = Math.round(diffMs / 60_000);
    const diffHr = Math.round(diffMs / 3_600_000);
    const diffDay = Math.round(diffMs / 86_400_000);

    if (diffMs < 60_000) return "przed chwilą";
    if (diffMin < 60) return `${diffMin} min temu`;
    if (diffHr < 24) return `${diffHr} godz. temu`;
    if (diffDay === 1) return "wczoraj";
    if (diffDay < 7) return `${diffDay} dni temu`;

    return new Intl.DateTimeFormat("pl-PL", {
      day: "numeric",
      month: "short",
    }).format(then);
  } catch {
    return timestamp;
  }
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
    return v.filter(
      (item): item is string =>
        typeof item === "string" && item.trim().length > 0,
    );
  }

  return {
    pointsAwarded: asNumber(
      r.points_awarded ?? r.pointsAwarded ?? r.awarded_points,
    ),
    maxPoints: asNumber(r.max_points ?? r.maxPoints),
    summary: asString(r.summary),
    errors: asStringArray(r.mistakes_found ?? r.errors),
    strengths: asStringArray(r.strengths),
  };
}

function statusForRatio(
  ratio: number | undefined,
): "ok" | "warn" | "bad" | "neutral" {
  if (ratio === undefined || !Number.isFinite(ratio)) return "neutral";
  if (ratio >= 0.8) return "ok";
  if (ratio >= 0.4) return "warn";
  return "bad";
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
    typeof result.maxPoints === "number" &&
    result.maxPoints > 0;

  const ratio = hasScore
    ? result.pointsAwarded! / result.maxPoints!
    : undefined;
  const percent = ratio !== undefined ? Math.round(ratio * 100) : undefined;
  const status = statusForRatio(ratio);

  const scoreText = hasScore
    ? `${result.pointsAwarded}/${result.maxPoints} pkt`
    : "— pkt";

  return (
    <details
      className="group rounded-sm border border-border bg-surface"
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
        <StatusDot variant={status} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            {formatRelativeOrDate(attempt.createdAt)}
            <AttemptSourceBadge source={attempt.source} />
          </div>
          <div className="mt-0.5 truncate text-xs text-ink-subtle">
            {attempt.fileName}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-sm font-semibold text-ink tabular-nums">
            {scoreText}
          </span>
          {percent !== undefined && (
            <span className="text-xs text-ink-subtle tabular-nums">
              {percent}%
            </span>
          )}
        </div>
      </summary>

      <div className="space-y-3 border-t border-border px-4 py-3 text-sm leading-6 text-ink-muted">
        {result.summary ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
              Podsumowanie
            </div>
            <p className="mt-1 text-ink">
              <MathText text={result.summary} />
            </p>
          </div>
        ) : null}

        {result.errors.length > 0 ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
              Błędy
            </div>
            <ul className="mt-1 space-y-1">
              {result.errors.map((item) => (
                <li key={item}>
                  • <MathText text={item} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.strengths.length > 0 ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
              Co było dobre
            </div>
            <ul className="mt-1 space-y-1">
              {result.strengths.map((item) => (
                <li key={item}>
                  • <MathText text={item} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {!result.summary &&
        result.errors.length === 0 &&
        result.strengths.length === 0 ? (
          <p className="text-xs text-ink-subtle">
            Brak zapisanego feedbacku dla tej próby.
          </p>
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
    return (
      <div className="rounded-md border border-border bg-surface px-4 py-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
          Twoje próby
        </p>
        <p className="mt-2 text-sm text-ink-muted">Nie rozwiązano jeszcze.</p>
      </div>
    );
  }

  return (
    <Collapsible
      defaultOpen
      variant="card"
      title={
        <span className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
            Twoje próby
          </span>
        </span>
      }
      headerMeta={
        <span className="tabular-nums">
          {attempts.length}{" "}
          {/* Polish pluralization: 1 → próba, 2-4 (excl. 12-14) → próby,
              else → prób. Matches filter-sheet "zadanie/zadania/zadań". */}
          {attempts.length === 1
            ? "próba"
            : attempts.length % 10 >= 2 &&
                attempts.length % 10 <= 4 &&
                (attempts.length % 100 < 10 || attempts.length % 100 >= 20)
              ? "próby"
              : "prób"}
        </span>
      }
    >
      <div className="space-y-2">
        {attempts.map((attempt, index) => (
          <AttemptCard
            key={attempt.id}
            attempt={attempt}
            defaultOpen={index === 0}
          />
        ))}
      </div>
    </Collapsible>
  );
}

/** Tiny summary-count component for the 2×2 meta grid on the task detail page.
 *  Pass `compact` for the sidebar dl row (inline, text-lg, no subtitle). */
export function TaskAttemptsCount({ taskId, compact }: { taskId: string; compact?: boolean }) {
  const allAttempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const attempts = allAttempts.filter((a) => a.taskId === taskId);
  const best = attempts
    .map((a) => {
      const r = normalizeResult(a.result);
      if (
        typeof r.pointsAwarded === "number" &&
        typeof r.maxPoints === "number" &&
        r.maxPoints > 0
      ) {
        return { awarded: r.pointsAwarded, max: r.maxPoints };
      }
      return null;
    })
    .filter((x): x is { awarded: number; max: number } => x !== null)
    .reduce<{ awarded: number; max: number } | null>((acc, cur) => {
      if (!acc) return cur;
      return cur.awarded / cur.max > acc.awarded / acc.max ? cur : acc;
    }, null);

  if (compact) {
    return (
      <span className="text-right">
        <span className="block font-serif text-lg leading-none tabular-nums text-ink">
          {attempts.length}
        </span>
        {best ? (
          <span className="mt-0.5 block text-xs text-ink-subtle tabular-nums">
            najlepiej {best.awarded}/{best.max} pkt
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <>
      <div className="mt-auto pt-2 font-serif text-3xl leading-none tabular-nums text-ink">
        {attempts.length}
      </div>
      <div className="mt-1 text-xs text-ink-subtle tabular-nums">
        {best
          ? `najlepiej ${best.awarded}/${best.max} pkt`
          : attempts.length === 0
            ? "brak prób"
            : "brak wyniku"}
      </div>
    </>
  );
}
