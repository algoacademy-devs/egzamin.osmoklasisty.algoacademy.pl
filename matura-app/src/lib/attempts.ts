import type { Level } from "./types";
import { clearGradeSeenForUserSwitch } from "./attempt-grade-seen";

export const ATTEMPTS_STORAGE_KEY = "matura:grading-attempts:v1";
export const ATTEMPTS_UPDATED_EVENT = "matura:grading-attempts-updated";
// Tracks whose attempts are in LS. If it changes (user A → user B on same
// device), we wipe LS before hydrating to prevent cross-user data leaks.
const ATTEMPTS_OWNER_KEY = "matura:grading-attempts-owner:v1";

const EMPTY_ATTEMPTS: StoredAttempt[] = [];

export type AttemptSource = "ai" | "self" | "instant";

export interface SelfGradeResult {
  points_awarded: number; // user-input, [0..max_points]
  max_points: number;
  note: string; // ≤2000 chars (optional, may be empty per founder 2026-04-26)
  rubric_tier_index?: number | null; // null when parser failed / user picked freely
  graded_at: string; // ISO timestamp
}

export interface StoredAttempt {
  id: string;
  taskId: string;
  taskNumber: string;
  taskTitle: string;
  sourceYear: number;
  sourceLevel: Level;
  fileName: string;
  fileSize: number;
  userAnswer?: string;
  createdAt: string;
  source: AttemptSource;
  result: unknown;
}

let _cache: StoredAttempt[] | null = null;

// Infers AttemptSource for legacy attempts that lack a `source` field.
// Backfill rule (spec § 4.2):
//   - fileName === "" && fileSize === 0 → "instant" (local ABCD grade)
//   - otherwise → "ai" (photo submitted to API)
// Returns a NEW array (no mutation), or the original if nothing changed.
export function backfillSource(
  attempts: (StoredAttempt | (Omit<StoredAttempt, "source"> & { source?: AttemptSource }))[],
): StoredAttempt[] {
  let changed = false;
  const result = attempts.map((attempt) => {
    if (attempt.source !== undefined) {
      return attempt as StoredAttempt;
    }
    changed = true;
    const inferred: AttemptSource =
      attempt.fileName === "" && attempt.fileSize === 0 ? "instant" : "ai";
    return { ...attempt, source: inferred } as StoredAttempt;
  });
  return changed ? result : (attempts as StoredAttempt[]);
}

function readRawAttempts(): StoredAttempt[] {
  if (_cache !== null) return _cache;

  if (typeof window === "undefined") {
    return EMPTY_ATTEMPTS;
  }

  try {
    const raw = window.localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) {
      _cache = EMPTY_ATTEMPTS;
      return _cache;
    }

    const parsed = JSON.parse(raw) as unknown;
    const rawAttempts = Array.isArray(parsed)
      ? (parsed as (Omit<StoredAttempt, "source"> & { source?: AttemptSource })[])
      : null;

    if (!rawAttempts) {
      _cache = EMPTY_ATTEMPTS;
      return _cache;
    }

    const backfilled = backfillSource(rawAttempts);

    // If backfill changed anything, persist the migrated array so future
    // reads skip the migration. The cache is set inside writeRawAttempts.
    if (backfilled !== (rawAttempts as unknown as StoredAttempt[])) {
      writeRawAttempts(backfilled);
    } else {
      _cache = backfilled;
    }

    return _cache!;
  } catch {
    _cache = EMPTY_ATTEMPTS;
    return _cache;
  }
}

function invalidateCache(): void {
  _cache = null;
}

function writeRawAttempts(attempts: StoredAttempt[]): void {
  if (typeof window === "undefined") {
    return;
  }

  _cache = attempts;
  window.localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(attempts));
  window.dispatchEvent(new Event(ATTEMPTS_UPDATED_EVENT));
}

export function loadAttempts(): StoredAttempt[] {
  return readRawAttempts();
}

export function getServerSnapshot(): StoredAttempt[] {
  return EMPTY_ATTEMPTS;
}

export function subscribeToAttempts(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ATTEMPTS_STORAGE_KEY) {
      invalidateCache();
      onStoreChange();
    }
  };

  const handleCustomEvent = () => {
    onStoreChange();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(ATTEMPTS_UPDATED_EVENT, handleCustomEvent);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(ATTEMPTS_UPDATED_EVENT, handleCustomEvent);
  };
}

export function loadAttemptsForTask(taskId: string): StoredAttempt[] {
  return readRawAttempts()
    .filter((attempt) => attempt.taskId === taskId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

/**
 * True when the attempt was produced by the AI grader (photo path), not
 * instant/local (ABCD, TF, digits, self-grade). Used for "Sprawdź ocenę" and
 * dispute affordances that only apply to model-graded work.
 *
 * AI responses include `provider` on the raw API payload (nested under
 * `result.raw` in NormalizedGradeResult). Instant paths omit it.
 */
export function isAiModelGradedAttempt(attempt: StoredAttempt): boolean {
  if (typeof attempt.result !== "object" || attempt.result === null) {
    return false;
  }
  const top = attempt.result as Record<string, unknown>;
  if (top.provider === "self") {
    return false;
  }
  if (typeof top.provider === "string" && top.provider.length > 0) {
    return true;
  }
  const raw = top.raw;
  if (typeof raw === "object" && raw !== null) {
    const r = raw as Record<string, unknown>;
    if (r.provider === "self") {
      return false;
    }
    if (typeof r.provider === "string" && r.provider.length > 0) {
      return true;
    }
  }
  return false;
}

export function saveAttempt(attempt: StoredAttempt): StoredAttempt[] {
  const attempts = readRawAttempts();
  const nextAttempts = [
    attempt,
    ...attempts.filter((item) => item.id !== attempt.id),
  ];
  writeRawAttempts(nextAttempts);

  // Fire-and-forget: if the user is logged in, mirror the attempt to DB.
  // Idempotent on id — safe even if /api/grade already inserted the same row.
  // Anonymous users (no session) get 401 and we silently drop — LS stays
  // the only source of truth for them.
  if (typeof window !== "undefined") {
    void fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(attempt),
    }).catch(() => {
      // Network hiccup / server 5xx — LS has the data, hydrate() on next
      // mount will detect the DB gap and re-push.
    });
  }

  return nextAttempts;
}

// Merges DB attempts into LS for a logged-in user. Anon users: no-op.
// Strategy:
//   - On user transition (different id than last_owner or no owner): wipe LS
//     attempts before hydrating so we don't push User A's data to User B's DB.
//   - DB is source of truth for attempts the user made while logged in.
//   - LS-only attempts (from the SAME user, e.g. fresh grade before hydrate)
//     get pushed to DB via POST /api/attempts.
//   - Final LS state = merged(DB, same-user LS-only), sorted newest-first by
//     createdAt so downstream components see a consistent ordering.
// Safe to call multiple times; last-writer-wins.
export async function hydrateAttemptsFromDb(userId: string): Promise<void> {
  if (typeof window === "undefined") return;

  // Cross-user defense: if the previous LS owner was a different logged-in
  // user, wipe the attempts before we start — otherwise we'd mis-push them.
  const previousOwner = window.localStorage.getItem(ATTEMPTS_OWNER_KEY);
  const ownerChanged = previousOwner !== null && previousOwner !== userId;
  if (ownerChanged) {
    clearGradeSeenForUserSwitch();
    writeRawAttempts([]);
    window.localStorage.setItem(ATTEMPTS_OWNER_KEY, userId);
  }

  let dbAttempts: StoredAttempt[];
  try {
    const res = await fetch("/api/attempts", { cache: "no-store" });
    if (!res.ok) return; // 401 = anon or expired session, skip hydration.
    dbAttempts = (await res.json()) as StoredAttempt[];
  } catch {
    return;
  }

  const localAttempts = readRawAttempts();
  const dbIds = new Set(dbAttempts.map((a) => a.id));

  // LS-only attempts from THIS user → push to DB so they survive device switches.
  // (We just wiped if ownerChanged, so any LS-only now came from this session.)
  const pendingPush = localAttempts.filter((a) => !dbIds.has(a.id));
  for (const attempt of pendingPush) {
    void fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(attempt),
    }).catch(() => {});
  }

  // Chronological merge — DB and LS-only unioned then sorted newest-first.
  const merged = [...dbAttempts, ...pendingPush].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  writeRawAttempts(merged);
}
