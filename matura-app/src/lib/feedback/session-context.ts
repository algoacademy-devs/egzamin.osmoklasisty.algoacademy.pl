// Passive session context — everything we can cheaply read without user
// input, so the Discord embed carries enough signal to debug "slow"/"nie
// działa" reports without back-and-forth.
//
// Zero PII by design: no IP, no geolocation, no fingerprinting. Only browser-
// exposed environment: locale, timezone, connection type, screen geometry,
// referrer, how long the user has been in this tab, how many graded attempts
// they have locally, and the last 5 uncaught JS errors.

const SESSION_START_KEY = "matura:feedback-session-start:v1";
const ERRORS_KEY = "matura:feedback-errors:v1";
const ATTEMPTS_KEY = "matura:grading-attempts:v1";

const MAX_ERRORS = 5;

export interface PassiveContext {
  locale: string;
  timezone: string;
  referrer: string;
  docTitle: string;
  sessionDurationSec: number;
  connection?: { effectiveType: string; downlinkMbps?: number; saveData?: boolean };
  screen?: { w: number; h: number; dpr: number };
  attemptCount: number;
  recentErrors: string[];
}

function getSessionStartMs(): number {
  if (typeof window === "undefined") return Date.now();
  try {
    const raw = window.sessionStorage.getItem(SESSION_START_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    const now = Date.now();
    window.sessionStorage.setItem(SESSION_START_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

function getAttemptCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function getRecentErrors(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(ERRORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(-MAX_ERRORS)
      : [];
  } catch {
    return [];
  }
}

// Browser `NetworkInformation` type isn't in the default lib.dom typings.
// We narrow carefully through `unknown` so TS stays happy while we
// opportunistically read the fields we care about.
interface NetworkInformationLike {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
}

function getConnection(): PassiveContext["connection"] {
  if (typeof navigator === "undefined") return undefined;
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const c = nav.connection;
  if (!c || typeof c !== "object") return undefined;
  const effectiveType = typeof c.effectiveType === "string" ? c.effectiveType : "unknown";
  return {
    effectiveType,
    downlinkMbps: typeof c.downlink === "number" ? c.downlink : undefined,
    saveData: typeof c.saveData === "boolean" ? c.saveData : undefined,
  };
}

export function getPassiveContext(): PassiveContext {
  const nowMs = Date.now();
  const startMs = getSessionStartMs();
  const sessionDurationSec = Math.max(0, Math.round((nowMs - startMs) / 1000));

  const locale =
    typeof navigator !== "undefined" && typeof navigator.language === "string"
      ? navigator.language
      : "unknown";

  let timezone = "unknown";
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "unknown";
  } catch {
    // Intl unavailable — very old browsers
  }

  const referrer = typeof document !== "undefined" ? (document.referrer ?? "") : "";
  const docTitle = typeof document !== "undefined" ? (document.title ?? "") : "";

  const screen =
    typeof window !== "undefined" && typeof window.screen !== "undefined"
      ? {
          w: window.screen.width,
          h: window.screen.height,
          dpr: window.devicePixelRatio ?? 1,
        }
      : undefined;

  return {
    locale,
    timezone,
    referrer,
    docTitle,
    sessionDurationSec,
    connection: getConnection(),
    screen,
    attemptCount: getAttemptCount(),
    recentErrors: getRecentErrors(),
  };
}

// --- Error capture -----------------------------------------------------------
// Subscribed once (top-level in ErrorCapture component). Stores last N errors
// in sessionStorage so the widget can include them with any feedback submit.
// Truncates hard: 200 chars max per error, 5 entries max — we want a hint,
// not a full stack dump bloating Discord embeds.

function pushError(rawMessage: string): void {
  if (typeof window === "undefined") return;
  const message = rawMessage.trim().slice(0, 200);
  if (!message) return;
  try {
    const existing = getRecentErrors();
    const next = [...existing, message].slice(-MAX_ERRORS);
    window.sessionStorage.setItem(ERRORS_KEY, JSON.stringify(next));
  } catch {
    // storage blocked — best-effort
  }
}

export function installErrorCapture(): () => void {
  if (typeof window === "undefined") return () => {};

  const handleError = (event: ErrorEvent) => {
    const where = event.filename ? ` @ ${event.filename}:${event.lineno ?? "?"}` : "";
    pushError(`${event.message ?? "Error"}${where}`);
  };
  const handleRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const message =
      reason instanceof Error
        ? reason.message
        : typeof reason === "string"
          ? reason
          : (() => {
              try {
                return JSON.stringify(reason);
              } catch {
                return String(reason);
              }
            })();
    pushError(`Unhandled rejection: ${message}`);
  };

  window.addEventListener("error", handleError);
  window.addEventListener("unhandledrejection", handleRejection);

  return () => {
    window.removeEventListener("error", handleError);
    window.removeEventListener("unhandledrejection", handleRejection);
  };
}
