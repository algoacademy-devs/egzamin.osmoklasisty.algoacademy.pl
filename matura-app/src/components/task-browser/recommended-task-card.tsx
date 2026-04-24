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
import {
  difficultyTo100,
  formatSubTag,
  stripTaskPrefix,
} from "@/lib/task-presentation";
import type { TaskListItem } from "@/lib/types";
import { ArrowRightIcon } from "@/components/ui/icons";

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
  // Restored per GAP_AUDIT B-002: render the top 3 suggestions in a grid
  // (mobile stack, `lg:` three columns). `selectNextTasks` already returns up
  // to 4 suggestions from different sub-tags; slicing to 3 matches the
  // handoff + gives the student meaningful choice without clutter.
  const allSuggestions = selectNextTasks(selectable, eloRatings, attempts);
  const suggestions = allSuggestions
    .slice(0, 3)
    .map((s) => ({
      selection: s,
      task: levelFilteredTasks.find((t) => t.id === s.taskId),
    }))
    .filter((item): item is { selection: typeof allSuggestions[number]; task: TaskListItem } =>
      Boolean(item.task),
    );

  return (
    <section aria-labelledby="reco-heading" className="space-y-3">
      {/* Header 2026-04-23: eyebrow bumped from 12px to 14px serif for
          breathing room (founder: "powinno być znacznie większą czcionką")
          and the sub-copy rewritten from "Algorytm dopasowuje do Twoich
          słabych miejsc" — that read as AI-marketing-slop. Level
          segmented moved OUT of the header row and DOWN below the cards
          per founder ask ("jak już to powinien być na dole").
          2026-04-24: dropped the "Algorytm wybrał" framing entirely — same
          AI-marketing-slop concern, and the copy now matches
          solve-task-shell.tsx's "Następne zadanie — wybrane dla Ciebie"
          so both recommend-surfaces read the same. */}
      <div
        id="reco-heading"
        className="text-sm font-medium text-ink-muted"
      >
        Wybrane dla Ciebie
      </div>
      {suggestions.length > 0 ? (
        <div className="grid gap-3 lg:grid-cols-3">
          {suggestions.map(({ selection, task }, index) => (
            <SuggestionCard
              key={task.id}
              task={task}
              isRetry={selection.isRetry}
              variant={index === 0 ? "primary" : "secondary"}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-md border border-border bg-surface p-5 text-sm text-ink-muted">
          Brak rekomendacji — zacznij rozwiązywać zadania, a wrócimy z sugestiami.
        </div>
      )}
      {/* Level segmented — moved below the cards 2026-04-23. When the
          student's primary action (rozwiąż karty powyżej) is decided,
          the "jaki poziom przygotowujesz" toggle is config, not content.
          Config stays below the cards. */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
          Poziom
        </span>
        <div
          role="radiogroup"
          aria-label="Poziom matury dla rekomendacji"
          className="inline-flex shrink-0 rounded-pill border border-border bg-surface p-0.5"
        >
          {(
            [
              { id: "PP", label: "Podstawa" },
              { id: "PR", label: "Rozszerzenie" },
              { id: "all", label: "Wszystkie" },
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
                className={`inline-flex min-h-9 items-center rounded-pill px-3 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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
    </section>
  );
}

function SuggestionCard({
  task,
  isRetry,
  variant,
}: {
  task: TaskListItem;
  isRetry: boolean;
  variant: "primary" | "secondary";
}) {
  // Accent border on the primary card preserves the "this is your weak
  // spot / today's pick" signal visually. Identity moved into the serif
  // title (matura-native "Zadanie N. (0–M)" prefix, matching the browser
  // table) per founder 2026-04-23 consistency pass. Chips below carry
  // secondary info: trudność (tier pill) + sub_tag + arkusz.
  const borderClass =
    variant === "primary"
      ? "border-[var(--color-accent-soft)] hover:border-accent"
      : "border-border hover:border-border-strong";

  void isRetry;

  const diff100 = difficultyTo100(task.difficulty_rating);
  const diffTier: "easy" | "medium" | "hard" | "extreme" =
    diff100 < 30
      ? "easy"
      : diff100 < 70
        ? "medium"
        : diff100 < 90
          ? "hard"
          : "extreme";
  const diffTierLabel: Record<typeof diffTier, string> = {
    easy: "łatwe",
    medium: "średnie",
    hard: "trudne",
    extreme: "b. trudne",
  };
  const diffTierClass: Record<typeof diffTier, string> = {
    easy: "bg-ok text-surface",
    medium: "bg-highlight text-ink",
    hard: "bg-bad text-surface",
    extreme: "bg-[#8b1538] text-surface",
  };

  return (
    <Link
      href={`/solve/${task.id}`}
      className={`block h-full rounded-md border bg-surface p-4 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${borderClass}`}
    >
      <div className="mb-3 flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden">
        <span
          className={`inline-flex shrink-0 items-center rounded-pill px-2 py-0.5 text-[10px] font-medium ${diffTierClass[diffTier]}`}
        >
          {diffTierLabel[diffTier]}
        </span>
        <span className="inline-flex h-6 shrink-0 items-center rounded-pill bg-chip px-2.5 text-xs font-medium text-ink-muted whitespace-nowrap">
          {task.source_year} {task.source_level}
        </span>
        <span
          className="inline-flex h-6 min-w-0 items-center rounded-pill bg-chip px-2.5 text-xs font-medium text-ink-muted"
          title={formatSubTag(task.sub_tag)}
        >
          <span className="truncate">{formatSubTag(task.sub_tag)}</span>
        </span>
      </div>
      <div className="font-serif text-[18px] font-semibold leading-tight text-ink sm:text-[19px]">
        Zadanie {task.number}. (0–{task.max_points})
      </div>
      <div className="mt-1.5 line-clamp-3 text-[13px] leading-snug text-ink-muted text-pretty">
        {stripTaskPrefix(task.title)}
      </div>
      <div className="mt-3 flex items-center justify-end">
        {variant === "primary" ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink">
            Zaczynamy <ArrowRightIcon width={16} height={16} />
          </span>
        ) : (
          <ArrowRightIcon
            width={16}
            height={16}
            className="shrink-0 text-ink-muted"
          />
        )}
      </div>
    </Link>
  );
}
