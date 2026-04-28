import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";

const HISTORY_KEY = "matura:feed:history:v1";
const SKIP_KEY = "matura:feed:skip:v1";
const SAVED_KEY = "matura:feed:saved:v1";
const ONBOARDING_KEY = "matura:feed:onboarding-seen:v1";
const RESULTS_KEY = "matura:feed:results:v1";
const SESSION_FLAG_KEY = "matura:feed:session-active:v1";
const BG_SEEN_KEY = "matura:feed:bg-seen:v1";

export const FEED_HISTORY_LIMIT = 10;

export type FeedResultSource = "instant" | "self-grade" | "ai-photo";

export interface FeedResultRecord {
  taskId: string;
  result: NormalizedGradeResult;
  source: FeedResultSource;
  savedAt: number;
}

interface ResultsMap {
  [taskId: string]: FeedResultRecord;
}

export const SKIP_FIRST_DELAY = 5;
export const SKIP_SECOND_DELAY = 20;
export const SKIP_HIDE_THRESHOLD = 3;

export interface SkipEntry {
  taskId: string;
  count: number;
  unblockAt: number;
}

interface SkipMap {
  [taskId: string]: SkipEntry;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  return safeParse(window.localStorage.getItem(key), fallback);
}

function writeLocal(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota / private mode — ignore. Feed degrades gracefully (no skip memory).
  }
}

export function loadHistory(): string[] {
  return readLocal<string[]>(HISTORY_KEY, []);
}

export function pushHistory(taskId: string): string[] {
  const current = loadHistory();
  const next = [taskId, ...current.filter((id) => id !== taskId)].slice(
    0,
    FEED_HISTORY_LIMIT,
  );
  writeLocal(HISTORY_KEY, next);
  return next;
}

export function popHistoryAfter(taskId: string): string | null {
  const current = loadHistory();
  const idx = current.indexOf(taskId);
  if (idx < 0) return current[0] ?? null;
  return current[idx + 1] ?? null;
}

export function loadSkipMap(): SkipMap {
  return readLocal<SkipMap>(SKIP_KEY, {});
}

export function recordSkip(taskId: string, advanceCount: number): SkipEntry {
  const map = loadSkipMap();
  const prior = map[taskId];
  const count = (prior?.count ?? 0) + 1;
  const delay =
    count === 1
      ? SKIP_FIRST_DELAY
      : count === 2
        ? SKIP_SECOND_DELAY
        : Number.POSITIVE_INFINITY;
  const entry: SkipEntry = {
    taskId,
    count,
    unblockAt: advanceCount + delay,
  };
  map[taskId] = entry;
  writeLocal(SKIP_KEY, map);
  return entry;
}

export function getBlockedSkipIds(advanceCount: number): Set<string> {
  const map = loadSkipMap();
  const blocked = new Set<string>();
  for (const id in map) {
    const entry = map[id];
    if (!entry) continue;
    if (entry.count >= SKIP_HIDE_THRESHOLD) {
      blocked.add(id);
      continue;
    }
    if (entry.unblockAt > advanceCount) {
      blocked.add(id);
    }
  }
  return blocked;
}

export function loadSaved(): string[] {
  return readLocal<string[]>(SAVED_KEY, []);
}

export function toggleSaved(taskId: string): string[] {
  const current = loadSaved();
  const exists = current.includes(taskId);
  const next = exists
    ? current.filter((id) => id !== taskId)
    : [taskId, ...current];
  writeLocal(SAVED_KEY, next);
  return next;
}

export function isOnboardingSeen(): boolean {
  return readLocal<boolean>(ONBOARDING_KEY, false);
}

export function markOnboardingSeen(): void {
  writeLocal(ONBOARDING_KEY, true);
}

function loadResults(): ResultsMap {
  return readLocal<ResultsMap>(RESULTS_KEY, {});
}

export function getResult(taskId: string): FeedResultRecord | null {
  if (typeof window === "undefined") return null;
  return loadResults()[taskId] ?? null;
}

export function saveResult(record: FeedResultRecord): void {
  const map = loadResults();
  map[record.taskId] = record;
  writeLocal(RESULTS_KEY, map);
}

// Fresh-entry semantics: sessionStorage flag survives reload but dies on tab
// close. No flag = new tab session = wipe history + results so the feed starts
// from a clean swipe-up surface. Per [HUMAN] 2026-04-28: history can disappear
// between sessions, "nie jest aż tak turbo wazne wsm".
export function clearHistoryIfFreshEntry(): boolean {
  if (typeof window === "undefined") return false;
  let alreadyActive = false;
  try {
    alreadyActive = window.sessionStorage.getItem(SESSION_FLAG_KEY) === "1";
  } catch {
    return false;
  }
  if (alreadyActive) return false;
  try {
    window.localStorage.removeItem(HISTORY_KEY);
    window.localStorage.removeItem(RESULTS_KEY);
    window.localStorage.removeItem(BG_SEEN_KEY);
    window.sessionStorage.setItem(SESSION_FLAG_KEY, "1");
  } catch {
    // Quota / private mode — ignore. History will simply persist.
  }
  return true;
}

// Background-grading "seen" set. When an off-screen task finishes AI
// grading, we want a subtle dot on the bottom indicator until the user
// swipes back to that card and views the result. Cleared on fresh entry.
function loadBgSeen(): Record<string, true> {
  return readLocal<Record<string, true>>(BG_SEEN_KEY, {});
}

export function markBgSeen(taskId: string): void {
  const map = loadBgSeen();
  if (map[taskId]) return;
  map[taskId] = true;
  writeLocal(BG_SEEN_KEY, map);
}

export function isBgSeen(taskId: string): boolean {
  return Boolean(loadBgSeen()[taskId]);
}
