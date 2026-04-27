"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  useTransition,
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
import type { TaskListItem } from "@/lib/types";
import {
  difficultyClass,
  difficultyColor,
  difficultyLabel,
  formatMegaTag,
  formatSubTag,
  formatTaskType,
  type DifficultyClass,
} from "@/lib/task-presentation";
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

// Split a normalized string into alphanumeric tokens. Tokenization is the
// foundation of the prefix-match search below — every queryable field is
// reduced to a Set<string> of words, and the query is matched word-by-word.
function tokenizeSearchValue(value: string): string[] {
  return normalizeSearchValue(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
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

// Search index per task. `tagWords` and `otherWords` stay separate so we can
// disambiguate a query that hits a known tag label (e.g. "ciąg" → tag word
// "ciagi"): in that case we restrict to tag matches, otherwise unrelated
// tasks whose TITLES happen to contain the same word leak through.
type TaskSearchIndex = {
  tagWords: Set<string>;
  otherWords: Set<string>;
};

// Old behaviour (substring on a single concatenated haystack) was too
// permissive: searching "ciąg" returned every task whose title used the
// Polish word "ciąg" outside the math sense (e.g. "ciąg cyfr losowo
// wybranych" in a probability task). Word-prefix matching + tag priority
// fixes that without changing data structure or shape.
function matchesTaskSearch(
  index: TaskSearchIndex,
  queryTokens: string[],
  globalTagWords: Set<string>,
): boolean {
  if (queryTokens.length === 0) return true;
  for (const token of queryTokens) {
    const queryLooksLikeTag = setHasPrefix(globalTagWords, token);
    const matchesTag = setHasPrefix(index.tagWords, token);
    if (queryLooksLikeTag) {
      // The query word is a known tag label — restrict to tasks whose own
      // tags carry that word. Prevents tag-named queries (ciąg, trójkąt,
      // logarytm) from matching tasks that just happen to use the word in
      // their statement title.
      if (!matchesTag) return false;
      continue;
    }
    if (!matchesTag && !setHasPrefix(index.otherWords, token)) {
      return false;
    }
  }
  return true;
}

function setHasPrefix(set: Set<string>, prefix: string): boolean {
  for (const word of set) {
    if (word.startsWith(prefix)) return true;
  }
  return false;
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

// Klasy trudności (na pillu): "bardzo łatwe" → "bardzo trudne". Sortowanie
// `difficulty` MUSI bazować na tej samej klasie, bo dla PR
// `difficulty_rating` i `difficultyClass` (oparta na `cke_percent`) nie
// idą w tym samym kierunku — bez tego widać było "łatwe" przed "bardzo
// łatwe" na liście "od najłatwiejszych".
const DIFFICULTY_CLASS_ORDINAL: Record<DifficultyClass, number> = {
  very_easy: 0,
  easy: 1,
  medium: 2,
  hard: 3,
  very_hard: 4,
};

function compareTasks(
  left: TaskListItem,
  right: TaskListItem,
  sortKey: SortKey,
  sortDir: SortDir,
): number {
  const direction = sortDir === "asc" ? 1 : -1;

  let primary: number;
  if (sortKey === "difficulty") {
    const classDiff =
      DIFFICULTY_CLASS_ORDINAL[difficultyClass(left)] -
      DIFFICULTY_CLASS_ORDINAL[difficultyClass(right)];
    if (classDiff !== 0) {
      primary = classDiff;
    } else if (sortDir === "asc" && left.task_type !== right.task_type) {
      primary =
        TASK_TYPE_DIFFICULTY_ORDINAL[left.task_type] -
        TASK_TYPE_DIFFICULTY_ORDINAL[right.task_type];
    } else {
      primary = left.difficulty_rating - right.difficulty_rating;
    }
  } else {
  primary =
    sortKey === "year"
      ? left.source_year - right.source_year
      : sortKey === "number"
        ? left.source_year !== right.source_year
          ? left.source_year - right.source_year
          : parseFloat(left.number) - parseFloat(right.number)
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
  }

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
  // Wrap URL updates in startTransition so the UI doesn't flicker through
  // the route's Suspense fallback every time a filter changes. React keeps
  // the current view rendered until the new render is ready, instead of
  // unmounting → fallback → remounting.
  const [, startNavigationTransition] = useTransition();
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

  // Cold-visit defaults (2026-04-27 update): show ALL tasks — every level,
  // every year — so a first-time visitor sees the full corpus and can
  // explore freely. Earlier behaviour pre-filtered to PP + latest-year,
  // which silently hid PR / older arkusze and felt like a broken UI to
  // students looking for a specific paper. Sort still defaults to
  // difficulty ASC (easiest first) so the top of the list stays
  // approachable; switching to a single year flips sort to number-asc
  // (walk arkusz 1 → N) — see `yearExplicit` below.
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
  const defaultSort: SortKey = "year";
  const defaultDir: SortDir = "desc";
  const sort = isSortKey(searchParams.get("sort"))
    ? (searchParams.get("sort") as SortKey)
    : defaultSort;
  const dir = isSortDir(searchParams.get("dir"))
    ? (searchParams.get("dir") as SortDir)
    : defaultDir;
  const taskQuery = searchParams.get("q")?.trim() ?? "";
  const queryTokens = useMemo(
    () => tokenizeSearchValue(taskQuery),
    [taskQuery],
  );

  // Build per-task search index + a global set of tag words so the matcher
  // can detect "this query word names a tag" and restrict accordingly.
  const { taskSearchIndices, globalTagWords } = useMemo(() => {
    const indices = new Map<string, TaskSearchIndex>();
    const allTagWords = new Set<string>();
    for (const task of tasks) {
      const tagWords = new Set<string>();
      for (const [mt, st] of task.tag_refs) {
        for (const token of tokenizeSearchValue(formatMegaTag(mt))) {
          tagWords.add(token);
          allTagWords.add(token);
        }
        for (const token of tokenizeSearchValue(formatSubTag(st))) {
          tagWords.add(token);
          allTagWords.add(token);
        }
      }
      // Primary mega/sub_tag are already covered by tag_refs in practice,
      // but tokenize them too so a task with a missing tag_refs entry
      // still indexes its primary classification.
      for (const token of tokenizeSearchValue(formatMegaTag(task.mega_tag))) {
        tagWords.add(token);
        allTagWords.add(token);
      }
      for (const token of tokenizeSearchValue(formatSubTag(task.sub_tag))) {
        tagWords.add(token);
        allTagWords.add(token);
      }

      const otherWords = new Set<string>();
      const otherFields = [
        task.number,
        task.id,
        task.title,
        String(task.source_year),
        task.source_level,
        formatTaskType(task.task_type),
      ];
      for (const field of otherFields) {
        for (const token of tokenizeSearchValue(field)) {
          otherWords.add(token);
        }
      }

      indices.set(task.id, { tagWords, otherWords });
    }
    return { taskSearchIndices: indices, globalTagWords: allTagWords };
  }, [tasks]);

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
          const searchIndex = taskSearchIndices.get(task.id);
          if (
            searchIndex &&
            !matchesTaskSearch(searchIndex, queryTokens, globalTagWords)
          ) {
            return false;
          }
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
      queryTokens,
      ratingMin,
      ratingMax,
      sort,
      dir,
      taskSearchIndices,
      globalTagWords,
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

  // "Has the user modified anything from the cold-visit default state?"
  // Cold defaults (2026-04-27): every filter is "all" / RATING_MIN /
  // RATING_MAX / defaultSort+defaultDir. So `level !== "all"` etc. is
  // an exact, simple proxy for "user has narrowed something".
  const levelParamPresent = isLevelFilter(searchParams.get("level"));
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

    // Cold-visit defaults (2026-04-27): every filter defaults to "all" — no
    // pre-filtering on first visit. The earlier PP/latest-year carve-out
    // is gone, so writing "all" for ANY filter param simply deletes it
    // from the URL (clean, shareable URLs reflect only what the user has
    // actually narrowed).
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

    // startTransition keeps the current rendered list visible while React
    // works on the new searchParams snapshot — avoids the Suspense fallback
    // flash that the page-level <Suspense> boundary otherwise produces on
    // every filter click.
    startNavigationTransition(() => {
      if (mode === "push") {
        router.push(nextUrl, { scroll: false });
      } else {
        router.replace(nextUrl, { scroll: false });
      }
    });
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
      dir: defaultDir,
      level: "all",
      mega_tag: "all",
      rating_max: String(RATING_MAX),
      rating_min: String(RATING_MIN),
      sort: defaultSort,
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
        sort={
          // FilterBar's sort dropdown only surfaces a curated subset of
          // SortKey. If the URL carries an advanced key not in the dropdown
          // (worst_score / topic / points / task_type), fall back to the
          // default selection so the <select> doesn't render in an
          // undefined-value state.
          (sort === "year" ||
          sort === "number" ||
          sort === "difficulty" ||
          sort === "solve_rate"
            ? sort
            : "difficulty") as
            | "year"
            | "number"
            | "difficulty"
            | "solve_rate"
        }
        dir={dir}
        taskType={taskType}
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
        onSortChange={(nextSort, nextDir) => {
          navigateSearchParams({
            sort: nextSort,
            dir: nextDir,
            page: "1",
          });
        }}
        onTaskTypeChange={(value) => {
          navigateSearchParams({ task_type: value, page: "1" });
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
              className="mt-4 inline-flex min-h-11 items-center rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Wyczyść filtry
            </button>
          ) : null}
        </div>
      ) : (
        <TaskCardGrid
          tasks={paginatedTasks}
          getAttemptScoreMeta={getAttemptScoreMeta}
          getShowCheckGradeBadge={getShowCheckGradeBadge}
          getSolveHref={getSolveHref}
        />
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
        <div className="hidden pt-1 text-center text-[11px] text-ink-subtle tabular-nums sm:block">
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

function TaskCardGrid({
  tasks,
  getAttemptScoreMeta,
  getShowCheckGradeBadge,
  getSolveHref,
}: {
  tasks: TaskListItem[];
} & TaskRowGetters) {
  return (
    <div className="flex flex-col gap-3">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          getSolveHref={getSolveHref}
          showCheckGradeBadge={getShowCheckGradeBadge(task.id)}
          attemptMeta={getAttemptScoreMeta(task.id)}
        />
      ))}
    </div>
  );
}

function TaskCard({
  task,
  getSolveHref,
  showCheckGradeBadge,
  attemptMeta,
}: {
  task: TaskListItem;
  getSolveHref: (taskId: string) => string;
  showCheckGradeBadge: boolean;
  attemptMeta: AttemptMeta | null;
}) {
  const href = getSolveHref(task.id);
  const levelFull = task.source_level === "PP" ? "Podstawa" : "Rozszerzenie";

  const diffTier = difficultyClass(task);
  const diffFilledCount: Record<DifficultyClass, number> = {
    very_easy: 1,
    easy: 2,
    medium: 3,
    hard: 4,
    very_hard: 5,
  };
  const filledCount = diffFilledCount[diffTier];
  const diffColor = difficultyColor(task);
  const diffAria = difficultyLabel(task);

  const awarded =
    attemptMeta &&
    typeof attemptMeta.awardedPoints === "number" &&
    typeof attemptMeta.maxPoints === "number"
      ? attemptMeta.awardedPoints
      : 0;
  const scoreMax = task.max_points;
  const scoreRatio = scoreMax > 0 ? awarded / scoreMax : 0;
  const hasAttempt =
    attemptMeta != null &&
    typeof attemptMeta.awardedPoints === "number";

  const scoreFillColor =
    !hasAttempt
      ? "bg-border"
      : scoreRatio >= 0.8
        ? "bg-ok"
        : scoreRatio >= 0.4
          ? "bg-warn"
          : "bg-bad";

  const cardBg = !hasAttempt
    ? "bg-surface"
    : scoreRatio >= 0.8
      ? "bg-ok-soft"
      : scoreRatio >= 0.4
        ? "bg-warn-soft"
        : "bg-bad-soft";

  return (
    <Link
      href={href}
      className={`group block rounded-md border border-border p-5 transition hover:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${cardBg}`}
    >
      {/* Header row: eyebrow left, difficulty stars + status right */}
      <div className="mb-1 flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-ink-muted">
          Matura {levelFull} · {task.source_year}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          {/* Difficulty stars */}
          <span
            className="flex items-center gap-0.5"
            aria-label={`Trudność: ${diffAria}`}
            role="img"
          >
            {Array.from({ length: 5 }, (_, i) => (
              <span
                key={i}
                className="text-[13px] leading-none"
                style={{ color: i < filledCount ? diffColor : "var(--color-border-strong, #ccc)" }}
                aria-hidden="true"
              >
                ★
              </span>
            ))}
          </span>
          {/* Attempt indicator */}
          {showCheckGradeBadge ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-info/40 bg-info-soft px-2 py-0.5 text-[10px] font-semibold tracking-wide text-info">
              <SparkleIcon width={10} height={10} className="shrink-0" aria-hidden />
              Sprawdź ocenę
            </span>
          ) : hasAttempt ? (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${scoreRatio >= 0.8 ? "bg-ok" : "bg-warn"}`}
              aria-label={scoreRatio >= 0.8 ? "Rozwiązane" : "Próbowane"}
            />
          ) : null}
        </div>
      </div>

      <div className="font-serif text-[20px] font-semibold leading-tight text-ink">
        Zadanie {task.number}
      </div>

      {/* Footer: topic tag left, score bar + fraction right */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-xs text-ink-subtle">
          {formatSubTag(task.sub_tag)}
        </span>
        <div className="flex items-center gap-2">
          <div
            className="h-1.5 w-14 overflow-hidden rounded-full bg-border"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full ${scoreFillColor}`}
              style={{
                width: `${Math.round(scoreRatio * 100)}%`,
              }}
            />
          </div>
          <span
            className="text-xs font-medium tabular-nums text-ink-muted"
            aria-label={`Wynik: ${awarded} z ${scoreMax} punktów`}
          >
            {awarded}/{scoreMax} pkt
          </span>
        </div>
      </div>
    </Link>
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
      <p className="hidden text-sm text-ink-muted sm:block">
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
        className="flex flex-wrap items-center justify-center gap-2 sm:justify-start"
      >
        <button
          aria-label="Poprzednia strona"
          className="hidden sm:inline-flex min-h-11 items-center rounded-sm border border-border px-3 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45"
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
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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
          className="hidden sm:inline-flex min-h-11 items-center rounded-sm border border-border px-3 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45"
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
