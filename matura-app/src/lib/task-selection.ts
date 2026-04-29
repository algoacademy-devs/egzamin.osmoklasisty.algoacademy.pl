import type { StoredAttempt } from "./attempts";
import type { EloRating } from "./ratings";
import type { SubTag } from "./types";
import { extractScore } from "./score";


export interface SelectableTask {
  id: string;
  sub_tag: SubTag;
  difficulty_rating: number;
}

export interface TaskSelection {
  taskId: string;
  subTag: SubTag;
  reason: string;
  isRetry: boolean;
}

const WEAK_TAG_COUNT = 5;
const ELO_START_RATING = 1500;
// A task counts as "mastered" iff a previous attempt scored awarded === max
// (perfect). Mastered tasks are demoted out of the normal retry rotation —
// only resurfaced as last-resort "Utrwalenie" picks when nothing else exists
// in the user's pool. Threshold is strict 1.0 by [HUMAN] 2026-04-30 — see
// docs/tasks/active/2026-04-30-trening-exclude-mastered.md.
const MASTERY_SCORE = 1.0;

export function selectNextTask(
  tasks: SelectableTask[],
  eloRatings: Map<SubTag, EloRating>,
  attempts: StoredAttempt[],
): TaskSelection | null {
  if (tasks.length === 0) return null;

  // Build set of attempted task IDs, best score per task, and per-task
  // most recent attempt timestamp (the last is consumed by the "Utrwalenie"
  // last-resort branch). All four maps are populated in a single pass over
  // `attempts` so a future filter on the loop body cannot silently
  // desynchronise them.
  const attemptedIds = new Set<string>();
  const bestScoreByTask = new Map<string, number>();
  const lastAttemptBySubTag = new Map<SubTag, string>(); // timestamp
  const lastAttemptByTask = new Map<string, string>();

  for (const attempt of attempts) {
    attemptedIds.add(attempt.taskId);

    const existingTaskTime = lastAttemptByTask.get(attempt.taskId);
    if (!existingTaskTime || attempt.createdAt > existingTaskTime) {
      lastAttemptByTask.set(attempt.taskId, attempt.createdAt);
    }

    const score = extractScore(attempt);
    if (score) {
      const pct = score.awarded / score.max;
      const existing = bestScoreByTask.get(attempt.taskId);
      if (existing === undefined || pct > existing) {
        bestScoreByTask.set(attempt.taskId, pct);
      }
    }

    // Track the sub_tag of each attempted task for recency
    const task = tasks.find((t) => t.id === attempt.taskId);
    if (task) {
      const existing = lastAttemptBySubTag.get(task.sub_tag);
      if (!existing || attempt.createdAt > existing) {
        lastAttemptBySubTag.set(task.sub_tag, attempt.createdAt);
      }
    }
  }

  // Tasks the user already maxed — demoted out of normal retry rotation,
  // only resurfaced via the last-resort "Utrwalenie" branch below.
  const masteredIds = new Set<string>();
  for (const [taskId, score] of bestScoreByTask) {
    if (score >= MASTERY_SCORE) masteredIds.add(taskId);
  }

  // Get all sub_tags present in tasks
  const allSubTags = [...new Set(tasks.map((t) => t.sub_tag))];

  // Rank sub_tags by Elo rating (ascending = weakest first)
  const rankedSubTags = allSubTags
    .map((subTag) => ({
      subTag,
      rating: eloRatings.get(subTag)?.rating ?? ELO_START_RATING,
      lastPracticed: lastAttemptBySubTag.get(subTag) ?? "",
    }))
    .sort((a, b) => {
      // Primary: lowest rating first
      if (a.rating !== b.rating) return a.rating - b.rating;
      // Secondary: least recently practiced first
      return a.lastPracticed.localeCompare(b.lastPracticed);
    });

  // Take the weakest N sub_tags, pick the least recently practiced among equally-rated
  const weakest = rankedSubTags.slice(0, WEAK_TAG_COUNT);
  // Sort: primary = lowest rating, secondary = least recently practiced
  const leastRecent = [...weakest].sort((a, b) => {
    if (a.rating !== b.rating) return a.rating - b.rating;
    return a.lastPracticed.localeCompare(b.lastPracticed);
  });

  // Try each weak sub_tag until we find a valid task
  for (const candidate of leastRecent) {
    const subTagTasks = tasks.filter((t) => t.sub_tag === candidate.subTag);

    // Prefer unattempted tasks closest to student's rating
    const unattempted = subTagTasks.filter((t) => !attemptedIds.has(t.id));

    if (unattempted.length > 0) {
      const studentRating = candidate.rating;
      unattempted.sort(
        (a, b) =>
          Math.abs(a.difficulty_rating - studentRating) -
          Math.abs(b.difficulty_rating - studentRating),
      );

      return {
        taskId: unattempted[0]!.id,
        subTag: candidate.subTag,
        reason: "Dopasowane do Twojego poziomu",
        isRetry: false,
      };
    }

    // All attempted — retry worst non-mastered. If every task in this
    // sub_tag is mastered, fall through to the next weak sub_tag rather
    // than re-surface a perfect-score task.
    const retryable = subTagTasks
      .filter((t) => !masteredIds.has(t.id))
      .map((t) => ({ task: t, score: bestScoreByTask.get(t.id) ?? 0 }))
      .sort((a, b) => a.score - b.score);

    if (retryable.length > 0) {
      return {
        taskId: retryable[0]!.task.id,
        subTag: candidate.subTag,
        reason: "Powtórka — popraw swój wynik",
        isRetry: true,
      };
    }
  }

  // Fallback A — any unattempted task across the pool (any sub_tag).
  const anyUnattempted = tasks.find((t) => !attemptedIds.has(t.id));
  if (anyUnattempted) {
    return {
      taskId: anyUnattempted.id,
      subTag: anyUnattempted.sub_tag,
      reason: "Nowe zadanie",
      isRetry: false,
    };
  }

  // Fallback B — every task is attempted. Retry the worst non-mastered
  // attempt across the entire pool.
  const nonMasteredAll = tasks
    .filter((t) => !masteredIds.has(t.id))
    .map((t) => ({ task: t, score: bestScoreByTask.get(t.id) ?? 0 }))
    .sort((a, b) => a.score - b.score);

  if (nonMasteredAll.length > 0) {
    const worst = nonMasteredAll[0]!;
    return {
      taskId: worst.task.id,
      subTag: worst.task.sub_tag,
      reason: "Powtórka — popraw swój wynik",
      isRetry: true,
    };
  }

  // Last resort — every task in the pool is mastered. Surface the
  // least-recently-attempted mastered task as a "Utrwalenie" refresher
  // so the feed never goes empty. Real spaced-repetition (time-windowed
  // re-surfacing) is intentionally deferred — see ALGORITHMS.md.
  const masteredList = tasks
    .filter((t) => masteredIds.has(t.id))
    .map((t) => ({
      task: t,
      lastAttempt: lastAttemptByTask.get(t.id) ?? "",
    }))
    .sort((a, b) => a.lastAttempt.localeCompare(b.lastAttempt));

  if (masteredList.length > 0) {
    const refresh = masteredList[0]!;
    return {
      taskId: refresh.task.id,
      subTag: refresh.task.sub_tag,
      reason: "Utrwalenie — wszystko już zaliczone",
      isRetry: true,
    };
  }

  return null;
}

const SUGGESTION_COUNT = 4;

/**
 * Returns up to SUGGESTION_COUNT diverse task suggestions from different sub_tags.
 */
export function selectNextTasks(
  tasks: SelectableTask[],
  eloRatings: Map<SubTag, EloRating>,
  attempts: StoredAttempt[],
): TaskSelection[] {
  if (tasks.length === 0) return [];

  const attemptedIds = new Set<string>();
  const bestScoreByTask = new Map<string, number>();
  const lastAttemptBySubTag = new Map<SubTag, string>();

  for (const attempt of attempts) {
    attemptedIds.add(attempt.taskId);
    const score = extractScore(attempt);
    if (score) {
      const pct = score.awarded / score.max;
      const existing = bestScoreByTask.get(attempt.taskId);
      if (existing === undefined || pct > existing) {
        bestScoreByTask.set(attempt.taskId, pct);
      }
    }
    const task = tasks.find((t) => t.id === attempt.taskId);
    if (task) {
      const existing = lastAttemptBySubTag.get(task.sub_tag);
      if (!existing || attempt.createdAt > existing) {
        lastAttemptBySubTag.set(task.sub_tag, attempt.createdAt);
      }
    }
  }

  // Mastered tasks are demoted out of suggestions. If a sub_tag holds only
  // mastered tasks, it contributes zero suggestions — the result list ends
  // up shorter than SUGGESTION_COUNT, which both callsites handle via
  // length checks (next-task-button.tsx, recommended-task-card.tsx).
  const masteredIds = new Set<string>();
  for (const [taskId, score] of bestScoreByTask) {
    if (score >= MASTERY_SCORE) masteredIds.add(taskId);
  }

  const allSubTags = [...new Set(tasks.map((t) => t.sub_tag))];
  const rankedSubTags = allSubTags
    .map((subTag) => ({
      subTag,
      rating: eloRatings.get(subTag)?.rating ?? ELO_START_RATING,
      lastPracticed: lastAttemptBySubTag.get(subTag) ?? "",
    }))
    .sort((a, b) => {
      if (a.rating !== b.rating) return a.rating - b.rating;
      return a.lastPracticed.localeCompare(b.lastPracticed);
    });

  const results: TaskSelection[] = [];
  const usedSubTags = new Set<SubTag>();

  for (const candidate of rankedSubTags) {
    if (results.length >= SUGGESTION_COUNT) break;
    if (usedSubTags.has(candidate.subTag)) continue;

    const subTagTasks = tasks.filter((t) => t.sub_tag === candidate.subTag);
    const unattempted = subTagTasks.filter((t) => !attemptedIds.has(t.id));

    if (unattempted.length > 0) {
      const studentRating = candidate.rating;
      unattempted.sort(
        (a, b) =>
          Math.abs(a.difficulty_rating - studentRating) -
          Math.abs(b.difficulty_rating - studentRating),
      );
      results.push({
        taskId: unattempted[0]!.id,
        subTag: candidate.subTag,
        reason: "Dopasowane do Twojego poziomu",
        isRetry: false,
      });
      usedSubTags.add(candidate.subTag);
    } else {
      // All attempted in this sub_tag — retry worst non-mastered. If
      // every task is mastered, contribute no suggestion from this sub_tag.
      const retryable = subTagTasks
        .filter((t) => !masteredIds.has(t.id))
        .map((t) => ({ task: t, score: bestScoreByTask.get(t.id) ?? 0 }))
        .sort((a, b) => a.score - b.score);
      if (retryable.length > 0) {
        results.push({
          taskId: retryable[0]!.task.id,
          subTag: candidate.subTag,
          reason: "Powtórka — popraw swój wynik",
          isRetry: true,
        });
        usedSubTags.add(candidate.subTag);
      }
    }
  }

  return results;
}
