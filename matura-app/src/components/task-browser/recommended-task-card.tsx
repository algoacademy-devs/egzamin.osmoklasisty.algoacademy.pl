"use client";

import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";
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
 * Target level persistence — restored per GAP_AUDIT B-003.
 *
 * Pre-redesign, the old `NextTaskButton` wrote this key so students preparing
 * only for PP (base) never saw PR (extended) tasks in recommendations. The
 * redesign silently dropped it. We re-inline the helpers here (not in
 * `src/lib/**` — that's out of scope for this agent) and filter the
 * recommendation pool before Elo selection runs.
 */
type TargetLevel = "PP" | "PR" | "all";
const TARGET_LEVEL_KEY = "matura:target-level";

function loadTargetLevel(): TargetLevel {
  if (typeof window === "undefined") return "all";
  const stored = window.localStorage.getItem(TARGET_LEVEL_KEY);
  if (stored === "PP" || stored === "PR") return stored;
  return "all";
}

function getServerLevel(): TargetLevel {
  return "all";
}

function writeTargetLevel(next: TargetLevel): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TARGET_LEVEL_KEY, next);
  // Dispatch a StorageEvent so same-tab subscribers re-read. localStorage's
  // native "storage" event only fires in *other* tabs — so we synthesize one
  // in this tab too. Matches the pattern the old NextTaskButton used.
  window.dispatchEvent(new StorageEvent("storage", { key: TARGET_LEVEL_KEY }));
}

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

  const targetLevel = useSyncExternalStore<TargetLevel>(
    useCallback((cb: () => void) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    }, []),
    loadTargetLevel,
    getServerLevel,
  );

  // Apply level filter *before* Elo selection: ratings are computed over the
  // user's full attempt history (so per-subtag Elo remains accurate), but the
  // candidate pool passed into `selectNextTasks` is narrowed to the chosen
  // level so recommendations respect the student's exam goal.
  const taskLookup = buildTaskLookup(tasks);
  const eloRatings = computeEloRatings(attempts, taskLookup);
  const levelFilteredTasks =
    targetLevel === "all"
      ? tasks
      : tasks.filter((t) => t.source_level === targetLevel);
  const selectable: SelectableTask[] = levelFilteredTasks.map((t) => ({
    id: t.id,
    sub_tag: t.sub_tag,
    difficulty_rating: t.difficulty_rating,
  }));
  const suggestions = selectNextTasks(selectable, eloRatings, attempts);
  const top = suggestions[0];
  const topTask = top
    ? levelFilteredTasks.find((t) => t.id === top.taskId)
    : undefined;

  return (
    <section aria-labelledby="reco-heading" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          id="reco-heading"
          className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle"
        >
          Na dziś · dobrane do Ciebie
        </div>
        <div
          role="radiogroup"
          aria-label="Poziom matury dla rekomendacji"
          className="inline-flex rounded-pill border border-border bg-surface p-0.5"
        >
          {(
            [
              { id: "PP", label: "Podstawa" },
              { id: "PR", label: "Rozszerzenie" },
              { id: "all", label: "Obie" },
            ] as const
          ).map((opt) => {
            const active = targetLevel === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => writeTargetLevel(opt.id)}
                className={`inline-flex min-h-11 items-center rounded-pill px-3 text-xs font-medium transition ${
                  active
                    ? "bg-ink text-surface"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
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
          <div className="font-serif text-[18px] leading-snug text-ink text-pretty sm:text-[20px]">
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
