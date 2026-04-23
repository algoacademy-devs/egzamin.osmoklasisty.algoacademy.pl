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
  difficultyClass,
  difficultyColor,
  difficultyLabel,
  difficultyTo100,
  formatMegaTag,
  formatSubTag,
  formatTaskType,
} from "@/lib/task-presentation";
import Chip from "@/components/ui/chip";
import ProgressBar from "@/components/ui/progress-bar";
import { ChevronDownIcon } from "@/components/ui/icons";
import { FilterBar } from "@/components/task-browser/filter-bar";
import { FilterPanel } from "@/components/task-browser/filter-panel";
import { FilterSheet } from "@/components/task-browser/filter-sheet";
import {
  ActiveFilterPills,
  type ActivePill,
} from "@/components/task-browser/active-filter-pills";

type LevelFilter = "all" | "PP" | "PR";
type TaskTypeFilter = "all" | "closed" | "open";
type AttemptFilter = "all" | "attempted" | "not_attempted";
type SortKey = "year" | "difficulty" | "solve_rate" | "points" | "worst_score" | "number";
type SortDir = "asc" | "desc";

const RATING_MIN = 800;
const RATING_MAX = 2200;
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
  // Preset bucket boundaries (1079, 1429, 1709, 1989) are NOT multiples
  // of any step, so we must not step-round here — otherwise preset values
  // shift on URL round-trip and `activeRatingPresetKey` can't match them,
  // making the Trudność <select> always display "Wszystkie" regardless
  // of the actual filter. Clamp to range only.
  return Math.min(RATING_MAX, Math.max(RATING_MIN, value));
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

  // Year grouping only when the active sort IS year. Sorting by "number"
  // previously also triggered year-grouping, but tasks are then ordered
  // globally by number — meaning a 2020 task sits next to a 2019 task
  // with the same number, which the lastKey-based interleave in
  // DesktopTaskTable (line ~1160) renders as a duplicated "2020 PP"
  // header every time the loop wraps back to 2020. Only group when
  // tasks are actually sorted by year so same-year rows stay
  // consecutive.
  const groupByYear = sort === "year";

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

  // Bottom-sheet open state (mobile only — the sheet itself is hidden on lg+).
  const [sheetOpen, setSheetOpen] = useState(false);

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

  // Count only filters *inside* the sheet/popover (exclude the visible Level
  // segmented control and search box — they already have their own affordance
  // on the bar, so badging them again adds noise). This matches the pattern
  // "Filtry · N" where N = how many extra things are hidden behind the button.
  const activeFilterCount =
    (megaTag !== "all" ? 1 : 0) +
    (subTag !== "all" ? 1 : 0) +
    (year !== "all" ? 1 : 0) +
    (taskType !== "all" ? 1 : 0) +
    (attemptFilter !== "all" ? 1 : 0) +
    (ratingMin !== RATING_MIN || ratingMax !== RATING_MAX ? 1 : 0) +
    (sort !== defaultSort || dir !== defaultDir ? 1 : 0);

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

  // Active filter pills — shown below the filter bar. Each pill's onRemove
  // writes just its own param back to the default so refreshing the URL
  // preserves the other filters intact (mirrors Invariant E semantics).
  const activePills: ActivePill[] = [];
  if (taskQuery.length > 0) {
    activePills.push({
      key: "q",
      label: `„${taskQuery}"`,
      onRemove: () => updateSearchParam("q", ""),
    });
  }
  if (level !== "all") {
    activePills.push({
      key: "level",
      label: level === "PP" ? "Podstawa (PP)" : "Rozszerzenie (PR)",
      onRemove: () => updateSearchParam("level", "all"),
    });
  }
  if (attemptFilter !== "all") {
    activePills.push({
      key: "attempt_status",
      label:
        attemptFilter === "attempted" ? "Rozwiązane" : "Nierozwiązane",
      onRemove: () => updateSearchParam("attempt_status", "all"),
    });
  }
  if (megaTag !== "all") {
    activePills.push({
      key: "mega_tag",
      label: formatMegaTag(megaTag),
      onRemove: () => updateSearchParam("mega_tag", "all"),
    });
  }
  if (subTag !== "all") {
    activePills.push({
      key: "sub_tag",
      label: formatSubTag(subTag),
      onRemove: () => updateSearchParam("sub_tag", "all"),
    });
  }
  if (ratingMin !== RATING_MIN || ratingMax !== RATING_MAX) {
    const preset = RATING_PRESETS.find(
      (p) => p.min === ratingMin && p.max === ratingMax,
    );
    activePills.push({
      key: "rating",
      label: preset ? preset.label : `Trudność ${ratingMin}–${ratingMax}`,
      onRemove: () =>
        setRatingRange(RATING_MIN, RATING_MAX),
    });
  }
  if (year !== "all") {
    activePills.push({
      key: "year",
      label: `Rok ${year}`,
      onRemove: () => updateSearchParam("year", "all"),
    });
  }
  if (taskType !== "all") {
    activePills.push({
      key: "task_type",
      label: taskType === "closed" ? "Zamknięte" : "Otwarte",
      onRemove: () => updateSearchParam("task_type", "all"),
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
      {/* Header — title only. Per audit #15, the filter/result counter was
          moved below the filter area (Gmail / Excel convention: counts are
          status-strip info, not hero). The "X z zapisanym wynikiem"
          progress signal was dropped because it belongs to /progress
          or the home dashboard, not the task browser. */}
      <h1 className="font-serif text-[26px] leading-tight text-ink sm:text-[28px]">
        Baza zadań
      </h1>

      {/* Compact filter bar (search + level segmented + Filtry trigger). The
         "Filtry" button opens a bottom-sheet on mobile and an inline popover
         on desktop, containing the same <FilterPanel>. */}
      <FilterBar
        query={taskQuery}
        level={level}
        megaTag={megaTag}
        subTag={subTag}
        year={year}
        ratingMin={ratingMin}
        ratingMax={ratingMax}
        megaTags={megaTags}
        availableSubTags={availableSubTags}
        years={years}
        ratingPresets={RATING_PRESETS}
        activeFilterCount={activeFilterCount}
        onQueryChange={(value) => updateSearchParam("q", value)}
        onLevelChange={(value) => updateSearchParam("level", value)}
        onMegaChange={(value) => {
          // Clearing mega also clears the sub-tag selection (which is scoped to mega).
          navigateSearchParams({ mega_tag: value, sub_tag: "all", page: "1" });
        }}
        onSubTagChange={(value) => {
          navigateSearchParams({ sub_tag: value, page: "1" });
        }}
        onYearChange={(value) => updateSearchParam("year", value)}
        onRatingPresetChange={(min, max) => {
          navigateSearchParams({
            rating_min: String(min),
            rating_max: String(max),
            page: "1",
          });
        }}
        onOpenSheet={() => setSheetOpen(true)}
        desktopPopoverContent={
          <FilterPanel
            megaTags={megaTags}
            availableSubTags={availableSubTags}
            years={years}
            ratingPresets={RATING_PRESETS}
            megaTag={megaTag}
            subTag={subTag}
            year={year}
            taskType={taskType}
            attemptFilter={attemptFilter}
            ratingMin={ratingMin}
            ratingMax={ratingMax}
            sort={sort}
            dir={dir}
            hasActiveFilters={hasActiveFilters}
            onChange={navigateSearchParams}
            onClearAll={clearFilters}
          />
        }
      />

      {/* Active filter pill row — individually removable */}
      <ActiveFilterPills pills={activePills} onClearAll={clearFilters} />

      {/* Results counter — thin status strip under the filter area, matches
          Gmail / Excel / Linear convention (counts are footer info, not
          hero). Per audit #15. */}
      <div className="text-xs text-ink-subtle tabular-nums">
        Pokazuje{" "}
        <span className="font-medium text-ink">{filteredTasks.length}</span>{" "}
        z {tasks.length} zadań
      </div>

      {/* Mobile bottom-sheet (hidden on lg+). Apply-as-you-change: filter taps
         write URL params immediately; the "Zastosuj" button just closes the
         sheet while showing the live filtered count. */}
      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onClearAll={clearFilters}
        filteredCount={filteredTasks.length}
      >
        <FilterPanel
          megaTags={megaTags}
          availableSubTags={availableSubTags}
          years={years}
          ratingPresets={RATING_PRESETS}
          megaTag={megaTag}
          subTag={subTag}
          year={year}
          taskType={taskType}
          attemptFilter={attemptFilter}
          ratingMin={ratingMin}
          ratingMax={ratingMax}
          sort={sort}
          dir={dir}
          hasActiveFilters={hasActiveFilters}
          onChange={navigateSearchParams}
          onClearAll={clearFilters}
        />
      </FilterSheet>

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
  // Group tasks by (year, level). We dedupe by key via a Map so that sorts
  // which interleave the same year/level (e.g. by difficulty, by points)
  // don't produce multiple groups with identical keys — that previously
  // crashed React with "Encountered two children with the same key,
  // `2020-PP`". Insertion order is preserved (first encounter wins), so
  // the overall feel still tracks the active sort direction.
  const groupMap = new Map<
    string,
    { year: number; level: string; items: TaskListItem[] }
  >();
  for (const t of tasks) {
    const key = `${t.source_year}-${t.source_level}`;
    const existing = groupMap.get(key);
    if (existing) {
      existing.items.push(t);
    } else {
      groupMap.set(key, {
        year: t.source_year,
        level: t.source_level,
        items: [t],
      });
    }
  }
  const groups = Array.from(groupMap.values());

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
 * Rozwiązało %, Twój wynik (renamed from %CKE / Twój % per audit #12, #13 —
 * the abbreviated labels saved 6 characters at the cost of comprehension;
 * "Rozwiązało %" makes it obvious the number is "X% of students got this").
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
  // Columns rebuilt 2026-04-23 per browser-table redesign gaps 3-6 +
  // founder decision to drop "Twój wynik". Target matches the screenshot:
  // (1) Zadanie merges # + title as a single bold-first/muted-second
  //     cell with the "Ostatnio" chip inline, (2) Poziom + Typ are plain
  //     centered text instead of chips, (3) Temat becomes a two-line
  //     cell (sub-tag bold + mega muted below), (4) "Twój wynik" column
  //     removed — the Ostatnio chip covers the same signal at the left
  //     edge where users anchor their scan.
  //
  // `worst_score` sort is still valid as a URL param (linked from the
  // home "Słabe tematy" widget) even though there's no dedicated column
  // header anymore. Sort by `number` is exposed on the Zadanie header.
  const columns: Array<{
    key: SortKey | null;
    label: string;
    align?: "left" | "right" | "center";
    width?: string;
  }> = [
    { key: "number", label: "Zadanie", align: "left" },
    { key: "year", label: "Rok", align: "center", width: "w-20" },
    { key: null, label: "Poziom", align: "center", width: "w-20" },
    { key: null, label: "Temat", align: "left", width: "w-36" },
    { key: null, label: "Typ", align: "center", width: "w-28" },
    { key: "points", label: "Pkt", align: "right", width: "w-14" },
    { key: "difficulty", label: "Trudność", align: "right", width: "w-24" },
    { key: "solve_rate", label: "Rozwiązało", align: "right", width: "w-24" },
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
                      className={`inline-flex min-h-11 items-center gap-1 rounded-sm transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        isActive ? "text-ink" : ""
                      }`}
                    >
                      {col.label}
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="text-[10px] leading-none text-accent"
                        >
                          {dir === "asc" ? "▲" : "▼"}
                        </span>
                      ) : null}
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
                    className="border-b border-border bg-ground-2/60"
                  >
                    <td colSpan={8} className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleGroup(row.key)}
                        aria-expanded={!isCollapsed}
                        className="flex w-full items-center gap-3 text-left transition-colors hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <ChevronDownIcon
                          width={14}
                          height={14}
                          aria-hidden="true"
                          className={`shrink-0 text-ink-muted transition-transform ${
                            isCollapsed ? "-rotate-90" : ""
                          }`}
                        />
                        <span className="font-serif text-[17px] leading-none tabular-nums text-ink">
                          {row.year}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            row.level === "PR"
                              ? "bg-accent-soft text-accent-ink"
                              : "bg-chip text-ink-muted"
                          }`}
                        >
                          {row.level}
                        </span>
                        {stats ? (
                          <>
                            <span className="text-[11px] text-ink-muted tabular-nums">
                              {stats.total} zadań ·{" "}
                              <span className="font-semibold text-ink">
                                {stats.solved}
                              </span>{" "}
                              rozwiązanych ·{" "}
                              <span className="font-semibold text-ink">
                                {stats.percentSolved}%
                              </span>
                            </span>
                            <div className="ml-auto w-56 shrink-0">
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
              // Status left-edge bar removed 2026-04-23 per browser redesign
              // Gap 2 — the "Ostatnio" chip inside the first column already
              // carries this signal on attempted tasks, and the screenshot
              // target didn't have a bar. Less visual noise per audit #7.
              // "Ostatnio" chip tint — reuses the same pctVariant thresholds
              // so a row scan picks up attempt quality at a glance without
              // adding a separate column (Gap 6 + founder decision to drop
              // the "Twój wynik" column).
              const ostatnioChipClass =
                pct == null
                  ? "bg-chip text-ink-muted"
                  : pct >= 80
                    ? "bg-ok-soft text-ok"
                    : pct >= 50
                      ? "bg-warn-soft text-warn"
                      : "bg-bad-soft text-bad";
              // Difficulty tier pill — 5-tier internal class collapsed into
              // 4 display tiers (very_easy + easy → łatwe). Tint progresses
              // neutral → warn → accent (terracotta) → bad, per browser
              // redesign Gap 7 + founder decisions #2 ("b. trudne" label)
              // and #3 (reuse `bg-accent-soft` for hard tier). This is
              // functional ordered-scale viz — Pass-D "no rainbow tags"
              // carve-out documented in the redesign plan doc.
              const rawDiffClass = difficultyClass(task.difficulty_rating);
              const diffTier: "easy" | "medium" | "hard" | "extreme" =
                rawDiffClass === "very_easy" || rawDiffClass === "easy"
                  ? "easy"
                  : rawDiffClass === "medium"
                    ? "medium"
                    : rawDiffClass === "hard"
                      ? "hard"
                      : "extreme";
              const diffTierLabel: Record<typeof diffTier, string> = {
                easy: "łatwe",
                medium: "średnie",
                hard: "trudne",
                extreme: "b. trudne",
              };
              // Gradient green → amber → terracotta → red. Founder asked
              // 2026-04-23 for easy tier to read GREEN rather than neutral
              // (the point of the pill is to signal difficulty-level at a
              // glance, and "neutral for easy" loses the gradient feel).
              const diffTierClass: Record<typeof diffTier, string> = {
                easy: "bg-ok-soft text-ok",
                medium: "bg-warn-soft text-warn",
                hard: "bg-accent-soft text-accent-ink",
                extreme: "bg-bad-soft text-bad",
              };
              return (
              <tr
                key={task.id}
                className="group relative border-b border-border last:border-b-0 transition-colors hover:bg-chip/40"
              >
                <td className="px-3 py-4">
                  <Link
                    href={href}
                    className="block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">
                        Zadanie {task.number}
                      </span>
                      {meta ? (
                        <span
                          className={`inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-medium tabular-nums ${ostatnioChipClass}`}
                        >
                          {pct != null
                            ? `Ostatnio: ${meta.awardedPoints}/${meta.maxPoints}`
                            : "Ostatnio: próbowane"}
                        </span>
                      ) : null}
                    </div>
                    <div
                      className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-muted transition-colors group-hover:text-ink"
                      title={task.title}
                    >
                      {task.title}
                    </div>
                  </Link>
                </td>
                <td className="px-3 py-4 text-center tabular-nums text-ink-muted">
                  {task.source_year}
                </td>
                <td className="px-3 py-4 text-center text-[13px] font-medium text-ink">
                  {task.source_level}
                </td>
                <td className="px-3 py-4 text-left">
                  <div className="text-[13px] font-medium text-ink">
                    {formatSubTag(task.sub_tag)}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-tight text-ink-subtle">
                    {formatMegaTag(task.mega_tag)}
                  </div>
                </td>
                <td className="px-3 py-4 text-center text-[13px] text-ink-muted">
                  {formatTaskType(task.task_type)}
                </td>
                <td className="px-3 py-4 text-right tabular-nums font-semibold text-ink">
                  {task.max_points}
                </td>
                <td className="px-3 py-4 text-right">
                  <div className="text-[13px] tabular-nums text-ink">
                    <span className="font-semibold">
                      {difficultyTo100(task.difficulty_rating)}
                    </span>
                    <span className="text-ink-subtle"> / 100</span>
                  </div>
                  <div className="mt-1 flex justify-end">
                    <span
                      className={`inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-medium ${diffTierClass[diffTier]}`}
                    >
                      {diffTierLabel[diffTier]}
                    </span>
                  </div>
                </td>
                <td
                  className="px-3 py-4 text-right tabular-nums text-ink-muted"
                  title={`% maturzystów którzy zdobyli 100% punktów wg CKE (${task.source_year})`}
                >
                  {task.cke_percent.toFixed(0)}%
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
