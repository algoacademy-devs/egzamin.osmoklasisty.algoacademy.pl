"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { getSolveArkuszImagePublicUrl } from "@/lib/arkusz-task-image";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import {
  difficultyTo100,
  formatSubTag,
  formatTaskIdentity,
  stripTaskPrefix,
} from "@/lib/task-presentation";
import {
  loadTargetLevel,
  getServerTargetLevel,
  writeTargetLevel,
  type TargetLevel,
} from "@/lib/target-level";
import type { TaskListItem } from "@/lib/types";
import { ArrowRightIcon } from "@/components/ui/icons";

/**
 * Trening single-task view — replaces the 3-card RecommendedTaskCard +
 * WorstTopicsWidget surface. Per [HUMAN] 2026-04-27: one task at a time,
 * one primary action ("Prześlij rozwiązanie" → `/solve/[id]`), one escape
 * hatch ("Pomiń" — session-local skip set; refresh restores the full pool).
 *
 * Pick is computed via `selectNextTask` (Elo-driven, weakest-subtag-first,
 * least-recently-practiced tiebreak) on the level-filtered candidate pool.
 * Skips are in-memory only (Set<string>), not persisted — the student can
 * always start fresh by reloading.
 */

export interface TreningSingleTaskProps {
  tasks: TaskListItem[];
}

export function TreningSingleTask({ tasks }: TreningSingleTaskProps) {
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
    getServerTargetLevel,
  );

  const [skipped, setSkipped] = useState<Set<string>>(() => new Set());

  const pick = useMemo(() => {
    const taskLookup = buildTaskLookup(tasks);
    const eloRatings = computeEloRatings(attempts, taskLookup);
    const pool = tasks.filter((t) => {
      if (skipped.has(t.id)) return false;
      if (targetLevel === "all") return true;
      return t.source_level === targetLevel;
    });
    const selectable: SelectableTask[] = pool.map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    }));
    const selection = selectNextTask(selectable, eloRatings, attempts);
    if (selection === null) return null;
    return pool.find((t) => t.id === selection.taskId) ?? null;
  }, [tasks, attempts, targetLevel, skipped]);

  function onSkip() {
    if (!pick) return;
    setSkipped((prev) => {
      const next = new Set(prev);
      next.add(pick.id);
      return next;
    });
  }

  function onResetSkips() {
    setSkipped(new Set());
  }

  return (
    <section aria-labelledby="trening-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="trening-heading" className="sr-only">
          Trening
        </h2>
        <p className="text-sm text-ink-muted">
          {pick
            ? "Wybrane dla Ciebie"
            : skipped.size > 0
              ? "Pomijasz wszystkie pasujące zadania."
              : "Brak zadań w tym poziomie."}
        </p>
        {skipped.size > 0 ? (
          <button
            type="button"
            onClick={onResetSkips}
            className="text-xs text-ink-subtle transition hover:text-ink-muted"
          >
            Pokaż pominięte ({skipped.size})
          </button>
        ) : null}
      </div>

      {pick ? <SingleTaskCard task={pick} onSkip={onSkip} /> : null}

      <LevelSegmented value={targetLevel} onChange={writeTargetLevel} />
    </section>
  );
}

function SingleTaskCard({
  task,
  onSkip,
}: {
  task: TaskListItem;
  onSkip: () => void;
}) {
  const [imageLoaded, setImageLoaded] = useState(true);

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

  const imageSrc = getSolveArkuszImagePublicUrl(task);

  return (
    <div className="rounded-md border border-[var(--color-accent-soft)] bg-surface p-5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-medium ${diffTierClass[diffTier]}`}
        >
          {diffTierLabel[diffTier]}
        </span>
        <span
          className="inline-flex h-6 min-w-0 items-center rounded-pill bg-chip px-2.5 text-xs font-medium text-ink-muted"
          title={formatSubTag(task.sub_tag)}
        >
          <span className="truncate">{formatSubTag(task.sub_tag)}</span>
        </span>
      </div>

      <h3 className="mt-3 font-serif text-xl font-semibold leading-tight text-ink sm:text-2xl">
        {formatTaskIdentity(task)}
      </h3>

      {imageLoaded ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageSrc}
          alt={`Treść zadania ${task.number} z arkusza`}
          className="mt-3 block h-auto w-full max-w-full object-contain object-top"
          onError={() => setImageLoaded(false)}
          loading="eager"
          decoding="async"
        />
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-ink-muted text-pretty">
          {stripTaskPrefix(task.title)}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Link
          href={`/solve/${task.id}`}
          className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Prześlij rozwiązanie
          <ArrowRightIcon width={16} height={16} />
        </Link>
        <button
          type="button"
          onClick={onSkip}
          className="inline-flex h-12 items-center justify-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink-muted transition hover:bg-chip focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-6"
        >
          Pomiń
        </button>
      </div>
    </div>
  );
}

function LevelSegmented({
  value,
  onChange,
}: {
  value: TargetLevel;
  onChange: (next: TargetLevel) => void;
}) {
  const options: { id: TargetLevel; label: string }[] = [
    { id: "PP", label: "Podstawa" },
    { id: "PR", label: "Rozszerzenie" },
    { id: "all", label: "Wszystkie" },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Poziom matury dla rekomendacji"
      className="inline-flex w-full justify-center sm:justify-end"
    >
      <div className="inline-flex rounded-pill border border-border bg-surface p-0.5">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.id)}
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
  );
}

export default TreningSingleTask;
