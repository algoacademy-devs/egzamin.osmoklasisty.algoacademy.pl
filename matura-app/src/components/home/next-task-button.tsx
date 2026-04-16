"use client";

import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import {
  computeEloRatings,
  buildTaskLookup,
} from "@/lib/ratings";
import { selectNextTasks, type SelectableTask } from "@/lib/task-selection";
import type { TaskListItem } from "@/lib/types";

type LevelFilter = "PP" | "PR" | "all";
const LEVEL_KEY = "matura:target-level";

function loadLevel(): LevelFilter {
  if (typeof window === "undefined") return "all";
  const stored = window.localStorage.getItem(LEVEL_KEY);
  if (stored === "PP" || stored === "PR") return stored;
  return "all";
}

export interface NextTaskButtonProps {
  tasks: TaskListItem[];
}

export function NextTaskButton({ tasks }: NextTaskButtonProps) {
  const level = useSyncExternalStore(
    useCallback((cb: () => void) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    }, []),
    loadLevel,
    () => "all" as LevelFilter,
  );

  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const filteredTasks = level === "all"
    ? tasks
    : tasks.filter((t) => t.source_level === level);

  const taskLookup = buildTaskLookup(filteredTasks);
  const eloRatings = computeEloRatings(attempts, taskLookup);

  const selectableTasks: SelectableTask[] = filteredTasks.map((t) => ({
    id: t.id,
    sub_tag: t.sub_tag,
    difficulty_rating: t.difficulty_rating,
  }));

  const suggestions = selectNextTasks(selectableTasks, eloRatings, attempts);

  function handleLevel(next: LevelFilter) {
    window.localStorage.setItem(LEVEL_KEY, next);
    window.dispatchEvent(new StorageEvent("storage", { key: LEVEL_KEY }));
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-zinc-950">
          Polecane zadania
        </h2>
        <div className="flex rounded-lg border border-zinc-200 text-xs font-medium">
          {(["all", "PP", "PR"] as const).map((opt) => (
            <button
              key={opt}
              className={`px-3 py-1.5 transition ${
                level === opt
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-500 hover:bg-zinc-50"
              } ${opt === "all" ? "rounded-l-lg" : ""} ${opt === "PR" ? "rounded-r-lg" : ""}`}
              onClick={() => handleLevel(opt)}
              type="button"
            >
              {opt === "all" ? "Wszystkie" : opt}
            </button>
          ))}
        </div>
      </div>

      {suggestions.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {suggestions.map((s, i) => {
            const attempted = attempts.some((a) => a.taskId === s.taskId);
            return (
              <Link
                key={s.taskId}
                href={`/solve/${s.taskId}`}
                className={`group rounded-xl border px-4 py-3 transition hover:shadow-sm ${
                  attempted
                    ? "border-amber-200 bg-amber-50 hover:border-amber-300"
                    : "border-zinc-200 bg-zinc-50 hover:border-sky-300 hover:bg-sky-50"
                }`}
              >
                <span className="text-sm font-semibold text-zinc-900 group-hover:text-sky-700">
                  Zadanie {i + 1} →
                </span>
                {s.isRetry ? (
                  <span className="mt-1 block text-xs text-zinc-400">powtórka</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm text-zinc-500">
          Brak zadań dla wybranego poziomu.
        </p>
      )}
    </div>
  );
}
