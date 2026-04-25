"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { useTargetLevel } from "@/components/progress/progress-tracker";
import type { Level, TaskListItem } from "@/lib/types";

const PAGE_SIZE = 20;

function parsePageParam(raw: string | null): number {
  if (raw === null || raw === "") return 1;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return n;
}

function buildProgressListHref(searchParams: URLSearchParams, page: number): string {
  const next = new URLSearchParams(searchParams.toString());
  if (page <= 1) {
    next.delete("page");
  } else {
    next.set("page", String(page));
  }
  const q = next.toString();
  return q ? `/progress?${q}` : "/progress";
}

function formatRelativeOrDate(timestamp: string): string {
  try {
    const then = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - then.getTime();
    const diffMin = Math.round(diffMs / 60_000);
    const diffHr = Math.round(diffMs / 3_600_000);
    const diffDay = Math.round(diffMs / 86_400_000);

    if (diffMs < 60_000) return "przed chwilą";
    if (diffMin < 60) return `${diffMin} min temu`;
    if (diffHr < 24) return `${diffHr} godz. temu`;
    if (diffDay === 1) return "wczoraj";
    if (diffDay < 7) return `${diffDay} dni temu`;

    return new Intl.DateTimeFormat("pl-PL", {
      day: "numeric",
      month: "short",
    }).format(then);
  } catch {
    return timestamp;
  }
}

function levelShort(level: Level): string {
  return level === "PP" ? "PP" : "PR";
}

/** Left stripe on each row: green = max points, yellow = ≥50%, red = <50%. */
function leftStripeClass(attempt: StoredAttempt): string {
  const score = extractScore(attempt);
  if (!score || score.max <= 0) {
    return "border-l-2 border-l-border";
  }
  if (score.awarded >= score.max) {
    return "border-l-2 border-l-ok";
  }
  const ratio = score.awarded / score.max;
  if (ratio >= 0.5) {
    return "border-l-2 border-l-warn";
  }
  return "border-l-2 border-l-bad";
}

export interface ProgressRecentAttemptsProps {
  tasks: TaskListItem[];
}

export function ProgressRecentAttempts({ tasks }: ProgressRecentAttemptsProps) {
  const level = useTargetLevel();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pageFromUrl = parsePageParam(searchParams.get("page"));

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const rows = useMemo(() => {
    let list = attempts;

    if (level !== "all") {
      list = list.filter((a) => a.sourceLevel === level);
    }

    const openRank = (a: StoredAttempt) =>
      taskById.get(a.taskId)?.task_type === "open" ? 0 : 1;

    return [...list].sort((a, b) => {
      const ro = openRank(a) - openRank(b);
      if (ro !== 0) return ro;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [attempts, level, taskById]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(pageFromUrl, totalPages);

  const queryString = searchParams.toString();

  useEffect(() => {
    if (rows.length === 0) return;
    if (pageFromUrl > totalPages) {
      const next = new URLSearchParams(queryString);
      if (totalPages <= 1) {
        next.delete("page");
      } else {
        next.set("page", String(totalPages));
      }
      const q = next.toString();
      router.replace(q ? `/progress?${q}` : "/progress", { scroll: false });
      return;
    }
    if (searchParams.get("page") === "1") {
      const next = new URLSearchParams(queryString);
      next.delete("page");
      const q = next.toString();
      router.replace(q ? `/progress?${q}` : "/progress", { scroll: false });
    }
  }, [rows.length, pageFromUrl, totalPages, queryString, router, searchParams]);

  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, currentPage]);

  return (
    <section className="space-y-4" aria-label="Ostatnie rozwiązania">
      {rows.length === 0 ? (
        <p className="rounded-sm border border-border bg-surface px-4 py-6 text-sm text-ink-muted">
          Brak jeszcze ocenionych rozwiązań. Po ocenie w /solve pojawią się tutaj.
        </p>
      ) : (
        <>
        <ul className="divide-y divide-border rounded-sm border border-border bg-surface">
          {pageRows.map((a) => {
            const score = extractScore(a);

            return (
              <li key={a.id} className={leftStripeClass(a)}>
                <Link
                  href={`/solve/${a.taskId}?${new URLSearchParams({
                    attempt: a.id,
                    from: "progress",
                  }).toString()}`}
                  className={
                    "flex flex-col gap-1 px-4 py-3 transition-colors sm:flex-row sm:items-baseline sm:justify-between " +
                    "hover:bg-chip/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  }
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-medium tabular-nums text-ink">
                        {a.taskNumber ? `Zad. ${a.taskNumber}` : a.taskId}
                        <span className="font-normal text-ink-muted">
                          {" "}
                          · {levelShort(a.sourceLevel)} {a.sourceYear}
                        </span>
                      </span>
                    </div>
                    {a.taskTitle ? (
                      <p className="line-clamp-2 text-xs text-ink-muted">
                        {a.taskTitle}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 sm:flex-col sm:items-end sm:text-right">
                    {score ? (
                      <span className="font-serif text-lg tabular-nums text-ink">
                        {score.awarded}/{score.max} pkt
                      </span>
                    ) : (
                      <span className="text-xs text-ink-muted">Ocenione</span>
                    )}
                    <time
                      className="text-xs tabular-nums text-ink-muted"
                      dateTime={a.createdAt}
                    >
                      {formatRelativeOrDate(a.createdAt)}
                    </time>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        {totalPages > 1 ? (
          <div className="space-y-3">
            <nav
              className="flex flex-wrap items-stretch justify-center gap-2 sm:gap-3"
              aria-label="Paginacja listy"
            >
              <div
                className={
                  "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-sm border border-border px-2 sm:min-w-0 sm:px-3 " +
                  (currentPage > 1 ? "bg-surface" : "bg-chip/60")
                }
              >
                {currentPage > 1 ? (
                  <Link
                    href={buildProgressListHref(
                      new URLSearchParams(queryString),
                      currentPage - 1,
                    )}
                    className="text-sm font-medium text-ink transition-colors hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    scroll={false}
                  >
                    ← Poprzednia
                  </Link>
                ) : (
                  <span className="text-sm text-ink-subtle" aria-disabled="true">
                    ← Poprzednia
                  </span>
                )}
              </div>
              <div className="flex min-h-11 min-w-0 max-w-full flex-1 items-center justify-center rounded-sm border border-border bg-surface px-3 py-2 sm:flex-none sm:px-5">
                <span className="text-center text-sm tabular-nums text-ink-muted">
                  Strona {currentPage} z {totalPages}
                  <span className="text-ink-subtle"> · łącznie {rows.length}</span>
                </span>
              </div>
              <div
                className={
                  "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-sm border border-border px-2 sm:min-w-0 sm:px-3 " +
                  (currentPage < totalPages ? "bg-surface" : "bg-chip/60")
                }
              >
                {currentPage < totalPages ? (
                  <Link
                    href={buildProgressListHref(
                      new URLSearchParams(queryString),
                      currentPage + 1,
                    )}
                    className="text-sm font-medium text-ink transition-colors hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    scroll={false}
                  >
                    Następna →
                  </Link>
                ) : (
                  <span className="text-sm text-ink-subtle" aria-disabled="true">
                    Następna →
                  </span>
                )}
              </div>
            </nav>

            {totalPages <= 12 ? (
              <div
                className="flex flex-wrap justify-center gap-2"
                role="list"
                aria-label="Wybierz stronę"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (pageNum) => {
                    const pageHref = buildProgressListHref(
                      new URLSearchParams(queryString),
                      pageNum,
                    );
                    const isActive = pageNum === currentPage;
                    return (
                      <div key={pageNum} role="listitem">
                        {isActive ? (
                          <span
                            className="flex size-10 items-center justify-center rounded-sm border border-border bg-ink text-sm font-medium tabular-nums text-surface"
                            aria-current="page"
                          >
                            {pageNum}
                          </span>
                        ) : (
                          <Link
                            href={pageHref}
                            className="flex size-10 items-center justify-center rounded-sm border border-border bg-surface text-sm font-medium tabular-nums text-ink transition-colors hover:bg-chip/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            scroll={false}
                          >
                            {pageNum}
                          </Link>
                        )}
                      </div>
                    );
                  },
                )}
              </div>
            ) : null}
          </div>
        ) : null}
        </>
      )}
    </section>
  );
}
