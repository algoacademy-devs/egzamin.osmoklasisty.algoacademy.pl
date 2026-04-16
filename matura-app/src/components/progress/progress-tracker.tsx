"use client";

import { useSyncExternalStore, useState } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import {
  computeAverageRatings,
  computeEloRatings,
  buildTaskLookup,
} from "@/lib/ratings";
import type { AverageRating, EloRating } from "@/lib/ratings";
import { bestScorePercent } from "@/lib/score";
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import type { MegaTag, SubTag, TaskListItem } from "@/lib/types";

type ViewMode = "exam" | "topic";

export interface ProgressTrackerProps {
  tasks: TaskListItem[];
  years: number[];
  megaTags: MegaTag[];
  subTagsByMega: Record<MegaTag, SubTag[]>;
}

function scoreColor(percent: number | null): string {
  if (percent === null) return "bg-zinc-100 text-zinc-400";
  if (percent >= 80) return "bg-emerald-500 text-white";
  if (percent >= 60) return "bg-yellow-400 text-yellow-950";
  if (percent >= 40) return "bg-orange-400 text-white";
  return "bg-rose-500 text-white";
}

function scoreBorderColor(percent: number | null): string {
  if (percent === null) return "border-zinc-200";
  if (percent >= 80) return "border-emerald-600";
  if (percent >= 60) return "border-yellow-500";
  if (percent >= 40) return "border-orange-500";
  return "border-rose-600";
}

interface TaskCellProps {
  task: TaskListItem;
  percent: number | null;
}

function TaskCell({ task, percent }: TaskCellProps) {
  return (
    <Link
      href={`/task/${task.id}`}
      className={`flex h-10 w-10 items-center justify-center rounded-lg border text-xs font-semibold transition hover:scale-110 hover:shadow-md ${scoreColor(percent)} ${scoreBorderColor(percent)}`}
      title={`Zad. ${task.number} — ${percent !== null ? `${percent}%` : "nierozwiązane"}`}
    >
      {task.number}
    </Link>
  );
}

export function ProgressTracker({
  tasks,
  years,
  megaTags,
  subTagsByMega,
}: ProgressTrackerProps) {
  const [view, setView] = useState<ViewMode>("exam");

  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const taskLookup = buildTaskLookup(tasks);
  const averageRatings = computeAverageRatings(attempts, taskLookup);
  const eloRatings = computeEloRatings(attempts, taskLookup);

  // Best score percent per task
  const attemptsByTask = new Map<string, typeof attempts>();
  for (const attempt of attempts) {
    const existing = attemptsByTask.get(attempt.taskId);
    if (existing) {
      existing.push(attempt);
    } else {
      attemptsByTask.set(attempt.taskId, [attempt]);
    }
  }

  const scoreByTask = new Map<string, number | null>();
  for (const task of tasks) {
    const taskAttempts = attemptsByTask.get(task.id);
    scoreByTask.set(task.id, taskAttempts ? bestScorePercent(taskAttempts) : null);
  }

  // Summary stats
  const attempted = tasks.filter((t) => attemptsByTask.has(t.id)).length;
  let totalAwarded = 0;
  let totalMax = 0;
  for (const avg of averageRatings.values()) {
    totalAwarded += avg.totalAwarded;
    totalMax += avg.totalMax;
  }
  const overallPercent =
    totalMax > 0 ? Math.round((totalAwarded / totalMax) * 100) : null;

  // Find weakest sub_tag by Elo
  let weakestTag: SubTag | null = null;
  let weakestRating = Infinity;
  for (const [subTag, elo] of eloRatings) {
    if (elo.rating < weakestRating) {
      weakestRating = elo.rating;
      weakestTag = subTag;
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Rozwiązane
          </div>
          <div className="mt-1 text-2xl font-bold text-zinc-950">
            {attempted}
            <span className="text-base font-normal text-zinc-400">
              /{tasks.length}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Średni wynik
          </div>
          <div className="mt-1 text-2xl font-bold text-zinc-950">
            {overallPercent !== null ? `${overallPercent}%` : "—"}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Najsłabszy temat
          </div>
          <div className="mt-1 text-lg font-bold text-zinc-950">
            {weakestTag ? formatSubTag(weakestTag) : "—"}
          </div>
          {weakestTag ? (
            <div className="text-xs text-zinc-500">
              Elo: {weakestRating}
            </div>
          ) : null}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-medium text-zinc-500">Legenda:</span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-4 w-4 rounded bg-zinc-100 border border-zinc-200" />
          Nierozwiązane
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-4 w-4 rounded bg-rose-500" />
          &lt;40%
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-4 w-4 rounded bg-orange-400" />
          40-60%
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-4 w-4 rounded bg-yellow-400" />
          60-80%
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-4 w-4 rounded bg-emerald-500" />
          80%+
        </span>
      </div>

      {/* View toggle */}
      <div className="flex gap-2">
        <button
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            view === "exam"
              ? "bg-zinc-950 text-white"
              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
          }`}
          onClick={() => setView("exam")}
          type="button"
        >
          Wg arkusza
        </button>
        <button
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            view === "topic"
              ? "bg-zinc-950 text-white"
              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
          }`}
          onClick={() => setView("topic")}
          type="button"
        >
          Wg tematu
        </button>
      </div>

      {/* Grid */}
      {view === "exam" ? (
        <ExamView tasks={tasks} years={years} scoreByTask={scoreByTask} />
      ) : (
        <TopicView
          tasks={tasks}
          megaTags={megaTags}
          subTagsByMega={subTagsByMega}
          scoreByTask={scoreByTask}
          averageRatings={averageRatings}
          eloRatings={eloRatings}
        />
      )}
    </div>
  );
}

function ExamView({
  tasks,
  years,
  scoreByTask,
}: {
  tasks: TaskListItem[];
  years: number[];
  scoreByTask: Map<string, number | null>;
}) {
  const levels = ["PP", "PR"] as const;
  const sortedYears = [...years].sort((a, b) => b - a);

  return (
    <div className="space-y-4">
      {sortedYears.map((year) =>
        levels.map((level) => {
          const examTasks = tasks
            .filter((t) => t.source_year === year && t.source_level === level)
            .sort((a, b) => {
              const numA = parseFloat(a.number);
              const numB = parseFloat(b.number);
              return numA - numB;
            });

          if (examTasks.length === 0) return null;

          const attempted = examTasks.filter(
            (t) => scoreByTask.get(t.id) !== null,
          ).length;

          let sectionSum = 0;
          let sectionCount = 0;
          for (const t of examTasks) {
            const pct = scoreByTask.get(t.id);
            if (pct !== null && pct !== undefined) {
              sectionSum += pct;
              sectionCount++;
            }
          }
          const sectionAvg =
            sectionCount > 0 ? Math.round(sectionSum / sectionCount) : null;

          return (
            <section
              key={`${level}_${year}`}
              className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-950">
                  {level} {year}
                </h3>
                <div className="flex gap-3 text-xs text-zinc-500">
                  <span>{attempted}/{examTasks.length}</span>
                  {sectionAvg !== null ? (
                    <span>Średnia: {sectionAvg}%</span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {examTasks.map((task) => (
                  <TaskCell
                    key={task.id}
                    task={task}
                    percent={scoreByTask.get(task.id) ?? null}
                  />
                ))}
              </div>
            </section>
          );
        }),
      )}
    </div>
  );
}

function TopicView({
  tasks,
  megaTags,
  subTagsByMega,
  scoreByTask,
  averageRatings,
  eloRatings,
}: {
  tasks: TaskListItem[];
  megaTags: MegaTag[];
  subTagsByMega: Record<MegaTag, SubTag[]>;
  scoreByTask: Map<string, number | null>;
  averageRatings: Map<SubTag, AverageRating>;
  eloRatings: Map<SubTag, EloRating>;
}) {
  return (
    <div className="space-y-6">
      {megaTags.map((megaTag) => (
        <section key={megaTag}>
          <h3 className="mb-3 text-lg font-semibold text-zinc-950">
            {formatMegaTag(megaTag)}
          </h3>
          <div className="space-y-3">
            {subTagsByMega[megaTag]?.map((subTag) => {
              const subTagTasks = tasks
                .filter((t) => t.sub_tag === subTag)
                .sort((a, b) => a.difficulty_rating - b.difficulty_rating);

              const avg = averageRatings.get(subTag);
              const elo = eloRatings.get(subTag);

              return (
                <div
                  key={subTag}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-zinc-950">
                      {formatSubTag(subTag)}
                    </span>
                    <div className="flex gap-3 text-xs text-zinc-500">
                      {avg ? (
                        <span>Średnia: {avg.percent}%</span>
                      ) : null}
                      {elo ? (
                        <span>Elo: {elo.rating}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {subTagTasks.map((task) => (
                      <TaskCell
                        key={task.id}
                        task={task}
                        percent={scoreByTask.get(task.id) ?? null}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
