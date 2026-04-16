"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { loadAttempts, subscribeToAttempts, getServerSnapshot, type StoredAttempt } from "@/lib/attempts";
import type { TaskListItem } from "@/lib/types";
import {
  formatMegaTag,
  formatSubTag,
  formatTaskType,
  getDifficultyTier,
} from "@/lib/task-presentation";

type LevelFilter = "all" | "PP" | "PR";
type TaskTypeFilter = "all" | "closed" | "open";
type AttemptFilter = "all" | "attempted" | "not_attempted";
type SortKey = "year" | "difficulty" | "solve_rate" | "points" | "worst_score";
type SortDir = "asc" | "desc";

const RATING_MIN = 800;
const RATING_MAX = 2200;
const RATING_STEP = 50;
const RATING_PRESETS = [
  { label: "Wszystkie", max: RATING_MAX, min: RATING_MIN },
  { label: "Łatwe", max: 1199, min: RATING_MIN },
  { label: "Średnie", max: 1599, min: 1200 },
  { label: "Trudne", max: 1899, min: 1600 },
  { label: "Bardzo trudne", max: RATING_MAX, min: 1900 },
] as const;

const TASKS_PER_PAGE = 24;
const FIELD_CLASS_NAME =
  "w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition focus:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-200";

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
    value === "worst_score"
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
  const sort = isSortKey(searchParams.get("sort"))
    ? (searchParams.get("sort") as SortKey)
    : "difficulty";
  const dir = isSortDir(searchParams.get("dir"))
    ? (searchParams.get("dir") as SortDir)
    : "desc";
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
    sort !== "difficulty" ||
    dir !== "desc";

  const scopeParts = [
    taskQuery.length > 0 ? `szukaj: ${taskQuery}` : null,
    megaTag === "all" ? "Wszystkie działy" : formatMegaTag(megaTag),
    subTag === "all" ? null : formatSubTag(subTag),
    level === "all" ? "PP i PR" : level,
    taskType === "all"
      ? "wszystkie typy"
      : taskType === "open"
        ? "tylko otwarte"
        : "tylko zamknięte",
    attemptFilter === "all"
      ? null
      : attemptFilter === "attempted"
        ? "tylko rozwiązane"
        : "tylko nierozwiązane",
    ratingMin !== RATING_MIN || ratingMax !== RATING_MAX
      ? `rating ${ratingMin}–${ratingMax}`
      : null,
  ].filter(Boolean);

  function navigateSearchParams(
    updates: Record<string, string>,
    mode: "push" | "replace" = "replace",
  ) {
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

  function toggleSort(nextSort: SortKey) {
    const nextDir: SortDir =
      sort === nextSort ? (dir === "desc" ? "asc" : "desc") : "desc";
    navigateSearchParams({
      dir: nextDir,
      sort: nextSort,
    });
  }

  const currentQuery = searchParams.toString();

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-[2rem] border border-zinc-200/80 bg-white shadow-[0_30px_80px_-56px_rgba(15,23,42,0.35)]">
        <div className="bg-[linear-gradient(145deg,#fffdf6_0%,#ffffff_40%,#eff6ff_100%)] px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-zinc-500">
                Baza zadań CKE
              </div>
              <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-zinc-950 sm:text-[2.25rem] sm:leading-tight">
                Zadania maturalne z matematyki
              </h1>
              <p className="max-w-3xl text-sm leading-6 text-zinc-600 sm:text-base">
                Najpierw zawęź dział i poziom, potem użyj ratingu trudności i historii prób,
                żeby szybciej znaleźć zadania do powtórki. Filtry działów i tematów
                uwzględniają też tagi powiązane.
              </p>
            </div>

            <div className="rounded-[1.5rem] border border-zinc-200/80 bg-white/80 px-4 py-4 text-sm text-zinc-600 shadow-[0_18px_40px_-38px_rgba(15,23,42,0.35)] backdrop-blur">
              <div className="font-semibold text-zinc-950">
                {filteredTasks.length} z {tasks.length} zadań
              </div>
              <div className="mt-1">{attemptedCount} zadań ma już zapisany wynik</div>
              <div className="mt-1">{scopeParts.join(" • ")}</div>
              <div className="mt-1">
                {filteredTasks.length === 0
                  ? "Brak wyników"
                  : `Pokazujesz ${visibleRangeStart}-${visibleRangeEnd} • strona ${currentPage} z ${totalPages}`}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-200 px-5 py-5 sm:px-8">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Dział
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                    megaTag === "all"
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                  }`}
                  onClick={() => updateSearchParam("mega_tag", "all")}
                  type="button"
                >
                  Wszystkie
                </button>
                {megaTags.map((tag) => (
                  <button
                    key={tag}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                      megaTag === tag
                        ? "border-amber-300 bg-amber-100 text-amber-950"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                    }`}
                    onClick={() => updateSearchParam("mega_tag", tag)}
                    type="button"
                  >
                    {formatMegaTag(tag)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              <label className="space-y-2 text-sm">
                <span className="font-medium text-zinc-700">Poziom</span>
                <select
                  className={FIELD_CLASS_NAME}
                  name="level"
                  onChange={(event) => updateSearchParam("level", event.target.value)}
                  value={level}
                >
                  <option value="all">PP i PR</option>
                  <option value="PP">PP</option>
                  <option value="PR">PR</option>
                </select>
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium text-zinc-700">Rok</span>
                <select
                  className={FIELD_CLASS_NAME}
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

              <label className="space-y-2 text-sm">
                <span className="font-medium text-zinc-700">Typ zadania</span>
                <select
                  className={FIELD_CLASS_NAME}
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

              <label className="space-y-2 text-sm">
                <span className="font-medium text-zinc-700">Postęp</span>
                <select
                  className={FIELD_CLASS_NAME}
                  name="attempt_status"
                  onChange={(event) =>
                    updateSearchParam("attempt_status", event.target.value)
                  }
                  value={attemptFilter}
                >
                  <option value="all">Wszystkie</option>
                  <option value="attempted">Rozwiązane</option>
                  <option value="not_attempted">Nierozwiązane</option>
                </select>
              </label>

              <div className="grid grid-cols-[1fr_auto] gap-3">
                <label className="space-y-2 text-sm">
                  <span className="font-medium text-zinc-700">Sortowanie</span>
                  <select
                    className={FIELD_CLASS_NAME}
                    name="sort"
                    onChange={(event) =>
                      updateSearchParam("sort", event.target.value)
                    }
                    value={sort}
                  >
                    <option value="year">Rok</option>
                    <option value="difficulty">Trudność</option>
                    <option value="solve_rate">Skuteczność</option>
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
                  className="mt-7 rounded-2xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-amber-200"
                  onClick={() =>
                    updateSearchParam("dir", dir === "desc" ? "asc" : "desc")
                  }
                  type="button"
                >
                  {dir === "desc" ? "↓" : "↑"}
                </button>
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-zinc-200 bg-zinc-50/80 p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-zinc-700">
                    Rating: {ratingMin}–{ratingMax}
                  </span>
                </div>
                <p className="max-w-md text-sm leading-6 text-zinc-500">
                  Zakres ratingu służy tylko do filtrowania. Na liście i na karcie zadania
                  pokazujemy normalny rating w stylu Codeforces, bez zakresów.
                </p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {RATING_PRESETS.map((preset) => {
                  const isActive =
                    ratingMin === preset.min && ratingMax === preset.max;

                  return (
                    <button
                      key={preset.label}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        isActive
                          ? "border-amber-300 bg-amber-100 text-amber-950"
                          : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                      }`}
                      onClick={() => setRatingRange(preset.min, preset.max)}
                      type="button"
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] sm:items-center">
                <input
                  className={FIELD_CLASS_NAME}
                  max={ratingMax}
                  min={RATING_MIN}
                  onChange={(event) =>
                    navigateSearchParams({
                      rating_min: event.target.value,
                    })
                  }
                  placeholder="Min"
                  step={RATING_STEP}
                  type="number"
                  value={ratingMin}
                />
                <span className="hidden text-center text-zinc-400 sm:block">
                  –
                </span>
                <input
                  className={FIELD_CLASS_NAME}
                  max={RATING_MAX}
                  min={ratingMin}
                  onChange={(event) =>
                    navigateSearchParams({
                      rating_max: event.target.value,
                    })
                  }
                  placeholder="Max"
                  step={RATING_STEP}
                  type="number"
                  value={ratingMax}
                />
                <span className="text-xs text-zinc-500">Im wyższy, tym trudniejsze</span>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <label className="space-y-2 text-sm">
                <span className="font-medium text-zinc-700">Szukaj zadania</span>
                <input
                  autoComplete="off"
                  className={FIELD_CLASS_NAME}
                  name="taskSearch"
                  onChange={(event) => updateSearchParam("q", event.target.value)}
                  placeholder="Numer, treść, temat, rok…"
                  spellCheck={false}
                  type="search"
                  value={taskQuery}
                />
              </label>

              <label className="space-y-2 text-sm">
                <span className="font-medium text-zinc-700">Temat szczegółowy</span>
                <select
                  className={FIELD_CLASS_NAME}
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

              <div className="flex items-end">
                {hasActiveFilters ? (
                  <button
                    className="w-full rounded-2xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 lg:w-auto"
                    onClick={clearFilters}
                    type="button"
                  >
                    Wyczyść filtry
                  </button>
                ) : (
                  <p className="pb-1 text-sm text-zinc-500">
                    {megaTag === "all"
                      ? `${availableSubTags.length} tematów w bazie`
                      : `${formatMegaTag(megaTag)} • ${availableSubTags.length} tematów`}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="lg:hidden">
        {filteredTasks.length === 0 ? (
          <div className="rounded-[1.5rem] border border-zinc-200 bg-white px-5 py-10 text-center shadow-[0_18px_40px_-36px_rgba(15,23,42,0.35)]">
            <div className="text-lg font-semibold text-zinc-950">
              Brak zadań dla wybranych filtrów
            </div>
            <p className="mt-2 text-sm text-zinc-500">
              Zmień dział, temat albo poziom, żeby wrócić do pełnej listy.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedTasks.map((task) => {
              const difficultyTier = getDifficultyTier(task.difficulty_rating);
              const attemptScore = getAttemptScoreMeta(task.id);
              const href =
                currentQuery.length > 0
                  ? `/task/${task.id}?${currentQuery}`
                  : `/task/${task.id}`;

              return (
                <Link
                  key={task.id}
                  className="block rounded-[1.5rem] border border-zinc-200 bg-white p-5 shadow-[0_18px_40px_-36px_rgba(15,23,42,0.35)] transition hover:border-zinc-300 hover:bg-zinc-50/60"
                  href={href}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-950">
                        Zadanie {task.number}
                      </div>
                      <div className="mt-1 text-sm text-zinc-500">
                        {task.source_year} • {task.source_level} • {formatTaskType(task.task_type)}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
                        {task.max_points} pkt
                      </span>
                      {attemptScore ? (
                        <AttemptBadge
                          awardedPoints={attemptScore.awardedPoints}
                          maxPoints={attemptScore.maxPoints}
                        />
                      ) : null}
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-zinc-800">
                    {task.title}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-2xl bg-zinc-50 px-3 py-3">
                      <dt className="text-xs uppercase tracking-[0.16em] text-zinc-500">
                        Temat
                      </dt>
                      <dd className="mt-1 line-clamp-2 text-zinc-900">
                        {formatSubTag(task.sub_tag)}
                      </dd>
                    </div>

                    <div className="rounded-2xl bg-zinc-50 px-3 py-3">
                      <dt className="text-xs uppercase tracking-[0.16em] text-zinc-500">
                        Dział
                      </dt>
                      <dd className="mt-1 text-zinc-900">{formatMegaTag(task.mega_tag)}</dd>
                    </div>

                    <div className="rounded-2xl bg-zinc-50 px-3 py-3">
                      <dt className="text-xs uppercase tracking-[0.16em] text-zinc-500">
                        Trudność
                      </dt>
                      <dd className={`mt-1 font-semibold ${difficultyTier.accentClassName}`}>
                        {task.difficulty_rating}
                      </dd>
                    </div>

                    <div className="rounded-2xl bg-zinc-50 px-3 py-3">
                      <dt className="text-xs uppercase tracking-[0.16em] text-zinc-500">
                        Skuteczność
                      </dt>
                      <dd className="mt-1 text-zinc-900">{task.cke_percent}%</dd>
                    </div>
                  </dl>

                  <div className={`mt-4 text-xs font-semibold uppercase tracking-[0.18em] ${difficultyTier.accentClassName}`}>
                    {difficultyTier.label}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="hidden overflow-hidden rounded-[1.5rem] border border-zinc-200 bg-white shadow-[0_24px_60px_-48px_rgba(15,23,42,0.35)] lg:block">
        <table className="min-w-full border-collapse text-left">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-sm text-zinc-600">
            <tr>
              <th className="px-5 py-4 font-medium">Zadanie</th>
              <th className="px-5 py-4 font-medium">
                <button
                  className="inline-flex items-center gap-2 font-medium text-zinc-700 transition hover:text-zinc-950"
                  onClick={() => toggleSort("year")}
                  type="button"
                >
                  Rok
                  {sort === "year" ? (dir === "desc" ? "↓" : "↑") : null}
                </button>
              </th>
              <th className="px-5 py-4 font-medium">Poziom</th>
              <th className="px-5 py-4 font-medium">Temat</th>
              <th className="px-5 py-4 font-medium">Typ</th>
              <th className="px-5 py-4 font-medium">
                <button
                  className="inline-flex items-center gap-2 font-medium text-zinc-700 transition hover:text-zinc-950"
                  onClick={() => toggleSort("points")}
                  type="button"
                >
                  Punkty
                  {sort === "points" ? (dir === "desc" ? "↓" : "↑") : null}
                </button>
              </th>
              <th className="px-5 py-4 font-medium">
                <button
                  className="inline-flex items-center gap-2 font-medium text-zinc-700 transition hover:text-zinc-950"
                  onClick={() => toggleSort("difficulty")}
                  type="button"
                >
                  Trudność
                  {sort === "difficulty" ? (dir === "desc" ? "↓" : "↑") : null}
                </button>
              </th>
              <th className="px-5 py-4 font-medium">
                <button
                  className="inline-flex items-center gap-2 font-medium text-zinc-700 transition hover:text-zinc-950"
                  onClick={() => toggleSort("solve_rate")}
                  type="button"
                >
                  Skuteczność
                  {sort === "solve_rate" ? (dir === "desc" ? "↓" : "↑") : null}
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-sm">
            {paginatedTasks.map((task) => {
              const difficultyTier = getDifficultyTier(task.difficulty_rating);
              const attemptScore = getAttemptScoreMeta(task.id);
              const href =
                currentQuery.length > 0
                  ? `/task/${task.id}?${currentQuery}`
                  : `/task/${task.id}`;

              return (
                <tr key={task.id} className="transition odd:bg-white even:bg-zinc-50/40 hover:bg-zinc-50">
                  <td className="px-5 py-4">
                    <Link
                      className="block max-w-xl rounded-xl outline-none transition focus-visible:ring-2 focus-visible:ring-amber-300"
                      href={href}
                    >
                      <div className="font-semibold text-zinc-950">
                        Zadanie {task.number}
                      </div>
                      {attemptScore ? (
                        <div className="mt-2">
                          <AttemptBadge
                            awardedPoints={attemptScore.awardedPoints}
                            maxPoints={attemptScore.maxPoints}
                          />
                        </div>
                      ) : null}
                      <div className="mt-1 line-clamp-2 text-zinc-600">
                        {task.title}
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-zinc-700">{task.source_year}</td>
                  <td className="px-5 py-4 text-zinc-700">{task.source_level}</td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-zinc-900">
                      {formatSubTag(task.sub_tag)}
                    </div>
                    <div className="text-xs text-zinc-500">
                      {formatMegaTag(task.mega_tag)}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-zinc-700">
                    {formatTaskType(task.task_type)}
                  </td>
                  <td className="px-5 py-4 text-zinc-700">{task.max_points}</td>
                  <td className="px-5 py-4">
                    <div className={`font-semibold ${difficultyTier.accentClassName}`}>
                      {task.difficulty_rating}
                    </div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-zinc-400">
                      {difficultyTier.label}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-zinc-700">{task.cke_percent}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredTasks.length === 0 ? (
          <div className="border-t border-zinc-100 px-6 py-12 text-center">
            <div className="text-lg font-semibold text-zinc-950">
              Brak zadań dla wybranych filtrów
            </div>
            <p className="mt-2 text-sm text-zinc-500">
              Zmień dział, temat albo poziom, żeby poszerzyć wynik.
            </p>
          </div>
        ) : null}
      </div>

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
    <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-zinc-600">
        Pokazujesz{" "}
        <span className="font-semibold text-zinc-950">
          {visibleRangeStart}-{visibleRangeEnd}
        </span>{" "}
        • strona{" "}
        <span className="font-semibold text-zinc-950">{currentPage}</span> z{" "}
        <span className="font-semibold text-zinc-950">{totalPages}</span>
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          className="rounded-full border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-45"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          ← Poprzednia
        </button>

        {paginationItems.map((item, index) =>
          item === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="px-1 text-sm text-zinc-400">
              …
            </span>
          ) : (
            <button
              key={item}
              className={`min-w-10 rounded-full border px-3 py-2 text-sm font-semibold transition ${
                item === currentPage
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
              }`}
              onClick={() => onPageChange(item)}
              type="button"
            >
              {item}
            </button>
          ),
        )}

        <button
          className="rounded-full border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-45"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          Następna →
        </button>
      </div>
    </div>
  );
}

function AttemptBadge({
  awardedPoints,
  maxPoints,
}: {
  awardedPoints: number | null;
  maxPoints: number | null;
}) {
  if (typeof awardedPoints !== "number" || typeof maxPoints !== "number" || maxPoints <= 0) {
    return (
      <span className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white">
        Próbowane
      </span>
    );
  }

  const ratio = awardedPoints / maxPoints;
  const toneClassName =
    ratio >= 0.8
      ? "bg-emerald-100 text-emerald-900"
      : ratio >= 0.5
        ? "bg-amber-100 text-amber-950"
        : "bg-rose-100 text-rose-900";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${toneClassName}`}>
      Ostatnio: {awardedPoints}/{maxPoints}
    </span>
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
