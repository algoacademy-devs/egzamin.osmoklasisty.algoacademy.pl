/**
 * Persisted study-mode setting for the trening surface. Stored in localStorage;
 * surfaces subscribe via `useSyncExternalStore` and react to synthetic StorageEvents
 * dispatched by `writeStudyMode`. Topic/year secondary filters are stored separately
 * and read on mount (no cross-tab reactivity needed).
 */

export type StudyMode = "adaptive" | "by_topic" | "by_year";

const STUDY_MODE_KEY = "matura:study-mode";
const TOPIC_FILTER_KEY = "matura:study-topic";
const YEAR_FILTER_KEY = "matura:study-year";

export function loadStudyMode(): StudyMode {
  if (typeof window === "undefined") return "adaptive";
  const stored = window.localStorage.getItem(STUDY_MODE_KEY);
  if (stored === "adaptive" || stored === "by_topic" || stored === "by_year")
    return stored;
  return "adaptive";
}

export function getServerStudyMode(): StudyMode {
  return "adaptive";
}

export function writeStudyMode(next: StudyMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STUDY_MODE_KEY, next);
  window.dispatchEvent(new StorageEvent("storage", { key: STUDY_MODE_KEY }));
}

export function loadTopicFilter(): string {
  if (typeof window === "undefined") return "all";
  return window.localStorage.getItem(TOPIC_FILTER_KEY) ?? "all";
}

export function writeTopicFilter(next: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOPIC_FILTER_KEY, next);
}

export function loadYearFilter(): string {
  if (typeof window === "undefined") return "all";
  return window.localStorage.getItem(YEAR_FILTER_KEY) ?? "all";
}

export function writeYearFilter(next: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(YEAR_FILTER_KEY, next);
}
