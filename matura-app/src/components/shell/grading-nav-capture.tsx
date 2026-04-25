"use client";

import { useEffect } from "react";
import {
  markExpectBackgroundGradeForTask,
  type MaturaWindow,
} from "@/lib/grading-in-flight";

/**
 * While a task is being AI-graded, `setGradingTaskInFlight` exposes the
 * task id on `window`. Any in-app navigation click (before unmount) sets
 * sessionStorage (see `EXPECT_BG_GRADE_TASK_ID_KEY` in `grading-in-flight.ts`)
 * so a late `/api/grade` response can show the "ocena gotowa" snackbar with
 * a link back to the task.
 */
export function GradingNavCapture() {
  useEffect(() => {
    const onPointerDownCapture = (event: PointerEvent) => {
      const id = (window as MaturaWindow).__maturaGradingTaskId;
      if (!id) return;

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;

      const raw = anchor.getAttribute("href");
      if (!raw || raw.startsWith("#") || raw.startsWith("mailto:")) return;

      let nextUrl: URL;
      try {
        nextUrl = new URL(raw, window.location.origin);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) {
        return;
      }

      if (nextUrl.pathname === window.location.pathname) return;

      markExpectBackgroundGradeForTask(id);
    };

    document.addEventListener("pointerdown", onPointerDownCapture, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDownCapture, true);
  }, []);

  return null;
}
