"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getBreadcrumb } from "@/lib/feedback/breadcrumb";
import {
  getFriendlyHandle,
  readStoredEmail,
  readStoredNickname,
  writeStoredEmail,
  writeStoredNickname,
} from "@/lib/feedback/identity";
import { getPassiveContext } from "@/lib/feedback/session-context";
import { getOrCreateSessionId } from "@/lib/feedback/session-id";

/**
 * FeedbackWidget — persistent bottom-right trigger + popover.
 *
 * UX:
 * - Trigger is an info-blue pill labeled "Daj znać" — unambiguous, hard to
 *   miss. Sits above the mobile BottomTabBar (safe-area-inset aware) and
 *   at bottom-4 on desktop.
 * - Popover opens above the button (360px on sm+, full-width minus margin
 *   on mobile). Contains: 3 category chips, textarea + char counter,
 *   nickname + email inputs (both optional, both persisted in localStorage
 *   so returning users don't retype), GDPR note, submit.
 * - Nickname + email persist across sessions. Message + category reset on
 *   successful submit.
 * - Friendly handle ("🦊 a4f2") shown in popover footer so user sees the
 *   identity we'll carry to Discord without us exposing any PII.
 *
 * Payload to POST /api/feedback includes: message, category, nickname,
 * email, pathname, breadcrumb, viewport, userAgent, sessionId, timestamp,
 * plus the full passive context (locale, timezone, connection, screen/DPR,
 * referrer, docTitle, sessionDurationSec, attemptCount, recentErrors).
 */

type Category = "bug" | "idea" | "other";

interface CategoryOption {
  id: Category;
  label: string;
  placeholder: string;
}

const CATEGORIES: CategoryOption[] = [
  { id: "bug", label: "🐛 Bug", placeholder: "Co zrobiłeś, co się stało, co oczekiwałeś?" },
  { id: "idea", label: "💡 Pomysł", placeholder: "Opisz co by się przydało" },
  { id: "other", label: "💬 Inne", placeholder: "Pisz co chcesz" },
];

const MIN_LEN = 3;
const MAX_LEN = 2000;
const TOAST_TTL_MS = 3000;

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("bug");
  const [message, setMessage] = useState("");
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  const [handle, setHandle] = useState("");

  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeCategory = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0]!;
  const canSubmit = message.trim().length >= MIN_LEN && !loading;

  // Hydrate persisted fields on mount.
  useEffect(() => {
    setNickname(readStoredNickname());
    setEmail(readStoredEmail());
    setHandle(getFriendlyHandle(getOrCreateSessionId()));
  }, []);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const handleClick = (event: MouseEvent) => {
      const popover = popoverRef.current;
      const trigger = triggerRef.current;
      const target = event.target as Node | null;
      if (popover?.contains(target ?? null)) return;
      if (trigger?.contains(target ?? null)) return;
      setOpen(false);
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
  }, [open]);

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

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: message.trim(),
          category,
          nickname: nickname.trim() || undefined,
          email: email.trim() || undefined,
          pathname: window.location.pathname,
          breadcrumb: getBreadcrumb(),
          viewport: { w: window.innerWidth, h: window.innerHeight },
          userAgent: navigator.userAgent,
          sessionId,
          timestamp: new Date().toISOString(),
          passive,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(
          data?.error?.message ?? "Coś nie zadziałało — spróbuj jeszcze raz.",
        );
        return;
      }

      // Persist nickname + email so the user doesn't retype.
      writeStoredNickname(nickname);
      writeStoredEmail(email);

      // Reset only the ephemeral fields.
      setMessage("");
      setCategory("bug");
      setOpen(false);
      setToast(true);
    } catch {
      setError("Coś nie zadziałało — spróbuj jeszcze raz.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Trigger — info-blue pill with icon + "Daj znać" label. Above the
          mobile BottomTabBar (safe-area aware). */}
      <button
        ref={triggerRef}
        type="button"
        aria-label={open ? "Zamknij feedback" : "Feedback"}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 inline-flex items-center gap-2 rounded-pill bg-info px-4 py-2.5 text-sm font-semibold text-surface shadow-modal transition-transform hover:scale-[1.04] active:scale-95 lg:bottom-4"
      >
        <ChatBubbleIcon />
        <span>Feedback</span>
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="true"
          aria-label="Feedback"
          className="fixed right-4 left-4 z-50 rounded-md border border-border bg-surface shadow-modal sm:left-auto sm:w-[380px]"
          style={{
            bottom: "calc(4.5rem + env(safe-area-inset-bottom) + 52px + 8px)",
          }}
        >
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base text-ink">
                Powiedz nam co myślisz
              </h3>
              <button
                type="button"
                aria-label="Zamknij"
                onClick={() => setOpen(false)}
                className="inline-flex h-6 w-6 items-center justify-center rounded-pill text-ink-muted hover:bg-chip hover:text-ink"
              >
                <CloseSmIcon />
              </button>
            </div>

            <div className="flex gap-1.5" role="radiogroup" aria-label="Kategoria">
              {CATEGORIES.map((option) => {
                const isActive = option.id === category;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => setCategory(option.id)}
                    className={
                      isActive
                        ? "flex-1 rounded-sm bg-ink px-2.5 py-1.5 text-xs font-semibold text-surface"
                        : "flex-1 rounded-sm border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-border-strong hover:bg-chip hover:text-ink"
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <textarea
                ref={textareaRef}
                value={message}
                onChange={(event) => setMessage(event.target.value.slice(0, MAX_LEN))}
                placeholder={activeCategory.placeholder}
                rows={4}
                maxLength={MAX_LEN}
                className="w-full resize-none rounded-sm border border-border bg-surface p-2.5 pr-14 text-sm text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none"
              />
              <span
                className="pointer-events-none absolute right-2 bottom-2 text-[11px] tabular-nums text-ink-subtle"
                aria-hidden="true"
              >
                {message.length}/{MAX_LEN}
              </span>
            </div>

            <input
              type="text"
              value={nickname}
              onChange={(event) => setNickname(event.target.value.slice(0, 40))}
              placeholder="Imię / nick (opcjonalnie — zapiszemy do następnego razu)"
              autoComplete="nickname"
              maxLength={40}
              className="w-full rounded-sm border border-border bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none"
            />

            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email (opcjonalnie, żebyśmy mogli odpisać)"
              autoComplete="email"
              className="w-full rounded-sm border border-border bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none"
            />

            <p className="text-[11px] leading-snug text-ink-muted">
              Wysyłamy też: aktualną stronę, urządzenie, ostatnie odwiedzone
              strony, strefę i szybkość łącza. Bez danych osobowych.
              {handle ? (
                <>
                  {" "}Wysyłasz jako <span className="font-semibold tabular-nums">{handle}</span>.
                </>
              ) : null}
            </p>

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
      )}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom)+64px)] z-50 flex justify-center lg:inset-auto lg:right-4 lg:bottom-20 lg:justify-end"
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
