/**
 * Tracks whether the visitor has finished the 4-step onboarding overlay.
 * Stored in localStorage; purely client-side. Server components cannot read
 * it — pages that care must mount a client wrapper that calls
 * `loadOnboardingState`.
 */

const ONBOARDED_KEY = "matura:onboarded";
const ONBOARDED_VALUE = "1";

export function loadOnboarded(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ONBOARDED_KEY) === ONBOARDED_VALUE;
}

export function markOnboarded(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ONBOARDED_KEY, ONBOARDED_VALUE);
}

export function clearOnboarded(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ONBOARDED_KEY);
}
