import { describe, it, expect } from "vitest";
import {
  selectNextTask,
  selectNextTasks,
  type SelectableTask,
} from "./task-selection";
import type { EloRating } from "./ratings";
import type { StoredAttempt } from "./attempts";
import type { SubTag } from "./types";

function makeTask(
  id: string,
  subTag: SubTag,
  difficultyRating: number,
): SelectableTask {
  return { id, sub_tag: subTag, difficulty_rating: difficultyRating };
}

function makeElo(subTag: SubTag, rating: number): EloRating {
  return { subTag, rating, history: [] };
}

describe("selectNextTask", () => {
  const tasks: SelectableTask[] = [
    makeTask("t1", "trygonometria" as SubTag, 1200),
    makeTask("t2", "trygonometria" as SubTag, 1500),
    makeTask("t3", "trygonometria" as SubTag, 1800),
    makeTask("t4", "planimetria" as SubTag, 1300),
    makeTask("t5", "planimetria" as SubTag, 1600),
    makeTask("t6", "równania_nierówności" as SubTag, 1400),
  ];

  it("returns a task when no attempts exist (cold start)", () => {
    const result = selectNextTask(tasks, new Map(), []);
    expect(result).not.toBeNull();
    expect(result!.taskId).toBeDefined();
  });

  it("prefers weakest sub_tag", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1200)],
      ["planimetria" as SubTag, makeElo("planimetria" as SubTag, 1600)],
    ]);
    const attempts: StoredAttempt[] = [];
    const result = selectNextTask(tasks, eloRatings, attempts);
    expect(result).not.toBeNull();
    // Should pick from trygonometria (weakest)
    expect(["t1", "t2", "t3"]).toContain(result!.taskId);
  });

  it("prefers unattempted tasks", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1200)],
    ]);
    const attempts: StoredAttempt[] = [
      {
        id: "a1",
        taskId: "t1",
        taskNumber: "1",
        taskTitle: "Test",
        sourceYear: 2025,
        sourceLevel: "PP",
        fileName: "photo.jpg",
        fileSize: 1000,
        createdAt: "2026-04-13T10:00:00Z",
        source: "ai" as const,
        result: { points_awarded: 5, max_points: 5 },
      },
      {
        id: "a2",
        taskId: "t2",
        taskNumber: "2",
        taskTitle: "Test",
        sourceYear: 2025,
        sourceLevel: "PP",
        fileName: "photo.jpg",
        fileSize: 1000,
        createdAt: "2026-04-13T11:00:00Z",
        source: "ai" as const,
        result: { points_awarded: 5, max_points: 5 },
      },
    ];
    const result = selectNextTask(tasks, eloRatings, attempts);
    // t1 and t2 are attempted, t3 is unattempted in trygonometria
    expect(result!.taskId).toBe("t3");
  });

  it("picks closest difficulty to student rating", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1480)],
    ]);
    const result = selectNextTask(tasks, eloRatings, []);
    // t2 (1500) is closest to student rating 1480
    expect(result!.taskId).toBe("t2");
  });

  it("falls back to worst-score retry when all attempted", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["równania_nierówności" as SubTag, makeElo("równania_nierówności" as SubTag, 1200)],
    ]);
    const attempts: StoredAttempt[] = [
      {
        id: "a6",
        taskId: "t6",
        taskNumber: "6",
        taskTitle: "Test",
        sourceYear: 2025,
        sourceLevel: "PP",
        fileName: "photo.jpg",
        fileSize: 1000,
        createdAt: "2026-04-13T10:00:00Z",
        source: "ai" as const,
        result: { points_awarded: 1, max_points: 5 },
      },
    ];
    // Only task in this sub_tag, already attempted
    const result = selectNextTask(
      [tasks[5]!],
      eloRatings,
      attempts,
    );
    expect(result!.taskId).toBe("t6");
    expect(result!.isRetry).toBe(true);
  });

  it("includes reason for selection", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1100)],
      ["planimetria" as SubTag, makeElo("planimetria" as SubTag, 1800)],
    ]);
    const result = selectNextTask(tasks, eloRatings, []);
    expect(result!.reason).toBeTruthy();
  });

  // Mastery filter — perfect-score tasks must not re-surface as retry
  // candidates. Bug 2026-04-30: founder solved task to max, /trening
  // served the same task back as "Powtórka — popraw swój wynik".

  function makeMaxAttempt(
    taskId: string,
    createdAt: string,
    max = 5,
  ): StoredAttempt {
    return {
      id: `a-${taskId}-${createdAt}`,
      taskId,
      taskNumber: "x",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP",
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt,
      source: "ai" as const,
      result: { points_awarded: max, max_points: max },
    };
  }

  function makePartialAttempt(
    taskId: string,
    createdAt: string,
    awarded: number,
    max: number,
  ): StoredAttempt {
    return {
      id: `a-${taskId}-${createdAt}`,
      taskId,
      taskNumber: "x",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP",
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt,
      source: "ai" as const,
      result: { points_awarded: awarded, max_points: max },
    };
  }

  it("skips mastered task in weakest sub_tag, falls through to non-weak sub_tag", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1200)],
      ["planimetria" as SubTag, makeElo("planimetria" as SubTag, 1600)],
    ]);
    const pool = [tasks[0]!, tasks[3]!]; // t1 (trygonometria, mastered), t4 (planimetria, unattempted)
    const attempts = [makeMaxAttempt("t1", "2026-04-13T10:00:00Z")];
    const result = selectNextTask(pool, eloRatings, attempts);
    expect(result).not.toBeNull();
    expect(result!.taskId).toBe("t4");
    expect(result!.subTag).toBe("planimetria" as SubTag);
    expect(result!.reason).toBe("Dopasowane do Twojego poziomu");
    expect(result!.isRetry).toBe(false);
  });

  it("treats 4/5 as non-mastered — stays eligible for retry", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1200)],
    ]);
    const pool = [tasks[0]!];
    const attempts = [makePartialAttempt("t1", "2026-04-13T10:00:00Z", 4, 5)];
    const result = selectNextTask(pool, eloRatings, attempts);
    expect(result).not.toBeNull();
    expect(result!.taskId).toBe("t1");
    expect(result!.reason).toBe("Powtórka — popraw swój wynik");
    expect(result!.isRetry).toBe(true);
  });

  it("treats best-of-multiple-attempts (3/5 then 5/5) as mastered", () => {
    const eloRatings = new Map<SubTag, EloRating>();
    const pool = [tasks[0]!];
    const attempts = [
      makePartialAttempt("t1", "2026-04-13T09:00:00Z", 3, 5),
      makeMaxAttempt("t1", "2026-04-13T10:00:00Z"),
    ];
    const result = selectNextTask(pool, eloRatings, attempts);
    expect(result).not.toBeNull();
    expect(result!.reason).toBe("Utrwalenie — wszystko już zaliczone");
  });

  it("returns null for empty pool", () => {
    expect(selectNextTask([], new Map(), [])).toBeNull();
  });

  it("returns non-mastered partial when weakest sub_tag is all-mastered", () => {
    const eloRatings = new Map<SubTag, EloRating>([
      ["trygonometria" as SubTag, makeElo("trygonometria" as SubTag, 1200)],
      [
        "równania_nierówności" as SubTag,
        makeElo("równania_nierówności" as SubTag, 1500),
      ],
    ]);
    const pool = [tasks[0]!, tasks[5]!]; // t1 (trygonometria, mastered), t6 (równania, partial 3/5)
    const attempts = [
      makeMaxAttempt("t1", "2026-04-13T10:00:00Z"),
      makePartialAttempt("t6", "2026-04-13T11:00:00Z", 3, 5),
    ];
    const result = selectNextTask(pool, eloRatings, attempts);
    expect(result).not.toBeNull();
    expect(result!.taskId).toBe("t6");
    expect(result!.reason).toBe("Powtórka — popraw swój wynik");
    expect(result!.isRetry).toBe(true);
  });

  it("returns Utrwalenie refresher when every task in pool is mastered", () => {
    const eloRatings = new Map<SubTag, EloRating>();
    const pool = [tasks[0]!, tasks[3]!]; // t1, t4 — both mastered
    const attempts = [
      makeMaxAttempt("t1", "2026-04-13T10:00:00Z"),
      makeMaxAttempt("t4", "2026-04-13T11:00:00Z"),
    ];
    const result = selectNextTask(pool, eloRatings, attempts);
    expect(result).not.toBeNull();
    // Least-recently-attempted (t1 at 10:00) wins over t4 (at 11:00).
    expect(result!.taskId).toBe("t1");
    expect(result!.reason).toBe("Utrwalenie — wszystko już zaliczone");
    expect(result!.isRetry).toBe(true);
  });
});

// `selectNextTasks` (multi-suggestion) is consumed by next-task-button.tsx
// and recommended-task-card.tsx. Both production callsites depend on the
// mastery filter cascading through this path identically to selectNextTask.
describe("selectNextTasks", () => {
  const tasks: SelectableTask[] = [
    makeTask("t1", "trygonometria" as SubTag, 1200),
    makeTask("t2", "trygonometria" as SubTag, 1500),
    makeTask("t4", "planimetria" as SubTag, 1300),
    makeTask("t6", "równania_nierówności" as SubTag, 1400),
  ];

  function makeMaxAttempt(taskId: string, createdAt: string, max = 5): StoredAttempt {
    return {
      id: `a-${taskId}-${createdAt}`,
      taskId,
      taskNumber: "x",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP",
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt,
      source: "ai" as const,
      result: { points_awarded: max, max_points: max },
    };
  }

  it("excludes mastered tasks from suggestions", () => {
    const eloRatings = new Map<SubTag, EloRating>();
    const pool = [tasks[0]!, tasks[2]!]; // t1 mastered, t4 unattempted (different sub_tags)
    const attempts = [makeMaxAttempt("t1", "2026-04-13T10:00:00Z")];
    const result = selectNextTasks(pool, eloRatings, attempts);
    const ids = result.map((s) => s.taskId);
    expect(ids).not.toContain("t1");
    expect(ids).toContain("t4");
  });

  it("returns empty array when every task in pool is mastered", () => {
    const eloRatings = new Map<SubTag, EloRating>();
    const pool = [tasks[0]!, tasks[2]!];
    const attempts = [
      makeMaxAttempt("t1", "2026-04-13T10:00:00Z"),
      makeMaxAttempt("t4", "2026-04-13T11:00:00Z"),
    ];
    expect(selectNextTasks(pool, eloRatings, attempts)).toEqual([]);
  });

  it("contributes zero suggestions for fully-mastered sub_tag (no backfill)", () => {
    // Pool: t1+t2 in trygonometria (both mastered), t4 in planimetria
    // (unattempted). Trygonometria should yield zero suggestions; the slot
    // is NOT backfilled with another mastered task — design contract.
    const eloRatings = new Map<SubTag, EloRating>();
    const pool = [tasks[0]!, tasks[1]!, tasks[2]!];
    const attempts = [
      makeMaxAttempt("t1", "2026-04-13T10:00:00Z"),
      makeMaxAttempt("t2", "2026-04-13T11:00:00Z"),
    ];
    const result = selectNextTasks(pool, eloRatings, attempts);
    const ids = result.map((s) => s.taskId);
    expect(ids).not.toContain("t1");
    expect(ids).not.toContain("t2");
    expect(ids).toContain("t4");
    // Only one suggestion is possible — no backfill from mastered pool.
    expect(result).toHaveLength(1);
  });
});
