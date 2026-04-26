import { ATTEMPTS_STORAGE_KEY } from "@/lib/attempts";

/**
 * Tracks which graded attempts the user has opened in /solve (result view),
 * for UI like "Sprawdź ocenę" on /progress ?view=ostatnie.
 *
 * One-time: when the migration flag is first missing, we mark all attempt
 * ids already in localStorage as "seen" so only **new** grades get the badge.
 */

const SEEN_KEY = "matura:grade-result-seen-ids:v1";
const MIGRATION_KEY = "matura:grade-seen-baseline-migrated:v1";
export const GRADE_SEEN_UPDATED = "matura:grade-seen-updated";

let _version = 0;
let _cache: Set<string> | null = null;

function bump(): void {
  if (typeof window === "undefined") {
    return;
  }
  _version += 1;
  window.dispatchEvent(new Event(GRADE_SEEN_UPDATED));
}

function parseSeenFromKey(): Set<string> {
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    if (!raw) {
      return new Set();
    }
    const arr = JSON.parse(raw) as unknown;
    return new Set(
      Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [],
    );
  } catch {
    return new Set();
  }
}

function allAttemptIdsInStorage(): string[] {
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const list = JSON.parse(raw) as Array<{ id?: string }>;
    if (!Array.isArray(list)) {
      return [];
    }
    return list
      .map((row) => (row && typeof row.id === "string" ? row.id : null))
      .filter((x): x is string => x !== null);
  } catch {
    return [];
  }
}

/**
 * On first use: seed "seen" with every attempt id already stored (no mass badges).
 * After that, only markAttemptGradeResultSeen adds new ids.
 */
function ensureBaselineMigrated(): void {
  if (typeof window === "undefined") {
    return;
  }
  if (window.localStorage.getItem(MIGRATION_KEY) === "1") {
    if (_cache === null) {
      _cache = parseSeenFromKey();
    }
    return;
  }
  const seen = new Set(allAttemptIdsInStorage());
  _cache = seen;
  window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  window.localStorage.setItem(MIGRATION_KEY, "1");
  bump();
}

function getSeenSet(): Set<string> {
  if (typeof window === "undefined") {
    return new Set();
  }
  ensureBaselineMigrated();
  if (_cache) {
    return _cache;
  }
  _cache = parseSeenFromKey();
  return _cache;
}

function persistSeen(seen: Set<string>): void {
  if (typeof window === "undefined") {
    return;
  }
  _cache = seen;
  window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  bump();
}

export function isAttemptGradeResultUnseen(attemptId: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return !getSeenSet().has(attemptId);
}

export function markAttemptGradeResultSeen(attemptId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const seen = getSeenSet();
  if (seen.has(attemptId)) {
    return;
  }
  seen.add(attemptId);
  persistSeen(seen);
}

/** When the attempts LS owner changes (other user) — from hydrateAttemptsFromDb. */
export function clearGradeSeenForUserSwitch(): void {
  if (typeof window === "undefined") {
    return;
  }
  _cache = null;
  window.localStorage.removeItem(SEEN_KEY);
  window.localStorage.removeItem(MIGRATION_KEY);
  bump();
}

export function getGradeSeenVersion(): number {
  if (typeof window === "undefined") {
    return 0;
  }
  ensureBaselineMigrated();
  return _version;
}

export function getGradeSeenServerSnapshot(): number {
  return 0;
}

export function subscribeAttemptGradeSeen(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handle = () => {
    _cache = null;
    onStoreChange();
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SEEN_KEY) {
      handle();
    }
  };

  window.addEventListener(GRADE_SEEN_UPDATED, handle);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(GRADE_SEEN_UPDATED, handle);
    window.removeEventListener("storage", handleStorage);
  };
}
