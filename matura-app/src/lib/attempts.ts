import type { Level } from "./types";

export const ATTEMPTS_STORAGE_KEY = "matura:grading-attempts:v1";
export const ATTEMPTS_UPDATED_EVENT = "matura:grading-attempts-updated";

const EMPTY_ATTEMPTS: StoredAttempt[] = [];

export interface StoredAttempt {
  id: string;
  taskId: string;
  taskNumber: string;
  taskTitle: string;
  sourceYear: number;
  sourceLevel: Level;
  fileName: string;
  fileSize: number;
  createdAt: string;
  result: unknown;
}

let _cache: StoredAttempt[] | null = null;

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
    _cache = Array.isArray(parsed) ? (parsed as StoredAttempt[]) : EMPTY_ATTEMPTS;
    return _cache;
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

export function saveAttempt(attempt: StoredAttempt): StoredAttempt[] {
  const attempts = readRawAttempts();
  const nextAttempts = [attempt, ...attempts.filter((item) => item.id !== attempt.id)];
  writeRawAttempts(nextAttempts);
  return nextAttempts;
}
