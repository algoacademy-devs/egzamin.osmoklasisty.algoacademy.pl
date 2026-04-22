"use client";

import { useState, type FormEvent } from "react";

/**
 * Desktop top bar (≥1024px).
 *
 * Sticky 56px header rendered in the right column of the shell grid (to the
 * right of the sidebar, above the main content area). Hidden below lg.
 *
 * Layout:
 *   [ brand / context label ]  [ search input + ⌘K hint ]  [ quick actions ]
 *
 * Search input is visually present but NOT wired to real search in this
 * chunk — the handoff deferred real search wiring to Phase 4b. The `onSearch`
 * prop is stubbed: callers can pass a handler; default does nothing. This
 * keeps the affordance visible (design parity with Matura Desktop.html) and
 * the Cmd-K hint discoverable, without promising functionality we haven't
 * shipped yet. TODO(Phase 4b): wire to /zadania?q= or a Cmd-K modal.
 */

export interface DesktopTopBarProps {
  onSearch?: (q: string) => void;
}

export function DesktopTopBar({ onSearch }: DesktopTopBarProps) {
  const [query, setQuery] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (onSearch) {
      onSearch(query.trim());
    }
    // No-op by default — real search wiring is Phase 4b.
  }

  return (
    <header className="sticky top-0 z-30 hidden h-14 items-center gap-4 border-b border-border bg-ground px-6 lg:flex">
      {/* Left: minimal brand / context label */}
      <div className="flex items-center gap-2 text-ink-muted">
        <span className="font-serif text-[13px] leading-none tracking-tight">
          matura.ai
        </span>
      </div>

      {/* Center: search */}
      <form
        onSubmit={handleSubmit}
        className="relative mx-auto flex w-full max-w-xl items-center"
        role="search"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-3 h-4 w-4 text-ink-subtle"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Szukaj zadania po numerze, temacie, roku…"
          aria-label="Szukaj zadań"
          className="h-9 w-full rounded-sm border border-border bg-surface pl-9 pr-16 text-sm text-ink placeholder:text-ink-subtle focus:border-border-strong focus:outline-none focus:ring-0"
        />
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-2 hidden h-6 items-center gap-0.5 rounded-sm border border-border bg-chip px-1.5 font-mono text-[11px] text-ink-subtle lg:inline-flex"
        >
          <span>⌘</span>
          <span>K</span>
        </kbd>
      </form>

      {/* Right: quick actions (stubbed — variant switcher / notification slot) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Powiadomienia"
          className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-ink-muted transition hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>
      </div>
    </header>
  );
}
