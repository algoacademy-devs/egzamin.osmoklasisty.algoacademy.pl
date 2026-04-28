"use client";

import Link from "next/link";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";

export interface FeedCardResultProps {
  result: NormalizedGradeResult;
  taskId: string;
  onContinue?: () => void;
}

function tone(awarded: number, max: number): "ok" | "warn" | "bad" {
  if (max === 0) return "warn";
  const pct = awarded / max;
  if (pct >= 0.8) return "ok";
  if (pct >= 0.4) return "warn";
  return "bad";
}

const TONE_BG: Record<"ok" | "warn" | "bad", string> = {
  ok: "bg-accent-soft text-accent-ink",
  warn: "bg-chip text-ink",
  bad: "bg-chip text-ink-muted",
};

export function FeedCardResult({
  result,
  taskId,
  onContinue,
}: FeedCardResultProps) {
  const awarded = result.pointsAwarded ?? 0;
  const max = result.maxPoints ?? 0;
  const t = tone(awarded, max);

  return (
    <div className="flex flex-col gap-4 px-5 pb-5 sm:px-8">
      <div
        className={`rounded-sm border border-border px-4 py-3 ${TONE_BG[t]}`}
      >
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-3xl tabular-nums">
            {awarded}
            <span className="text-ink-subtle"> / {max}</span>
          </span>
          <span className="text-sm">pkt</span>
        </div>
        {result.summary && (
          <p className="mt-1 text-sm leading-relaxed">{result.summary}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onContinue}
          className="rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
        >
          Następne zadanie
        </button>
        <Link
          href={`/task/${taskId}`}
          className="rounded-pill border border-border bg-surface px-4 py-2.5 text-sm text-ink-muted hover:text-ink"
        >
          Szczegóły zadania
        </Link>
      </div>
    </div>
  );
}

export default FeedCardResult;
