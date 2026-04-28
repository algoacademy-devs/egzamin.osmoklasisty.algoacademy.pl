import type { StoredAttempt } from "@/lib/attempts";
import {
  difficultyClass,
  formatMegaTag,
  formatSubTag,
  formatTaskType,
  matchesDifficultyBand,
  type DifficultyBandId,
  type DifficultyClass,
} from "@/lib/task-presentation";
import type { Level, TaskListItem } from "@/lib/types";

export type SortKey =
  | "none"
  | "year"
  | "difficulty"
  | "points"
  | "worst_score"
  | "number"
  | "topic"
  | "task_type";

export type SortDir = "asc" | "desc";

export type TaskSearchIndex = {
  tagWords: Set<string>;
  otherWords: Set<string>;
};

// NFD splits ó→o+U+0301, ą→a+U+0328, ż→z+U+0307 etc.; strip the combining marks.
// ł (U+0142) has no NFD form — handle it after lowercasing.
function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/̀-ͯ/g, "");
}

export function normalizeSearchValue(value: string): string {
  return stripDiacritics(value)
    .toLocaleLowerCase("pl-PL")
    .replace(/ł/g, "l")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeSearchValue(value: string): string[] {
  return normalizeSearchValue(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

export function setHasPrefix(set: Set<string>, prefix: string): boolean {
  for (const word of set) {
    if (word.startsWith(prefix)) return true;
  }
  return false;
}

export function matchesTagFilters(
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

// Old behaviour (substring on a single concatenated haystack) was too
// permissive: searching "ciąg" returned every task whose title used the
// Polish word "ciąg" outside the math sense. Word-prefix matching + tag
// priority fixes that without changing data structure or shape.
export function matchesTaskSearch(
  index: TaskSearchIndex,
  queryTokens: string[],
  globalTagWords: Set<string>,
): boolean {
  if (queryTokens.length === 0) return true;
  for (const token of queryTokens) {
    const queryLooksLikeTag = setHasPrefix(globalTagWords, token);
    const matchesTag = setHasPrefix(index.tagWords, token);
    if (queryLooksLikeTag) {
      if (!matchesTag) return false;
      continue;
    }
    if (!matchesTag && !setHasPrefix(index.otherWords, token)) {
      return false;
    }
  }
  return true;
}

// Closed tasks are categorically simpler for a student than open ones:
// ABCD/TF = guess-and-verify, open = written work. `difficulty_rating` alone
// is type-blind; we use task_type as primary key for difficulty ASC only.
export const TASK_TYPE_DIFFICULTY_ORDINAL: Record<TaskListItem["task_type"], number> = {
  closed_abcd: 0,
  closed_tf: 1,
  open: 2,
};

// Klasy trudności MUSZĄ byc bazą dla difficulty sort, bo dla PR
// `difficulty_rating` i `difficultyClass` (z cke_percent) mogą iść w różnych
// kierunkach — bez tego "łatwe" pojawiało się przed "bardzo łatwe".
export const DIFFICULTY_CLASS_ORDINAL: Record<DifficultyClass, number> = {
  very_easy: 0,
  easy: 1,
  medium: 2,
  hard: 3,
  very_hard: 4,
};

export function compareTasks(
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
          ? parseFloat(left.number) - parseFloat(right.number) ||
            left.source_year - right.source_year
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

export function resolveAttemptScoreMeta(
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

export type LevelFilter = "all" | Level;
export type TaskTypeFilter = "all" | "closed" | "open";
export type AttemptFilter = "all" | "attempted" | "not_attempted";

function isLevelFilter(value: string | null): value is LevelFilter {
  return value === "all" || value === "PP" || value === "PR";
}
function isTaskTypeFilter(value: string | null): value is TaskTypeFilter {
  return value === "all" || value === "closed" || value === "open";
}
function isAttemptFilter(value: string | null): value is AttemptFilter {
  return value === "all" || value === "attempted" || value === "not_attempted";
}
function isDifficultyBandId(value: string | null): value is DifficultyBandId {
  return (
    value === "all" ||
    value === "very_easy" ||
    value === "easy" ||
    value === "medium" ||
    value === "hard" ||
    value === "very_hard"
  );
}
function isSortKey(value: string | null): value is SortKey {
  return (
    value === "none" ||
    value === "year" ||
    value === "difficulty" ||
    value === "points" ||
    value === "worst_score" ||
    value === "number" ||
    value === "topic" ||
    value === "task_type"
  );
}
function isSortDir(value: string | null): value is SortDir {
  return value === "asc" || value === "desc";
}

/**
 * Re-runs the same filter+sort pipeline as the Baza zadań browser, but
 * returns the entire ordered list (no pagination). Consumed by the
 * /zadania/[id] feed-list mode so the user navigates the same set they
 * were browsing — including filters they had applied.
 *
 * Mirrors `task-browser.tsx:238-297` exactly. Keep the two paths in sync
 * if you change one (no clean way to share the closure because the browser
 * already owns its own attempt-score memoization).
 */
export function buildFilteredOrderedList(
  tasks: TaskListItem[],
  attempts: StoredAttempt[],
  searchParams: URLSearchParams,
): TaskListItem[] {
  const megaTagParam = searchParams.get("mega_tag");
  const megaTag =
    megaTagParam && megaTagParam !== "all"
      ? (megaTagParam as TaskListItem["mega_tag"])
      : "all";
  const subTagParam = searchParams.get("sub_tag");
  const subTag =
    subTagParam && subTagParam !== "all"
      ? (subTagParam as TaskListItem["sub_tag"])
      : "all";
  const level: LevelFilter = isLevelFilter(searchParams.get("level"))
    ? (searchParams.get("level") as LevelFilter)
    : "all";
  const year = searchParams.get("year") ?? "all";
  const taskType: TaskTypeFilter = isTaskTypeFilter(searchParams.get("task_type"))
    ? (searchParams.get("task_type") as TaskTypeFilter)
    : "all";
  const attemptFilter: AttemptFilter = isAttemptFilter(
    searchParams.get("attempt_status"),
  )
    ? (searchParams.get("attempt_status") as AttemptFilter)
    : "all";
  const difficulty: DifficultyBandId = isDifficultyBandId(
    searchParams.get("difficulty"),
  )
    ? (searchParams.get("difficulty") as DifficultyBandId)
    : "all";
  const sort: SortKey = isSortKey(searchParams.get("sort"))
    ? (searchParams.get("sort") as SortKey)
    : "year";
  const dir: SortDir = isSortDir(searchParams.get("dir"))
    ? (searchParams.get("dir") as SortDir)
    : "desc";
  const queryTokens = tokenizeSearchValue(
    searchParams.get("q")?.trim() ?? "",
  );

  const latestAttempt = new Map<string, StoredAttempt>();
  for (const a of attempts) {
    const prev = latestAttempt.get(a.taskId);
    if (!prev || a.createdAt > prev.createdAt) latestAttempt.set(a.taskId, a);
  }
  const { taskSearchIndices, globalTagWords } = buildTaskSearchIndices(tasks);

  return tasks
    .filter((t) => {
      const score = resolveAttemptScoreMeta(latestAttempt, t.id);
      if (!matchesTagFilters(t, megaTag, subTag)) return false;
      if (level !== "all" && t.source_level !== level) return false;
      if (year !== "all" && String(t.source_year) !== year) return false;
      if (taskType === "closed" && t.task_type === "open") return false;
      if (taskType === "open" && t.task_type !== "open") return false;
      if (attemptFilter === "attempted" && !score) return false;
      if (attemptFilter === "not_attempted" && score) return false;
      const idx = taskSearchIndices.get(t.id);
      if (idx && !matchesTaskSearch(idx, queryTokens, globalTagWords))
        return false;
      if (!matchesDifficultyBand(t, difficulty)) return false;
      return true;
    })
    .sort((l, r) => {
      if (sort === "none") return 0;
      if (sort === "worst_score") {
        const ls = resolveAttemptScoreMeta(latestAttempt, l.id);
        const rs = resolveAttemptScoreMeta(latestAttempt, r.id);
        const d = dir === "desc" ? 1 : -1;
        if (ls && rs) {
          const diff = (ls.ratio ?? 1) - (rs.ratio ?? 1);
          if (diff !== 0) return diff * d;
        } else if (ls || rs) return ls ? -d : d;
      }
      return compareTasks(l, r, sort, dir);
    });
}

export function buildTaskSearchIndices(tasks: TaskListItem[]): {
  taskSearchIndices: Map<string, TaskSearchIndex>;
  globalTagWords: Set<string>;
} {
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
    // Primary mega/sub_tag covered by tag_refs in practice, but tokenize
    // anyway so tasks with a missing tag_refs entry still index their
    // primary classification.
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
}
