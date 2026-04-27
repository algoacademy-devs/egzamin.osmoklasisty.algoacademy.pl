import type { StoredAttempt } from "@/lib/attempts";
import { buildExemplaryGradingResult } from "@/lib/exemplary-grading-payload";
import type { Task } from "@/lib/types";

/** Fixed id so re-opening `?exemplary=1` replaces the same row, not duplicate history. */
export const EXEMPL_GRADE_DEV_ATTEMPT_ID =
  "00000000-0000-4000-8000-00000000e0e0";

/**
 * Stores the raw GradingResult (snake_case) so the shell's normalizeGradeResult
 * call reads it correctly — pre-normalizing then re-normalizing on read would lose
 * camelCase-only fields (scoreRationale, mistakesFound, etc).
 * For dev: seed via `/solve/<open-task-id>?exemplary=1` (photo-graded tasks only).
 */
export function buildExemplaryStoredAttempt(task: Task): StoredAttempt {
  return {
    id: EXEMPL_GRADE_DEV_ATTEMPT_ID,
    taskId: task.id,
    taskNumber: task.number,
    taskTitle: task.title,
    sourceYear: task.source_year,
    sourceLevel: task.source_level,
    fileName: "exemplary-dev-mock.png",
    fileSize: 42_000,
    createdAt: new Date().toISOString(),
    source: "ai",
    result: buildExemplaryGradingResult(task),
  };
}
