"use client";

import { useRef, useState } from "react";
import { SearchIcon, ChevronDownIcon } from "@/components/ui/icons";
import { formatSubTag } from "@/lib/task-presentation";
import type { TaskListItem } from "@/lib/types";

type LevelFilter = "all" | "PP" | "PR";
type SubFilter = TaskListItem["sub_tag"] | "all";

export type FilterBarSortKey =
  | "year"
  | "number"
  | "difficulty"
  | "solve_rate";
export type FilterBarSortDir = "asc" | "desc";

export type TaskTypeFilter = "all" | "closed" | "open";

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
  sort: FilterBarSortKey;
  dir: FilterBarSortDir;
  taskType: TaskTypeFilter;
  availableSubTags: TaskListItem["sub_tag"][];
  years: number[];
  ratingPresets: readonly RatingPreset[];
  hasActiveFilters: boolean;
  onQueryChange: (value: string) => void;
  onLevelChange: (level: LevelFilter) => void;
  onSubTagChange: (sub: SubFilter) => void;
  onYearChange: (year: string) => void;
  onRatingPresetChange: (min: number, max: number) => void;
  onSortChange: (sort: FilterBarSortKey, dir: FilterBarSortDir) => void;
  onTaskTypeChange: (taskType: TaskTypeFilter) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS = [
  { value: "year:desc", sort: "year", dir: "desc", label: "Rok: od najnowszych" },
  { value: "year:asc", sort: "year", dir: "asc", label: "Rok: od najstarszych" },
  { value: "number:asc", sort: "number", dir: "asc", label: "Numer zadania: rosnąco" },
  { value: "number:desc", sort: "number", dir: "desc", label: "Numer zadania: malejąco" },
  { value: "difficulty:asc", sort: "difficulty", dir: "asc", label: "Trudność: od najłatwiejszych" },
  { value: "difficulty:desc", sort: "difficulty", dir: "desc", label: "Trudność: od najtrudniejszych" },
  { value: "solve_rate:desc", sort: "solve_rate", dir: "desc", label: "% rozwiązań: najwięcej" },
  { value: "solve_rate:asc", sort: "solve_rate", dir: "asc", label: "% rozwiązań: najmniej" },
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
    level,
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
    onLevelChange,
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

  if (query !== prevQuery) {
    setPrevQuery(query);
    setInputValue(query);
  }

  const advancedActiveCount =
    (year !== "all" ? 1 : 0) +
    (subTag !== "all" ? 1 : 0) +
    (ratingMin !== ratingPresets[0]?.min ||
    ratingMax !== ratingPresets[0]?.max
      ? 1
      : 0);

  const [showAdvanced, setShowAdvanced] = useState(advancedActiveCount > 0);

  function handleQueryChange(value: string) {
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onQueryChange(value);
      debounceRef.current = null;
    }, 200);
  }

  return (
    <div className="space-y-3 w-full">
      {/* SEARCH */}
      {/* <label className="flex flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5">
        <SearchIcon width={16} height={16} />
        <input
          type="search"
          value={inputValue}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Szukaj zadania…"
          className="w-full bg-transparent outline-none text-sm"
        />
      </label> */}

      {/* HEADER */}
      <div className="outline outline-border rounded-md bg-surface p-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2 py-1 px-2">
            {[
              { id: "all", label: "Wszystkie" },
              { id: "PP", label: "Podstawa" },
              { id: "PR", label: "Rozszerzenie" },
            ].map((opt) => (
              <Tab
                key={opt.id}
                active={level === opt.id}
                onClick={() => onLevelChange(opt.id as LevelFilter)}
              >
                {opt.label}
              </Tab>
            ))}
          </div>

          <button onClick={() => setShowAdvanced((v) => !v)}>
            <ChevronDownIcon
              width={18}
              height={18}
              className={`transition-transform ${
                showAdvanced ? "rotate-180" : "rotate-0"
              }`}
            />
          </button>
        </div>

        {/* ACCORDION */}
        {showAdvanced && (
          <div className="flex flex-col gap-3 mx-2 border-t border-border py-3 mt-2">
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
                <span className="text-[11px] uppercase text-ink-subtle">
                  Rok
                </span>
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
                <span className="text-[11px] uppercase text-ink-subtle">
                  Temat
                </span>
                <SelectField
                  id="filter-subtag"
                  value={subTag}
                  onChange={(e) =>
                    onSubTagChange(e.target.value as SubFilter)
                  }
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
                      (p) =>
                        p.min === ratingMin && p.max === ratingMax
                    )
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
                      (o) => o.value === e.target.value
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
        )}
      </div>
    </div>
  );
}

function activeRatingPresetKey(
  presets: readonly RatingPreset[],
  min: number,
  max: number
) {
  const index = presets.findIndex(
    (p) => p.min === min && p.max === max
  );
  return index >= 0 ? String(index) : "0";
}
