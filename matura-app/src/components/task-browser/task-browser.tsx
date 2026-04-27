"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
import { SparkleIcon } from "@/components/ui/icons";
import type { Level, TaskListItem } from "@/lib/types";
import {
  difficultyClass,
  difficultyLabel,
  difficultyTo100,
  formatMegaTag,
  formatSubTag,
  formatTaskTypeGroup,
  levelLabel,
  stripTaskPrefix,
  formatTaskType,
  type DifficultyClass,
} from "@/lib/task-presentation";
import Chip from "@/components/ui/chip";
import ProgressBar from "@/components/ui/progress-bar";
import { ChevronDownIcon } from "@/components/ui/icons";
import { FilterBar } from "@/components/task-browser/filter-bar";
// FilterPanel + FilterSheet dropped from active imports 2026-04-23 with
// the "Więcej filtrów" button deletion. Files retained as dead code
// until we decide whether to resurface Typ / Status / Sortowanie filters.
// 2026-04-24: ActiveFilterPills removed — the Poziom segmented control,
// Rok + Temat selects already show their own selection state; an
// additional chip row was pure bloat per founder feedback. A single
// "Wyczyść filtry" button lives inline on the FilterBar row.
// active-filter-pills.tsx file kept as dead code pending cleanup pass.

type LevelFilter = "all" | "PP" | "PR";
type TaskTypeFilter = "all" | "closed" | "open";
type AttemptFilter = "all" | "attempted" | "not_attempted";
type SortKey =
  | "none"
  | "year"
  | "difficulty"
  | "solve_rate"
  | "points"
  | "worst_score"
  | "number"
  | "topic"
  | "task_type";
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
    value === "none" ||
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

function stripDiacritics(value: string): string {
  // NFD splits ó→o+U+0301, ą→a+U+0328, ż→z+U+0307 etc.; strip the combining marks.
  // ł (U+0142) has no NFD form — handle it after lowercasing.
  return value.normalize("NFD").replace(/̀-ͯ/g, "");
}

function normalizeSearchValue(value: string): string {
  return stripDiacritics(value)
    .toLocaleLowerCase("pl-PL")
    .replace(/ł/g, "l")
    .replace(/\s+/g, " ")
    .trim();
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

// ⚠️ CRITICAL PRE-LAUNCH TODO — full-text search on task statements.
// The haystack (built per-task in `taskHaystacks` useMemo) only indexes
// METADATA fields. task.statement and task.grading_rubric are NOT indexed
// — students searching real math vocab ("kwadratowa", "trójkąt") find
// nothing. P1 — app ships without it since browse-by-filter is primary,
// but the founder flagged it as a trust tax (2026-04-24).
// Split the user query on whitespace and require EACH token to appear in the
// haystack (order-independent AND match). Without this, "1 2025 PR" would
// look for the literal substring "1 2025 pr" — but in the haystack join
// `task.number` ("1") is far from `task.source_year` ("2025"), with `task.id`
// + `task.title` between them, so the substring never matches. AND-of-tokens
// matches what users actually type ("zadanie 25 z 2015 PR", "geometria 2024",
// "Podstawa logarytmy"). Single-token queries are a 1-element array → behave
// identically to the previous `.includes(query)` call.
function matchesTaskSearch(haystack: string, query: string): boolean {
  if (!query) return true;
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  return tokens.every((token) => haystack.includes(token));
}

// Closed tasks are categorically simpler for a student than open ones:
// ABCD/TF = guess-and-verify (low commitment cost), open = written work
// (high commitment). `difficulty_rating` alone is type-blind, which
// produces the absurd outcome of a rating-900 open task sitting above a
// rating-1100 closed ABCD when sorted "easiest first". We use task_type
// as the primary key for difficulty ASC only; DESC stays rating-pure so
// "hardest single task" queries still surface the single hardest item.
const TASK_TYPE_DIFFICULTY_ORDINAL: Record<TaskListItem["task_type"], number> = {
  closed_abcd: 0,
  closed_tf: 1,
  open: 2,
};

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
        ? sortDir === "asc" && left.task_type !== right.task_type
          ? TASK_TYPE_DIFFICULTY_ORDINAL[left.task_type] -
            TASK_TYPE_DIFFICULTY_ORDINAL[right.task_type]
          : left.difficulty_rating - right.difficulty_rating
      : sortKey === "solve_rate"
        ? left.cke_percent - right.cke_percent
      : sortKey === "worst_score"
        ? 0
      : sortKey === "topic"
        ? left.mega_tag !== right.mega_tag
          ? left.mega_tag.localeCompare(right.mega_tag, "pl-PL")
          : left.sub_tag.localeCompare(right.sub_tag, "pl-PL")
      : sortKey === "task_type"
        ? left.task_type.localeCompare(right.task_type, "pl-PL")
      : left.max_points - right.max_points;

  if (primary !== 0) {
    return primary * direction;
  }

  return left.id.localeCompare(right.id);
}

function resolveAttemptScoreMeta(
  latestAttemptByTaskId: Map<string, StoredAttempt>,
  taskId: string,
): {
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

  // Cold-visit defaults: a first-time visitor with zero URL params lands
  // on PP + latest-year, sorted difficulty ASC (easiest first, with the
  // closed-before-open rule bubbling ABCD/TF above opens). If the user
  // explicitly picks a year via URL (`?year=2023`), the default sort
  // flips to number-asc so they can walk the arkusz 1 → N — see
  // `yearExplicit` below. Zero filter decisions before first click —
  // founder 2026-04-24: "pierwsze wejście w bazę powinno zachęcać do
  // robienia czegoś + posortowane od najłatwiejszych". Explicit URL
  // params (bookmarks, share links, "Wszystkie" pill click) override
  // the defaults exactly as before.
  const latestYear = years[years.length - 1];
  const level = isLevelFilter(searchParams.get("level"))
    ? (searchParams.get("level") as LevelFilter)
    : "PP";
  const year =
    searchParams.get("year") ?? (latestYear != null ? String(latestYear) : "all");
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
  // Default sort policy — founder 2026-04-24: cold visit should open on
  // "easiest first" so a first-time student sees tasks they can actually
  // attempt at the top. Paired with the closed-before-open rule in
  // compareTasks (difficulty-asc), this surfaces closed ABCD/TF above
  // open tasks regardless of raw rating.
  //
  // Only when the user EXPLICITLY picks a year (URL gets `?year=...`,
  // i.e. they bookmark/share or click through to one specific arkusz)
  // do we default to "number asc" — they're drilling into one exam and
  // want to walk it in natural 1 → N order. Cold-visit year=latest
  // (seeded, no URL param) keeps "difficulty asc" — it's a browse view,
  // not a walk-through.
  const yearExplicit = searchParams.get("year") !== null && searchParams.get("year") !== "all";
  const defaultSort: SortKey = yearExplicit ? "number" : "none";
  const defaultDir: SortDir = "asc";
  const sort = isSortKey(searchParams.get("sort"))
    ? (searchParams.get("sort") as SortKey)
    : defaultSort;
  const dir = isSortDir(searchParams.get("dir"))
    ? (searchParams.get("dir") as SortDir)
    : defaultDir;
  const taskQuery = searchParams.get("q")?.trim() ?? "";
  // Deferred so the heavy filter+sort doesn't block the input thread —
  // input keystrokes paint immediately, list catches up 1 frame later.
  const deferredTaskQuery = useDeferredValue(taskQuery);
  const normalizedTaskQuery = normalizeSearchValue(deferredTaskQuery);

  const taskHaystacks = useMemo(
    () =>
      new Map(
        tasks.map((task) => {
          const relatedTagLabels = task.tag_refs.flatMap(([mt, st]) => [
            formatMegaTag(mt),
            formatSubTag(st),
          ]);
          return [
            task.id,
            normalizeSearchValue(
              [
                task.number,
                task.id,
                task.title,
                String(task.source_year),
                task.source_level,
                levelLabel(task.source_level),
                formatMegaTag(task.mega_tag),
                formatSubTag(task.sub_tag),
                formatTaskType(task.task_type),
                ...relatedTagLabels,
              ].join(" "),
            ),
          ];
        }),
      ),
    [tasks],
  );

  const requestedPage = parsePage(searchParams.get("page"));
  const latestAttemptByTaskId = useMemo(() => {
    const map = new Map<string, StoredAttempt>();
    for (const attempt of attempts) {
      const existing = map.get(attempt.taskId);
      if (!existing || attempt.createdAt > existing.createdAt) {
        map.set(attempt.taskId, attempt);
      }
    }
    return map;
  }, [attempts]);

  // Invariant I — score badges extract pointsAwarded / maxPoints and display
  // the exact ratio; no bucketing, no rounding beyond the percent cast.
  const getAttemptScoreMeta = useCallback(
    (taskId: string) => resolveAttemptScoreMeta(latestAttemptByTaskId, taskId),
    [latestAttemptByTaskId],
  );

  const gradeSeenVersion = useSyncExternalStore(
    subscribeAttemptGradeSeen,
    getGradeSeenVersion,
    getGradeSeenServerSnapshot,
  );

  function getShowCheckGradeBadge(taskId: string): boolean {
    void gradeSeenVersion;
    const meta = getAttemptScoreMeta(taskId);
    if (!meta?.attempt) return false;
    if (!isAiModelGradedAttempt(meta.attempt)) return false;
    return isAttemptGradeResultUnseen(meta.attempt.id);
  }

  const filteredTasks = useMemo(
    () =>
      tasks
        .filter((task) => {
          const attemptScore = getAttemptScoreMeta(task.id);

          if (!matchesTagFilters(task, megaTag, subTag)) return false;
          if (level !== "all" && task.source_level !== level) return false;
          if (year !== "all" && String(task.source_year) !== year) return false;
          if (taskType === "closed" && task.task_type === "open") return false;
          if (taskType === "open" && task.task_type !== "open") return false;
          if (attemptFilter === "attempted" && !attemptScore) return false;
          if (attemptFilter === "not_attempted" && attemptScore) return false;
          if (!matchesTaskSearch(taskHaystacks.get(task.id) ?? "", normalizedTaskQuery)) return false;
          if (task.difficulty_rating < ratingMin || task.difficulty_rating > ratingMax) return false;
          return true;
        })
        .sort((left, right) => {
          if (sort === "none") return 0;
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
        }),
    [
      tasks,
      megaTag,
      subTag,
      level,
      year,
      taskType,
      attemptFilter,
      normalizedTaskQuery,
      ratingMin,
      ratingMax,
      sort,
      dir,
      taskHaystacks,
      getAttemptScoreMeta,
    ],
  );

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / TASKS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  const pageStartIndex = (currentPage - 1) * TASKS_PER_PAGE;
  const pageEndIndex = pageStartIndex + TASKS_PER_PAGE;
  const paginatedTasks = filteredTasks.slice(pageStartIndex, pageEndIndex);
  const visibleRangeStart = filteredTasks.length === 0 ? 0 : pageStartIndex + 1;
  const visibleRangeEnd = Math.min(pageEndIndex, filteredTasks.length);
  const paginationItems = getPaginationItems(currentPage, totalPages);

  // Year grouping disabled 2026-04-23 — founder: "nie podoba mi sie jak
  // sie kliknie rok ze nagle sa jakby podzielowane zgrupowane w arkusz
  // z danego roku. Dziwne, nieintuicyjne, overcomplicated". Clicking
  // the Arkusz column header now just sorts flat by year, no per-matura
  // collapsible blocks. Collapse-state machinery left in place in case
  // we re-enable for a future "Grupuj" toggle, but defaulted off.
  const groupByYear = false;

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

  // "Has the user modified anything from the cold-visit default state?"
  // This drives whether the inline "Wyczyść filtry" button renders. Cold
  // defaults (level=PP, year=latest) are EXPECTED state on arrival — we
  // don't want a reset button visible on pristine load, only after the
  // user has actually diverged from defaults. URL presence is the signal:
  // `?level=` param present → user set it (including "all"); absent →
  // cold default, no diff.
  const levelParamPresent = isLevelFilter(searchParams.get("level"));
  const yearParamPresent = searchParams.get("year") !== null;
  const hasActiveFilters =
    taskQuery.length > 0 ||
    megaTag !== "all" ||
    subTag !== "all" ||
    levelParamPresent ||
    yearParamPresent ||
    taskType !== "all" ||
    attemptFilter !== "all" ||
    ratingMin !== RATING_MIN ||
    ratingMax !== RATING_MAX ||
    sort !== defaultSort ||
    dir !== defaultDir;

  // activeFilterCount + sheetOpen dropped 2026-04-23 along with the
  // "Więcej filtrów" button — there's no longer a UI affordance that
  // needs the aggregate count, and ActiveFilterPills displays each
  // filter individually anyway.

  // Apply the user's stored matura level preference (PP/PR) on cold visits.
  // Only runs once on mount; skipped when the URL already has an explicit
  // `?level=` param (bookmarks, share links, user explicitly changed it).
  const levelPrefApplied = useRef(false);
  useEffect(() => {
    if (levelPrefApplied.current || levelParamPresent) return;
    levelPrefApplied.current = true;
    try {
      const stored = window.localStorage.getItem("matura:target-level");
      if (stored === "PR") {
        const nextParams = new URLSearchParams(window.location.search);
        nextParams.set("level", "PR");
        router.replace(`${pathname}?${nextParams.toString()}`, { scroll: false });
      }
    } catch {
      // localStorage not available
    }
  }, [levelParamPresent, pathname, router]);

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

    // Cold-visit defaults (2026-04-24): `level` falls back to "PP" and
    // `year` to latest available when no URL param is present. For those
    // two params we can NOT treat `"all"` as "delete from URL" — that
    // would round-trip back to the cold default ("PP"/latest) and
    // silently reverse the user's explicit "Wszystkie" click. Instead,
    // write `"all"` to the URL (or any value that differs from the
    // cold default), and delete only when the user picks the default
    // value back. All other params (mega_tag/sub_tag/task_type/
    // attempt_status) have "all" as their cold default so the original
    // delete-on-"all" behavior stays correct.
    const coldDefaultYear =
      years.length > 0 ? String(years[years.length - 1]) : "all";
    for (const [name, value] of Object.entries(updates)) {
      const matchesColdDefault =
        (name === "level" && value === "PP") ||
        (name === "year" && value === coldDefaultYear);
      const isOtherAllLikeReset =
        value === "all" && name !== "level" && name !== "year";
      if (
        value.trim() === "" ||
        matchesColdDefault ||
        isOtherAllLikeReset ||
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

  // setRatingRange helper removed 2026-04-24 along with the activePills
  // block — it was only used to reset the rating range from a removed
  // pill. Rating still resets via clearFilters() below.

  function clearFilters() {
    navigateSearchParams({
      q: "",
      sort: "",
      dir: "",
      level: "all",
      mega_tag: "all",
      rating_max: String(RATING_MAX),
      rating_min: String(RATING_MIN),
      sub_tag: "all",
      attempt_status: "all",
      task_type: "all",
      year: "all",
    });
  }

  // activePills[] construction + render removed 2026-04-24 — the Poziom
  // segmented + Rok/Temat/Trudność selects already show their own
  // selection state, so a parallel chip row was redundant bloat. A
  // single inline "Wyczyść filtry" button lives on FilterBar's second
  // row (visible only when `hasActiveFilters`).

  const currentQuery = searchParams.toString();

  function getSolveHref(taskId: string): string {
    const params = new URLSearchParams(currentQuery);
    if (getShowCheckGradeBadge(taskId)) {
      const m = getAttemptScoreMeta(taskId);
      if (m?.attempt) {
        params.set("attempt", m.attempt.id);
        params.set("from", "browser");
      }
    }
    const q = params.toString();
    return q ? `/solve/${taskId}?${q}` : `/solve/${taskId}`;
  }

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
      <h1 className="hidden lg:block font-serif text-[22px] leading-tight text-ink sm:text-[24px]">
        Baza zadań
      </h1>

      {/* Compact filter bar — all filter atoms live inline post-2026-04-23
          redesign. The "Filtry" / "Więcej filtrów" button + its popover +
          bottom-sheet were deleted (see FilterBar header comment); parent
          no longer needs to wire `onOpenSheet` or `desktopPopoverContent`. */}
      <FilterBar
        query={taskQuery}
        level={level}
        subTag={subTag}
        year={year}
        ratingMin={ratingMin}
        ratingMax={ratingMax}
        availableSubTags={availableSubTags}
        years={years}
        ratingPresets={RATING_PRESETS}
        hasActiveFilters={hasActiveFilters}
        onQueryChange={(value) => updateSearchParam("q", value)}
        onLevelChange={(value) => updateSearchParam("level", value)}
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
        onResetFilters={clearFilters}
      />

      {/* Results counter moved to the bottom of the page (after pagination)
          2026-04-23 — founder's second pass: "cos takiego moze powinno
          bylo byc gdzies na samym dole pod tabelka". Literal footer, not
          "thin status strip under filters" — the earlier placement still
          crowded the top of the primary scan zone. */}

      {/* Mobile FilterSheet + desktop FilterPanel removed 2026-04-23 with
          the "Więcej filtrów" button — all filters now live inline in
          FilterBar. FilterSheet + FilterPanel files retained as dead code
          for now; deleting them belongs to a separate cleanup pass once
          we're sure we don't want to resurface advanced filters later
          (Typ, Status, sort direction — currently reachable via column
          headers + URL params). */}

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
                getAttemptScoreMeta={getAttemptScoreMeta}
                getShowCheckGradeBadge={getShowCheckGradeBadge}
                getSolveHref={getSolveHref}
                yearGroupStats={yearGroupStats}
                collapsedGroups={collapsedGroups}
                onToggleGroup={toggleGroup}
              />
            ) : (
              <FlatTaskList
                tasks={paginatedTasks}
                getAttemptScoreMeta={getAttemptScoreMeta}
                getShowCheckGradeBadge={getShowCheckGradeBadge}
                getSolveHref={getSolveHref}
              />
            )}
          </div>
          {/* Desktop ≥1024px — dense table. Sticky header, sortable columns. */}
          <div className="hidden lg:block">
            <DesktopTaskTable
              tasks={paginatedTasks}
              getAttemptScoreMeta={getAttemptScoreMeta}
              getShowCheckGradeBadge={getShowCheckGradeBadge}
              getSolveHref={getSolveHref}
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

      {/* Footer counter — always-last, scannable-as-context-not-content.
          Founder 2026-04-23: "na samym dole pod tabelką". Stays tight so
          it doesn't look like new UI, just the page's trailing "z X z Y". */}
      {filteredTasks.length > 0 ? (
        <div className="pt-1 text-center text-[11px] text-ink-subtle tabular-nums">
          Pokazuje{" "}
          <span className="font-medium text-ink">{filteredTasks.length}</span>{" "}
          z {tasks.length} zadań
        </div>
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
  getAttemptScoreMeta: (taskId: string) => AttemptMeta | null;
  getShowCheckGradeBadge: (taskId: string) => boolean;
  getSolveHref: (taskId: string) => string;
};

function FlatTaskList({
  tasks,
  getAttemptScoreMeta,
  getShowCheckGradeBadge,
  getSolveHref,
}: {
  tasks: TaskListItem[];
} & TaskRowGetters) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      {tasks.map((task, i) => (
        <TaskRow
          key={task.id}
          task={task}
          getSolveHref={getSolveHref}
          showCheckGradeBadge={getShowCheckGradeBadge(task.id)}
          attemptMeta={getAttemptScoreMeta(task.id)}
          divider={i < tasks.length - 1}
        />
      ))}
    </div>
  );
}

function YearGroupedList({
  tasks,
  getAttemptScoreMeta,
  getShowCheckGradeBadge,
  getSolveHref,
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
    { year: number; level: Level; items: TaskListItem[] }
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
        const headerLabel = `${group.year} ${levelLabel(group.level)}${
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
                <span className="text-[11px] font-medium text-ink-subtle">
                  {levelLabel(group.level)}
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
                  aria-label={`Postęp dla ${group.year} ${levelLabel(group.level)}`}
                />
              ) : null}
            </button>
            {!isCollapsed ? (
              <div>
                {group.items.map((task, i) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    getSolveHref={getSolveHref}
                    showCheckGradeBadge={getShowCheckGradeBadge(task.id)}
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
  getSolveHref,
  showCheckGradeBadge,
  attemptMeta,
  divider,
}: {
  task: TaskListItem;
  getSolveHref: (taskId: string) => string;
  showCheckGradeBadge: boolean;
  attemptMeta: AttemptMeta | null;
  divider: boolean;
}) {
  const difficulty100 = difficultyTo100(task.difficulty_rating);
  const diffLabel = difficultyLabel(task);
  const diffTier = difficultyClass(task);
  // Match desktop tier-pill colors so mobile + desktop agree on the same task.
  const diffTierClass: Record<DifficultyClass, string> = {
    very_easy: "bg-[#16a34a] text-surface",
    easy: "bg-[#65a30d] text-surface",
    medium: "bg-[#ca8a04] text-surface",
    hard: "bg-[#c2410c] text-surface",
    very_hard: "bg-[#b91c1c] text-surface",
  };
  const href = getSolveHref(task.id);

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
        <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
          <div className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug text-ink">
            {stripTaskPrefix(task.title)}
          </div>
          {showCheckGradeBadge ? (
            <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-pill border border-info/40 bg-info-soft px-2 text-[10px] font-semibold tracking-wide text-info">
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
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-ink-subtle">
          <span className="tabular-nums">{task.source_year}</span>
          <span aria-hidden="true">·</span>
          <span>{levelLabel(task.source_level)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatTaskTypeGroup(task.task_type)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{task.max_points} pkt</span>
          <span aria-hidden="true">·</span>
          <span>{formatSubTag(task.sub_tag)}</span>
        </div>
        {attemptMeta ? <AttemptBadge meta={attemptMeta} /> : null}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span
          className={`inline-flex items-center whitespace-nowrap rounded-pill px-2 py-0.5 text-[10px] font-medium ${diffTierClass[diffTier]}`}
          title={`${diffLabel} · ${difficulty100}/100`}
        >
          {diffLabel}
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
  getAttemptScoreMeta,
  getShowCheckGradeBadge,
  getSolveHref,
  sort,
  dir,
  onSort,
  groupByYear,
  yearGroupStats,
  collapsedGroups,
  onToggleGroup,
}: {
  tasks: TaskListItem[];
  getAttemptScoreMeta: (taskId: string) => AttemptMeta | null;
  getShowCheckGradeBadge: (taskId: string) => boolean;
  getSolveHref: (taskId: string) => string;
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
    { key: "number", label: "Zadanie", align: "left", width: "w-96" },
    { key: "year", label: "Arkusz", align: "center", width: "w-24" },
    { key: "topic", label: "Temat", align: "left", width: "w-56" },
    { key: "task_type", label: "Typ", align: "center", width: "w-28" },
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
              | { kind: "header"; year: number; level: Level; key: string }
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
                          className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[11px] font-semibold ${
                            row.level === "PR"
                              ? "bg-accent-soft text-accent-ink"
                              : "bg-chip text-ink-muted"
                          }`}
                        >
                          {levelLabel(row.level)}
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
                                aria-label={`Postęp dla ${row.year} ${levelLabel(row.level)}`}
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
              const href = getSolveHref(task.id);
              const showCheckGradeBadge = getShowCheckGradeBadge(task.id);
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
              // 5-band difficulty pill — PR uses cke_percent thresholds
              // (founder 2026-04-24: <15/30/50/70). PP falls back to the
              // logit rating-based bins. Unified with mobile card view so
              // a given task shows the same label on both surfaces.
              const diffTier = difficultyClass(task);
              const diffTierLabel: Record<DifficultyClass, string> = {
                very_easy: "bardzo łatwe",
                easy: "łatwe",
                medium: "średnie",
                hard: "trudne",
                very_hard: "bardzo trudne",
              };
              // Colors match DIFFICULTY_CLASS_COLORS so card + table agree.
              const diffTierClass: Record<DifficultyClass, string> = {
                very_easy: "bg-[#16a34a] text-surface",
                easy: "bg-[#65a30d] text-surface",
                medium: "bg-[#ca8a04] text-surface",
                hard: "bg-[#c2410c] text-surface",
                very_hard: "bg-[#b91c1c] text-surface",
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
                        Zadanie {task.number} ({task.max_points} pkt)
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
                      {showCheckGradeBadge ? (
                        <span
                          className="inline-flex h-6 items-center gap-1 rounded-pill border border-info/40 bg-info-soft px-2 text-[10px] font-semibold tracking-wide text-info"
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
                    <div
                      className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-muted transition-colors group-hover:text-ink"
                      title={stripTaskPrefix(task.title)}
                    >
                      {stripTaskPrefix(task.title)}
                    </div>
                  </Link>
                </td>
                <td className="px-3 py-4 text-center text-[13px] text-ink-muted">
                  <span className="tabular-nums">{task.source_year}</span> {levelLabel(task.source_level)}
                </td>
                <td className="px-3 py-4 text-left">
                  <div className="text-[13px] text-ink-muted">
                    {formatSubTag(task.sub_tag)}
                  </div>
                </td>
                <td className="px-3 py-4 text-center text-[13px] text-ink-muted">
                  {formatTaskTypeGroup(task.task_type)}
                </td>
                <td className="px-3 py-4 text-right">
                  <div className="text-[13px] tabular-nums text-ink-subtle">
                    {difficultyTo100(task.difficulty_rating)} / 100
                  </div>
                  <div className="mt-1 flex justify-end">
                    <span
                      className={`inline-flex items-center whitespace-nowrap rounded-pill px-2 py-0.5 text-[10px] font-medium ${diffTierClass[diffTier]}`}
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
