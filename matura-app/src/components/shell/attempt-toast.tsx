"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
 * and pops a 2.5s toast whenever a new attempt lands. The delight:
 * if a student solves in tab B, tab A also surfaces the save — tiny signal
 * that "something happened elsewhere".
 *
 * Queue: FIFO with depth 1 — if a second save arrives while one is visible,
 * the new one replaces it (resetting the 2.5s timer). Tap the toast to
 * dismiss early.
 *
 * Lifecycle:
 * - Baseline attempt ID set on mount (so the current tab's existing data
 *   doesn't trigger a phantom toast on first render).
 * - Every update event reads the newest attempt; if its ID is new vs the
 *   last-seen ID, push a toast and advance the seen-ID cursor.
 *
 * **Background grading:** if the user navigates while `/api/grade` is
 * still running, a late save shows a longer, task-numbered snackbar with a
 * link to `/solve/[taskId]` (see `grading-in-flight.ts` + GradingNavCapture).
 *
 * Not rendered on the public landing (gated by the authed-only branch in
 * `layout.tsx`; anonymous visitors never mount this component).
 */

const TOAST_TTL_MS = 2500;
const BACKGROUND_TOAST_TTL_MS = 12_000;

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
  // max==1 + awarded==1 is the common instant-grade ABCD path — say
  // "rozwiązane" for a friendlier read; otherwise show points.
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

export function AttemptToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const lastSeenIdRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Baseline: don't fire on whatever attempts already existed when the
    // app loaded. Only *new* writes should surface a toast.
    const initial = loadAttempts();
    lastSeenIdRef.current = initial[0]?.id ?? null;

    const handleUpdate = () => {
      const attempts = loadAttempts();
      const newest = attempts[0];
      if (!newest) return;
      if (newest.id === lastSeenIdRef.current) return;
      lastSeenIdRef.current = newest.id;

      const bgHint =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem(BG_GRADE_TOAST_ATTEMPT_ID_KEY)
          : null;
      const isBackground =
        bgHint !== null && bgHint === newest.id && typeof window !== "undefined";
      if (isBackground) {
        window.sessionStorage.removeItem(BG_GRADE_TOAST_ATTEMPT_ID_KEY);
        const { badge } = formatLabel(newest);
        setToast({
          key: Date.now(),
          attemptId: newest.id,
          label: `Ocena modelu gotowa — Zadanie ${newest.taskNumber} · ${newest.sourceYear} ${newest.sourceLevel}`,
          badge,
          resultHref: `/solve/${newest.taskId}`,
          ttlMs: BACKGROUND_TOAST_TTL_MS,
        });
        return;
      }

      const { label, badge } = formatLabel(newest);
      setToast({
        key: Date.now(),
        attemptId: newest.id,
        label,
        badge,
        ttlMs: TOAST_TTL_MS,
      });
    };

    const handleStorage = (event: StorageEvent) => {
      // `attempts.ts` owns the key; any change there should refresh the cache
      // and evaluate. null key = storage.clear() (also trigger re-read).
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

  // Auto-dismiss. Reset the timer whenever a newer toast replaces the current.
  useEffect(() => {
    if (!toast) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToast((current) => (current?.key === toast.key ? null : current));
    }, toast.ttlMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [toast]);

  if (!toast) return null;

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
            onClick={() => setToast(null)}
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
            onClick={() => setToast(null)}
            aria-label="Zamknij powiadomienie"
            className="mr-3 inline-flex shrink-0 self-stretch items-center text-surface opacity-60 hover:opacity-100"
          >
            <CloseIcon width={14} height={14} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setToast(null)}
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
