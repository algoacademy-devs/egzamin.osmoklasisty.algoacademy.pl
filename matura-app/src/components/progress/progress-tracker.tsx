"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import ProgressBar from "@/components/ui/progress-bar";
import { ChevronRightIcon } from "@/components/ui/icons";
import type { MegaTag, SubTag, TaskListItem } from "@/lib/types";

// PP/PR level filter shared with home's next-task-button via the same
// localStorage key. Kept local to progress area per "do not modify src/lib"
// constraint in this agent's scope.
type LevelFilter = "PP" | "PR" | "all";
const LEVEL_KEY = "matura:target-level";

function loadLevel(): LevelFilter {
  if (typeof window === "undefined") return "all";
  const stored = window.localStorage.getItem(LEVEL_KEY);
  if (stored === "PP" || stored === "PR") return stored;
  return "all";
}

function getLevelServerSnapshot(): LevelFilter {
  return "all";
}

function subscribeToLevel(cb: () => void): () => void {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

export function useTargetLevel(): LevelFilter {
  return useSyncExternalStore(
    useCallback((cb: () => void) => subscribeToLevel(cb), []),
    loadLevel,
    getLevelServerSnapshot,
  );
}

/**
 * Progress tracker — Chunk 3-E handoff reskin.
 *
 * Presents attempt-derived mastery data:
 *   - Mega-tag 2×2 grid (Algebra / Funkcje / Geometria / Dyskretna)
 *   - Mega-tag filter chips
 *   - Sub-tag mastery list, worst-first
 *   - 7-day activity bar chart (tasks + points per day, no "minutes")
 *
 * Presentation only. All numeric computation reuses `extractScore()` from
 * `@/lib/score` (Invariant B — score extraction field names locked).
 * localStorage (`matura:grading-attempts:v1`) and cross-tab sync are
 * preserved via `useSyncExternalStore`.
 */

export interface ProgressTrackerProps {
  tasks: TaskListItem[];
  years: number[];
  megaTags: MegaTag[];
  subTagsByMega: Record<MegaTag, SubTag[]>;
}

// Mega-tag accent colors per INVENTORY §2. Inline OKLCH strings so they can
// be applied via style={{ background }} without adding Tailwind tokens for
// what is a fixed 4-value lookup.
const MEGA_COLOR: Record<MegaTag, string> = {
  Algebra: "oklch(0.70 0.14 55)", // terracotta
  Funkcje_i_Ciągi: "oklch(0.62 0.13 230)", // blue
  Geometria: "oklch(0.65 0.14 155)", // green
  Dyskretna: "oklch(0.60 0.15 310)", // purple
};

// Short labels used in filter chips + grid (handoff uses proper case).
const MEGA_SHORT_LABEL: Record<MegaTag, string> = {
  Algebra: "Algebra",
  Funkcje_i_Ciągi: "Funkcje i Ciągi",
  Geometria: "Geometria",
  Dyskretna: "Dyskretna",
};

type MasteryRow = {
  subTag: SubTag;
  megaTag: MegaTag;
  /** Count of tasks with ≥1 attempt on record. Rendered as "X / Y zadań". */
  attempts: number;
  /** Count of tasks where the LATEST attempt earned full points
   *  (awarded === max). Drives `percent`. Founder decision Q-A
   *  2026-04-23: "zrobione" means full score, not just attempted. */
  solved: number;
  totalTasks: number;
  awarded: number;
  max: number;
  percent: number | null;
  lastAttempt: string | null;
};

type MegaSummary = {
  megaTag: MegaTag;
  solved: number;
  total: number;
  percent: number | null;
};

function masteryTone(
  percent: number | null,
): "neutral" | "bad" | "warn" | "ok" {
  if (percent === null) return "neutral";
  if (percent < 40) return "bad";
  if (percent < 70) return "warn";
  return "ok";
}

function toneBg(tone: ReturnType<typeof masteryTone>): string {
  switch (tone) {
    case "bad":
      return "bg-bad-soft";
    case "warn":
      return "bg-warn-soft";
    case "ok":
      return "bg-ok-soft";
    default:
      return "bg-chip";
  }
}

function toneText(tone: ReturnType<typeof masteryTone>): string {
  switch (tone) {
    case "bad":
      return "text-bad";
    case "warn":
      return "text-warn";
    case "ok":
      return "text-ok";
    default:
      return "text-ink-subtle";
  }
}

function toneVariant(
  tone: ReturnType<typeof masteryTone>,
): "accent" | "ok" | "warn" | "bad" {
  if (tone === "neutral") return "accent";
  return tone;
}

function formatRelativePl(iso: string | null): string | null {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const now = Date.now();
  const diff = now - then.getTime();
  const day = 24 * 60 * 60 * 1000;
  if (diff < 60 * 60 * 1000) return "przed chwilą";
  if (diff < day) return "dzisiaj";
  if (diff < 2 * day) return "wczoraj";
  const days = Math.floor(diff / day);
  if (days < 7) return `${days} dni temu`;
  if (days < 14) return "w zeszłym tygodniu";
  if (days < 30) return `${Math.floor(days / 7)} tyg. temu`;
  if (days < 60) return "ponad miesiąc temu";
  return `${Math.floor(days / 30)} mies. temu`;
}

type MegaFilter = MegaTag | "all";

export function ProgressTracker({
  tasks,
  megaTags,
  subTagsByMega,
}: ProgressTrackerProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const level = useTargetLevel();

  const [megaFilter, setMegaFilter] = useState<MegaFilter>("all");

  // Filter task universe by level so "X / Y zadań rozwiązanych" is honest.
  const levelTasks = useMemo(
    () =>
      level === "all" ? tasks : tasks.filter((t) => t.source_level === level),
    [tasks, level],
  );

  // Filter attempts to only those matching the level filter. Each attempt's
  // taskId is checked against the level-filtered task set.
  const levelTaskIds = useMemo(
    () => new Set(levelTasks.map((t) => t.id)),
    [levelTasks],
  );
  const levelAttempts = useMemo(
    () =>
      level === "all"
        ? attempts
        : attempts.filter((a) => levelTaskIds.has(a.taskId)),
    [attempts, levelTaskIds, level],
  );

  // -------------------- Derived data --------------------
  const { mastery, megaSummaries, weeklyStats } = useMemo(() => {
    // Latest attempt per task (for "current" mastery).
    const latestByTask = new Map<string, StoredAttempt>();
    for (const attempt of levelAttempts) {
      const existing = latestByTask.get(attempt.taskId);
      if (!existing || attempt.createdAt > existing.createdAt) {
        latestByTask.set(attempt.taskId, attempt);
      }
    }

    // Index tasks by sub_tag and mega_tag.
    const subTagToMega = new Map<SubTag, MegaTag>();
    const tasksBySubTag = new Map<SubTag, Set<string>>();
    const tasksByMega = new Map<MegaTag, Set<string>>();
    for (const task of levelTasks) {
      subTagToMega.set(task.sub_tag, task.mega_tag);

      let subBucket = tasksBySubTag.get(task.sub_tag);
      if (!subBucket) {
        subBucket = new Set();
        tasksBySubTag.set(task.sub_tag, subBucket);
      }
      subBucket.add(task.id);

      let megaBucket = tasksByMega.get(task.mega_tag);
      if (!megaBucket) {
        megaBucket = new Set();
        tasksByMega.set(task.mega_tag, megaBucket);
      }
      megaBucket.add(task.id);
    }

    // Sub-tag mastery rows.
    //
    // Mastery formula fixed 2026-04-23 per audit #29 watch-out + Gap 4 +
    // founder Q-A. Previous: `percent = sum(awarded) / sum(max)` across
    // latest attempts — a student who tried 2 of 15 tasks and got full
    // points on both read as "100% mastery" even though 13 tasks were
    // untouched. New: `percent = solved_tasks / total_tasks_in_subtag`
    // where "solved" means the latest attempt earned full points.
    const rows: MasteryRow[] = [];
    for (const [subTag, taskIds] of tasksBySubTag) {
      const megaTag = subTagToMega.get(subTag)!;
      let attemptedCount = 0;
      let solvedCount = 0;
      let awarded = 0;
      let max = 0;
      let lastAttempt: string | null = null;

      for (const taskId of taskIds) {
        const latest = latestByTask.get(taskId);
        if (!latest) continue;
        attemptedCount += 1;
        const score = extractScore(latest);
        if (score) {
          awarded += score.awarded;
          max += score.max;
          if (score.max > 0 && score.awarded === score.max) {
            solvedCount += 1;
          }
        }
        if (!lastAttempt || latest.createdAt > lastAttempt) {
          lastAttempt = latest.createdAt;
        }
      }

      const totalTasks = taskIds.size;
      rows.push({
        subTag,
        megaTag,
        attempts: attemptedCount,
        solved: solvedCount,
        totalTasks,
        awarded,
        max,
        percent: totalTasks > 0
          ? Math.round((solvedCount / totalTasks) * 100)
          : null,
        lastAttempt,
      });
    }

    // Sort: worst percent first; null (no score) goes last.
    rows.sort((a, b) => {
      const ap = a.percent ?? 101;
      const bp = b.percent ?? 101;
      if (ap !== bp) return ap - bp;
      return b.attempts - a.attempts;
    });

    // Mega-tag summaries. Same formula fix as sub-tag rows — "solved" now
    // means "tasks where the LATEST attempt earned full points", and
    // `percent = solved / total_tasks_in_mega`. Previously "solved" counted
    // merely-attempted tasks and the displayed "X rozwiązanych" label was
    // technically wrong (it said rozwiązanych but showed attempted count).
    const summaries: MegaSummary[] = megaTags.map((mega) => {
      const taskIds = tasksByMega.get(mega) ?? new Set<string>();
      let solved = 0;
      for (const id of taskIds) {
        const latest = latestByTask.get(id);
        if (!latest) continue;
        const score = extractScore(latest);
        if (score && score.max > 0 && score.awarded === score.max) {
          solved += 1;
        }
      }
      const total = taskIds.size;
      return {
        megaTag: mega,
        solved,
        total,
        percent: total > 0 ? Math.round((solved / total) * 100) : null,
      };
    });

    // 7-day activity chart.
    const today = new Date();
    const todayMid = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    const weekly = Array.from({ length: 7 }).map((_, i) => {
      const date = new Date(todayMid);
      date.setDate(date.getDate() - (6 - i));
      return { date, tasks: 0, points: 0 };
    });

    const dayLabels = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];

    for (const attempt of levelAttempts) {
      const d = new Date(attempt.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const dayMid = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const deltaDays = Math.round(
        (todayMid.getTime() - dayMid.getTime()) / (24 * 60 * 60 * 1000),
      );
      if (deltaDays < 0 || deltaDays > 6) continue;
      const bucket = weekly[6 - deltaDays];
      if (!bucket) continue;
      bucket.tasks += 1;
      const score = extractScore(attempt);
      if (score) {
        bucket.points += score.awarded;
      }
    }

    const weeklyBars = weekly.map((bucket) => ({
      day: dayLabels[bucket.date.getDay()] ?? "",
      tasks: bucket.tasks,
      points: bucket.points,
      isToday:
        bucket.date.getTime() === todayMid.getTime(),
    }));

    const weeklyTotal = {
      tasks: weeklyBars.reduce((s, b) => s + b.tasks, 0),
      points: weeklyBars.reduce((s, b) => s + b.points, 0),
    };

    return {
      mastery: rows,
      megaSummaries: summaries,
      weeklyStats: { bars: weeklyBars, total: weeklyTotal },
    };
  }, [levelAttempts, levelTasks, megaTags]);

  // -------------------- Empty state --------------------
  const hasAttempts = levelAttempts.length > 0;
  if (!hasAttempts) {
    return (
      <div className="space-y-6">
        <MegaTagGrid
          summaries={megaSummaries}
          megaFilter={megaFilter}
          onSelect={() => {}}
        />
        <div className="rounded-md border border-border bg-surface p-6 text-center">
          <p className="text-pretty text-sm text-ink-muted">
            Rozwiąż pierwsze zadanie, żeby zobaczyć opanowanie tematów.
          </p>
          <Link
            href="/zadania?view=browser"
            className="mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-sm bg-accent px-5 py-2.5 text-sm font-semibold text-[var(--color-accent-ink-on-solid)] transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Przejdź do bazy zadań
            <ChevronRightIcon width={14} height={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const filteredMastery =
    megaFilter === "all"
      ? mastery
      : mastery.filter((row) => row.megaTag === megaFilter);

  // Ignore subTagsByMega — used only to preserve the prop contract. The
  // mastery data is derived from attempts, not the full sub-tag universe.
  void subTagsByMega;

  return (
    <div className="space-y-6">
      <MegaTagGrid
        summaries={megaSummaries}
        megaFilter={megaFilter}
        onSelect={(m) => setMegaFilter(megaFilter === m ? "all" : m)}
      />

      <section aria-label="Filtr działów" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
            {megaFilter === "all"
              ? "Wszystkie tematy · od słabych"
              : `${MEGA_SHORT_LABEL[megaFilter]} · od słabych`}
          </div>
        </div>
        <div className="-mx-1 flex flex-wrap items-center gap-2 px-1">
          <FilterChip
            active={megaFilter === "all"}
            onClick={() => setMegaFilter("all")}
            label="Wszystkie"
          />
          {megaTags.map((mega) => (
            <FilterChip
              key={mega}
              active={megaFilter === mega}
              onClick={() => setMegaFilter(mega)}
              label={MEGA_SHORT_LABEL[mega]}
              dotColor={MEGA_COLOR[mega]}
            />
          ))}
        </div>
      </section>

      <MasteryList rows={filteredMastery} level={level} />

      <SevenDayChart stats={weeklyStats} />
    </div>
  );
}

// ---------------------------------------------------------------------------

function FilterChip({
  active,
  onClick,
  label,
  dotColor,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  dotColor?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-pill border px-3 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        active
          ? "border-ink bg-ink text-surface"
          : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
      }`}
    >
      {dotColor ? (
        <span
          aria-hidden="true"
          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: active ? "currentColor" : dotColor }}
        />
      ) : null}
      {label}
    </button>
  );
}

function MegaTagGrid({
  summaries,
  megaFilter,
  onSelect,
}: {
  summaries: MegaSummary[];
  megaFilter: MegaFilter;
  onSelect: (mega: MegaTag) => void;
}) {
  return (
    <section aria-label="Działy" className="space-y-3">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Działy
      </div>
      <div className="grid grid-cols-2 gap-3">
        {summaries.map((summary) => {
          const isActive = megaFilter === summary.megaTag;
          const color = MEGA_COLOR[summary.megaTag];
          return (
            <button
              type="button"
              key={summary.megaTag}
              onClick={() => onSelect(summary.megaTag)}
              className={`flex flex-col gap-2 rounded-md border bg-surface p-3 text-left transition-colors sm:p-4 ${
                isActive
                  ? "border-[1.5px] border-accent"
                  : "border-border hover:border-border-strong"
              }`}
            >
              <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: color }}
                />
                <span className="truncate">
                  {MEGA_SHORT_LABEL[summary.megaTag]}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-serif tabular-nums text-2xl leading-none text-ink">
                  {summary.percent ?? 0}
                </span>
                <span className="text-xs text-ink-subtle">%</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-pill bg-chip">
                <div
                  className="h-full rounded-pill"
                  style={{
                    width: `${summary.percent ?? 0}%`,
                    background: color,
                  }}
                />
              </div>
              <div className="text-[10px] text-ink-subtle tabular-nums">
                {summary.solved} / {summary.total} zadań rozwiązanych
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function buildDrilldownHref(subTag: SubTag, level: LevelFilter): string {
  // task-browser reads `sub_tag`, `mega_tag`, `level`, `sort` param names.
  // `sort=worst_score` is the "weakest scores first" sort key.
  const params = new URLSearchParams();
  params.set("sub_tag", subTag);
  params.set("sort", "worst_score");
  if (level !== "all") params.set("level", level);
  return `/zadania?${params.toString()}`;
}

function MasteryList({
  rows,
  level,
}: {
  rows: MasteryRow[];
  level: LevelFilter;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-border bg-surface p-5 text-center text-sm text-ink-muted">
        Brak prób w tym dziale — wybierz inny filtr lub rozwiąż zadanie.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <ul className="divide-y divide-border">
        {rows.map((row) => {
          const tone = masteryTone(row.percent);
          const label = formatRelativePl(row.lastAttempt);
          const href = buildDrilldownHref(row.subTag, level);
          const subLabel = formatSubTag(row.subTag);
          return (
            <li key={row.subTag}>
              <Link
                href={href}
                aria-label={`Zobacz zadania z tematu ${subLabel}, posortowane od najsłabszych wyników`}
                className="group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-chip focus-visible:bg-chip focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:px-5"
              >
                <div
                  className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md ${toneBg(tone)}`}
                >
                  <span
                    className={`font-serif tabular-nums text-sm font-semibold leading-none ${toneText(tone)}`}
                  >
                    {row.percent ?? "—"}
                  </span>
                  <span
                    className={`mt-0.5 text-[9px] ${toneText(tone)}`}
                  >
                    %
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink">
                    {subLabel}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-subtle">
                    <span
                      aria-hidden="true"
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ background: MEGA_COLOR[row.megaTag] }}
                    />
                    <span>{formatMegaTag(row.megaTag)}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {row.attempts} / {row.totalTasks} zadań
                    </span>
                    {label ? (
                      <>
                        <span>·</span>
                        <span>Ostatnio: {label}</span>
                      </>
                    ) : row.attempts === 0 ? (
                      <>
                        <span>·</span>
                        <span>Nie zaczęte</span>
                      </>
                    ) : null}
                  </div>
                  <div className="mt-2">
                    <ProgressBar
                      value={row.percent ?? 0}
                      variant={toneVariant(tone)}
                      height="sm"
                      aria-label={`Opanowanie: ${row.percent ?? 0} procent`}
                    />
                  </div>
                </div>
                <ChevronRightIcon
                  width={16}
                  height={16}
                  className="shrink-0 text-ink-subtle transition-colors group-hover:text-ink"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SevenDayChart({
  stats,
}: {
  stats: {
    bars: { day: string; tasks: number; points: number; isToday: boolean }[];
    total: { tasks: number; points: number };
  };
}) {
  const max = Math.max(1, ...stats.bars.map((b) => b.tasks));

  return (
    <section aria-label="Ostatnie 7 dni" className="space-y-3">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Ostatnie 7 dni
      </div>
      <div className="rounded-md border border-border bg-surface p-4 sm:p-5">
        <div className="flex h-20 items-end gap-1.5 sm:gap-2">
          {stats.bars.map((bar, i) => {
            const heightPct = bar.tasks === 0 ? 6 : (bar.tasks / max) * 100;
            return (
              <div
                key={i}
                className="flex flex-1 flex-col items-center gap-1.5"
              >
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-sm ${
                      bar.tasks === 0
                        ? "bg-chip"
                        : bar.isToday
                          ? "bg-accent"
                          : "bg-ink-muted"
                    }`}
                    style={{ height: `${heightPct}%`, minHeight: 3 }}
                    title={`${bar.day}: ${bar.tasks} zadań, ${bar.points} pkt`}
                  />
                </div>
                <div
                  className={`text-[10px] tabular-nums ${
                    bar.isToday
                      ? "font-semibold text-accent-ink"
                      : "text-ink-subtle"
                  }`}
                >
                  {bar.day}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex items-baseline gap-6 border-t border-border pt-3 sm:gap-8">
          <div>
            <div className="font-serif tabular-nums text-xl leading-none text-ink">
              {stats.total.tasks}
            </div>
            <div className="mt-1 text-[10px] text-ink-subtle">
              zadań w tym tygodniu
            </div>
          </div>
          <div>
            <div className="font-serif tabular-nums text-xl leading-none text-ink">
              {stats.total.points}
            </div>
            <div className="mt-1 text-[10px] text-ink-subtle">
              punktów zdobytych
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export type { MegaFilter };
