/**
 * Grading feedback — localStorage persistence for thumbs-up/thumbs-down
 * signals on graded attempts.
 *
 * Pre-launch we capture student agreement / disagreement with the AI
 * grade. Data stays in localStorage until auth + Postgres land (Phase 2+
 * in the deployment roadmap). At that point a small sync job will
 * uploads accumulated feedback so the team can audit prompt quality +
 * detect anomalies.
 *
 * Design motivation: detailed spec in
 * `matura-app/docs/prs/pr-i-feedback-loop.md`.
 *
 * Storage key: `matura.grading-feedback.v1` — versioned so a future schema
 * change can migrate without collisions. Feedback is scoped per
 * `attempt_id` so a retry of the same task produces a new feedback slot.
 *
 * ⚠️ STRICT TODO IMPORTANT — DO NOT SHIP TO SCALED LAUNCH WITHOUT:
 *   1. Diagnostic pipeline: feedback here is WRITE-ONLY to localStorage;
 *      the team cannot see signals. Minimum viable: a `syncPendingFeedback()`
 *      helper + `/api/feedback/sync` POST + Postgres `grading_feedback`
 *      table (needs auth + DB migration first). Interim: add an
 *      `exportAllFeedback()` JSON dump for manual email-export while
 *      auth is pending.
 *   2. Model fallback on thumbs-down: when user submits 👎 with
 *      structured reason, offer a "Poproś o ponowną ocenę" CTA that
 *      re-runs `/api/grade` with a stronger model. See
 *      `src/lib/grading.ts` for the fallback hook and
 *      `docs/product-backlog.md` → "STRICT TODO IMPORTANT — AI grading
 *      thumbs-down" for full spec.
 *   Without (1) every 👎 is silent churn data we can't learn from.
 *   Without (2) every 👎 is a dead-end for the student.
 *   Ship B (pipeline) first, A (fallback) second — without B we don't
 *   know where to aim A.
 */

import { useSyncExternalStore } from "react";

export type FeedbackRating = "up" | "down";

/** Structured reasons for a thumbs-down. `other` is paired with free text. */
export type FeedbackReason =
  | "score_too_low"
  | "score_too_high"
  | "bad_transcription"
  | "rubric_error"
  | "other";

export interface GradingFeedback {
  /** Ties the feedback to a specific attempt (see attempts.ts schema). */
  attemptId: string;
  /** Denormalized for simpler analytics later — which task was graded. */
  taskId: string;
  rating: FeedbackRating;
  /** Only set when rating === "down". */
  reason?: FeedbackReason;
  /** Free text; only set when reason === "other". Capped 200 chars. */
  reasonText?: string;
  /** ISO-8601 UTC. */
  submittedAt: string;
}

const STORAGE_KEY = "matura.grading-feedback.v1";
const MAX_ENTRIES = 500;
const REASON_TEXT_MAX = 200;
const FEEDBACK_EVENT = "matura-grading-feedback-submitted";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function readRaw(): GradingFeedback[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidFeedback);
  } catch {
    return [];
  }
}

function writeRaw(entries: GradingFeedback[]): void {
  if (!isBrowser()) return;
  try {
    // Rotation policy: keep the most recent MAX_ENTRIES.
    const trimmed =
      entries.length > MAX_ENTRIES
        ? entries.slice(entries.length - MAX_ENTRIES)
        : entries;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    // Synthetic StorageEvent so same-tab subscribers re-read (native
    // `storage` event only fires in *other* tabs). Matches the pattern
    // used by attempts.ts.
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
  } catch {
    // Swallow quota / serialization errors silently — feedback is
    // best-effort and should never break grading display.
  }
}

function isValidFeedback(value: unknown): value is GradingFeedback {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.attemptId === "string" &&
    typeof v.taskId === "string" &&
    (v.rating === "up" || v.rating === "down") &&
    typeof v.submittedAt === "string"
  );
}

/**
 * Persist a feedback signal. Overwrites any prior feedback for the same
 * `attemptId` (one signal per attempt — user can change their mind by
 * re-voting before we lock the UI; after locking, a retry is required).
 */
export function saveFeedback(feedback: GradingFeedback): void {
  const sanitized: GradingFeedback = {
    ...feedback,
    reasonText:
      feedback.reasonText !== undefined
        ? feedback.reasonText.slice(0, REASON_TEXT_MAX)
        : undefined,
  };
  const entries = readRaw();
  const next = entries.filter((e) => e.attemptId !== sanitized.attemptId);
  next.push(sanitized);
  writeRaw(next);

  if (isBrowser()) {
    window.dispatchEvent(
      new CustomEvent(FEEDBACK_EVENT, { detail: sanitized }),
    );
  }
}

export function getFeedback(attemptId: string): GradingFeedback | null {
  const entries = readRaw();
  return entries.find((e) => e.attemptId === attemptId) ?? null;
}

export function getAllFeedback(): GradingFeedback[] {
  return readRaw();
}

// ---------------------------------------------------------------------------
// React integration — `useSyncExternalStore` hook for reactive reads. Mirrors
// the pattern used by `src/lib/attempts.ts` so cross-tab updates land in the
// UI without polling.
//
// IMPORTANT: `getSnapshot` must return a STABLE reference when the underlying
// storage hasn't changed. React uses Object.is to detect change; returning a
// freshly-parsed array every call yields "always-different" → infinite loop
// ("The result of getSnapshot should be cached to avoid an infinite loop").
// We cache the raw-JSON string and the parsed result, only re-parsing when
// the raw changes.
// ---------------------------------------------------------------------------

let cachedRawJson: string | null = null;
let cachedSnapshot: GradingFeedback[] = [];
const EMPTY_SNAPSHOT: GradingFeedback[] = [];

function subscribe(listener: () => void): () => void {
  if (!isBrowser()) return () => undefined;
  const handler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

function getSnapshot(): GradingFeedback[] {
  if (!isBrowser()) return EMPTY_SNAPSHOT;
  const raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
  if (raw === cachedRawJson) return cachedSnapshot;
  cachedRawJson = raw;
  if (!raw) {
    cachedSnapshot = EMPTY_SNAPSHOT;
    return cachedSnapshot;
  }
  try {
    const parsed = JSON.parse(raw);
    cachedSnapshot = Array.isArray(parsed)
      ? parsed.filter(isValidFeedback)
      : EMPTY_SNAPSHOT;
  } catch {
    cachedSnapshot = EMPTY_SNAPSHOT;
  }
  return cachedSnapshot;
}

function getServerSnapshot(): GradingFeedback[] {
  return EMPTY_SNAPSHOT;
}

/** Hook: reactive access to the feedback for a specific attempt. */
export function useFeedbackForAttempt(
  attemptId: string | null | undefined,
): GradingFeedback | null {
  const all = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (!attemptId) return null;
  return all.find((e) => e.attemptId === attemptId) ?? null;
}
