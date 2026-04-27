"use client";

import { useEffect, useRef, useState } from "react";

/**
 * FilterBar — compact top row of the task browser.
 *
 * Rows (lg breakpoint):
 *   1. [ search ] [ Poziom segmented ]
 *   2. [ Trudność select ] [ Rok select ] · [ Wyczyść filtry ] (only when dirty)
 *   3. [ Temat select ]
 *
 * Evolution notes:
 * - 2026-04-23 first redesign consolidated all filters inline (killed the
 *   "Więcej filtrów" popover + bottom-sheet). See
 *   `matura-app/docs/filters-redesign-2026-04-23.md` for the round-2 plan
 *   that was agent-authored — that plan's "tile-per-Dział + popover-for-
 *   Temat" direction is SUPERSEDED by the 2026-04-24 cut below.
 * - 2026-04-24 founder cut: Dział chip row killed entirely (low-value,
 *   high-bloat), Temat select unlocked (no longer gated by Dział choice),
 *   active-filter-pills row removed (redundant with the controls which
 *   already show their own selection state). Dział comes back when full-
 *   text indexing of task.statement / task.grading_rubric lands — see
 *   the TODO on the search haystack in `task-browser.tsx`.
 *
 * The segmented "Poziom" control (Wszystkie/Podstawa/Rozszerzenie) stays
 * visible on all breakpoints — it's the primary filter axis students
 * switch between constantly.
 */

import { SearchIcon, CloseIcon } from "@/components/ui/icons";
import { formatSubTag } from "@/lib/task-presentation";
import type { TaskListItem } from "@/lib/types";

type LevelFilter = "all" | "PP" | "PR";
type SubFilter = TaskListItem["sub_tag"] | "all";

interface RatingPreset {
  label: string;
  min: number;
  max: number;
}

export interface FilterBarProps {
  query: string;
  level: LevelFilter;
  subTag: SubFilter;
  year: string;
  ratingMin: number;
  ratingMax: number;
  availableSubTags: TaskListItem["sub_tag"][];
  years: number[];
  ratingPresets: readonly RatingPreset[];
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onLevelChange: (level: LevelFilter) => void;
  onSubTagChange: (sub: SubFilter) => void;
  onYearChange: (year: string) => void;
  onRatingPresetChange: (min: number, max: number) => void;
  onResetFilters: () => void;
}

export function FilterBar({
  query,
  level,
  subTag,
  year,
  ratingMin,
  ratingMax,
  availableSubTags,
  years,
  ratingPresets,
  hasActiveFilters,
  onQueryChange,
  onLevelChange,
  onSubTagChange,
  onYearChange,
  onRatingPresetChange,
  onResetFilters,
}: FilterBarProps) {
  const [inputValue, setInputValue] = useState(query);
  const [lastSyncedQuery, setLastSyncedQuery] = useState(query);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // React-canonical "adjust state during render" pattern (see
  // react.dev/learn/you-might-not-need-an-effect § "Adjusting state when
  // a prop changes"). Sync URL `query` → `inputValue` ONLY when:
  //  (a) the URL value differs from what we last synced (avoids loop)
  //  (b) the user is not actively typing (no pending debounce)
  // Without the typing guard, fast keystrokes hit a race: URL updates
  // after a 200ms debounce → parent re-renders with new `query` prop →
  // unconditional sync would overwrite `inputValue` back to the older
  // URL value, dropping characters typed in between. Skipping the sync
  // while a debounce is queued lets the input own its state during
  // typing; back/forward navigation (no debounce active) still re-syncs.
  if (lastSyncedQuery !== query) {
    setLastSyncedQuery(query);
    if (debounceRef.current === null) {
      setInputValue(query);
    }
  }

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleQueryChange(value: string) {
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onQueryChange(value);
      debounceRef.current = null;
    }, 200);
  }

  function clearQuery() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    setInputValue("");
    onQueryChange("");
  }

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
            value={inputValue}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder={"Szukaj — np. „25 2015 PR” lub „logarytmy”…"}
            className="w-full border-none bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
          />
          {inputValue.length > 0 ? (
            <button
              type="button"
              onClick={clearQuery}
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
                { id: "all", label: "Wszystkie" },
                { id: "PP", label: "Podstawa" },
                { id: "PR", label: "Rozszerzenie" },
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
                      ? "bg-ink text-surface"
                      : "text-ink-muted hover:bg-chip/50"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* "Więcej filtrów" button + popover + mobile sheet trigger all
              deleted 2026-04-23 per founder: "to jest absolutny absurd —
              duplikacja tego co już tutaj jest". Every filter the panel
              surfaced (Dział, Temat, Trudność, Rok) is visible inline on
              the row below this one; the panel-only filters (Typ, Status,
              Sortowanie) were either low-frequency or reachable another
              way (Sortowanie lives on the sortable column headers in
              DesktopTaskTable). Keeping the row lean. */}
        </div>
      </div>

      {/* Quick-access row: Trudność + Rok dropdowns + inline reset button.
         Dział chip row removed 2026-04-24 — the dział filter was low-value
         (rarely used) + high-bloat (5 extra pills + label + "Wszystkie"
         toggle). Students filter by specific sub_tag through the Temat
         select below, which now unlocks directly (no "Najpierw wybierz
         Dział" gate). Dział will come back when task.statement /
         task.grading_rubric get full-text indexed — see TODO in
         task-browser.tsx around the search haystack. */}
      {/* Single secondary row — Rok · Temat · Trudność · Wyczyść. Founder
          2026-04-24 asked for the three selects to sit on one line so the
          filter area stays compact on desktop. flex-wrap still lets
          narrow viewports wrap gracefully (mobile card view anyway uses
          this panel minimally — primary filters are Poziom + search). */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:mt-3">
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

        {/* Temat sub-tag — unlocked 2026-04-24 (no Dział gate). Shows all
            25 sub_tags in a flat list; deep-links with ?mega_tag still
            filter via task-browser.tsx's selection logic, UI just doesn't
            gate on mega anymore. */}
        <label htmlFor="filter-bar-subtag" className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
            Temat:
          </span>
          <select
            id="filter-bar-subtag"
            value={subTag}
            disabled={availableSubTags.length === 0}
            onChange={(event) =>
              onSubTagChange(event.target.value as SubFilter)
            }
            className="min-h-8 rounded-md border border-border bg-surface px-2.5 pr-7 text-xs font-medium text-ink transition hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <option value="all">Wszystkie</option>
            {availableSubTags.map((sub) => (
              <option key={sub} value={sub}>
                {formatSubTag(sub)}
              </option>
            ))}
          </select>
        </label>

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

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onResetFilters}
            className="ml-auto min-h-8 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Wyczyść filtry
          </button>
        ) : null}
      </div>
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
