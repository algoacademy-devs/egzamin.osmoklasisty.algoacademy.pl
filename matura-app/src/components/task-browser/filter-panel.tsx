"use client";

/**
 * FilterPanel — shared filter content used by both the mobile bottom-sheet
 * (`FilterSheet`) and the desktop popover (`FilterPopover`). It is a dumb
 * component: all state lives in the URL (via the `onChange` callback) and all
 * preset/label logic is passed in from the parent `TaskBrowser`.
 *
 * Sections (top → bottom) mirror the handoff order:
 *   - Status (attempt filter)
 *   - Dział (mega-tag)
 *   - Temat szczegółowy (sub-tag)
 *   - Trudność (rating band preset)
 *   - Rok
 *   - Typ zadania
 *   - Sortowanie + kierunek
 *
 * Level (PP/PR) is owned by the top FilterBar, not this panel — it's the
 * primary axis and always visible on mobile + desktop.
 */

import type { TaskListItem } from "@/lib/types";
import {
  formatMegaTag,
  formatSubTag,
} from "@/lib/task-presentation";
import Chip from "@/components/ui/chip";
import Button from "@/components/ui/button";

type LevelFilter = "all" | "PP" | "PR";
type TaskTypeFilter = "all" | "closed" | "open";
type AttemptFilter = "all" | "attempted" | "not_attempted";
type SortKey = "year" | "difficulty" | "solve_rate" | "points" | "worst_score" | "number";
type SortDir = "asc" | "desc";

export interface RatingPreset {
  label: string;
  min: number;
  max: number;
}

export interface FilterPanelProps {
  // Option lists
  megaTags: TaskListItem["mega_tag"][];
  availableSubTags: TaskListItem["sub_tag"][];
  years: number[];
  ratingPresets: readonly RatingPreset[];

  // Current values
  megaTag: TaskListItem["mega_tag"] | "all";
  subTag: TaskListItem["sub_tag"] | "all";
  year: string;
  taskType: TaskTypeFilter;
  attemptFilter: AttemptFilter;
  ratingMin: number;
  ratingMax: number;
  sort: SortKey;
  dir: SortDir;
  hasActiveFilters: boolean;

  // Actions — parent owns URL writes
  onChange: (updates: Record<string, string>) => void;
  onClearAll: () => void;
}

export function FilterPanel({
  megaTags,
  availableSubTags,
  years,
  ratingPresets,
  megaTag,
  subTag,
  year,
  taskType,
  attemptFilter,
  ratingMin,
  ratingMax,
  sort,
  dir,
  hasActiveFilters,
  onChange,
  onClearAll,
}: FilterPanelProps) {
  return (
    <div className="space-y-6">
      {/* Status */}
      <FilterGroup label="Status">
        <PillRow
          options={[
            { id: "all", label: "Wszystkie" },
            { id: "not_attempted", label: "Nierozwiązane" },
            { id: "attempted", label: "Rozwiązane" },
          ]}
          value={attemptFilter}
          onSelect={(id) => onChange({ attempt_status: id })}
        />
      </FilterGroup>

      {/* Dział */}
      <FilterGroup label="Dział">
        <div className="flex flex-wrap gap-2">
          <ChipButton
            active={megaTag === "all"}
            onClick={() => onChange({ mega_tag: "all" })}
          >
            Wszystkie
          </ChipButton>
          {megaTags.map((tag) => (
            <ChipButton
              key={tag}
              active={megaTag === tag}
              onClick={() => onChange({ mega_tag: tag })}
            >
              {formatMegaTag(tag)}
            </ChipButton>
          ))}
        </div>
      </FilterGroup>

      {/* Temat szczegółowy — only when a mega is picked or many sub-tags exist */}
      {availableSubTags.length > 0 ? (
        <FilterGroup label="Temat szczegółowy">
          <select
            className="w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-border-strong"
            name="sub_tag"
            onChange={(event) => onChange({ sub_tag: event.target.value })}
            value={subTag}
          >
            <option value="all">Wszystkie tematy</option>
            {availableSubTags.map((item) => (
              <option key={item} value={item}>
                {formatSubTag(item)}
              </option>
            ))}
          </select>
        </FilterGroup>
      ) : null}

      {/* Trudność */}
      <FilterGroup label="Trudność">
        <div className="flex flex-wrap gap-2">
          {ratingPresets.map((preset) => {
            const active =
              ratingMin === preset.min && ratingMax === preset.max;
            return (
              <PillButton
                key={preset.label}
                active={active}
                onClick={() =>
                  onChange({
                    rating_min: String(preset.min),
                    rating_max: String(preset.max),
                  })
                }
              >
                {preset.label}
              </PillButton>
            );
          })}
        </div>
      </FilterGroup>

      {/* Rok */}
      <FilterGroup label="Rok">
        <select
          className="w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-border-strong"
          name="year"
          onChange={(event) => onChange({ year: event.target.value })}
          value={year}
        >
          <option value="all">Wszystkie lata</option>
          {[...years].reverse().map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </FilterGroup>

      {/* Typ zadania */}
      <FilterGroup label="Typ zadania">
        <PillRow
          options={[
            { id: "all", label: "Wszystkie" },
            { id: "closed", label: "Zamknięte" },
            { id: "open", label: "Otwarte" },
          ]}
          value={taskType}
          onSelect={(id) => onChange({ task_type: id })}
        />
      </FilterGroup>

      {/* Sortowanie + kierunek */}
      <FilterGroup label="Sortowanie">
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <select
            className="w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-border-strong"
            name="sort"
            onChange={(event) => onChange({ sort: event.target.value })}
            value={sort}
          >
            <option value="number">Kolejność w arkuszu</option>
            <option value="year">Rok</option>
            <option value="difficulty">Trudność</option>
            <option value="solve_rate">Rozwiązało</option>
            <option value="points">Punkty</option>
            <option value="worst_score">Najsłabszy wynik</option>
          </select>
          <button
            aria-label={
              dir === "desc"
                ? "Zmień kierunek sortowania na rosnący"
                : "Zmień kierunek sortowania na malejący"
            }
            className="min-h-11 min-w-11 rounded-sm border border-border px-3 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() =>
              onChange({ dir: dir === "desc" ? "asc" : "desc" })
            }
            type="button"
          >
            {dir === "desc" ? "↓" : "↑"}
          </button>
        </div>
      </FilterGroup>

      {/* Clear all (inline) */}
      {hasActiveFilters ? (
        <div className="pt-1">
          <Button variant="ghost" size="sm" onClick={onClearAll}>
            Wyczyść wszystkie filtry
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Internal atoms
// ---------------------------------------------------------------------------

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
        {label}
      </div>
      {children}
    </div>
  );
}

function PillRow<T extends string>({
  options,
  value,
  onSelect,
}: {
  options: Array<{ id: T; label: string }>;
  value: T;
  onSelect: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <PillButton
          key={opt.id}
          active={value === opt.id}
          onClick={() => onSelect(opt.id)}
        >
          {opt.label}
        </PillButton>
      ))}
    </div>
  );
}

function PillButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-11 items-center rounded-pill border px-3 py-1.5 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        active
          ? "border-ink bg-ink text-surface"
          : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function ChipButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="inline-flex min-h-11 items-center rounded-pill focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Chip variant={active ? "accent" : "neutral"} size="md">
        {children}
      </Chip>
    </button>
  );
}

export type { LevelFilter, TaskTypeFilter, AttemptFilter, SortKey, SortDir };
