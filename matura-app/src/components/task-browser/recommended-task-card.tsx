"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import {
  buildTaskLookup,
  computeEloRatings,
} from "@/lib/ratings";
import { selectNextTasks, type SelectableTask } from "@/lib/task-selection";
import { formatSubTag } from "@/lib/task-presentation";
import type { TaskListItem } from "@/lib/types";
import Chip from "@/components/ui/chip";
import { ArrowRightIcon, SparkIcon } from "@/components/ui/icons";

/**
 * Recommended task card — Chunk 3-B (handoff redesign).
 *
 * Replaces the visual shell of the old `NextTaskButton`. The Elo selection logic
 * is identical (reads attempts + tasks, computes per-subtag ratings, picks the
 * weakest-subtag candidate). Only the chrome around the top suggestion changes.
 *
 * Per MISMATCH-005 in the plan: the handoff renders this card with a diagonal
 * gradient `linear-gradient(135deg, var(--surface), oklch(0.99 0.02 70))`. Pass D
 * bans gradients. We use solid `bg-surface` with `border-accent-soft` (warm tinted
 * border) to still signal "this is the recommended path" without the gradient.
 */

export interface RecommendedTaskCardProps {
  tasks: TaskListItem[];
}

export function RecommendedTaskCard({ tasks }: RecommendedTaskCardProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const taskLookup = buildTaskLookup(tasks);
  const eloRatings = computeEloRatings(attempts, taskLookup);
  const selectable: SelectableTask[] = tasks.map((t) => ({
    id: t.id,
    sub_tag: t.sub_tag,
    difficulty_rating: t.difficulty_rating,
  }));
  const suggestions = selectNextTasks(selectable, eloRatings, attempts);
  const top = suggestions[0];
  const topTask = top ? tasks.find((t) => t.id === top.taskId) : undefined;

  return (
    <section aria-labelledby="reco-heading" className="space-y-2">
      <div
        id="reco-heading"
        className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle"
      >
        Na dziś · dobrane do Ciebie
      </div>
      {topTask ? (
        <Link
          href={`/solve/${topTask.id}`}
          className="block rounded-md border border-[var(--color-accent-soft)] bg-surface p-4 transition hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Chip variant="accent" size="sm" leadingIcon={<SparkIcon />}>
              {top?.isRetry ? "Powtórka" : "Słabe miejsce"}
            </Chip>
            <Chip variant="neutral" size="sm">
              {topTask.max_points} pkt ·{" "}
              {topTask.task_type === "open" ? "otwarte" : "zamknięte"}
            </Chip>
          </div>
          <div className="font-serif text-[20px] leading-snug text-ink">
            {topTask.title}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle">
              <span>
                Zadanie {topTask.number} · {topTask.source_year}{" "}
                {topTask.source_level}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatSubTag(topTask.sub_tag)}</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink">
              Zaczynamy <ArrowRightIcon width={16} height={16} />
            </span>
          </div>
        </Link>
      ) : (
        <div className="rounded-md border border-border bg-surface p-5 text-sm text-ink-muted">
          Brak rekomendacji — zacznij rozwiązywać zadania, a wrócimy z sugestiami.
        </div>
      )}
    </section>
  );
}
