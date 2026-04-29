"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { getBreadcrumb } from "@/lib/feedback/breadcrumb";
import { readStoredEmail, writeStoredEmail } from "@/lib/feedback/identity";
import { getPassiveContext } from "@/lib/feedback/session-context";
import { getOrCreateSessionId } from "@/lib/feedback/session-id";
import { useSession } from "@/lib/auth/session-context";

/**
 * FeedbackWidget — persistent bottom-right trigger + popover.
 *
 * UX:
 * - Trigger is an info-blue pill labeled "Daj znać" — unambiguous, hard to
 *   miss. Sits above the mobile BottomTabBar (safe-area-inset aware) and
 *   at bottom-4 on desktop.
 * - Popover opens above the button. Single-type feedback: textarea + char
 *   counter, optional email (auto-attached from the SSO session when the
 *   user is logged in — input is hidden in that case; otherwise persisted
 *   in localStorage so returning anon users don't retype), submit. No
 *   category selector, no nickname, no visible disclosure line —
 *   CEO 2026-04-24, keep the UI to what the user types.
 * - Friendly handle ("🦊 a4f2") is still computed server-side for the
 *   Discord embed so ops can group by session — we just don't surface it
 *   in the popover anymore.
 *
 * The popover form is extracted into `FeedbackPopover` so it can be
 * reused by other entry points (e.g. the right-rail "Daj znać" button on
 * `/cwicz/feed`) — the chat-bubble button there opens the same controlled
 * popover instance, no logic duplication. See `feed-shell.tsx`.
 *
 * On `/cwicz/feed` itself, this global widget hides — the rail button
 * owns the entry point there to avoid two trigger pills competing for
 * the same fixed bottom-right slot.
 *
 * Payload to POST /api/feedback always sends category: "other" to keep the
 * backend contract stable; API-side emoji/color for "other" is the one we
 * want for all feedback now.
 */

const MIN_LEN = 3;
const MAX_LEN = 2000;
const TOAST_TTL_MS = 3000;
const PLACEHOLDER =
  "Coś nie działa, jest nieintuicyjne, albo czegoś brakuje? Daj nam znać, postaramy się naprawić tak szybko, jak tylko jest to możliwe! :)";

const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;
const SCREENSHOT_MIME_ALLOWLIST = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;
const SCREENSHOT_ACCEPT = SCREENSHOT_MIME_ALLOWLIST.join(",");

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FeedbackWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Feed-overlay routes (`/cwicz/feed*`, `/trening`, `/trening/<id>`,
  // `/zadania/<id>`) all render the in-rail "Daj znać" chat-bubble that
  // opens the same FeedbackPopover. Showing the global pill there too
  // would put two triggers in the bottom-right corner — confusing and
  // visually noisy on a card-style overlay.
  const isFeedOverlay =
    pathname?.startsWith("/cwicz/feed") ||
    pathname === "/trening" ||
    pathname?.startsWith("/trening/") ||
    Boolean(pathname && /^\/zadania\/[^/]+/.test(pathname));
  if (isFeedOverlay) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={open ? "Zamknij" : "Co możemy poprawić?"}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 inline-flex items-center gap-2 rounded-pill bg-info px-4 py-2.5 text-xs font-semibold text-surface shadow-modal transition-transform hover:scale-[1.04] active:scale-95 lg:bottom-4"
      >
        <ChatBubbleIcon />
        <span>Co możemy poprawić?</span>
      </button>

      <FeedbackPopover
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
      />
    </>
  );
}

export interface FeedbackPopoverProps {
  open: boolean;
  onClose: () => void;
  /**
   * Optional ref of the trigger element. If provided, clicks on it are
   * excluded from the click-outside handler so the trigger's own toggle
   * logic isn't fought by an immediate close. Pass when the trigger
   * lives outside this component.
   */
  triggerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * FeedbackPopover — controlled popover form. Backdrop + dialog + success
 * toast. Owns its own form state (message, email, loading, error, toast)
 * but defers open/close to the parent so the trigger can live anywhere.
 */
export function FeedbackPopover({
  open,
  onClose,
  triggerRef,
}: FeedbackPopoverProps) {
  const sessionUser = useSession();
  const sessionEmail = sessionUser?.email?.trim() ?? "";
  const isAuthed = sessionEmail.length > 0;

  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(null);

  const popoverRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSubmit = message.trim().length >= MIN_LEN && !loading;

  // Preview URL is created via URL.createObjectURL — must be revoked when
  // file changes / unmounts to avoid leaking blob handles.
  useEffect(() => {
    if (!screenshot) {
      setScreenshotPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(screenshot);
    setScreenshotPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  function pickScreenshot(file: File | null) {
    setError(null);
    if (!file) {
      setScreenshot(null);
      return;
    }
    if (!SCREENSHOT_MIME_ALLOWLIST.includes(file.type as (typeof SCREENSHOT_MIME_ALLOWLIST)[number])) {
      setError("Obsługujemy tylko PNG, JPEG, WebP albo GIF.");
      return;
    }
    if (file.size > SCREENSHOT_MAX_BYTES) {
      setError(`Plik jest za duży (max ${formatBytes(SCREENSHOT_MAX_BYTES)}).`);
      return;
    }
    setScreenshot(file);
  }

  function clearScreenshot() {
    setScreenshot(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // Authed → use the SSO email directly, no input shown and no LS round-trip.
  // Anon → fall back to the localStorage-persisted address from previous
  // submissions so returning visitors don't retype.
  useEffect(() => {
    if (isAuthed) {
      setEmail(sessionEmail);
      return;
    }
    setEmail(readStoredEmail());
  }, [isAuthed, sessionEmail]);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const handleClick = (event: MouseEvent) => {
      const popover = popoverRef.current;
      const trigger = triggerRef?.current ?? null;
      const target = event.target as Node | null;
      if (popover?.contains(target ?? null)) return;
      if (trigger?.contains(target ?? null)) return;
      onClose();
    };
    window.addEventListener("keydown", handleKey);
    const timeoutId = window.setTimeout(() => {
      document.addEventListener("mousedown", handleClick);
    }, 0);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClick);
    };
  }, [open, onClose, triggerRef]);

  useEffect(() => {
    if (!toast) return;
    const timeoutId = window.setTimeout(() => setToast(false), TOAST_TTL_MS);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    setLoading(true);
    setError(null);

    const passive = getPassiveContext();
    const sessionId = getOrCreateSessionId();
    const submittedEmail = isAuthed ? sessionEmail : email.trim();

    const payload = {
      message: message.trim(),
      category: "other" as const,
      email: submittedEmail || undefined,
      pathname: window.location.pathname,
      breadcrumb: getBreadcrumb(),
      viewport: { w: window.innerWidth, h: window.innerHeight },
      userAgent: navigator.userAgent,
      sessionId,
      timestamp: new Date().toISOString(),
      passive,
    };

    try {
      // When a screenshot is attached we send multipart/form-data so the
      // server can stream the file straight to Discord as a real
      // attachment. Without one we keep the existing JSON contract — no
      // wire-format change for the common path.
      let requestInit: RequestInit;
      if (screenshot) {
        const form = new FormData();
        form.append("payload", JSON.stringify(payload));
        form.append("screenshot", screenshot);
        requestInit = { method: "POST", body: form };
      } else {
        requestInit = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        };
      }

      const response = await fetch("/api/feedback", requestInit);

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(
          data?.error?.message ?? "Coś nie zadziałało — spróbuj jeszcze raz.",
        );
        return;
      }

      // Only persist the locally-typed value for anon users — authed users
      // get their email from the session every time, so the LS slot stays
      // untouched (and their address never leaks into a shared-machine LS).
      if (!isAuthed) writeStoredEmail(email);

      setMessage("");
      clearScreenshot();
      onClose();
      setToast(true);
    } catch {
      setError("Coś nie zadziałało — spróbuj jeszcze raz.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {open && (
        <>
          <div
            aria-hidden="true"
            onMouseDown={() => onClose()}
            className="fixed inset-0 z-60 bg-ink/40 backdrop-blur-[2px] motion-safe:animate-[fadeIn_120ms_ease-out]"
          />
          <div
            ref={popoverRef}
            role="dialog"
            aria-modal="true"
            aria-label="Co możemy poprawić?"
            className="fixed right-4 left-4 z-61 rounded-md border-2 border-border-strong bg-surface shadow-2xl ring-1 ring-ink/5 motion-safe:animate-[fadeIn_140ms_ease-out] sm:left-auto sm:w-[380px]"
            style={{
              bottom: "calc(4.5rem + env(safe-area-inset-bottom) + 52px + 8px)",
            }}
          >
            <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base text-ink">
                  Co możemy poprawić?
                </h3>
                <button
                  type="button"
                  aria-label="Zamknij"
                  onClick={() => onClose()}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-pill text-ink-muted hover:bg-chip hover:text-ink"
                >
                  <CloseSmIcon />
                </button>
              </div>

              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={message}
                  onChange={(event) =>
                    setMessage(event.target.value.slice(0, MAX_LEN))
                  }
                  placeholder={PLACEHOLDER}
                  rows={4}
                  maxLength={MAX_LEN}
                  className="w-full resize-none rounded-sm border border-border bg-surface p-2.5 pr-14 text-base text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none sm:text-sm"
                />
                <span
                  className="pointer-events-none absolute right-2 bottom-2 text-[11px] tabular-nums text-ink-subtle"
                  aria-hidden="true"
                >
                  {message.length}/{MAX_LEN}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={SCREENSHOT_ACCEPT}
                  onChange={(event) =>
                    pickScreenshot(event.target.files?.[0] ?? null)
                  }
                  className="sr-only"
                  id="feedback-screenshot-input"
                />
                {screenshot && screenshotPreviewUrl ? (
                  <div className="flex items-start gap-2 rounded-sm border border-border bg-chip/50 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={screenshotPreviewUrl}
                      alt=""
                      className="h-14 w-14 flex-none rounded-sm object-cover"
                    />
                    <div className="min-w-0 flex-1 text-xs text-ink-muted">
                      <div className="truncate text-ink">{screenshot.name}</div>
                      <div className="tabular-nums">
                        {formatBytes(screenshot.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearScreenshot}
                      aria-label="Usuń zdjęcie"
                      className="inline-flex h-6 w-6 flex-none items-center justify-center rounded-pill text-ink-muted hover:bg-chip hover:text-ink"
                    >
                      <CloseSmIcon />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="feedback-screenshot-input"
                    className="inline-flex cursor-pointer items-center gap-2 self-start rounded-pill border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-border-strong hover:text-ink"
                  >
                    <PaperclipIcon />
                    <span>Dodaj zdjęcie</span>
                  </label>
                )}
              </div>

              {isAuthed ? null : (
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email (opcjonalnie, żebyśmy mogli odpisać)"
                  autoComplete="email"
                  className="w-full rounded-sm border border-border bg-surface px-2.5 py-1.5 text-base text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none sm:text-sm"
                />
              )}

              {error ? (
                <p role="alert" className="text-xs text-bad">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center justify-center rounded-pill bg-accent px-3 py-2 text-sm font-semibold text-accent-ink-on-solid shadow-btn transition-transform active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Wysyłanie…" : "Wyślij"}
              </button>
            </form>
          </div>
        </>
      )}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          data-toast="feedback"
          className="pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom)+64px)] z-62 flex justify-center lg:inset-auto lg:right-4 lg:bottom-20 lg:justify-end"
        >
          <div className="rounded-md bg-ink px-4 py-3 text-sm text-surface shadow-modal">
            Dzięki, przeczytamy. 💚
          </div>
        </div>
      ) : null}
    </>
  );
}

function ChatBubbleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

function CloseSmIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

function PaperclipIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 6.5 7.5 13a2.5 2.5 0 0 0 3.5 3.5l7-7a4 4 0 0 0-5.7-5.7L4.8 11.3a5.5 5.5 0 0 0 7.8 7.8L18 13.6" />
    </svg>
  );
}
