"use client";

import { forwardRef } from "react";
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

const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    { label, caption, active, disabled, onClick, children },
    ref,
  ) {
    return (
      <button
        ref={ref}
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
  },
);

export interface FeedRailActionsProps {
  taskId: string;
  showAfterSubmit: boolean;
  /**
   * Ref forwarded onto the "Daj znać" chat-bubble trigger so the
   * FeedbackPopover's click-outside handler can exclude it (otherwise
   * tapping the trigger while the popover is open would race the
   * toggle and snap-close the popover).
   */
  feedbackTriggerRef?: React.RefObject<HTMLButtonElement | null>;
  onOpenFeedback: () => void;
  onShare: () => void;
}

export function FeedRailActions({
  taskId,
  showAfterSubmit,
  feedbackTriggerRef,
  onOpenFeedback,
  onShare,
}: FeedRailActionsProps) {
  // Order top → bottom: Szczegóły (only after submit, sits at the top
  // because it's contextual), then Postępy (link to /progress), then the
  // "Daj znać" chat-bubble button (replaces the old Powiadomienia bell —
  // [HUMAN] 2026-04-28 wanted feedback collection on the feed itself, the
  // notifications entry point lives elsewhere on the app), with Udostępnij
  // at the very bottom — the canonical TikTok last-button slot.
  //
  // The whole stack sits inside a translucent cream `rounded-pill` tray
  // — that backdrop gives the icons enough contrast to sit on top of
  // chip rows / CTAs / image content without needing the chip rows to
  // reserve right padding. Same radius family (`rounded-pill`) as the
  // inner icon circles so the brand "max 2 radii" rule still holds.
  return (
    <div className="pointer-events-auto absolute right-3 bottom-[214px] z-10 flex flex-col gap-4 sm:bottom-[230px]">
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
        ref={feedbackTriggerRef}
        label="Daj znać co myślisz"
        caption="Daj opinię"
        onClick={onOpenFeedback}
      >
        <ChatBubbleIcon />
      </IconButton>

      <IconButton label="Udostępnij" caption="Udostępnij" onClick={onShare}>
        <ShareIcon />
      </IconButton>
    </div>
  );
}

function ChatBubbleIcon() {
  // Stroke-based speech bubble, matches the line-art style of the other
  // inline icons in this file (ShareIcon / TagIcon) and the icon library
  // in `components/ui/icons.tsx`. Same shape as the global FeedbackWidget
  // pill icon — visual consistency between the two entry points.
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <path
        d="M4 4h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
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
