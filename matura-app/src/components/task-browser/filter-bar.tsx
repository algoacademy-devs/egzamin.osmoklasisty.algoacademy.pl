"use client";

import { useRef, useState } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import { formatSubTag } from "@/lib/task-presentation";
import type { TaskListItem } from "@/lib/types";

type SubFilter = TaskListItem["sub_tag"] | "all";

export type FilterBarSortKey = "year" | "number" | "difficulty" | "solve_rate";
export type FilterBarSortDir = "asc" | "desc";

export type TaskTypeFilter = "all" | "closed" | "open";

interface RatingPreset {
  label: string;
  min: number;
  max: number;
}

export interface FilterBarProps {
  query: string;
  subTag: SubFilter;
  year: string;
  ratingMin: number;
  ratingMax: number;
  sort: FilterBarSortKey;
  dir: FilterBarSortDir;
  taskType: TaskTypeFilter;
  availableSubTags: TaskListItem["sub_tag"][];
  years: number[];
  ratingPresets: readonly RatingPreset[];
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onSubTagChange: (sub: SubFilter) => void;
  onYearChange: (year: string) => void;
  onRatingPresetChange: (min: number, max: number) => void;
  onSortChange: (sort: FilterBarSortKey, dir: FilterBarSortDir) => void;
  onTaskTypeChange: (taskType: TaskTypeFilter) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS = [
  {
    value: "year:desc",
    sort: "year",
    dir: "desc",
    label: "Rok: od najnowszych",
  },
  {
    value: "year:asc",
    sort: "year",
    dir: "asc",
    label: "Rok: od najstarszych",
  },
  {
    value: "number:asc",
    sort: "number",
    dir: "asc",
    label: "Numer zadania: rosnąco",
  },
  {
    value: "number:desc",
    sort: "number",
    dir: "desc",
    label: "Numer zadania: malejąco",
  },
  {
    value: "difficulty:asc",
    sort: "difficulty",
    dir: "asc",
    label: "Trudność: od najłatwiejszych",
  },
  {
    value: "difficulty:desc",
    sort: "difficulty",
    dir: "desc",
    label: "Trudność: od najtrudniejszych",
  },
  {
    value: "solve_rate:desc",
    sort: "solve_rate",
    dir: "desc",
    label: "% rozwiązań: najwięcej",
  },
  {
    value: "solve_rate:asc",
    sort: "solve_rate",
    dir: "asc",
    label: "% rozwiązań: najmniej",
  },
] as const;

/* -------------------- helpers (DRY) -------------------- */

function SelectField({
  id,
  value,
  onChange,
  children,
}: {
  id: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={onChange}
        className="appearance-none min-h-8 border border-border rounded-full px-2 pr-8 py-1.5 text-xs"
      >
        {children}
      </select>

      <ChevronDownIcon
        width={14}
        height={14}
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
      />
    </div>
  );
}

function Tab({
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
      className={`min-w-[80px] rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
        active ? "bg-ink text-surface" : "text-ink-muted hover:bg-ink/5"
      }`}
    >
      {children}
    </button>
  );
}

/* -------------------- component -------------------- */

export function FilterBar(props: FilterBarProps) {
  const {
    query,
    subTag,
    year,
    ratingMin,
    ratingMax,
    sort,
    dir,
    taskType,
    availableSubTags,
    years,
    ratingPresets,
    hasActiveFilters,
    onQueryChange,
    onSubTagChange,
    onYearChange,
    onRatingPresetChange,
    onSortChange,
    onTaskTypeChange,
    onResetFilters,
  } = props;

  const [inputValue, setInputValue] = useState(query);
  const [prevQuery, setPrevQuery] = useState(query);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showFilters, setShowFilters] = useState(hasActiveFilters);

  if (query !== prevQuery) {
    setPrevQuery(query);
    setInputValue(query);
  }

  function handleQueryChange(value: string) {
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onQueryChange(value);
      debounceRef.current = null;
    }, 200);
  }

  const activeCount =
    (year !== "all" ? 1 : 0) +
    (subTag !== "all" ? 1 : 0) +
    (taskType !== "all" ? 1 : 0) +
    (ratingMin !== (ratingPresets[0]?.min ?? 800) ||
    ratingMax !== (ratingPresets[0]?.max ?? 2200)
      ? 1
      : 0) +
    (sort !== "year" || dir !== "desc" ? 1 : 0);

  return (
    <div className="space-y-2 w-full">
      {/* Mobile toggle — hidden on lg+ where the card is always visible */}
      <button
        type="button"
        onClick={() => setShowFilters((v) => !v)}
        className="lg:hidden flex w-full items-center justify-between rounded-md border border-border bg-surface px-3 py-2.5"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-ink">
          Filtry
          {activeCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-ink px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-surface">
              {activeCount}
            </span>
          )}
        </span>
        <ChevronDownIcon
          width={16}
          height={16}
          aria-hidden="true"
          className={`text-ink-muted transition-transform ${showFilters ? "rotate-180" : ""}`}
        />
      </button>

      {/* FILTER CARD — always visible on lg+, toggled on mobile */}
      <div
        className={`outline outline-border rounded-md bg-surface p-4 flex-col gap-3 ${
          showFilters ? "flex" : "hidden"
        } lg:flex`}
      >
        {/* TYPE */}
        <section className="flex flex-col gap-1.5">
          <label className="text-[11px] uppercase text-ink-subtle">
            Typ zadania
          </label>
          <div className="inline-flex gap-2">
            {[
              { id: "all", label: "Wszystkie" },
              { id: "closed", label: "Zamknięte" },
              { id: "open", label: "Otwarte" },
            ].map((opt) => (
              <Tab
                key={opt.id}
                active={taskType === opt.id}
                onClick={() => onTaskTypeChange(opt.id as TaskTypeFilter)}
              >
                {opt.label}
              </Tab>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-end gap-4">
          {/* YEAR */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase text-ink-subtle">Rok</span>
            <SelectField
              id="filter-year"
              value={year}
              onChange={(e) => onYearChange(e.target.value)}
            >
              <option value="all">Wszystkie lata</option>
              {[...years].reverse().map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </SelectField>
          </label>

          {/* SUBTAG */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase text-ink-subtle">Temat</span>
            <SelectField
              id="filter-subtag"
              value={subTag}
              onChange={(e) => onSubTagChange(e.target.value as SubFilter)}
            >
              <option value="all">Wszystkie tematy</option>
              {availableSubTags.map((sub) => (
                <option key={sub} value={sub}>
                  {formatSubTag(sub)}
                </option>
              ))}
            </SelectField>
          </label>

          {/* DIFFICULTY */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase text-ink-subtle">
              Trudność
            </span>
            <SelectField
              id="filter-difficulty"
              value={String(
                ratingPresets.findIndex(
                  (p) => p.min === ratingMin && p.max === ratingMax,
                ),
              )}
              onChange={(e) => {
                const p = ratingPresets[Number(e.target.value)];
                if (p) onRatingPresetChange(p.min, p.max);
              }}
            >
              {ratingPresets.map((p, i) => (
                <option key={p.label} value={i}>
                  {p.label}
                </option>
              ))}
            </SelectField>
          </label>

          {/* SORT */}
          <label className="flex flex-col gap-1">
            <span className="text-[11px] uppercase text-ink-subtle">
              Sortowanie
            </span>
            <SelectField
              id="filter-sort"
              value={`${sort}:${dir}`}
              onChange={(e) => {
                const opt = SORT_OPTIONS.find(
                  (o) => o.value === e.target.value,
                );
                if (opt) onSortChange(opt.sort, opt.dir);
              }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </label>

          {hasActiveFilters && (
            <button
              onClick={onResetFilters}
              className="ml-auto text-xs underline"
            >
              Wyczyść filtry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
