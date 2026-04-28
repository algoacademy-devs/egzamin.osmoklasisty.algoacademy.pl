"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loadAttempts } from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import type { TaskListItem } from "@/lib/types";

/**
 * Client-side redirect helper for `/trening`.
 *
 * Reads localStorage attempts + sessionStorage skip set, runs the Elo
 * `selectNextTask` algorithm and replaces the URL with `/trening/${pickedId}`.
 *
 * Anonymous users with zero attempts get a difficulty-1500 closest pick — the
 * algorithm returns a candidate even with empty input.
 *
 * `?onboarding=1` (and any other search params) are preserved across the
 * redirect so the OnboardingOverlay on `/trening/[id]` opens for first-time
 * landing-page visitors.
 */
const TRENING_SKIP_STORAGE_KEY = "matura:trening-skip";

function loadTreningSkipSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.sessionStorage.getItem(TRENING_SKIP_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === "string"));
    }
  } catch {
    // Corrupt sessionStorage — start fresh.
  }
  return new Set();
}

export interface TreningRedirectProps {
  tasks: TaskListItem[];
}

export function TreningRedirect({ tasks }: TreningRedirectProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Guard against React Strict Mode double-effects firing two router.replace
  // calls in quick succession (would cause a back-button loop).
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (redirectedRef.current) return;
    if (tasks.length === 0) return;
    redirectedRef.current = true;

    const attempts = loadAttempts();
    const skipSet = loadTreningSkipSet();
    const taskLookup = buildTaskLookup(tasks);
    const eloRatings = computeEloRatings(attempts, taskLookup);
    const selectable: SelectableTask[] = tasks
      .filter((t) => !skipSet.has(t.id))
      .map((t) => ({
        id: t.id,
        sub_tag: t.sub_tag,
        difficulty_rating: t.difficulty_rating,
      }));

    let pickedId: string | null = null;
    const selection = selectNextTask(selectable, eloRatings, attempts);
    if (selection !== null) {
      pickedId = selection.taskId;
    } else if (tasks.length > 0) {
      // Truly nothing left (empty pool after skip filter) — fall back to the
      // first task in the corpus order. Algorithm fallback (retry worst) is
      // already preferred inside `selectNextTask` itself.
      pickedId = tasks[0]?.id ?? null;
    }

    if (pickedId === null) return;

    const query = searchParams.toString();
    const target =
      query.length > 0 ? `/trening/${pickedId}?${query}` : `/trening/${pickedId}`;
    router.replace(target);
  }, [router, searchParams, tasks]);

  return (
    <div className="space-y-3 text-center">
      <div
        aria-hidden="true"
        className="mx-auto h-1.5 w-32 overflow-hidden rounded-pill bg-chip"
      >
        <div
          className="h-full w-1/3 animate-pulse rounded-pill bg-accent"
          style={{ animationDuration: "1.2s" }}
        />
      </div>
      <p className="text-sm text-ink-muted">Dobieram zadanie pod Twoje słabe miejsca…</p>
    </div>
  );
}

export default TreningRedirect;
