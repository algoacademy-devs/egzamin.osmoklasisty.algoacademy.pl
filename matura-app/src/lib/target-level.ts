/**
 * Persisted matura-level filter for recommendation surfaces. PP = podstawa,
 * PR = rozszerzenie, "all" = no filter. Stored in localStorage; surfaces
 * subscribe via `useSyncExternalStore` and react to a synthetic
 * StorageEvent dispatched by `writeTargetLevel`.
 *
 * **Default: "PR"** — [HUMAN] 2026-04-28. New users (no saved choice) see
 * matura-rozszerzona content by default; "all" remains a valid value users
 * can explicitly select via toggle UI.
 *
 * Extracted from `recommended-task-card.tsx` so trening + browser surfaces
 * can share state without duplicating the helpers.
 */

export type TargetLevel = "PP" | "PR" | "all";

const TARGET_LEVEL_KEY = "matura:target-level";
export const DEFAULT_TARGET_LEVEL: TargetLevel = "PR";

export function loadTargetLevel(): TargetLevel {
  if (typeof window === "undefined") return DEFAULT_TARGET_LEVEL;
  const stored = window.localStorage.getItem(TARGET_LEVEL_KEY);
  if (stored === "PP" || stored === "PR" || stored === "all") return stored;
  return DEFAULT_TARGET_LEVEL;
}

export function getServerTargetLevel(): TargetLevel {
  return DEFAULT_TARGET_LEVEL;
}

export function writeTargetLevel(next: TargetLevel): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TARGET_LEVEL_KEY, next);
  // localStorage's native "storage" event only fires in OTHER tabs — synthesise
  // one here so same-tab subscribers re-read.
  window.dispatchEvent(new StorageEvent("storage", { key: TARGET_LEVEL_KEY }));
}
