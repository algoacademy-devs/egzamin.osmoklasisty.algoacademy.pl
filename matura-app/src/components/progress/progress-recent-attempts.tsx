"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  isAttemptGradeResultUnseen,
  getGradeSeenServerSnapshot,
  getGradeSeenVersion,
  subscribeAttemptGradeSeen,
} from "@/lib/attempt-grade-seen";
import {
  isAiModelGradedAttempt,
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { AttemptSourceBadge } from "@/components/ui/attempt-source-badge";
import { SparkleIcon } from "@/components/ui/icons";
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

function buildProgressListHref(
  searchParams: URLSearchParams,
  page: number,
): string {
  const next = new URLSearchParams(searchParams.toString());
  if (page <= 1) {
    next.delete("page");
  } else {
    next.set("page", String(page));
  }
  const q = next.toString();
  return q ? `/progress?${q}` : "/progress";
}

/** Mirrors task-browser `getPaginationItems` — ellipsis when many pages. */
function getPaginationItems(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, currentPage]);

  for (const offset of [-1, 1]) {
    const page = currentPage + offset;
    if (page > 1 && page < totalPages) {
      pages.add(page);
    }
  }

  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }

  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sortedPages = [...pages]
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((left, right) => left - right);
  const items: Array<number | "ellipsis"> = [];

  for (const page of sortedPages) {
    const previous = items[items.length - 1];
    if (typeof previous === "number" && page - previous > 1) {
      items.push("ellipsis");
    }
    items.push(page);
  }

  return items;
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

  const gradeSeenVersion = useSyncExternalStore(
    subscribeAttemptGradeSeen,
    getGradeSeenVersion,
    getGradeSeenServerSnapshot,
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
          Brak jeszcze ocenionych rozwiązań. Po ocenie w /solve pojawią się
          tutaj.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-sm border border-border bg-surface">
            {pageRows.map((a) => {
              const score = extractScore(a);
              const showCheckGradeBadge =
                isAiModelGradedAttempt(a) && isAttemptGradeResultUnseen(a.id);
              void gradeSeenVersion;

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
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium tabular-nums text-ink">
                          {a.taskNumber ? `Zad. ${a.taskNumber}` : a.taskId}
                          <span className="font-normal text-ink-muted">
                            {" "}
                            · {levelShort(a.sourceLevel)} {a.sourceYear}
                          </span>
                        </span>
                        {showCheckGradeBadge ? (
                          <span
                            className="inline-flex h-6 shrink-0 items-center gap-1 rounded-pill border border-info/40 bg-info-soft px-2 text-[10px] font-semibold tracking-wide text-info max-sm:mt-0.5"
                          >
                            <SparkleIcon
                              width={12}
                              height={12}
                              className="shrink-0 text-info"
                              aria-hidden
                            />
                            Sprawdź ocenę
                          </span>
                        ) : null}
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
                      <span className="flex items-center gap-2">
                        <time
                          className="text-xs tabular-nums text-ink-muted"
                          dateTime={a.createdAt}
                        >
                          {formatRelativeOrDate(a.createdAt)}
                        </time>
                        <AttemptSourceBadge source={a.source} />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 ? (
            <nav
              className="grid w-full min-w-0 max-sm:grid-cols-2 sm:grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-x-2 gap-y-2 sm:gap-x-3"
              aria-label="Paginacja listy"
            >
              <div className="min-w-0 justify-self-start max-sm:row-start-1 max-sm:col-start-1">
                {currentPage > 1 ? (
                  <Link
                    href={buildProgressListHref(
                      new URLSearchParams(queryString),
                      currentPage - 1,
                    )}
                    className="inline-flex min-h-11 items-center rounded-sm border border-border bg-surface px-2.5 py-2 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-3"
                    scroll={false}
                    aria-label="Poprzednia strona"
                  >
                    ← Poprzednia
                  </Link>
                ) : (
                  <span
                    className="inline-flex min-h-11 items-center rounded-sm border border-border bg-chip/60 px-2.5 py-2 text-sm text-ink-subtle sm:px-3"
                    aria-disabled="true"
                  >
                    ← Poprzednia
                  </span>
                )}
              </div>

              <div
                className="flex min-h-11 min-w-0 max-sm:col-span-2 max-sm:row-start-2 max-sm:max-w-full max-sm:overflow-x-auto max-sm:justify-center max-sm:pb-0.5 sm:col-start-2 sm:row-start-1 sm:px-1"
                role="list"
                aria-label="Wybierz stronę"
              >
                <div className="flex w-max min-w-0 max-w-full flex-nowrap items-center justify-center gap-1 sm:gap-1.5">
                  {getPaginationItems(currentPage, totalPages).map(
                    (item, index) => {
                      const qs = new URLSearchParams(queryString);
                      return item === "ellipsis" ? (
                        <span
                          key={`e-${index}`}
                          className="px-0.5 text-sm text-ink-subtle"
                          aria-hidden="true"
                        >
                          …
                        </span>
                      ) : (
                        <div key={item} role="listitem">
                          {item === currentPage ? (
                            <span
                              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-sm border border-ink bg-ink text-sm font-semibold tabular-nums text-surface"
                              aria-current="page"
                              aria-label={`Strona ${item}`}
                            >
                              {item}
                            </span>
                          ) : (
                            <Link
                              href={buildProgressListHref(qs, item)}
                              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-sm border border-border bg-surface text-sm font-semibold tabular-nums text-ink-muted transition-colors hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                              scroll={false}
                              aria-label={`Strona ${item}`}
                            >
                              {item}
                            </Link>
                          )}
                        </div>
                      );
                    },
                  )}
                </div>
              </div>

              <div className="min-w-0 justify-self-end max-sm:row-start-1 max-sm:col-start-2">
                {currentPage < totalPages ? (
                  <Link
                    href={buildProgressListHref(
                      new URLSearchParams(queryString),
                      currentPage + 1,
                    )}
                    className="inline-flex min-h-11 items-center rounded-sm border border-border bg-surface px-2.5 py-2 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-3"
                    scroll={false}
                    aria-label="Następna strona"
                  >
                    Następna →
                  </Link>
                ) : (
                  <span
                    className="inline-flex min-h-11 items-center rounded-sm border border-border bg-chip/60 px-2.5 py-2 text-sm text-ink-subtle sm:px-3"
                    aria-disabled="true"
                  >
                    Następna →
                  </span>
                )}
              </div>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}
