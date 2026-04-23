// Anonymous session ID used to correlate multiple feedbacks from the same
// browser without auth. Persisted in localStorage (cross-tab, cross-session)
// with an in-memory fallback for private-mode browsers where localStorage
// throws on write.

const STORAGE_KEY = "matura:feedback-session-id:v1";

let memoryFallback: string | null = null;

function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `fb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") {
    return "ssr";
  }

  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && existing.length > 0) return existing;
    const next = randomId();
    window.localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    // localStorage blocked (Safari private mode, disabled storage, quota etc.)
    if (!memoryFallback) memoryFallback = randomId();
    return memoryFallback;
  }
}
