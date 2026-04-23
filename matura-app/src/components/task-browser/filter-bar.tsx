"use client";

/**
 * ⚠️ STRICT TODO IMPORTANT — FILTER UX REFINEMENT (must finish 2026-04-24)
 *
 * 2026-04-23 founder 4am review accepted the "Dział as chips + Temat as
 * dropdown + kill Więcej filtrów" state as "na razie ok", but this is
 * explicitly NOT the final shape. The ask for tomorrow:
 *
 *   "co do tych działów to może najprościej będzie po prostu kafelek
 *    per te tagi i tak ułożyć żeby się zmieściły? idk daj komentarz że
 *    na razie jest ok ale generalnie super strict important że to musi
 *    być jutro dopracowane poprawione"
 *
 * Full plan already exists:
 *   matura-app/docs/filters-redesign-2026-04-23.md
 *   (agent-authored, 7-commit sequence, answers to 5 founder questions
 *    captured in docs/handoff-2026-04-24.md)
 *
 * Minimum-viable tomorrow work:
 *   1. Dział row — tile-per-tag (not just text chips) so all 4 mega-tags
 *      fit a single scannable strip and feel less like "tekst obok tekstu".
 *   2. Temat popover instead of native <select> — grouped by mega, with
 *      hidden (not dimmed) non-matching sub-tags when Dział selected.
 *   3. Active filter pills review — do they still match the reduced
 *      surface area (Typ / Status / Sort gone from filter UI)?
 *   4. Validate mobile layout without the bottom-sheet — anything
 *      falling off the viewport at 360px?
 *
 * Full backlog entry: docs/product-backlog.md →
 * "STRICT TODO IMPORTANT — Filter UX refinement".
 */

/**
 * FilterBar — compact top row of the task browser:
 *   [ search ] [ Poziom segmented ]
 *
 * Post 2026-04-23 redesign: all filter atoms live INLINE — Dział chips,
 * Temat dropdown, Trudność preset, Rok dropdown. The old "Filtry" /
 * "Więcej filtrów" button + popover + bottom-sheet were deleted because
 * everything the panel surfaced was already visible here, and the
 * drill-down pattern ("klik dział → pojawiają się nowe kafelki") was
 * flagged as giga-niewygodne.
 *
 * The segmented "Poziom" control (PP/PR/Wszystkie) stays visible on all
 * breakpoints because it's the primary filter axis and students need to
 * switch between PP and PR constantly.
 */

import { SearchIcon, CloseIcon } from "@/components/ui/icons";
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
  onQueryChange: (value: string) => void;
  onLevelChange: (level: LevelFilter) => void;
  onMegaChange: (mega: MegaFilter) => void;
  onSubTagChange: (sub: SubFilter) => void;
  onYearChange: (year: string) => void;
  onRatingPresetChange: (min: number, max: number) => void;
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
  onQueryChange,
  onLevelChange,
  onMegaChange,
  onSubTagChange,
  onYearChange,
  onRatingPresetChange,
}: FilterBarProps) {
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
                      ? "bg-ink text-surface"
                      : "text-ink-muted hover:bg-chip/50"
                  }`}
                  title={opt.label}
                >
                  {opt.short}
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

      {/* Temat sub-tag: 2026-04-23 converted from conditional-chips-below-
          dział (the drill-down "klikam dział, pojawiają się nowe kafelki"
          the founder explicitly flagged as giga niewygodne) to a single
          always-visible <select>. Only enabled when a Dział is picked —
          sub-tag semantics require a parent mega context. When Dział is
          "Wszystkie", the select is disabled rather than hidden, so the
          affordance doesn't jump around as the student changes mega. */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="filter-bar-subtag" className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
            Temat:
          </span>
          <select
            id="filter-bar-subtag"
            value={subTag}
            disabled={megaTag === "all" || availableSubTags.length === 0}
            onChange={(event) =>
              onSubTagChange(event.target.value as SubFilter)
            }
            className="min-h-8 rounded-md border border-border bg-surface px-2.5 pr-7 text-xs font-medium text-ink transition hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <option value="all">
              {megaTag === "all" ? "Najpierw wybierz Dział" : "Wszystkie"}
            </option>
            {availableSubTags.map((sub) => (
              <option key={sub} value={sub}>
                {formatSubTag(sub)}
              </option>
            ))}
          </select>
        </label>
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
