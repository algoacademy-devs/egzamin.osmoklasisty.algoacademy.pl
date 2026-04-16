import type { StoredAttempt } from "./attempts";

export interface Score {
  awarded: number;
  max: number;
}

export function extractScore(attempt: StoredAttempt): Score | null {
  if (typeof attempt.result !== "object" || attempt.result === null) return null;

  const raw = attempt.result as Record<string, unknown>;
  const awarded = raw.points_awarded ?? raw.pointsAwarded;
  const max = raw.max_points ?? raw.maxPoints;

  if (
    typeof awarded === "number" &&
    Number.isFinite(awarded) &&
    typeof max === "number" &&
    Number.isFinite(max) &&
    max > 0
  ) {
    return { awarded, max };
  }

  return null;
}

/**
 * Best score percentage for a task across all attempts.
 * Returns null if no scoreable attempts exist.
 */
export function bestScorePercent(attempts: StoredAttempt[]): number | null {
  let best: number | null = null;

  for (const attempt of attempts) {
    const score = extractScore(attempt);
    if (score) {
      const pct = score.awarded / score.max;
      if (best === null || pct > best) {
        best = pct;
      }
    }
  }

  return best !== null ? Math.round(best * 100) : null;
}
