"use client";

/**
 * FilterSheet — mobile bottom-sheet drawer for the task browser filter panel.
 *
 * Design decisions:
 * - Custom div-based sheet (not native `<dialog>`), because we need to animate
 *   `translate-y` and render a backdrop with blur consistently across browsers.
 *   Native `<dialog>` in all-modal mode doesn't compose well with a tap-outside
 *   backdrop and slide-in animation.
 * - Apply-as-you-change: filter changes write URL params immediately. The
 *   footer "Zastosuj" button is really a "close with live count" — it shows the
 *   filtered task count so the student can see the impact before dismissing.
 * - Body scroll is locked while the sheet is open (overflow: hidden on <html>).
 * - Escape + backdrop click close the sheet. Focus returns to the trigger
 *   button (handled by the parent — we expose `onClose`).
 */

import { useEffect, useId, useRef, type ReactNode } from "react";
import { CloseIcon } from "@/components/ui/icons";
import Button from "@/components/ui/button";

export interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  onClearAll: () => void;
  /** Live count of filtered tasks (updates as user changes filters). */
  filteredCount: number;
  children: ReactNode;
}

export function FilterSheet({
  open,
  onClose,
  onClearAll,
  filteredCount,
  children,
}: FilterSheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement | null>(null);

  // Body scroll lock + Escape key.
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKey);

    // Focus first focusable element inside the sheet for keyboard users.
    const timer = window.setTimeout(() => {
      const node = sheetRef.current;
      if (!node) return;
      const firstFocusable = node.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    }, 50);

    return () => {
      document.documentElement.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-200 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-xl border-t border-border bg-surface shadow-[0_-8px_32px_rgba(0,0,0,0.12)] transition-transform duration-200 ease-out ${
          open ? "translate-y-0" : "translate-y-full"
        }`}
      >
        {/* Grip bar */}
        <div className="flex shrink-0 items-center justify-center pt-3 pb-1">
          <span
            aria-hidden="true"
            className="block h-1 w-10 rounded-full bg-border-strong"
          />
        </div>

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 px-5 pb-3 pt-1">
          <h2 id={titleId} className="font-serif text-[18px] leading-none text-ink">
            Filtry
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij filtry"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-ink-muted transition hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>

        {/* Footer — always visible, sticky */}
        <div className="flex shrink-0 items-center gap-2 border-t border-border bg-surface px-5 py-3">
          <Button
            variant="ghost"
            size="md"
            onClick={onClearAll}
            className="flex-1"
          >
            Wyczyść
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={onClose}
            className="flex-[2]"
          >
            Zastosuj · {filteredCount}{" "}
            {filteredCount === 1
              ? "zadanie"
              : filteredCount % 10 >= 2 &&
                  filteredCount % 10 <= 4 &&
                  (filteredCount % 100 < 10 || filteredCount % 100 >= 20)
                ? "zadania"
                : "zadań"}
          </Button>
        </div>
      </div>
    </div>
  );
}
