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
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import type { TaskListItem } from "@/lib/types";

type LevelFilter = "all" | "PP" | "PR";
type MegaFilter = TaskListItem["mega_tag"] | "all";
type SubFilter = TaskListItem["sub_tag"] | "all";

interface RatingPreset {
  label: string;
  min: number;
  max: number;
}

export interface FilterBarProps {
  query: string;
  level: LevelFilter;
  megaTag: MegaFilter;
  subTag: SubFilter;
  year: string;
  ratingMin: number;
  ratingMax: number;
  megaTags: TaskListItem["mega_tag"][];
  availableSubTags: TaskListItem["sub_tag"][];
  years: number[];
  ratingPresets: readonly RatingPreset[];
  activeFilterCount: number;
  onQueryChange: (value: string) => void;
  onLevelChange: (level: LevelFilter) => void;
  onMegaChange: (mega: MegaFilter) => void;
  onSubTagChange: (sub: SubFilter) => void;
  onYearChange: (year: string) => void;
  onRatingPresetChange: (min: number, max: number) => void;
  /** Called on mobile (<lg) when the user taps "Więcej filtrów". Parent renders the bottom sheet. */
  onOpenSheet: () => void;
  /** Content of the desktop popover (≥lg) — typically the same `FilterPanel`. */
  desktopPopoverContent: ReactNode;
}

export function FilterBar({
  query,
  level,
  megaTag,
  subTag,
  year,
  ratingMin,
  ratingMax,
  megaTags,
  availableSubTags,
  years,
  ratingPresets,
  activeFilterCount,
  onQueryChange,
  onLevelChange,
  onMegaChange,
  onSubTagChange,
  onYearChange,
  onRatingPresetChange,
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
              <span>Więcej</span>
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
              <span>Więcej filtrów</span>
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

      {/* Quick-access row: Dział chips + Rok dropdown. Always visible — most
         common filters (student thinks "chcę zadania z algebry" or "z roku
         2025") shouldn't require opening a panel. */}
      <div className="flex flex-wrap items-center gap-2 lg:mt-3">
        <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
          Dział:
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onMegaChange("all")}
            className={`min-h-8 rounded-pill border px-3 text-xs font-medium transition ${
              megaTag === "all"
                ? "border-ink bg-ink text-surface"
                : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
            }`}
          >
            Wszystkie
          </button>
          {megaTags.map((mega) => {
            const active = megaTag === mega;
            return (
              <button
                key={mega}
                type="button"
                onClick={() => onMegaChange(mega)}
                className={`min-h-8 rounded-pill border px-3 text-xs font-medium transition ${
                  active
                    ? "border-ink bg-ink text-surface"
                    : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                }`}
              >
                {formatMegaTag(mega)}
              </button>
            );
          })}
        </div>

        {/* Right-aligned compact dropdowns — Trudność + Rok. Keeps the row
           visually balanced: chips on the left, selects on the right. */}
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
              Trudność:
            </span>
            <select
              value={activeRatingPresetKey(ratingPresets, ratingMin, ratingMax)}
              onChange={(event) => {
                const preset = ratingPresets[Number(event.target.value)];
                if (preset) onRatingPresetChange(preset.min, preset.max);
              }}
              className="min-h-8 rounded-md border border-border bg-surface px-2.5 pr-7 text-xs font-medium text-ink transition hover:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {ratingPresets.map((preset, idx) => (
                <option key={preset.label} value={String(idx)}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="filter-bar-year" className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
              Rok:
            </span>
            <select
              id="filter-bar-year"
              value={year}
              onChange={(event) => onYearChange(event.target.value)}
              className="min-h-8 rounded-md border border-border bg-surface px-2.5 pr-7 text-xs font-medium text-ink transition hover:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <option value="all">Wszystkie</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Conditional: Temat chips when a Dział is picked — default "Wszystkie"
         so all tasks in that mega show, but students can narrow to a specific
         sub-tag (e.g. Algebra → Wielomiany) with one click. */}
      {megaTag !== "all" && availableSubTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
            Temat:
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSubTagChange("all")}
              className={`min-h-8 rounded-pill border px-3 text-xs font-medium transition ${
                subTag === "all"
                  ? "border-ink bg-ink text-surface"
                  : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
              }`}
            >
              Wszystkie
            </button>
            {availableSubTags.map((sub) => {
              const active = subTag === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => onSubTagChange(sub)}
                  className={`min-h-8 rounded-pill border px-3 text-xs font-medium transition ${
                    active
                      ? "border-ink bg-ink text-surface"
                      : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
                  }`}
                >
                  {formatSubTag(sub)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function activeRatingPresetKey(
  presets: readonly RatingPreset[],
  min: number,
  max: number,
): string {
  const index = presets.findIndex((p) => p.min === min && p.max === max);
  return index >= 0 ? String(index) : "0";
}
