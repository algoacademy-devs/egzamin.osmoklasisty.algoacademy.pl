"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ATTEMPTS_STORAGE_KEY,
  ATTEMPTS_UPDATED_EVENT,
  loadAttempts,
  type StoredAttempt,
} from "@/lib/attempts";
import { BG_GRADE_TOAST_ATTEMPT_ID_KEY } from "@/lib/grading-in-flight";
import { extractScore } from "@/lib/score";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";

/**
 * AttemptToast — cross-tab "Zapisano!" snackbar.
 *
 * Listens to `ATTEMPTS_UPDATED_EVENT` (same-tab) and `storage` (cross-tab)
 * and surfaces each **new** attempt the user has not "finished" seeing (dismiss
 * or auto-dismiss) — not only `attempts[0]`. A FIFO queue: if several grades
 * complete, toasts play one after another instead of the latest replacing
 * the rest. Auto-hides after 10s; user can close earlier.
 *
 * On mount, every attempt already in `localStorage` is marked "seen" (no
 * phantom toasts for history). Cross-tab saves still queue if this tab
 * has not yet shown a toast for that `attempt.id`.
 *
 * **Background grading:** if the user navigates while `/api/grade` is
 * still running, a late save can show a task-numbered snackbar with a
 * link to `/solve/[taskId]` (see `grading-in-flight.ts` + GradingNavCapture).
 *
 * Not rendered on the public landing (gated by the authed-only branch in
 * `layout.tsx`; anonymous visitors never mount this component).
 */

/** Visible for 10s unless the user dismisses first. */
const TOAST_TTL_MS = 10_000;

interface ToastState {
  key: number;
  attemptId: string;
  label: string;
  badge: string | null;
  /** Set when the user left the solve view during an in-flight AI grade. */
  resultHref?: string;
  ttlMs: number;
}

function formatLabel(attempt: StoredAttempt): {
  label: string;
  badge: string | null;
} {
  const score = extractScore(attempt);
  if (score === null) {
    // No numeric score (shouldn't happen post-grade but be defensive).
    return { label: "Zapisano próbę", badge: null };
  }
  if (score.max === 1 && score.awarded === 1) {
    return { label: "Zapisano · rozwiązane", badge: null };
  }
  if (score.max === 1 && score.awarded === 0) {
    return { label: "Zapisano próbę", badge: "0/1 pkt" };
  }
  return {
    label: "Zapisano próbę",
    badge: `${score.awarded}/${score.max} pkt`,
  };
}

function buildToastStateForAttempt(attempt: StoredAttempt): ToastState {
  const bgHint =
    typeof window !== "undefined"
      ? window.sessionStorage.getItem(BG_GRADE_TOAST_ATTEMPT_ID_KEY)
      : null;
  const isBackground =
    bgHint !== null &&
    bgHint === attempt.id &&
    typeof window !== "undefined";
  if (isBackground) {
    window.sessionStorage.removeItem(BG_GRADE_TOAST_ATTEMPT_ID_KEY);
    const { badge } = formatLabel(attempt);
    return {
      key: Date.now(),
      attemptId: attempt.id,
      label: `Ocena modelu gotowa — Zadanie ${attempt.taskNumber} · ${attempt.sourceYear} ${attempt.sourceLevel}`,
      badge,
      resultHref: `/solve/${attempt.taskId}`,
      ttlMs: TOAST_TTL_MS,
    };
  }
  const { label, badge } = formatLabel(attempt);
  return {
    key: Date.now(),
    attemptId: attempt.id,
    label,
    badge,
    ttlMs: TOAST_TTL_MS,
  };
}

export function AttemptToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const [drainTick, setDrainTick] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastRef = useRef<ToastState | null>(null);

  const fullyShownAttemptIdsRef = useRef<Set<string>>(new Set());
  const queueRef = useRef<string[]>([]);

  useLayoutEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  useEffect(() => {
    const initial = loadAttempts();
    for (const a of initial) {
      fullyShownAttemptIdsRef.current.add(a.id);
    }

    const handleUpdate = () => {
      const attempts = loadAttempts();
      const onScreenId = toastRef.current?.attemptId ?? null;
      const toEnqueue = attempts
        .filter(
          (a) =>
            !fullyShownAttemptIdsRef.current.has(a.id) &&
            !queueRef.current.includes(a.id) &&
            a.id !== onScreenId,
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      for (const a of toEnqueue) {
        queueRef.current.push(a.id);
      }
      if (toEnqueue.length > 0) {
        setDrainTick((d) => d + 1);
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ATTEMPTS_STORAGE_KEY) {
        handleUpdate();
      }
    };

    window.addEventListener(ATTEMPTS_UPDATED_EVENT, handleUpdate);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(ATTEMPTS_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Dequeue the next attempt whenever nothing is on screen and the queue
  // (or drain) says there is more work.
  useEffect(() => {
    if (toast !== null) {
      return;
    }
    while (queueRef.current.length > 0) {
      const id = queueRef.current.shift()!;
      const att = loadAttempts().find((a) => a.id === id);
      if (!att) {
        continue;
      }
      setToast(buildToastStateForAttempt(att));
      return;
    }
  }, [toast, drainTick]);

  const finishAndClear = (attemptId: string) => {
    fullyShownAttemptIdsRef.current.add(attemptId);
    setToast(null);
    setDrainTick((d) => d + 1);
  };

  // Auto-dismiss; then mark shown and show next from queue.
  useEffect(() => {
    if (!toast) {
      return;
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    const id = toast.attemptId;
    const key = toast.key;
    timerRef.current = setTimeout(() => {
      setToast((current) => {
        if (current?.key === key) {
          fullyShownAttemptIdsRef.current.add(id);
          return null;
        }
        return current;
      });
      setDrainTick((d) => d + 1);
    }, toast.ttlMs);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [toast]);

  if (!toast) {
    return null;
  }

  const bodyClassName =
    "pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-md bg-ink px-4 py-3 text-sm text-surface shadow-modal";

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(64px+env(safe-area-inset-bottom)+16px)] z-50 flex justify-center lg:inset-auto lg:bottom-4 lg:right-4 lg:justify-end"
    >
      {toast.resultHref ? (
        <div
          className={`${bodyClassName} gap-0 p-0`}
          style={{
            animation: "attempt-toast-in 200ms ease-out",
          }}
        >
          <Link
            href={toast.resultHref}
            onClick={() => finishAndClear(toast.attemptId)}
            aria-label={`Otwórz wynik: ${toast.label}`}
            className="flex min-w-0 flex-1 items-center gap-2.5 px-4 py-3"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ok text-white"
            >
              <CheckIcon width={12} height={12} />
            </span>
            <span className="min-w-0 flex-1 text-left font-medium text-surface">
              {toast.label}
            </span>
            {toast.badge ? (
              <span className="shrink-0 rounded-pill bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
                {toast.badge}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={() => finishAndClear(toast.attemptId)}
            aria-label="Zamknij powiadomienie"
            className="mr-3 inline-flex shrink-0 self-stretch items-center text-surface opacity-60 hover:opacity-100"
          >
            <CloseIcon width={14} height={14} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => finishAndClear(toast.attemptId)}
          aria-label="Zamknij powiadomienie"
          className={bodyClassName}
          style={{
            animation: "attempt-toast-in 200ms ease-out",
          }}
        >
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ok text-white"
          >
            <CheckIcon width={12} height={12} />
          </span>
          <span className="flex-1 text-left font-medium">{toast.label}</span>
          {toast.badge ? (
            <span className="shrink-0 rounded-pill bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums">
              {toast.badge}
            </span>
          ) : null}
          <CloseIcon
            width={14}
            height={14}
            aria-hidden="true"
            className="shrink-0 opacity-60"
          />
        </button>
      )}
      <style>{`
        @keyframes attempt-toast-in {
          from { opacity: 0; transform: translateY(8px) }
          to { opacity: 1; transform: translateY(0) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="attempt-toast-in"] { animation: none !important }
        }
      `}</style>
    </div>
  );
}
