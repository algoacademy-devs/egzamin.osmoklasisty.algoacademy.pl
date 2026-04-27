/**
 * Persisted matura-level filter for recommendation surfaces. PP = podstawa,
 * PR = rozszerzenie, "all" = no filter. Stored in localStorage; surfaces
 * subscribe via `useSyncExternalStore` and react to a synthetic
 * StorageEvent dispatched by `writeTargetLevel`.
 *
 * Extracted from `recommended-task-card.tsx` so trening + browser surfaces
 * can share state without duplicating the helpers.
 */

export type TargetLevel = "PP" | "PR" | "all";

const TARGET_LEVEL_KEY = "matura:target-level";

export function loadTargetLevel(): TargetLevel {
  if (typeof window === "undefined") return "all";
  const stored = window.localStorage.getItem(TARGET_LEVEL_KEY);
  if (stored === "PP" || stored === "PR") return stored;
  return "all";
}

export function getServerTargetLevel(): TargetLevel {
  return "all";
}

export function writeTargetLevel(next: TargetLevel): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TARGET_LEVEL_KEY, next);
  // localStorage's native "storage" event only fires in OTHER tabs — synthesise
  // one here so same-tab subscribers re-read.
  window.dispatchEvent(new StorageEvent("storage", { key: TARGET_LEVEL_KEY }));
}
