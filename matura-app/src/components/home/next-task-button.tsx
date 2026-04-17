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
import { formatSubTag, difficultyColor, difficultyLabel } from "@/lib/task-presentation";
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
  const taskById = new Map(filteredTasks.map((t) => [t.id, t]));

  function handleLevel(next: LevelFilter) {
    window.localStorage.setItem(LEVEL_KEY, next);
    window.dispatchEvent(new StorageEvent("storage", { key: LEVEL_KEY }));
  }

  return (
    <div className="rounded-[1.75rem] border border-zinc-200/80 bg-white p-5 shadow-[0_24px_60px_-48px_rgba(15,23,42,0.30)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950">
            Polecane zadania
          </h2>
          <p className="text-xs text-zinc-500">Dopasowane do Twojego poziomu</p>
        </div>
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
          {suggestions.map((s) => {
            const task = taskById.get(s.taskId);
            const diffColor = task ? difficultyColor(task.difficulty_rating) : null;
            const diffLabel = task ? difficultyLabel(task.difficulty_rating) : null;
            return (
              <Link
                key={s.taskId}
                href={`/solve/${s.taskId}`}
                className={`group flex flex-col gap-2 rounded-xl border px-4 py-3 transition hover:shadow-sm ${
                  s.isRetry
                    ? "border-amber-200 bg-amber-50 hover:border-amber-300"
                    : "border-zinc-200 bg-zinc-50 hover:border-sky-300 hover:bg-sky-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-950">
                    Zadanie {task?.number ?? s.taskId}
                  </span>
                  {task ? (
                    <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs font-medium text-zinc-600 ring-1 ring-zinc-200">
                      {task.source_year} {task.source_level}
                    </span>
                  ) : null}
                </div>
                <div className="text-xs text-zinc-600 line-clamp-1">
                  {formatSubTag(s.subTag)}
                </div>
                <div className="flex items-center justify-between gap-2">
                  {diffColor && diffLabel ? (
                    <span className="whitespace-nowrap text-xs font-semibold" style={{ color: diffColor }}>
                      {diffLabel}
                    </span>
                  ) : null}
                  {s.isRetry ? (
                    <span className="ml-auto text-xs text-amber-700">↩ Powtórka</span>
                  ) : null}
                </div>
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
