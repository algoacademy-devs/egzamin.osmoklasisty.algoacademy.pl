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

export function selectNextTask(
  tasks: SelectableTask[],
  eloRatings: Map<SubTag, EloRating>,
  attempts: StoredAttempt[],
): TaskSelection | null {
  if (tasks.length === 0) return null;

  // Build set of attempted task IDs and best score per task
  const attemptedIds = new Set<string>();
  const bestScoreByTask = new Map<string, number>();
  const lastAttemptBySubTag = new Map<SubTag, string>(); // timestamp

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

    // Track the sub_tag of each attempted task for recency
    const task = tasks.find((t) => t.id === attempt.taskId);
    if (task) {
      const existing = lastAttemptBySubTag.get(task.sub_tag);
      if (!existing || attempt.createdAt > existing) {
        lastAttemptBySubTag.set(task.sub_tag, attempt.createdAt);
      }
    }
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

    // All attempted — retry worst score
    const withScores = subTagTasks
      .map((t) => ({ task: t, score: bestScoreByTask.get(t.id) ?? 0 }))
      .sort((a, b) => a.score - b.score);

    if (withScores.length > 0) {
      return {
        taskId: withScores[0]!.task.id,
        subTag: candidate.subTag,
        reason: "Powtórka — popraw swój wynik",
        isRetry: true,
      };
    }
  }

  // Final fallback: pick any unattempted task
  const anyUnattempted = tasks.find((t) => !attemptedIds.has(t.id));
  if (anyUnattempted) {
    return {
      taskId: anyUnattempted.id,
      subTag: anyUnattempted.sub_tag,
      reason: "Nowe zadanie",
      isRetry: false,
    };
  }

  // Everything attempted — retry the worst overall
  const allWithScores = tasks
    .map((t) => ({ task: t, score: bestScoreByTask.get(t.id) ?? 0 }))
    .sort((a, b) => a.score - b.score);

  if (allWithScores.length > 0) {
    const worst = allWithScores[0]!;
    return {
      taskId: worst.task.id,
      subTag: worst.task.sub_tag,
      reason: "Powtórka — popraw swój wynik",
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
      const withScores = subTagTasks
        .map((t) => ({ task: t, score: bestScoreByTask.get(t.id) ?? 0 }))
        .sort((a, b) => a.score - b.score);
      if (withScores.length > 0) {
        results.push({
          taskId: withScores[0]!.task.id,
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
