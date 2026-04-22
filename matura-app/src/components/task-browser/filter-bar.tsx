"use client";

/**
 * FilterBar — compact top row of the task browser:
 *   [ search ] [ Poziom segmented ] [ Filtry · N button ]
 *
 * At <lg the "Filtry" button calls `onOpenSheet` (parent renders the bottom
 * sheet). At ≥lg the button toggles a `<details>`-style popover anchored to
 * the button, rendered inline so it doesn't need portalling. Click-outside
 * and Escape close it.
 *
 * The segmented "Poziom" control (PP/PR/Wszystkie) stays visible on all
 * breakpoints because it's the primary filter axis and students need to
 * switch between PP and PR constantly without opening a sheet.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SearchIcon, FilterIcon, CloseIcon } from "@/components/ui/icons";

type LevelFilter = "all" | "PP" | "PR";

export interface FilterBarProps {
  query: string;
  level: LevelFilter;
  activeFilterCount: number;
  onQueryChange: (value: string) => void;
  onLevelChange: (level: LevelFilter) => void;
  /** Called on mobile (<lg) when the user taps "Filtry". Parent renders the bottom sheet. */
  onOpenSheet: () => void;
  /** Content of the desktop popover (≥lg) — typically the same `FilterPanel`. */
  desktopPopoverContent: ReactNode;
}

export function FilterBar({
  query,
  level,
  activeFilterCount,
  onQueryChange,
  onLevelChange,
  onOpenSheet,
  desktopPopoverContent,
}: FilterBarProps) {
  const [desktopOpen, setDesktopOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const desktopTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Click-outside + Escape for the desktop popover.
  useEffect(() => {
    if (!desktopOpen) return;

    function handlePointer(event: MouseEvent) {
      const node = popoverRef.current;
      if (!node) return;
      if (node.contains(event.target as Node)) return;
      if (desktopTriggerRef.current?.contains(event.target as Node)) return;
      setDesktopOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDesktopOpen(false);
        desktopTriggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [desktopOpen]);

  return (
    <div className="space-y-3 lg:space-y-0">
      {/* Single row at lg+, wrap at smaller widths */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
        {/* Search */}
        <label className="flex flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5 focus-within:border-border-strong">
          <SearchIcon
            width={16}
            height={16}
            className="text-ink-subtle"
            aria-hidden="true"
          />
          <input
            autoComplete="off"
            spellCheck={false}
            type="search"
            name="taskSearch"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Szukaj numeru lub treści…"
            className="w-full border-none bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Wyczyść wyszukiwanie"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CloseIcon width={12} height={12} />
            </button>
          ) : null}
        </label>

        {/* Level segmented + Filtry button row */}
        <div className="flex items-stretch gap-2">
          {/* Poziom — compact segmented control. Keeps its own label for screen readers. */}
          <div
            role="tablist"
            aria-label="Poziom"
            className="flex min-w-0 shrink-0 items-stretch rounded-md border border-border bg-ground p-0.5"
          >
            {(
              [
                { id: "all", label: "Wszystkie", short: "Obie" },
                { id: "PP", label: "Podstawa", short: "PP" },
                { id: "PR", label: "Rozszerzenie", short: "PR" },
              ] as const
            ).map((opt) => {
              const active = level === opt.id;
              return (
                <button
                  key={opt.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onLevelChange(opt.id)}
                  className={`min-w-[56px] rounded-sm px-3 text-[13px] font-semibold transition ${
                    active
                      ? "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                      : "text-ink-muted hover:bg-chip/50"
                  }`}
                  title={opt.label}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>

          {/* Filtry — opens sheet on mobile, popover on desktop */}
          <div className="relative shrink-0">
            {/* Mobile trigger (<lg) */}
            <button
              type="button"
              onClick={onOpenSheet}
              aria-haspopup="dialog"
              aria-expanded={false}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-medium text-ink transition hover:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:hidden"
            >
              <FilterIcon width={16} height={16} aria-hidden="true" />
              <span>Filtry</span>
              {activeFilterCount > 0 ? (
                <span
                  aria-label={`${activeFilterCount} aktywnych filtrów`}
                  className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold leading-none text-surface tabular-nums"
                >
                  {activeFilterCount}
                </span>
              ) : null}
            </button>

            {/* Desktop trigger (≥lg) */}
            <button
              ref={desktopTriggerRef}
              type="button"
              onClick={() => setDesktopOpen((prev) => !prev)}
              aria-haspopup="dialog"
              aria-expanded={desktopOpen}
              aria-controls="task-filter-popover"
              className="hidden min-h-11 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-medium text-ink transition hover:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:inline-flex"
            >
              <FilterIcon width={16} height={16} aria-hidden="true" />
              <span>Filtry</span>
              {activeFilterCount > 0 ? (
                <span
                  aria-label={`${activeFilterCount} aktywnych filtrów`}
                  className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold leading-none text-surface tabular-nums"
                >
                  {activeFilterCount}
                </span>
              ) : null}
            </button>

            {/* Desktop popover */}
            {desktopOpen ? (
              <div
                ref={popoverRef}
                id="task-filter-popover"
                role="dialog"
                aria-label="Filtry"
                className="absolute right-0 top-[calc(100%+8px)] z-40 hidden w-[min(calc(100vw-2rem),420px)] max-h-[70vh] overflow-y-auto rounded-md border border-border bg-surface p-5 shadow-[0_8px_32px_rgba(0,0,0,0.12)] lg:block"
              >
                {desktopPopoverContent}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
