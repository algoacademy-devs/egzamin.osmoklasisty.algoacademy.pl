import { describe, it, expect } from "vitest";
import {
  computeAverageRatings,
  computeEloRatings,
  type TaskDifficultyLookup,
} from "./ratings";
import type { StoredAttempt } from "./attempts";
import type { SubTag } from "./types";

function makeAttempt(
  taskId: string,
  awarded: number,
  max: number,
  createdAt: string,
): StoredAttempt {
  return {
    id: `attempt-${taskId}-${createdAt}`,
    taskId,
    taskNumber: "1",
    taskTitle: "Test task",
    sourceYear: 2025,
    sourceLevel: "PP",
    fileName: "photo.jpg",
    fileSize: 1000,
    createdAt,
    source: "ai",
    result: { points_awarded: awarded, max_points: max },
  };
}

const taskLookup: TaskDifficultyLookup = {
  t1: { subTag: "trygonometria" as SubTag, difficultyRating: 1500 },
  t2: { subTag: "trygonometria" as SubTag, difficultyRating: 1800 },
  t3: { subTag: "planimetria" as SubTag, difficultyRating: 1200 },
};

describe("computeAverageRatings", () => {
  it("returns empty map for no attempts", () => {
    const result = computeAverageRatings([], taskLookup);
    expect(result.size).toBe(0);
  });

  it("computes average per sub_tag", () => {
    const attempts = [
      makeAttempt("t1", 3, 5, "2026-04-13T10:00:00Z"),
      makeAttempt("t2", 2, 4, "2026-04-13T11:00:00Z"),
    ];
    const result = computeAverageRatings(attempts, taskLookup);
    const trig = result.get("trygonometria" as SubTag);
    expect(trig).toBeDefined();
    // (3+2) / (5+4) = 5/9 ≈ 55.6 → 56
    expect(trig!.percent).toBe(56);
    expect(trig!.totalAwarded).toBe(5);
    expect(trig!.totalMax).toBe(9);
    expect(trig!.attemptCount).toBe(2);
  });

  it("handles multiple sub_tags independently", () => {
    const attempts = [
      makeAttempt("t1", 5, 5, "2026-04-13T10:00:00Z"),
      makeAttempt("t3", 1, 5, "2026-04-13T11:00:00Z"),
    ];
    const result = computeAverageRatings(attempts, taskLookup);
    expect(result.get("trygonometria" as SubTag)!.percent).toBe(100);
    expect(result.get("planimetria" as SubTag)!.percent).toBe(20);
  });
});

describe("computeEloRatings", () => {
  it("returns empty map for no attempts", () => {
    const result = computeEloRatings([], taskLookup);
    expect(result.size).toBe(0);
  });

  it("rating increases after perfect score on equal-difficulty task", () => {
    const attempts = [
      makeAttempt("t1", 5, 5, "2026-04-13T10:00:00Z"),
    ];
    const result = computeEloRatings(attempts, taskLookup);
    const trig = result.get("trygonometria" as SubTag);
    expect(trig).toBeDefined();
    // Start 1500, task 1500, perfect score: expected ~0.5, actual 1.0
    // new = 1500 + 40*(1.0 - 0.5) = 1520
    expect(trig!.rating).toBe(1520);
  });

  it("rating decreases after zero score on equal-difficulty task", () => {
    const attempts = [
      makeAttempt("t1", 0, 5, "2026-04-13T10:00:00Z"),
    ];
    const result = computeEloRatings(attempts, taskLookup);
    const trig = result.get("trygonometria" as SubTag);
    // new = 1500 + 40*(0.0 - 0.5) = 1480
    expect(trig!.rating).toBe(1480);
  });

  it("rating increases more for beating a hard task", () => {
    const attempts = [
      makeAttempt("t2", 4, 4, "2026-04-13T10:00:00Z"),
    ];
    const result = computeEloRatings(attempts, taskLookup);
    const trig = result.get("trygonometria" as SubTag);
    // Start 1500, task 1800: expected low (~0.15), actual 1.0
    // Gain is large: 40 * (1.0 - 0.15) ≈ 34
    expect(trig!.rating).toBeGreaterThan(1530);
  });

  it("processes attempts in chronological order", () => {
    const attempts = [
      makeAttempt("t1", 0, 5, "2026-04-13T12:00:00Z"), // later, but listed first
      makeAttempt("t1", 5, 5, "2026-04-13T10:00:00Z"), // earlier
    ];
    const result = computeEloRatings(attempts, taskLookup);
    const trig = result.get("trygonometria" as SubTag);
    // Chronological: first perfect (1500→1520), then zero (1520→~1500)
    // Rating should be close to 1500, slightly below due to being higher rated for second attempt
    expect(trig!.rating).toBeLessThan(1505);
  });

  it("tracks rating history", () => {
    const attempts = [
      makeAttempt("t1", 5, 5, "2026-04-13T10:00:00Z"),
      makeAttempt("t2", 4, 4, "2026-04-13T11:00:00Z"),
    ];
    const result = computeEloRatings(attempts, taskLookup);
    const trig = result.get("trygonometria" as SubTag);
    expect(trig!.history).toHaveLength(2);
    expect(trig!.history[0]!.rating).toBe(1520); // after first attempt
    expect(trig!.history[1]!.rating).toBeGreaterThan(1520); // after beating hard task
  });
});
