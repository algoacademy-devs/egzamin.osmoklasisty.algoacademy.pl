"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import {
  formatTaskIdentity,
  stripTaskPrefix,
} from "@/lib/task-presentation";
import {
  loadTargetLevel,
  getServerTargetLevel,
  type TargetLevel,
} from "@/lib/target-level";
import {
  loadStudyMode,
  getServerStudyMode,
  loadTopicFilter,
  loadYearFilter,
  type StudyMode,
} from "@/lib/study-mode";
import type { TaskListItem } from "@/lib/types";
import { ArrowRightIcon } from "@/components/ui/icons";

/**
 * Trening single-task view — one task at a time, one primary action
 * ("Oceń za pomocą AI" → `/solve/[id]`).
 *
 * Pick is computed via `selectNextTask` (Elo-driven, weakest-subtag-first,
 * least-recently-practiced tiebreak) on the filtered candidate pool.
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

  const mode = useSyncExternalStore<StudyMode>(
    useCallback((cb: () => void) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    }, []),
    loadStudyMode,
    getServerStudyMode,
  );

  const [topicFilter] = useState<string>(() => loadTopicFilter());
  const [yearFilter] = useState<string>(() => loadYearFilter());

  const pick = useMemo(() => {
    const taskLookup = buildTaskLookup(tasks);
    const eloRatings = computeEloRatings(attempts, taskLookup);
    const pool = tasks.filter((t) => {
      if (targetLevel !== "all" && t.source_level !== targetLevel) return false;
      if (mode === "by_topic" && topicFilter !== "all" && t.sub_tag !== topicFilter)
        return false;
      if (mode === "by_year" && yearFilter !== "all" && String(t.source_year) !== yearFilter)
        return false;
      return true;
    });
    const selectable: SelectableTask[] = pool.map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    }));
    const selection = selectNextTask(selectable, eloRatings, attempts);
    if (selection === null) return null;
    return pool.find((t) => t.id === selection.taskId) ?? null;
  }, [tasks, attempts, targetLevel, mode, topicFilter, yearFilter]);

  return (
    <section aria-labelledby="trening-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="trening-heading" className="sr-only">
          Trening
        </h2>
        {!pick ? (
          <p className="text-sm text-ink-muted">Brak zadań w tym poziomie.</p>
        ) : null}
      </div>

      {pick ? <SingleTaskCard task={pick} /> : null}
    </section>
  );
}

function SingleTaskCard({ task }: { task: TaskListItem }) {
  return (
    <div className="rounded-md border border-(--color-accent-soft) bg-surface p-5">
      <h3 className="font-serif text-xl font-semibold leading-tight text-ink sm:text-2xl">
        {formatTaskIdentity(task)}
      </h3>

      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted text-pretty">
        {stripTaskPrefix(task.title)}
      </p>

      <div className="mt-5">
        <Link
          href={`/solve/${task.id}`}
          className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Oceń za pomocą AI
          <ArrowRightIcon width={16} height={16} />
        </Link>
      </div>
    </div>
  );
}

export default TreningSingleTask;
