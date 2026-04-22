"use client";

import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import type { GlobalStats } from "@/lib/stats";
import type { MegaTag, SubTag } from "@/lib/types";

/**
 * Stats charts — Chunk 3-E token reskin.
 *
 * Structure preserved from the original. Hardcoded zinc/sky/amber/emerald
 * Tailwind colors swapped for the Pass D warm OKLCH tokens. No chart library
 * in use — all bars are CSS divs, so no external palette bridge needed.
 */

export function MegaTagChart({ stats }: { stats: GlobalStats }) {
  const data = Object.entries(stats.byMegaTag).map(([tag, count]) => ({
    tag: tag as MegaTag,
    count,
  }));
  const maxCount = Math.max(...data.map((d) => d.count));

  return (
    <div className="space-y-4">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Liczba zadań według działu
      </div>
      <div className="grid gap-3">
        {data.map((item) => (
          <div key={item.tag} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium text-ink">
                {formatMegaTag(item.tag)}
              </span>
              <span className="text-ink-muted tabular-nums">{item.count}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-pill bg-chip">
              <div
                className="h-full rounded-pill bg-accent transition-all duration-200"
                style={{ width: `${(item.count / maxCount) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DifficultyHistogram({ stats }: { stats: GlobalStats }) {
  const { bins, min, max, avg } = stats.difficultyDistribution;
  const maxBinCount = Math.max(...bins.map((b) => b.count));
  const chartHeight = 120;

  // Histogram hierarchy (Phase 4c polish): peak bin uses solid accent-dark
  // for emphasis so the tallest bar reads as "the mode" at a glance. Mid
  // bars use accent/accent-soft transitions; tail bins fade to chip so the
  // eye scans the distribution as a curve, not a wall of equal green.
  function barColor(count: number): string {
    if (count === 0) return "bg-chip";
    const ratio = count / maxBinCount;
    if (ratio >= 0.95) return "bg-[var(--color-accent-dark)]";
    if (ratio >= 0.7) return "bg-accent";
    if (ratio >= 0.45) return "bg-accent/70";
    if (ratio >= 0.2) return "bg-accent/45";
    return "bg-accent/25";
  }

  return (
    <div className="space-y-4">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Rozkład trudności (rating)
      </div>
      <div className="flex h-40 items-end gap-1">
        {bins.map((bin) => (
          <div
            key={bin.bin}
            className={`group relative flex-1 rounded-sm transition-colors hover:bg-[var(--color-accent-dark)] ${barColor(bin.count)}`}
            style={{
              height: `${Math.max(3, (bin.count / maxBinCount) * chartHeight)}px`,
            }}
          >
            <div className="pointer-events-none absolute -top-10 left-1/2 hidden -translate-x-1/2 rounded-sm bg-ink px-2 py-1 text-[10px] text-surface tabular-nums group-hover:block">
              {bin.bin}: {bin.count}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between border-t border-border pt-2 text-[10px] font-medium text-ink-subtle tabular-nums">
        <span>Min: {min}</span>
        <span className="text-ink-muted">Średnia: {avg}</span>
        <span>Max: {max}</span>
      </div>
    </div>
  );
}

export function SubTagStatList({ stats }: { stats: GlobalStats }) {
  const sortedTags = Object.values(stats.bySubTag).sort(
    (a, b) => b.count - a.count,
  );

  return (
    <div className="space-y-4">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Najczęstsze tematy (sub-tagi)
      </div>
      <div className="overflow-x-auto rounded-md border border-border bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-chip text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
            <tr>
              <th className="px-4 py-3">Temat</th>
              <th className="px-4 py-3 text-right">Zadań</th>
              <th className="px-4 py-3 text-right">Śr. Trudność</th>
              <th className="px-4 py-3 text-right">Punkty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sortedTags.map((tag) => (
              <tr key={tag.subTag} className="hover:bg-chip/60">
                <td className="px-4 py-3">
                  <div className="font-medium text-ink">
                    {formatSubTag(tag.subTag)}
                  </div>
                  <div className="text-[10px] text-ink-subtle">
                    {formatMegaTag(tag.megaTag)}
                  </div>
                </td>
                <td className="px-4 py-3 text-right text-ink-muted tabular-nums">
                  {tag.count}
                </td>
                <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">
                  {tag.avgDifficulty}
                </td>
                <td className="px-4 py-3 text-right text-ink-muted tabular-nums">
                  {tag.totalPoints}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TrendWidget({
  trends,
}: {
  trends: Array<{
    subTag: string;
    megaTag: string;
    ratio: number;
    recentAvg: number;
  }>;
}) {
  const topTrends = trends.filter((t) => t.recentAvg > 0.5).slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
        Trendy: Rosnąca obecność w ostatnich 3 latach
      </div>
      <div className="grid gap-3">
        {topTrends.map((trend) => (
          <div
            key={trend.subTag}
            className="flex items-center justify-between rounded-md border border-border bg-surface p-4"
          >
            <div className="min-w-0">
              <div className="truncate font-medium text-ink">
                {formatSubTag(trend.subTag as SubTag)}
              </div>
              <div className="text-xs text-ink-subtle">
                {formatMegaTag(trend.megaTag as MegaTag)}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-serif tabular-nums text-lg text-ok">
                +{Math.round((trend.ratio - 1) * 100)}%
              </div>
              <div className="text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
                wzrost częstotliwości
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
