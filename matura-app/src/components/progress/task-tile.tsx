"use client";

import Link from "next/link";

export type MasteryBand = "none" | "bad" | "warn" | "high" | "ok";

export function percentBand(percent: number | null): MasteryBand {
  if (percent === null) return "none";
  if (percent < 40) return "bad";
  if (percent < 60) return "warn";
  if (percent < 80) return "high";
  return "ok";
}

const BAND_TILE_BG: Record<MasteryBand, string> = {
  none: "bg-chip border border-border",
  bad: "bg-bad-soft border border-bad/20",
  warn: "bg-warn-soft border border-warn/25",
  high: "bg-highlight-soft border border-highlight/35",
  ok: "bg-ok-soft border border-ok/25",
};

const BAND_TILE_TEXT: Record<MasteryBand, string> = {
  none: "text-ink-subtle",
  bad: "text-bad",
  warn: "text-warn",
  // `--color-highlight` (#ffc800) is too bright to sit on its own soft bg as
  // text. Use a hand-picked dark-yellow that matches the warn/bad contrast.
  high: "text-[#8a6d00]",
  ok: "text-ok",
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
}

export function buildTaskTileData(
  task: { id: string; number: string },
  score: { awarded: number; max: number } | null,
): TaskTileData {
  if (!score) {
    return {
      id: task.id,
      number: task.number,
      percent: null,
      awarded: null,
      max: null,
    };
  }
  const percent =
    score.max > 0 ? Math.round((score.awarded / score.max) * 100) : null;
  return {
    id: task.id,
    number: task.number,
    percent,
    awarded: score.awarded,
    max: score.max,
  };
}

export function TaskTile({ tile }: { tile: TaskTileData }) {
  const band = percentBand(tile.percent);
  const title =
    tile.awarded !== null && tile.max !== null
      ? `Zadanie ${tile.number} · ${tile.awarded}/${tile.max} pkt`
      : `Zadanie ${tile.number} · nie próbowane`;
  return (
    <Link
      href={`/solve/${tile.id}`}
      title={title}
      aria-label={title}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-sm px-1.5 text-[11px] font-medium tabular-nums transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${BAND_TILE_BG[band]} ${BAND_TILE_TEXT[band]}`}
    >
      {tile.number}
    </Link>
  );
}

export function TaskTileStrip({ tiles }: { tiles: TaskTileData[] }) {
  if (tiles.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tiles.map((tile) => (
        <TaskTile key={tile.id} tile={tile} />
      ))}
    </div>
  );
}

const LEGEND_ITEMS: Array<{ band: MasteryBand; label: string }> = [
  { band: "none", label: "Nierozwiązane" },
  { band: "bad", label: "<40%" },
  { band: "warn", label: "40-60%" },
  { band: "high", label: "60-80%" },
  { band: "ok", label: "80%+" },
];

export function MasteryLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
      <span className="font-medium">Legenda:</span>
      {LEGEND_ITEMS.map(({ band, label }) => (
        <span key={band} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`inline-block h-3 w-3 rounded-sm ${BAND_LEGEND_DOT[band]}`}
          />
          <span className="tabular-nums">{label}</span>
        </span>
      ))}
    </div>
  );
}
