"use client";

import { useSyncExternalStore } from "react";
import { loadAttempts, subscribeToAttempts, getServerSnapshot, type StoredAttempt } from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import type { MegaTag, SubTag, TaskListItem } from "@/lib/types";

export interface ProgressSummaryProps {
  tasks: TaskListItem[];
}

interface TagStats {
  megaTag: MegaTag;
  subTag: SubTag;
  total: number;
  attempted: number;
  awarded: number;
  max: number;
  percent: number | null;
}


export function ProgressSummary({ tasks }: ProgressSummaryProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  if (attempts.length === 0) {
    return null;
  }

  // Latest attempt per task
  const latestByTask = new Map<string, StoredAttempt>();
  for (const attempt of attempts) {
    const existing = latestByTask.get(attempt.taskId);
    if (!existing || attempt.createdAt > existing.createdAt) {
      latestByTask.set(attempt.taskId, attempt);
    }
  }

  // Score per task
  const scoreByTask = new Map<string, { awarded: number; max: number }>();
  for (const [taskId, attempt] of latestByTask) {
    const score = extractScore(attempt);
    if (score) scoreByTask.set(taskId, score);
  }

  // Global stats
  const totalAttempted = latestByTask.size;
  let globalAwarded = 0;
  let globalMax = 0;
  for (const { awarded, max } of scoreByTask.values()) {
    globalAwarded += awarded;
    globalMax += max;
  }
  const overallPercent = globalMax > 0 ? Math.round((globalAwarded / globalMax) * 100) : null;

  // Group tasks by sub_tag, compute per-tag stats
  const tagMap = new Map<SubTag, { megaTag: MegaTag; taskIds: Set<string> }>();
  for (const task of tasks) {
    let entry = tagMap.get(task.sub_tag);
    if (!entry) {
      entry = { megaTag: task.mega_tag, taskIds: new Set() };
      tagMap.set(task.sub_tag, entry);
    }
    entry.taskIds.add(task.id);
  }

  const attemptedTags: TagStats[] = [];
  for (const [subTag, { megaTag, taskIds }] of tagMap) {
    let attempted = 0;
    let awarded = 0;
    let max = 0;
    for (const taskId of taskIds) {
      if (latestByTask.has(taskId)) {
        attempted++;
        const score = scoreByTask.get(taskId);
        if (score) {
          awarded += score.awarded;
          max += score.max;
        }
      }
    }
    if (attempted > 0) {
      attemptedTags.push({
        megaTag,
        subTag,
        total: taskIds.size,
        attempted,
        awarded,
        max,
        percent: max > 0 ? Math.round((awarded / max) * 100) : null,
      });
    }
  }

  // Sort: worst percent first
  attemptedTags.sort((a, b) => {
    const aP = a.percent ?? 100;
    const bP = b.percent ?? 100;
    if (aP !== bP) return aP - bP;
    return b.attempted - a.attempted;
  });

  const worstTags = attemptedTags.slice(0, 5);

  return (
    <details className="group rounded-[1.75rem] border border-zinc-200/80 bg-white shadow-[0_24px_60px_-48px_rgba(15,23,42,0.35)]">
      <summary className="cursor-pointer list-none px-5 py-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Twój postęp
            </div>
            <h2 className="mt-1 text-xl font-semibold text-zinc-950">
              Podsumowanie nauki
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-sm font-semibold text-zinc-700">
              {totalAttempted}/{tasks.length} zadań
            </span>
            {overallPercent !== null ? (
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  overallPercent >= 80
                    ? "bg-emerald-100 text-emerald-900"
                    : overallPercent >= 50
                      ? "bg-amber-100 text-amber-950"
                      : "bg-rose-100 text-rose-900"
                }`}
              >
                {overallPercent}%
              </span>
            ) : null}
            <span className="text-sm text-zinc-400 transition group-open:rotate-90">
              ▶
            </span>
          </div>
        </div>
      </summary>

      <div className="border-t border-zinc-200 px-5 py-5 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[1.25rem] bg-zinc-50 px-4 py-4">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
              Rozwiązane
            </div>
            <div className="mt-2 text-2xl font-semibold text-zinc-950">
              {totalAttempted}
              <span className="text-base font-normal text-zinc-400">
                /{tasks.length}
              </span>
            </div>
          </div>
          <div className="rounded-[1.25rem] bg-zinc-50 px-4 py-4">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
              Punkty łącznie
            </div>
            <div className="mt-2 text-2xl font-semibold text-zinc-950">
              {globalAwarded}
              <span className="text-base font-normal text-zinc-400">
                /{globalMax}
              </span>
            </div>
          </div>
          {overallPercent !== null ? (
            <div className="rounded-[1.25rem] bg-zinc-50 px-4 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Średni wynik
              </div>
              <div className="mt-2 text-2xl font-semibold text-zinc-950">
                {overallPercent}%
              </div>
            </div>
          ) : null}
        </div>

        {worstTags.length > 0 ? (
          <div className="mt-5">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
              {attemptedTags.length > 5
                ? "Najsłabsze tematy (skup się na nich)"
                : "Tematy z wynikami"}
            </div>
            <div className="mt-3 space-y-2">
              {worstTags.map((tag) => (
                <TagRow key={tag.subTag} tag={tag} />
              ))}
            </div>

            {attemptedTags.length > 5 ? (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-zinc-500 hover:text-zinc-700">
                  Pokaż wszystkie {attemptedTags.length} tematów
                </summary>
                <div className="mt-2 space-y-2">
                  {attemptedTags.slice(5).map((tag) => (
                    <TagRow key={tag.subTag} tag={tag} />
                  ))}
                </div>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
    </details>
  );
}

function TagRow({ tag }: { tag: TagStats }) {
  return (
    <div className="flex items-center gap-3 rounded-[1.25rem] border border-zinc-100 bg-white px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-zinc-950">
            {formatSubTag(tag.subTag)}
          </span>
          <span className="shrink-0 text-xs text-zinc-400">
            {formatMegaTag(tag.megaTag)}
          </span>
        </div>
        <div className="mt-1 text-xs text-zinc-500">
          {tag.attempted}/{tag.total} zadań • {tag.awarded}/{tag.max} pkt
        </div>
      </div>

      {tag.percent !== null ? (
        <div className="flex items-center gap-2">
          <div className="h-2 w-16 overflow-hidden rounded-full bg-zinc-100">
            <div
              className={`h-full rounded-full ${
                tag.percent >= 80
                  ? "bg-emerald-500"
                  : tag.percent >= 50
                    ? "bg-amber-400"
                    : "bg-rose-400"
              }`}
              style={{ width: `${Math.min(100, tag.percent)}%` }}
            />
          </div>
          <span
            className={`min-w-[3ch] text-right text-sm font-semibold ${
              tag.percent >= 80
                ? "text-emerald-700"
                : tag.percent >= 50
                  ? "text-amber-700"
                  : "text-rose-700"
            }`}
          >
            {tag.percent}%
          </span>
        </div>
      ) : (
        <span className="text-xs text-zinc-400">brak wyniku</span>
      )}
    </div>
  );
}
