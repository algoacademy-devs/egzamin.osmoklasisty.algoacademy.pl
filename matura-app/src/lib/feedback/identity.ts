// Friendly-handle generator + local persistence for nickname/email.
//
// Problem: Discord embeds show a raw session UUID like `7f3a4d21-...` which
// is unreadable — you can't tell at a glance whether two feedbacks came from
// the same browser. Fix: deterministically map the sessionId to an emoji
// animal + 4-hex tag ("🦊 a4f2"). Same sessionId → same handle every time,
// different sessionId → statistically different handle. Zero PII, 100%
// groupability when scanning the feedback channel.
//
// 16 emoji × 65536 hex tags = ~1M combinations. Plenty for our user volume
// and easy to eyeball for "hey, 🦊 a4f2 sent 3 feedbacks today".

const ANIMAL_EMOJI = [
  "🦊", "🐺", "🦉", "🦝", "🐿️", "🦔", "🦌", "🐻",
  "🦁", "🐼", "🐢", "🐸", "🐯", "🦄", "🐨", "🦦",
];

const NICKNAME_STORAGE_KEY = "matura:feedback-nickname:v1";
const EMAIL_STORAGE_KEY = "matura:feedback-email:v1";

function hashSessionId(sessionId: string): number {
  // Classic djb2-ish — cheap, deterministic, distributes short strings
  // (UUIDs) well enough for our 16-bucket emoji slot.
  let h = 5381;
  for (let i = 0; i < sessionId.length; i++) {
    h = ((h << 5) + h + sessionId.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getFriendlyHandle(sessionId: string): string {
  if (!sessionId) return "🐢 0000";
  const h = hashSessionId(sessionId);
  const emoji = ANIMAL_EMOJI[h % ANIMAL_EMOJI.length] ?? "🐢";
  const tag = ((h >>> 8) & 0xffff).toString(16).padStart(4, "0");
  return `${emoji} ${tag}`;
}

// --- localStorage helpers for nickname + email ------------------------------
// Both are best-effort — if storage is blocked (Safari private mode), the
// feature degrades gracefully: user retypes on each feedback submission.

export function readStoredNickname(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeStoredNickname(value: string): void {
  if (typeof window === "undefined") return;
  const trimmed = value.trim();
  try {
    if (trimmed.length > 0) window.localStorage.setItem(NICKNAME_STORAGE_KEY, trimmed);
    else window.localStorage.removeItem(NICKNAME_STORAGE_KEY);
  } catch {
    // silent — storage blocked
  }
}

export function readStoredEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(EMAIL_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeStoredEmail(value: string): void {
  if (typeof window === "undefined") return;
  const trimmed = value.trim();
  try {
    if (trimmed.length > 0) window.localStorage.setItem(EMAIL_STORAGE_KEY, trimmed);
    else window.localStorage.removeItem(EMAIL_STORAGE_KEY);
  } catch {
    // silent — storage blocked
  }
}
