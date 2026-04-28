"use client";

import { ProgressIcon } from "@/components/ui/icons";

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
  /**
   * Number of AI-graded attempts the user has not yet opened in /solve
   * (result view). Drives the bell's accent dot — > 0 = colored marker,
   * 0 = nothing. Source-of-truth lives in `lib/attempt-grade-seen` +
   * `lib/attempts` (same pair powers the "Sprawdź ocenę" badge on
   * /rozwiazania), so the dot clears live as soon as the user opens any
   * outstanding result.
   */
  unseenGradeCount: number;
  onOpenNotifications: () => void;
  onShare: () => void;
}

export function FeedRailActions({
  taskId,
  showAfterSubmit,
  unseenGradeCount,
  onOpenNotifications,
  onShare,
}: FeedRailActionsProps) {
  const hasUnseen = unseenGradeCount > 0;

  // Order top → bottom: Szczegóły (only after submit, sits at the top
  // because it's contextual), then Postępy (link to /progress), then the
  // Powiadomienia bell, with Udostępnij at the very bottom — the canonical
  // TikTok last-button slot. Powiadomienia sits second-from-bottom (the
  // old Zapisz slot) so muscle memory for Share holds when transitioning
  // intro → result.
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

      <a
        href="/progress"
        aria-label="Twoje postępy"
        className="flex flex-col items-center gap-1"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface text-ink-muted">
          <ProgressIcon width={18} height={18} />
        </span>
        <span className="text-[11px] leading-none text-ink-subtle">
          Postępy
        </span>
      </a>

      <IconButton
        label={
          hasUnseen
            ? `Powiadomienia (${unseenGradeCount} nowych ocen)`
            : "Powiadomienia"
        }
        caption="Powiadomienia"
        active={hasUnseen}
        onClick={onOpenNotifications}
      >
        <span className="relative flex items-center justify-center">
          <BellIcon />
          {hasUnseen && (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-accent"
            />
          )}
        </span>
      </IconButton>

      <IconButton label="Udostępnij" caption="Udostępnij" onClick={onShare}>
        <ShareIcon />
      </IconButton>
    </div>
  );
}

function BellIcon() {
  // Stroke-based bell, matches the line-art style of the other inline
  // icons in this file (ShareIcon / TagIcon) and the icon library in
  // `components/ui/icons.tsx`.
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path
        d="M4 11V7.5a4 4 0 1 1 8 0V11l1 1.5H3L4 11Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 13a1.5 1.5 0 0 0 3 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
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
