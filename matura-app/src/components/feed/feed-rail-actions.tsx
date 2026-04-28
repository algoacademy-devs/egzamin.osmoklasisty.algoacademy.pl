"use client";

import { useEffect, useState } from "react";
import { loadSaved, toggleSaved } from "@/lib/feed/feed-storage";

interface IconButtonProps {
  label: string;
  /** Short visible text caption under the icon — keeps it obvious on mobile
   *  what the button does ([HUMAN] 2026-04-29: "na mobile to jest wgl nie
   *  czytelne do czego tamte przyciski sluza"). */
  caption: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function IconButton({
  label,
  caption,
  active,
  disabled,
  onClick,
  children,
}: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex flex-col items-center gap-1 disabled:opacity-40"
    >
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-pill border bg-surface transition-colors ${
          active
            ? "border-accent-dark bg-accent-soft text-accent-ink"
            : "border-border text-ink-muted"
        }`}
      >
        {children}
      </span>
      <span className="text-[11px] leading-none text-ink-subtle">
        {caption}
      </span>
    </button>
  );
}

export interface FeedRailActionsProps {
  taskId: string;
  showAfterSubmit: boolean;
  canSkip: boolean;
  onSkip: () => void;
  onShare: () => void;
}

export function FeedRailActions({
  taskId,
  showAfterSubmit,
  canSkip,
  onSkip,
  onShare,
}: FeedRailActionsProps) {
  const [savedSet, setSavedSet] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    // localStorage hydration on task change — needs setState after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSavedSet(new Set(loadSaved()));
  }, [taskId]);

  const isSaved = savedSet.has(taskId);

  const handleSave = () => {
    const next = toggleSaved(taskId);
    setSavedSet(new Set(next));
  };

  // Order top → bottom mirrors TikTok's right rail: secondary/contextual
  // affordance up top (avatar slot ↔ Szczegóły, only after submit), then
  // intentional actions, with the most-frequent positive engagement
  // (Save) closest to the thumb, and Share at the very bottom — the
  // canonical TikTok last-button slot. Putting Szczegóły at the top
  // (instead of appending it after Share) keeps the bottom three buttons
  // pinned in stable positions when transitioning intro → result, so
  // muscle memory holds.
  //
  // The whole stack sits inside a translucent cream `rounded-pill` tray
  // — that backdrop gives the icons enough contrast to sit on top of
  // chip rows / CTAs / image content without needing the chip rows to
  // reserve right padding. Same radius family (`rounded-pill`) as the
  // inner icon circles so the brand "max 2 radii" rule still holds.
  return (
    <div className="pointer-events-auto absolute right-3 bottom-16 z-10 flex flex-col gap-4 rounded-pill border border-border bg-ground/85 px-2 py-3 backdrop-blur-sm sm:bottom-20">
      {showAfterSubmit && (
        <a
          href={`/task/${taskId}`}
          aria-label="Szczegóły zadania"
          className="flex flex-col items-center gap-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface text-ink-muted">
            <TagIcon />
          </span>
          <span className="text-[11px] leading-none text-ink-subtle">
            Szczegóły
          </span>
        </a>
      )}

      <IconButton
        label={canSkip ? "Pomiń zadanie" : "Pomiń zadanie (zaczekaj)"}
        caption="Pomiń"
        disabled={!canSkip}
        onClick={onSkip}
      >
        <SkipIcon />
      </IconButton>

      <IconButton
        label={isSaved ? "Usuń z zapisanych" : "Zapisz na potem"}
        caption="Zapisz"
        active={isSaved}
        onClick={handleSave}
      >
        <BookmarkIcon filled={isSaved} />
      </IconButton>

      <IconButton label="Udostępnij" caption="Udostępnij" onClick={onShare}>
        <ShareIcon />
      </IconButton>
    </div>
  );
}

function BookmarkIcon({ filled }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d="M3.5 2h9a.5.5 0 0 1 .5.5v11.293a.5.5 0 0 1-.823.384L8 10.5l-4.177 3.677A.5.5 0 0 1 3 13.793V2.5A.5.5 0 0 1 3.5 2Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SkipIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d="M3 3.5v9l6-4.5-6-4.5Zm9 0v9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d="M8 1.5v8M8 1.5 5 4.5M8 1.5l3 3M3 8.5v5h10v-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d="M2.5 2.5h6L13.5 7.5 8 13l-5.5-5.5v-5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="5.25" cy="5.25" r="0.85" fill="currentColor" />
    </svg>
  );
}

export default FeedRailActions;
