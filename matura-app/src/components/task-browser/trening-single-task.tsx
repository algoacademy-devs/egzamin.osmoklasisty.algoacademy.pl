"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import {
  loadTargetLevel,
  getServerTargetLevel,
  writeTargetLevel,
  type TargetLevel,
} from "@/lib/target-level";
import type { TaskListItem } from "@/lib/types";

/**
 * Trening single-task view — immediate redirect to /solve/[id]?from=trening.
 *
 * Flow:
 * 1. Compute Elo pick from the level-filtered pool minus the sessionStorage
 *    skip set.
 * 2. If ?skip=<id> is present: add that id to the skip set, clear the URL,
 *    and wait for the param to disappear before doing a redirect (avoids
 *    bouncing back to the task we just skipped).
 * 3. Once pick is ready and ?skip is gone: router.replace to
 *    /solve/<pick.id>?from=trening.
 * 4. While waiting: render a skeleton so the page is not blank.
 * 5. When all tasks are skipped: show a "Pokaż pominięte (N)" reset button.
 *
 * Skip set is persisted to sessionStorage under "matura:trening-skipped"
 * (JSON array of task IDs) — survives navigation within the tab but resets
 * on new tab / session.
 */

const SKIP_STORAGE_KEY = "matura:trening-skipped";

function loadSkipped(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(SKIP_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === "string"));
    }
  } catch {
    // ignore parse errors
  }
  return new Set();
}

function saveSkipped(set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SKIP_STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // ignore write errors (private browsing quota)
  }
}

export interface TreningSingleTaskProps {
  tasks: TaskListItem[];
}

export function TreningSingleTask({ tasks }: TreningSingleTaskProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const skipParam = searchParams.get("skip");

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

  // Initialize skipped from sessionStorage; if ?skip=<id> is already in the
  // URL at mount time, fold it in immediately so the first pick computation
  // excludes it. We capture skipParam in a ref so the lazy initializer can
  // access the initial URL value without a closure over a changing variable.
  const initialSkipParamRef = useState(() => skipParam)[0];
  const [skipped, setSkipped] = useState<Set<string>>(() => {
    const base = loadSkipped();
    if (initialSkipParamRef && !base.has(initialSkipParamRef)) {
      const next = new Set(base);
      next.add(initialSkipParamRef);
      saveSkipped(next);
      return next;
    }
    return base;
  });

  // Effect: when ?skip=<id> is present, clear it from the URL. The skip id
  // was already folded into `skipped` during initialisation above, so no
  // setState is needed here — only the URL cleanup side-effect.
  useEffect(() => {
    if (!skipParam) return;
    router.replace("/zadania?view=trening");
  }, [skipParam, router]);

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

  // Redirect to the solve shell — only once skipParam is cleared from the URL
  // (guarding against the render where skip is still visible) and pick is ready.
  useEffect(() => {
    if (skipParam !== null) return;
    if (pick === null) return;
    router.replace(`/solve/${pick.id}?from=trening`);
  }, [pick, skipParam, router]);

  function onResetSkips() {
    const empty = new Set<string>();
    saveSkipped(empty);
    setSkipped(empty);
  }

  // All tasks in this level are skipped — show a reset option.
  if (pick === null && skipParam === null) {
    return (
      <section aria-labelledby="trening-heading" className="space-y-4">
        <h2 id="trening-heading" className="sr-only">
          Trening
        </h2>
        <p className="text-sm text-ink-muted">
          {skipped.size > 0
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
        <LevelSegmented value={targetLevel} onChange={writeTargetLevel} />
      </section>
    );
  }

  // Skeleton while waiting for pick / waiting for URL to settle after skip.
  return (
    <section aria-labelledby="trening-heading" className="space-y-4">
      <h2 id="trening-heading" className="sr-only">
        Trening
      </h2>
      <div className="h-64 animate-pulse rounded-md bg-chip" />
      <LevelSegmented value={targetLevel} onChange={writeTargetLevel} />
    </section>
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
