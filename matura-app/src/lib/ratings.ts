import type { StoredAttempt } from "./attempts";
import type { SubTag } from "./types";
import { extractScore } from "./score";

const ELO_K_FACTOR = 40;
const ELO_START_RATING = 1500;

export interface TaskDifficultyLookup {
  [taskId: string]: { subTag: SubTag; difficultyRating: number } | undefined;
}

export interface AverageRating {
  subTag: SubTag;
  totalAwarded: number;
  totalMax: number;
  percent: number;
  attemptCount: number;
}

export interface EloHistoryEntry {
  rating: number;
  timestamp: string;
  taskId: string;
}

export interface EloRating {
  subTag: SubTag;
  rating: number;
  history: EloHistoryEntry[];
}

export function computeAverageRatings(
  attempts: StoredAttempt[],
  taskLookup: TaskDifficultyLookup,
): Map<SubTag, AverageRating> {
  const map = new Map<
    SubTag,
    { totalAwarded: number; totalMax: number; attemptCount: number }
  >();

  for (const attempt of attempts) {
    const info = taskLookup[attempt.taskId];
    if (!info) continue;

    const score = extractScore(attempt);
    if (!score) continue;

    const existing = map.get(info.subTag);
    if (existing) {
      existing.totalAwarded += score.awarded;
      existing.totalMax += score.max;
      existing.attemptCount++;
    } else {
      map.set(info.subTag, {
        totalAwarded: score.awarded,
        totalMax: score.max,
        attemptCount: 1,
      });
    }
  }

  const result = new Map<SubTag, AverageRating>();
  for (const [subTag, data] of map) {
    result.set(subTag, {
      subTag,
      totalAwarded: data.totalAwarded,
      totalMax: data.totalMax,
      percent:
        data.totalMax > 0
          ? Math.round((data.totalAwarded / data.totalMax) * 100)
          : 0,
      attemptCount: data.attemptCount,
    });
  }

  return result;
}

function eloExpected(
  studentRating: number,
  taskDifficulty: number,
): number {
  return 1 / (1 + Math.pow(10, (taskDifficulty - studentRating) / 400));
}

export function computeEloRatings(
  attempts: StoredAttempt[],
  taskLookup: TaskDifficultyLookup,
): Map<SubTag, EloRating> {
  // Sort attempts chronologically
  const sorted = [...attempts].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  const ratings = new Map<SubTag, EloRating>();

  for (const attempt of sorted) {
    const info = taskLookup[attempt.taskId];
    if (!info) continue;

    const score = extractScore(attempt);
    if (!score) continue;

    const scoreRatio = score.awarded / score.max;

    let entry = ratings.get(info.subTag);
    if (!entry) {
      entry = { subTag: info.subTag, rating: ELO_START_RATING, history: [] };
      ratings.set(info.subTag, entry);
    }

    const expected = eloExpected(entry.rating, info.difficultyRating);
    const newRating = Math.round(
      entry.rating + ELO_K_FACTOR * (scoreRatio - expected),
    );
    entry.rating = newRating;
    entry.history.push({
      rating: newRating,
      timestamp: attempt.createdAt,
      taskId: attempt.taskId,
    });
  }

  return ratings;
}

/**
 * Build a TaskDifficultyLookup from task list items.
 * Used to bridge server-loaded task data with client-side rating computation.
 */
export function buildTaskLookup(
  tasks: { id: string; sub_tag: SubTag; difficulty_rating: number }[],
): TaskDifficultyLookup {
  const lookup: TaskDifficultyLookup = {};
  for (const task of tasks) {
    lookup[task.id] = {
      subTag: task.sub_tag,
      difficultyRating: task.difficulty_rating,
    };
  }
  return lookup;
}
