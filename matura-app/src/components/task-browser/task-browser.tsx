"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import type { TaskListItem } from "@/lib/types";
import {
  difficultyColor,
  difficultyLabel,
  difficultyTo100,
  formatMegaTag,
  formatSubTag,
  formatTaskType,
} from "@/lib/task-presentation";
import Chip from "@/components/ui/chip";
import ProgressBar from "@/components/ui/progress-bar";
import { ChevronDownIcon, SearchIcon } from "@/components/ui/icons";

type LevelFilter = "all" | "PP" | "PR";
type TaskTypeFilter = "all" | "closed" | "open";
type AttemptFilter = "all" | "attempted" | "not_attempted";
type SortKey = "year" | "difficulty" | "solve_rate" | "points" | "worst_score" | "number";
type SortDir = "asc" | "desc";

const RATING_MIN = 800;
const RATING_MAX = 2200;
const RATING_STEP = 50;
const RATING_PRESETS = [
  { label: "Wszystkie", max: RATING_MAX, min: RATING_MIN },
  { label: "Bardzo łatwe", max: 1079, min: RATING_MIN },
  { label: "Łatwe", max: 1429, min: 1080 },
  { label: "Średnie", max: 1709, min: 1430 },
  { label: "Trudne", max: 1989, min: 1710 },
  { label: "Bardzo trudne", max: RATING_MAX, min: 1990 },
] as const;

const TASKS_PER_PAGE = 24;

export interface TaskBrowserProps {
  tasks: TaskListItem[];
  megaTags: TaskListItem["mega_tag"][];
  subTagsByMega: Record<TaskListItem["mega_tag"], TaskListItem["sub_tag"][]>;
  years: number[];
}

function isLevelFilter(value: string | null): value is LevelFilter {
  return value === "all" || value === "PP" || value === "PR";
}

function isTaskTypeFilter(value: string | null): value is TaskTypeFilter {
  return value === "all" || value === "closed" || value === "open";
}

function isAttemptFilter(value: string | null): value is AttemptFilter {
  return value === "all" || value === "attempted" || value === "not_attempted";
}

function parseRating(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clampRating(value: number): number {
  const rounded = Math.round(value / RATING_STEP) * RATING_STEP;
  return Math.min(RATING_MAX, Math.max(RATING_MIN, rounded));
}

function normalizeRatingRange(min: number, max: number): [number, number] {
  const normalizedMin = clampRating(min);
  const normalizedMax = clampRating(max);

  if (normalizedMin <= normalizedMax) {
    return [normalizedMin, normalizedMax];
  }

  return [normalizedMax, normalizedMin];
}

function isSortKey(value: string | null): value is SortKey {
  return (
    value === "year" ||
    value === "difficulty" ||
    value === "solve_rate" ||
    value === "points" ||
    value === "worst_score" ||
    value === "number"
  );
}

function isSortDir(value: string | null): value is SortDir {
  return value === "asc" || value === "desc";
}

function parsePage(value: string | null): number {
  if (!value) {
    return 1;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function normalizeSearchValue(value: string): string {
  // Invariant H — pl-PL locale lowercasing for Polish diacritics.
  return value.toLocaleLowerCase("pl-PL").replace(/\s+/g, " ").trim();
}

function matchesTagFilters(
  task: TaskListItem,
  megaTag: TaskListItem["mega_tag"] | "all",
  subTag: TaskListItem["sub_tag"] | "all",
): boolean {
  if (megaTag === "all" && subTag === "all") {
    return true;
  }

  return task.tag_refs.some(
    ([refMegaTag, refSubTag]) =>
      (megaTag === "all" || refMegaTag === megaTag) &&
      (subTag === "all" || refSubTag === subTag),
  );
}

function matchesTaskSearch(task: TaskListItem, query: string): boolean {
  if (!query) {
    return true;
  }

  const relatedTagLabels = task.tag_refs.flatMap(([megaTag, subTag]) => [
    formatMegaTag(megaTag),
    formatSubTag(subTag),
  ]);

  const haystack = normalizeSearchValue(
    [
      task.number,
      task.id,
      task.title,
      String(task.source_year),
      task.source_level,
      formatMegaTag(task.mega_tag),
      formatSubTag(task.sub_tag),
      formatTaskType(task.task_type),
      ...relatedTagLabels,
    ].join(" "),
  );

  return haystack.includes(query);
}

function compareTasks(
  left: TaskListItem,
  right: TaskListItem,
  sortKey: SortKey,
  sortDir: SortDir,
): number {
  const direction = sortDir === "asc" ? 1 : -1;

  const primary =
    sortKey === "year"
      ? left.source_year - right.source_year
      : sortKey === "number"
        ? left.source_year !== right.source_year
          ? left.source_year - right.source_year
          : parseFloat(left.number) - parseFloat(right.number)
      : sortKey === "difficulty"
        ? left.difficulty_rating - right.difficulty_rating
      : sortKey === "solve_rate"
        ? left.cke_percent - right.cke_percent
      : sortKey === "worst_score"
        ? 0
      : left.max_points - right.max_points;

  if (primary !== 0) {
    return primary * direction;
  }

  return left.id.localeCompare(right.id);
}

export function TaskBrowser({
  tasks,
  megaTags,
  subTagsByMega,
  years,
}: TaskBrowserProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const attempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const megaTagParam = searchParams.get("mega_tag");
  const megaTag =
    megaTagParam && megaTags.includes(megaTagParam as TaskListItem["mega_tag"])
      ? (megaTagParam as TaskListItem["mega_tag"])
      : "all";

  const availableSubTags =
    megaTag === "all"
      ? Array.from(
          new Set(megaTags.flatMap((tag) => subTagsByMega[tag] ?? [])),
        ).sort((left, right) =>
          formatSubTag(left).localeCompare(formatSubTag(right), "pl"),
        )
      : [...(subTagsByMega[megaTag] ?? [])].sort((left, right) =>
          formatSubTag(left).localeCompare(formatSubTag(right), "pl"),
        );

  const subTagParam = searchParams.get("sub_tag");
  const subTag =
    subTagParam && availableSubTags.includes(subTagParam as TaskListItem["sub_tag"])
      ? (subTagParam as TaskListItem["sub_tag"])
      : "all";

  const level = isLevelFilter(searchParams.get("level"))
    ? (searchParams.get("level") as LevelFilter)
    : "all";
  const year = searchParams.get("year") ?? "all";
  const taskType = isTaskTypeFilter(searchParams.get("task_type"))
    ? (searchParams.get("task_type") as TaskTypeFilter)
    : "all";
  const attemptFilter = isAttemptFilter(searchParams.get("attempt_status"))
    ? (searchParams.get("attempt_status") as AttemptFilter)
    : "all";
  const [ratingMin, ratingMax] = normalizeRatingRange(
    parseRating(searchParams.get("rating_min"), RATING_MIN),
    parseRating(searchParams.get("rating_max"), RATING_MAX),
  );
  const yearSelected = year !== "all";
  const defaultSort: SortKey = yearSelected ? "number" : "difficulty";
  const defaultDir: SortDir = yearSelected ? "asc" : "desc";
  const sort = isSortKey(searchParams.get("sort"))
    ? (searchParams.get("sort") as SortKey)
    : defaultSort;
  const dir = isSortDir(searchParams.get("dir"))
    ? (searchParams.get("dir") as SortDir)
    : defaultDir;
  const taskQuery = searchParams.get("q")?.trim() ?? "";
  const normalizedTaskQuery = normalizeSearchValue(taskQuery);
  const requestedPage = parsePage(searchParams.get("page"));
  const latestAttemptByTaskId = new Map<string, StoredAttempt>();

  for (const attempt of attempts) {
    const existingAttempt = latestAttemptByTaskId.get(attempt.taskId);
    if (!existingAttempt || attempt.createdAt > existingAttempt.createdAt) {
      latestAttemptByTaskId.set(attempt.taskId, attempt);
    }
  }
  const attemptedCount = latestAttemptByTaskId.size;

  function getAttemptScoreMeta(taskId: string): {
    attempt: StoredAttempt;
    awardedPoints: number | null;
    maxPoints: number | null;
    ratio: number | null;
  } | null {
    const attempt = latestAttemptByTaskId.get(taskId);

    if (!attempt || typeof attempt.result !== "object" || attempt.result === null) {
      return attempt ? { attempt, awardedPoints: null, maxPoints: null, ratio: null } : null;
    }

    const raw = attempt.result as Record<string, unknown>;
    // Invariant I — score badges extract pointsAwarded / maxPoints and display
    // the exact ratio; no bucketing, no rounding beyond the percent cast.
    const awardedPointsRaw = raw.points_awarded ?? raw.pointsAwarded;
    const maxPointsRaw = raw.max_points ?? raw.maxPoints;
    const awardedPoints =
      typeof awardedPointsRaw === "number" && Number.isFinite(awardedPointsRaw)
        ? awardedPointsRaw
        : null;
    const maxPoints =
      typeof maxPointsRaw === "number" && Number.isFinite(maxPointsRaw) && maxPointsRaw > 0
        ? maxPointsRaw
        : null;

    return {
      attempt,
      awardedPoints,
      maxPoints,
      ratio:
        typeof awardedPoints === "number" && typeof maxPoints === "number"
          ? awardedPoints / maxPoints
          : null,
    };
  }

  const filteredTasks = tasks
    .filter((task) => {
      const attemptScore = getAttemptScoreMeta(task.id);

      if (!matchesTagFilters(task, megaTag, subTag)) {
        return false;
      }
      if (level !== "all" && task.source_level !== level) {
        return false;
      }
      if (year !== "all" && String(task.source_year) !== year) {
        return false;
      }
      if (taskType === "closed" && task.task_type === "open") {
        return false;
      }
      if (taskType === "open" && task.task_type !== "open") {
        return false;
      }
      if (attemptFilter === "attempted" && !attemptScore) {
        return false;
      }
      if (attemptFilter === "not_attempted" && attemptScore) {
        return false;
      }
      if (!matchesTaskSearch(task, normalizedTaskQuery)) {
        return false;
      }
      if (task.difficulty_rating < ratingMin || task.difficulty_rating > ratingMax) {
        return false;
      }
      return true;
    })
    .sort((left, right) => {
      if (sort === "worst_score") {
        const leftScore = getAttemptScoreMeta(left.id);
        const rightScore = getAttemptScoreMeta(right.id);
        const scoreDirection = dir === "desc" ? 1 : -1;

        if (leftScore && rightScore) {
          const leftRatio = leftScore.ratio ?? 1;
          const rightRatio = rightScore.ratio ?? 1;
          if (leftRatio !== rightRatio) {
            return (leftRatio - rightRatio) * scoreDirection;
          }
        } else if (leftScore || rightScore) {
          return leftScore ? -scoreDirection : scoreDirection;
        }
      }

      return compareTasks(left, right, sort, dir);
    });

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / TASKS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  const pageStartIndex = (currentPage - 1) * TASKS_PER_PAGE;
  const pageEndIndex = pageStartIndex + TASKS_PER_PAGE;
  const paginatedTasks = filteredTasks.slice(pageStartIndex, pageEndIndex);
  const visibleRangeStart = filteredTasks.length === 0 ? 0 : pageStartIndex + 1;
  const visibleRangeEnd = Math.min(pageEndIndex, filteredTasks.length);
  const paginationItems = getPaginationItems(currentPage, totalPages);

  const groupByYear = sort === "year" || sort === "number";

  // A-006 — per-year-group collapse state. Key shape: `${year}-${level}`.
  // Default: undefined (treated as open). Local `useState` per handoff spec —
  // no URL persistence; the state is ephemeral across filter changes. We
  // don't reset it on filter change either, so if the same year-level key
  // reappears after the user toggled it, their last choice is respected.
  const [collapsedGroups, setCollapsedGroups] = useState<Map<string, boolean>>(
    () => new Map(),
  );
  const toggleGroup = (key: string) => {
    setCollapsedGroups((previous) => {
      const next = new Map(previous);
      next.set(key, !(previous.get(key) ?? false));
      return next;
    });
  };

  const hasActiveFilters =
    taskQuery.length > 0 ||
    megaTag !== "all" ||
    subTag !== "all" ||
    level !== "all" ||
    year !== "all" ||
    taskType !== "all" ||
    attemptFilter !== "all" ||
    ratingMin !== RATING_MIN ||
    ratingMax !== RATING_MAX ||
    sort !== defaultSort ||
    dir !== defaultDir;

  function navigateSearchParams(
    updates: Record<string, string>,
    mode: "push" | "replace" = "replace",
  ) {
    // Invariant E — URL search params are the source of truth for filter state.
    // Only the allowed param names are read/written here: mega_tag, sub_tag,
    // level, year, task_type, attempt_status, rating_min, rating_max, sort,
    // dir, page, q. The Chunk 3-B `view` param is owned by the page, not this
    // component — we pass it through untouched via the `URLSearchParams(...)`
    // clone below.
    const nextParams = new URLSearchParams(searchParams.toString());
    const shouldResetPage = Object.keys(updates).some((key) => key !== "page");

    for (const [name, value] of Object.entries(updates)) {
      if (
        value.trim() === "" ||
        value === "all" ||
        (name === "page" && value === "1") ||
        (name === "rating_min" && value === String(RATING_MIN)) ||
        (name === "rating_max" && value === String(RATING_MAX))
      ) {
        nextParams.delete(name);
      } else {
        nextParams.set(name, value);
      }
    }
    if (Object.prototype.hasOwnProperty.call(updates, "mega_tag")) {
      nextParams.delete("sub_tag");
    }

    if (shouldResetPage) {
      nextParams.delete("page");
    }

    const nextQuery = nextParams.toString();
    const nextUrl = nextQuery.length > 0 ? `${pathname}?${nextQuery}` : pathname;

    if (mode === "push") {
      router.push(nextUrl, { scroll: false });
      return;
    }

    router.replace(nextUrl, { scroll: false });
  }

  function updateSearchParam(name: string, value: string) {
    navigateSearchParams({ [name]: value });
  }

  function setRatingRange(min: number, max: number) {
    navigateSearchParams({
      rating_max: String(max),
      rating_min: String(min),
    });
  }

  function clearFilters() {
    navigateSearchParams({
      q: "",
      dir: "desc",
      level: "all",
      mega_tag: "all",
      rating_max: String(RATING_MAX),
      rating_min: String(RATING_MIN),
      sort: "difficulty",
      sub_tag: "all",
      attempt_status: "all",
      task_type: "all",
      year: "all",
    });
  }

  const currentQuery = searchParams.toString();

  // Year-group aggregation: rolled over the FULL filtered set (not just current
  // page) so "8 rozwiązanych z 14" reflects reality, not pagination.
  type YearGroupStats = {
    total: number;
    solved: number;
    partial: number;
    percentSolved: number;
  };
  const yearGroupStats = new Map<number, YearGroupStats>();
  if (groupByYear) {
    for (const t of filteredTasks) {
      const prev = yearGroupStats.get(t.source_year) ?? {
        total: 0,
        solved: 0,
        partial: 0,
        percentSolved: 0,
      };
      prev.total += 1;
      const meta = getAttemptScoreMeta(t.id);
      if (meta?.ratio != null) {
        if (meta.ratio >= 0.8) prev.solved += 1;
        else if (meta.ratio >= 0.4) prev.partial += 1;
      }
      yearGroupStats.set(t.source_year, prev);
    }
    for (const [k, v] of yearGroupStats) {
      v.percentSolved = v.total > 0 ? Math.round((v.solved / v.total) * 100) : 0;
      yearGroupStats.set(k, v);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-serif text-[26px] leading-tight text-ink sm:text-[28px]">
          Baza zadań
        </h1>
        <div className="text-xs text-ink-subtle tabular-nums">
          {filteredTasks.length} z {tasks.length} zadań · {attemptedCount} z
          zapisanym wynikiem
        </div>
      </div>

      {/* Level segmented control — primary axis */}
      <div
        role="tablist"
        aria-label="Poziom"
        className="grid grid-cols-3 gap-0 rounded-md border border-border bg-ground p-1"
      >
        {[
          { id: "all", label: "Wszystkie", sub: "PP + PR" },
          { id: "PP", label: "Podstawa", sub: "PP · obowiązkowa" },
          { id: "PR", label: "Rozszerzenie", sub: "PR · dodatkowa" },
        ].map((l) => {
          const active = level === l.id;
          return (
            <button
              key={l.id}
              role="tab"
              aria-selected={active}
              onClick={() => updateSearchParam("level", l.id)}
              type="button"
              className={`rounded-sm px-2 py-2 text-center transition ${
                active
                  ? "bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                  : "hover:bg-chip/50"
              }`}
            >
              <div
                className={`text-[13px] font-semibold ${
                  active ? "text-ink" : "text-ink-muted"
                }`}
              >
                {l.label}
              </div>
              <div className="mt-0.5 text-[10px] text-ink-subtle">{l.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Search input */}
      <label className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5">
        <SearchIcon
          width={16}
          height={16}
          className="text-ink-subtle"
          aria-hidden="true"
        />
        <input
          autoComplete="off"
          spellCheck={false}
          type="search"
          name="taskSearch"
          value={taskQuery}
          onChange={(event) => updateSearchParam("q", event.target.value)}
          placeholder="Szukaj numeru lub treści…"
          className="w-full border-none bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
        />
      </label>

      {/* Status pill row — attempt filter */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: "Wszystkie" },
          { id: "not_attempted", label: "Nierozwiązane" },
          { id: "attempted", label: "Rozwiązane" },
        ].map((f) => {
          const active = attemptFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => updateSearchParam("attempt_status", f.id)}
              className={`inline-flex min-h-11 items-center rounded-pill border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-ink bg-ink text-surface"
                  : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Mega-tag row — dział picker (USER_JOURNEY Flow 3 CRITICAL fix).
         URL param is `mega_tag` (preserving Invariant E). Chips use the
         shared <Chip> primitive wrapped in a button so the visual variant
         (accent for active, neutral for inactive) stays consistent with
         every other pill across the app. min-h-11 guarantees the 44px
         iOS/Android tap-target floor. */}
      <div className="space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
          Dział
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:justify-center lg:overflow-visible lg:px-0 lg:pb-0">
          <button
            aria-pressed={megaTag === "all"}
            className="inline-flex min-h-11 shrink-0 items-center rounded-pill focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => updateSearchParam("mega_tag", "all")}
            type="button"
          >
            <Chip variant={megaTag === "all" ? "accent" : "neutral"} size="md">
              Wszystkie
            </Chip>
          </button>
          {megaTags.map((tag) => {
            const active = megaTag === tag;
            return (
              <button
                key={tag}
                aria-pressed={active}
                className="inline-flex min-h-11 shrink-0 items-center rounded-pill focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => updateSearchParam("mega_tag", tag)}
                type="button"
              >
                <Chip variant={active ? "accent" : "neutral"} size="md">
                  {formatMegaTag(tag)}
                </Chip>
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty presets */}
      <div className="space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
          Trudność
        </div>
        <div className="flex flex-wrap gap-2">
          {RATING_PRESETS.map((preset) => {
            const isActive =
              ratingMin === preset.min && ratingMax === preset.max;
            return (
              <button
                key={preset.label}
                className={`inline-flex min-h-11 items-center rounded-pill border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? "border-ink bg-ink text-surface"
                    : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                }`}
                onClick={() => setRatingRange(preset.min, preset.max)}
                type="button"
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Detail selects + sort */}
      <details className="rounded-md border border-border bg-surface">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-ink-muted hover:text-ink">
          Więcej filtrów i sortowanie
        </summary>
        <div className="grid gap-4 border-t border-border px-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
              Rok
            </span>
            <select
              className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-border-strong"
              name="year"
              onChange={(event) => updateSearchParam("year", event.target.value)}
              value={year}
            >
              <option value="all">Wszystkie lata</option>
              {[...years].reverse().map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
              Typ zadania
            </span>
            <select
              className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-border-strong"
              name="task_type"
              onChange={(event) =>
                updateSearchParam("task_type", event.target.value)
              }
              value={taskType}
            >
              <option value="all">Wszystkie</option>
              <option value="closed">Zamknięte</option>
              <option value="open">Otwarte</option>
            </select>
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
              Temat szczegółowy
            </span>
            <select
              className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-border-strong disabled:opacity-50"
              disabled={availableSubTags.length === 0}
              name="sub_tag"
              onChange={(event) => updateSearchParam("sub_tag", event.target.value)}
              value={subTag}
            >
              <option value="all">Wszystkie tematy</option>
              {availableSubTags.map((item) => (
                <option key={item} value={item}>
                  {formatSubTag(item)}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-[1fr_auto] gap-2">
            <label className="space-y-1.5 text-sm">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
                Sortowanie
              </span>
              <select
                className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-border-strong"
                name="sort"
                onChange={(event) => updateSearchParam("sort", event.target.value)}
                value={sort}
              >
                <option value="number">Kolejność w arkuszu</option>
                <option value="year">Rok</option>
                <option value="difficulty">Trudność</option>
                <option value="solve_rate">Rozwiązało</option>
                <option value="points">Punkty</option>
                <option value="worst_score">Najsłabszy wynik</option>
              </select>
            </label>
            <button
              aria-label={
                dir === "desc"
                  ? "Zmień kierunek sortowania na rosnący"
                  : "Zmień kierunek sortowania na malejący"
              }
              className="mt-[22px] min-h-11 min-w-11 rounded-sm border border-border px-3 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={() =>
                updateSearchParam("dir", dir === "desc" ? "asc" : "desc")
              }
              type="button"
            >
              {dir === "desc" ? "↓" : "↑"}
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-sm border border-border px-3 py-2 text-sm text-ink-muted transition hover:border-border-strong hover:text-ink"
              >
                Wyczyść filtry
              </button>
            ) : null}
          </div>
        </div>
      </details>

      {/* Results */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-md border border-border bg-surface px-5 py-8 text-center sm:py-10">
          <div className="text-pretty text-base font-semibold text-ink">
            Brak zadań pasujących do filtrów
          </div>
          <p className="mt-2 text-pretty text-sm text-ink-muted">
            Zmień dział, temat albo poziom, żeby wrócić do pełnej listy.
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex min-h-11 items-center rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Wyczyść filtry
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Mobile / tablet — card stack (< lg). Preserves year grouping. */}
          <div className="lg:hidden">
            {groupByYear ? (
              <YearGroupedList
                tasks={paginatedTasks}
                currentQuery={currentQuery}
                getAttemptScoreMeta={getAttemptScoreMeta}
                yearGroupStats={yearGroupStats}
                collapsedGroups={collapsedGroups}
                onToggleGroup={toggleGroup}
              />
            ) : (
              <FlatTaskList
                tasks={paginatedTasks}
                currentQuery={currentQuery}
                getAttemptScoreMeta={getAttemptScoreMeta}
              />
            )}
          </div>
          {/* Desktop ≥1024px — dense table. Sticky header, sortable columns. */}
          <div className="hidden lg:block">
            <DesktopTaskTable
              tasks={paginatedTasks}
              currentQuery={currentQuery}
              getAttemptScoreMeta={getAttemptScoreMeta}
              sort={sort}
              dir={dir}
              onSort={(nextSort) => {
                if (sort === nextSort) {
                  updateSearchParam("dir", dir === "desc" ? "asc" : "desc");
                } else {
                  navigateSearchParams({
                    sort: nextSort,
                    dir: nextSort === "number" || nextSort === "year" ? "asc" : "desc",
                  });
                }
              }}
              groupByYear={groupByYear}
              yearGroupStats={yearGroupStats}
              collapsedGroups={collapsedGroups}
              onToggleGroup={toggleGroup}
            />
          </div>
        </>
      )}

      {filteredTasks.length > 0 ? (
        <PaginationControls
          currentPage={currentPage}
          onPageChange={(page) =>
            navigateSearchParams({ page: String(page) }, "push")
          }
          paginationItems={paginationItems}
          totalPages={totalPages}
          visibleRangeEnd={visibleRangeEnd}
          visibleRangeStart={visibleRangeStart}
        />
      ) : null}
    </div>
  );
}

type AttemptMeta = {
  attempt: StoredAttempt;
  awardedPoints: number | null;
  maxPoints: number | null;
  ratio: number | null;
};

type TaskRowGetters = {
  currentQuery: string;
  getAttemptScoreMeta: (taskId: string) => AttemptMeta | null;
};

function FlatTaskList({
  tasks,
  currentQuery,
  getAttemptScoreMeta,
}: {
  tasks: TaskListItem[];
} & TaskRowGetters) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      {tasks.map((task, i) => (
        <TaskRow
          key={task.id}
          task={task}
          currentQuery={currentQuery}
          attemptMeta={getAttemptScoreMeta(task.id)}
          divider={i < tasks.length - 1}
        />
      ))}
    </div>
  );
}

function YearGroupedList({
  tasks,
  currentQuery,
  getAttemptScoreMeta,
  yearGroupStats,
  collapsedGroups,
  onToggleGroup,
}: {
  tasks: TaskListItem[];
  yearGroupStats: Map<
    number,
    { total: number; solved: number; partial: number; percentSolved: number }
  >;
  collapsedGroups: Map<string, boolean>;
  onToggleGroup: (key: string) => void;
} & TaskRowGetters) {
  // Group in encounter order — preserves whichever sort direction is active.
  const groups: { year: number; level: string; items: TaskListItem[] }[] = [];
  for (const t of tasks) {
    const last = groups[groups.length - 1];
    const key = `${t.source_year}-${t.source_level}`;
    if (!last || `${last.year}-${last.level}` !== key) {
      groups.push({ year: t.source_year, level: t.source_level, items: [t] });
    } else {
      last.items.push(t);
    }
  }

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const stats = yearGroupStats.get(group.year);
        const groupKey = `${group.year}-${group.level}`;
        const isCollapsed = collapsedGroups.get(groupKey) ?? false;
        const headerLabel = `${group.year} ${group.level}${
          stats ? ` — ${stats.total} zadań, ${stats.solved} rozwiązanych ${stats.percentSolved}%` : ""
        }`;
        return (
          <div
            key={groupKey}
            className="overflow-hidden rounded-md border border-border bg-surface"
          >
            <button
              type="button"
              onClick={() => onToggleGroup(groupKey)}
              aria-expanded={!isCollapsed}
              aria-label={`${isCollapsed ? "Rozwiń" : "Zwiń"}: ${headerLabel}`}
              className={`flex w-full flex-col gap-2 px-4 py-3 text-left transition hover:bg-chip/40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                isCollapsed ? "" : "border-b border-border"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-serif text-[20px] leading-none tabular-nums text-ink">
                  {group.year}
                </span>
                <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                  {group.level}
                </span>
                {stats ? (
                  <span className="text-[11px] text-ink-subtle tabular-nums">
                    · {stats.total} zadań ·{" "}
                    <span className="text-ink-muted">
                      {stats.solved} rozwiązanych {stats.percentSolved}%
                    </span>
                  </span>
                ) : null}
                <ChevronDownIcon
                  width={14}
                  height={14}
                  aria-hidden="true"
                  className={`ml-auto shrink-0 text-ink-subtle transition-transform ${
                    isCollapsed ? "-rotate-90" : ""
                  }`}
                />
              </div>
              {stats ? (
                <ProgressBar
                  value={stats.solved}
                  max={Math.max(stats.total, 1)}
                  variant="ok"
                  height="sm"
                  aria-label={`Postęp dla ${group.year} ${group.level}`}
                />
              ) : null}
            </button>
            {!isCollapsed ? (
              <div>
                {group.items.map((task, i) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    currentQuery={currentQuery}
                    attemptMeta={getAttemptScoreMeta(task.id)}
                    divider={i < group.items.length - 1}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function TaskRow({
  task,
  currentQuery,
  attemptMeta,
  divider,
}: {
  task: TaskListItem;
  currentQuery: string;
  attemptMeta: AttemptMeta | null;
  divider: boolean;
}) {
  const difficulty100 = difficultyTo100(task.difficulty_rating);
  const diffColor = difficultyColor(task.difficulty_rating);
  const diffLabel = difficultyLabel(task.difficulty_rating);
  const href =
    currentQuery.length > 0
      ? `/solve/${task.id}?${currentQuery}`
      : `/solve/${task.id}`;

  // Visual status (solved / partial / none) is derived from the ratio but the
  // percentage shown below is the exact % — Invariant I.
  const status: "ok" | "warn" | "none" =
    attemptMeta?.ratio == null
      ? "none"
      : attemptMeta.ratio >= 0.8
        ? "ok"
        : attemptMeta.ratio >= 0.4
          ? "warn"
          : "none";

  const badgeBg =
    status === "ok"
      ? "bg-ok-soft"
      : status === "warn"
        ? "bg-warn-soft"
        : "bg-transparent";
  const badgeDotColor =
    status === "ok"
      ? "bg-ok"
      : status === "warn"
        ? "bg-warn"
        : "bg-border-strong";
  const badgeBorder =
    status === "none"
      ? "border border-dashed border-border-strong"
      : "border border-transparent";

  return (
    <Link
      href={href}
      className={`flex items-start gap-3 px-4 py-3 transition hover:bg-ground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
        divider ? "border-b border-border" : ""
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-sm ${badgeBg} ${badgeBorder}`}
      >
        <span className="text-[12px] font-semibold tabular-nums leading-none text-ink">
          {task.number}
        </span>
        <span
          aria-hidden="true"
          className={`mt-1 inline-block h-1 w-1 rounded-full ${badgeDotColor}`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-[13px] leading-snug text-ink">
          {task.title}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-ink-subtle">
          <span>{task.source_year}</span>
          <span aria-hidden="true">·</span>
          <span>{task.source_level}</span>
          <span aria-hidden="true">·</span>
          <span>{formatTaskType(task.task_type)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{task.max_points} pkt</span>
          <span aria-hidden="true">·</span>
          <span>{formatSubTag(task.sub_tag)}</span>
        </div>
        {attemptMeta ? <AttemptBadge meta={attemptMeta} /> : null}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span
          className="inline-flex rounded-sm px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white"
          style={{ backgroundColor: diffColor }}
          title={diffLabel}
        >
          {difficulty100}
        </span>
      </div>
    </Link>
  );
}

/**
 * DesktopTaskTable — DESKTOP_STRUCTURAL_AUDIT gap 2 fix.
 *
 * At ≥1024px the card stack wasted horizontal space (parity 5/10). Design
 * calls for a dense sortable table. Columns: #, Temat, Poziom, Rok, Typ, Pkt,
 * %CKE, Twój %.
 *
 * - Sort-aware header: clicking a column swaps `?sort=` and toggles `?dir=`.
 * - Sticky header stays visible as the body scrolls in-page.
 * - Row click navigates to /task/[id], preserving the current query string
 *   so back-navigation returns to the same filtered browser view.
 * - Preserves Invariant I (exact-% score badges) and Invariant E (URL params).
 */
function DesktopTaskTable({
  tasks,
  currentQuery,
  getAttemptScoreMeta,
  sort,
  dir,
  onSort,
  groupByYear,
  yearGroupStats,
  collapsedGroups,
  onToggleGroup,
}: {
  tasks: TaskListItem[];
  currentQuery: string;
  getAttemptScoreMeta: (taskId: string) => AttemptMeta | null;
  sort: SortKey;
  dir: SortDir;
  onSort: (nextSort: SortKey) => void;
  groupByYear: boolean;
  yearGroupStats: Map<
    number,
    { total: number; solved: number; partial: number; percentSolved: number }
  >;
  collapsedGroups: Map<string, boolean>;
  onToggleGroup: (key: string) => void;
}) {
  const columns: Array<{
    key: SortKey | null;
    label: string;
    align?: "left" | "right" | "center";
    width?: string;
  }> = [
    { key: "number", label: "#", align: "left", width: "w-16" },
    { key: null, label: "Temat", align: "left" },
    { key: null, label: "Poziom", align: "center", width: "w-20" },
    { key: "year", label: "Rok", align: "center", width: "w-20" },
    { key: null, label: "Typ", align: "center", width: "w-24" },
    { key: "points", label: "Pkt", align: "right", width: "w-14" },
    { key: "solve_rate", label: "%CKE", align: "right", width: "w-20" },
    { key: "worst_score", label: "Twój %", align: "right", width: "w-20" },
  ];

  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="border-b border-border">
            {columns.map((col, i) => {
              const sortable = col.key !== null;
              const isActive = sortable && sort === col.key;
              const alignClass =
                col.align === "right"
                  ? "text-right"
                  : col.align === "center"
                    ? "text-center"
                    : "text-left";
              return (
                <th
                  key={`${col.label}-${i}`}
                  scope="col"
                  aria-sort={
                    sortable && isActive
                      ? dir === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={`${col.width ?? ""} ${alignClass} px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle`}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => col.key && onSort(col.key)}
                      className={`inline-flex min-h-11 items-center gap-1 transition hover:text-ink ${
                        isActive ? "text-ink" : ""
                      }`}
                    >
                      {col.label}
                      <span
                        aria-hidden="true"
                        className={`text-[10px] ${isActive ? "text-ink" : "text-ink-subtle/60"}`}
                      >
                        {isActive ? (dir === "asc" ? "▲" : "▼") : "▲▼"}
                      </span>
                    </button>
                  ) : (
                    <span>{col.label}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {(() => {
            // Build row list. When grouping by year, interleave collapsible
            // year-header rows before each year-level block and hide the body
            // rows of a collapsed group. colSpan spans all 8 table columns.
            const rows: Array<
              | { kind: "header"; year: number; level: string; key: string }
              | { kind: "task"; task: TaskListItem; groupKey: string | null }
            > = [];
            if (groupByYear) {
              let lastKey: string | null = null;
              for (const task of tasks) {
                const key = `${task.source_year}-${task.source_level}`;
                if (key !== lastKey) {
                  rows.push({
                    kind: "header",
                    year: task.source_year,
                    level: task.source_level,
                    key,
                  });
                  lastKey = key;
                }
                rows.push({ kind: "task", task, groupKey: key });
              }
            } else {
              for (const task of tasks) {
                rows.push({ kind: "task", task, groupKey: null });
              }
            }
            return rows.map((row) => {
              if (row.kind === "header") {
                const stats = yearGroupStats.get(row.year);
                const isCollapsed = collapsedGroups.get(row.key) ?? false;
                return (
                  <tr
                    key={`hdr-${row.key}`}
                    className="border-b border-border bg-chip/40"
                  >
                    <td colSpan={8} className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => onToggleGroup(row.key)}
                        aria-expanded={!isCollapsed}
                        className="flex w-full items-center gap-3 text-left transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <ChevronDownIcon
                          width={14}
                          height={14}
                          aria-hidden="true"
                          className={`shrink-0 text-ink-subtle transition-transform ${
                            isCollapsed ? "-rotate-90" : ""
                          }`}
                        />
                        <span className="font-serif text-[16px] tabular-nums text-ink">
                          {row.year}
                        </span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                          {row.level}
                        </span>
                        {stats ? (
                          <>
                            <span className="text-[11px] text-ink-subtle tabular-nums">
                              · {stats.total} zadań ·{" "}
                              <span className="text-ink-muted">
                                {stats.solved} rozwiązanych {stats.percentSolved}%
                              </span>
                            </span>
                            <div className="ml-auto w-48 shrink-0">
                              <ProgressBar
                                value={stats.solved}
                                max={Math.max(stats.total, 1)}
                                variant="ok"
                                height="sm"
                                aria-label={`Postęp dla ${row.year} ${row.level}`}
                              />
                            </div>
                          </>
                        ) : null}
                      </button>
                    </td>
                  </tr>
                );
              }
              const task = row.task;
              if (row.groupKey && collapsedGroups.get(row.groupKey)) {
                return null;
              }
              const meta = getAttemptScoreMeta(task.id);
              const href =
                currentQuery.length > 0
                  ? `/solve/${task.id}?${currentQuery}`
                  : `/solve/${task.id}`;
              // Invariant I — compute exact percent, no bucketing.
              const pct =
                meta && typeof meta.awardedPoints === "number" && typeof meta.maxPoints === "number"
                  ? Math.round((meta.awardedPoints / meta.maxPoints) * 100)
                  : null;
              const pctVariant: "ok" | "warn" | "bad" | "neutral" =
                pct == null
                  ? "neutral"
                  : pct >= 80
                    ? "ok"
                    : pct >= 50
                      ? "warn"
                      : "bad";
              return (
              <tr
                key={task.id}
                className="border-b border-border last:border-b-0 transition hover:bg-chip/50"
              >
                <td className="px-3 py-2.5 tabular-nums">
                  <Link
                    href={href}
                    className="block font-semibold text-ink hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {task.number}
                  </Link>
                </td>
                <td className="px-3 py-2.5">
                  <Link
                    href={href}
                    className="line-clamp-1 text-ink hover:text-accent"
                    title={task.title}
                  >
                    {task.title}
                  </Link>
                  <div className="mt-0.5 text-[11px] text-ink-subtle">
                    {formatSubTag(task.sub_tag)}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <Chip
                    variant={task.source_level === "PR" ? "accent" : "neutral"}
                    size="sm"
                  >
                    {task.source_level}
                  </Chip>
                </td>
                <td className="px-3 py-2.5 text-center tabular-nums text-ink-muted">
                  {task.source_year}
                </td>
                <td className="px-3 py-2.5 text-center">
                  <Chip variant="outline" size="sm">
                    {task.task_type === "open" ? "otwarte" : formatTaskType(task.task_type)}
                  </Chip>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                  {task.max_points}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-ink-muted">
                  {task.cke_percent.toFixed(0)}%
                </td>
                <td className="px-3 py-2.5 text-right">
                  {pct != null ? (
                    <Chip variant={pctVariant} size="sm">
                      {pct}%
                    </Chip>
                  ) : meta ? (
                    <Chip variant="neutral" size="sm">
                      —
                    </Chip>
                  ) : (
                    <span className="text-[11px] text-ink-subtle">—</span>
                  )}
                </td>
              </tr>
              );
            });
          })()}
        </tbody>
      </table>
    </div>
  );
}

function AttemptBadge({ meta }: { meta: AttemptMeta }) {
  const { awardedPoints, maxPoints } = meta;

  if (typeof awardedPoints !== "number" || typeof maxPoints !== "number") {
    return (
      <div className="mt-1.5">
        <Chip variant="neutral" size="sm">
          Próbowane
        </Chip>
      </div>
    );
  }

  // Invariant I — exact percentage, no bucketing.
  const pct = Math.round((awardedPoints / maxPoints) * 100);
  const variant: "ok" | "warn" | "bad" =
    pct >= 80 ? "ok" : pct >= 50 ? "warn" : "bad";

  return (
    <div className="mt-1.5">
      <Chip variant={variant} size="sm">
        Ostatnio: {awardedPoints}/{maxPoints} · {pct}%
      </Chip>
    </div>
  );
}

type PaginationControlsProps = {
  currentPage: number;
  onPageChange: (page: number) => void;
  paginationItems: Array<number | "ellipsis">;
  totalPages: number;
  visibleRangeEnd: number;
  visibleRangeStart: number;
};

function PaginationControls({
  currentPage,
  onPageChange,
  paginationItems,
  totalPages,
  visibleRangeEnd,
  visibleRangeStart,
}: PaginationControlsProps) {
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-muted">
        Pokazujesz{" "}
        <span className="font-semibold text-ink tabular-nums">
          {visibleRangeStart}-{visibleRangeEnd}
        </span>{" "}
        · strona{" "}
        <span className="font-semibold text-ink tabular-nums">{currentPage}</span>{" "}
        z <span className="font-semibold text-ink tabular-nums">{totalPages}</span>
      </p>

      <nav
        aria-label="Paginacja"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          aria-label="Poprzednia strona"
          className="inline-flex min-h-11 items-center rounded-sm border border-border px-3 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          ← Poprzednia
        </button>

        {paginationItems.map((item, index) =>
          item === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              className="px-1 text-sm text-ink-subtle"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              aria-label={`Strona ${item}`}
              aria-current={item === currentPage ? "page" : undefined}
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                item === currentPage
                  ? "border-ink bg-ink text-surface"
                  : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
              }`}
              onClick={() => onPageChange(item)}
              type="button"
            >
              {item}
            </button>
          ),
        )}

        <button
          aria-label="Następna strona"
          className="inline-flex min-h-11 items-center rounded-sm border border-border px-3 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          Następna →
        </button>
      </nav>
    </div>
  );
}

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
