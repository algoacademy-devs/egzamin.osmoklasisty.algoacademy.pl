"use client";

import Link from "next/link";
import { stripTaskPrefix } from "@/lib/task-presentation";

export type MasteryBand = "none" | "bad" | "warn" | "high" | "ok";

export function percentBand(percent: number | null): MasteryBand {
  if (percent === null) return "none";
  if (percent === 0) return "bad";
  if (percent < 50) return "warn";
  if (percent < 100) return "high";
  return "ok";
}

const BAND_TILE_BG: Record<MasteryBand, string> = {
  none: "bg-chip border border-border",
  bad: "bg-bad",
  warn: "bg-warn",
  high: "bg-highlight",
  ok: "bg-ok",
};

const BAND_TILE_TEXT: Record<MasteryBand, string> = {
  none: "text-ink-subtle",
  // Solid vivid backgrounds — text color picked for readability, not theme.
  // Red / orange / green have enough contrast with white; yellow needs
  // dark ink because white on #ffc800 fails WCAG.
  bad: "text-white",
  warn: "text-white",
  high: "text-ink",
  ok: "text-white",
};

const BAND_LEGEND_DOT: Record<MasteryBand, string> = {
  none: "bg-chip border border-border",
  bad: "bg-bad",
  warn: "bg-warn",
  high: "bg-highlight",
  ok: "bg-ok",
};

export interface TaskTileData {
  id: string;
  number: string;
  percent: number | null;
  awarded: number | null;
  max: number | null;
  /** Override the default /solve/{id} href — used to embed navigation context (e.g. ?sub_tag=). */
  href?: string;
  year: number;
  level: "PP" | "PR";
  title: string;
}

export function buildTaskTileData(
  task: {
    id: string;
    number: string;
    source_year: number;
    source_level: "PP" | "PR";
    title: string;
  },
  score: { awarded: number; max: number } | null,
): TaskTileData {
  const base = {
    id: task.id,
    number: task.number,
    year: task.source_year,
    level: task.source_level,
    title: task.title,
  };
  if (!score) {
    return {
      ...base,
      percent: null,
      awarded: null,
      max: null,
    };
  }
  const percent =
    score.max > 0 ? Math.round((score.awarded / score.max) * 100) : null;
  return {
    ...base,
    percent,
    awarded: score.awarded,
    max: score.max,
  };
}

export function TaskTile({
  tile,
  showContext = false,
}: {
  tile: TaskTileData;
  showContext?: boolean;
}) {
  const band = percentBand(tile.percent);
  const scoreLabel =
    tile.awarded !== null && tile.max !== null
      ? `${tile.awarded}/${tile.max} pkt`
      : "nie próbowane";
  const cleanTitle = stripTaskPrefix(tile.title);
  const title = cleanTitle
    ? `${tile.level} ${tile.year} · zad. ${tile.number} · ${scoreLabel} — ${cleanTitle}`
    : `${tile.level} ${tile.year} · zad. ${tile.number} · ${scoreLabel}`;
  // In showContext mode the tile lives inside a CSS grid (auto-fill columns),
  // so w-full lets the grid control the width. In compact mode it's a fixed
  // w-10 square inside a flex-wrap strip.
  const sizeClass = showContext ? "w-full" : "w-10";
  return (
    <Link
      href={tile.href ?? `/solve/${tile.id}`}
      title={title}
      aria-label={title}
      className={`inline-flex min-h-10 ${sizeClass} items-center justify-center gap-1 rounded-sm px-1 text-[12px] font-medium tabular-nums transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${BAND_TILE_BG[band]} ${BAND_TILE_TEXT[band]}`}
    >
      {showContext ? (
        <>
          <span className="text-[9px] font-semibold uppercase opacity-80">
            {tile.level}
          </span>
          <span className="tabular-nums">{tile.year} ·</span>
          <span className="tabular-nums">{tile.number}</span>
        </>
      ) : (
        <span className="tabular-nums">{tile.number}</span>
      )}
    </Link>
  );
}

export function TaskTileStrip({
  tiles,
  showContext = false,
}: {
  tiles: TaskTileData[];
  showContext?: boolean;
}) {
  if (tiles.length === 0) return null;
  // showContext tiles fill the full container width via CSS grid auto-fill.
  // Each column is min 6.5rem (≈104px) — slightly narrower than the old
  // fixed w-30 (120px), and the grid stretches columns to fill every row.
  // Compact (non-context) tiles stay as a free-wrapping flex strip.
  const containerClass = showContext
    ? "grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5"
    : "flex flex-wrap gap-1.5";
  return (
    <div className={containerClass}>
      {tiles.map((tile) => (
        <TaskTile key={tile.id} tile={tile} showContext={showContext} />
      ))}
    </div>
  );
}

const LEGEND_ITEMS: Array<{ band: MasteryBand; label: string }> = [
  { band: "none", label: "Nierozwiązane" },
  { band: "bad", label: "0%" },
  { band: "warn", label: "1–49%" },
  { band: "high", label: "50–99%" },
  { band: "ok", label: "100%" },
];

function LegendItems() {
  return (
    <>
      {LEGEND_ITEMS.map(({ band, label }) => (
        <span key={band} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`inline-block h-3 w-3 rounded-sm ${BAND_LEGEND_DOT[band]}`}
          />
          <span className="tabular-nums">{label}</span>
        </span>
      ))}
    </>
  );
}

export function MasteryLegend() {
  return (
    <>
      {/* Mobile: collapsed until tapped */}
      <details className="sm:hidden text-xs text-ink-muted">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium">
          Legenda
          <span aria-hidden="true" className="text-ink-subtle">▸</span>
        </summary>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
          <LegendItems />
        </div>
      </details>
      {/* Desktop: always visible */}
      <div className="hidden sm:flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
        <span className="font-medium">Legenda:</span>
        <LegendItems />
      </div>
    </>
  );
}
