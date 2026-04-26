/**
 * When AI grading is slow, the user may navigate away. The in-flight
 * `fetch` still completes, `saveAttempt` runs, and we show a follow-up
 * snackbar (see AttemptToast) if they left intentionally during grading.
 *
 * `EXPECT_BG_GRADE_TASK_ID_KEY` is set synchronously on navigation click
 * (while `__maturaGradingTaskId` is set) — not in unmount effect cleanup,
 * so the flag survives until the response handler runs.
 */

export const EXPECT_BG_GRADE_TASK_ID_KEY = "matura:expect-bg-grade-for-task";
export const BG_GRADE_TOAST_ATTEMPT_ID_KEY = "matura:bg-grade-toast-attempt-id";

export type MaturaWindow = Window & {
  __maturaGradingTaskId?: string | null;
};

export function setGradingTaskInFlight(taskId: string | null): void {
  if (typeof window === "undefined") return;
  (window as MaturaWindow).__maturaGradingTaskId = taskId ?? null;
}

export function markExpectBackgroundGradeForTask(taskId: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(EXPECT_BG_GRADE_TASK_ID_KEY, taskId);
}

/**
 * If the user navigated away while this task was being graded, records the
 * new attempt id for {@link BG_GRADE_TOAST_ATTEMPT_ID_KEY} and clears the
 * expect flag. Returns false if we should not show the background toast.
 */
export function prepareBackgroundGradeToast(
  gradedTaskId: string,
  attemptId: string,
): boolean {
  if (typeof window === "undefined") return false;
  const expected = window.sessionStorage.getItem(EXPECT_BG_GRADE_TASK_ID_KEY);
  if (expected !== gradedTaskId) {
    return false;
  }
  window.sessionStorage.removeItem(EXPECT_BG_GRADE_TASK_ID_KEY);
  window.sessionStorage.setItem(BG_GRADE_TOAST_ATTEMPT_ID_KEY, attemptId);
  return true;
}

export function clearExpectBackgroundGradeForTask(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(EXPECT_BG_GRADE_TASK_ID_KEY);
}
