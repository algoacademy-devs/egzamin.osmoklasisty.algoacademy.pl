import { describe, it, expect } from "vitest";
import { extractScore } from "./score";

describe("extractScore", () => {
  it("extracts snake_case fields from attempt result", () => {
    const attempt = {
      id: "a1",
      taskId: "t1",
      taskNumber: "1",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP" as const,
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt: "2026-04-13T10:00:00Z",
      source: "ai" as const,
      result: { points_awarded: 3, max_points: 5 },
    };
    expect(extractScore(attempt)).toEqual({ awarded: 3, max: 5 });
  });

  it("extracts camelCase fields from attempt result", () => {
    const attempt = {
      id: "a2",
      taskId: "t2",
      taskNumber: "2",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP" as const,
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt: "2026-04-13T10:00:00Z",
      source: "ai" as const,
      result: { pointsAwarded: 2, maxPoints: 4 },
    };
    expect(extractScore(attempt)).toEqual({ awarded: 2, max: 4 });
  });

  it("returns null for missing result", () => {
    const attempt = {
      id: "a3",
      taskId: "t3",
      taskNumber: "3",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP" as const,
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt: "2026-04-13T10:00:00Z",
      source: "ai" as const,
      result: null,
    };
    expect(extractScore(attempt)).toBeNull();
  });

  it("returns null when max is zero", () => {
    const attempt = {
      id: "a4",
      taskId: "t4",
      taskNumber: "4",
      taskTitle: "Test",
      sourceYear: 2025,
      sourceLevel: "PP" as const,
      fileName: "photo.jpg",
      fileSize: 1000,
      createdAt: "2026-04-13T10:00:00Z",
      source: "ai" as const,
      result: { points_awarded: 0, max_points: 0 },
    };
    expect(extractScore(attempt)).toBeNull();
  });
});
