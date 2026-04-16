"use client";

import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import type { GlobalStats } from "@/lib/stats";
import type { MegaTag, SubTag } from "@/lib/types";

export function MegaTagChart({ stats }: { stats: GlobalStats }) {
  const data = Object.entries(stats.byMegaTag).map(([tag, count]) => ({
    tag: tag as MegaTag,
    count,
  }));
  const maxCount = Math.max(...data.map((d) => d.count));

  return (
    <div className="space-y-4">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
        Liczba zadań według działu
      </div>
      <div className="grid gap-3">
        {data.map((item) => (
          <div key={item.tag} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium text-zinc-950">{formatMegaTag(item.tag)}</span>
              <span className="text-zinc-500">{item.count}</span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full rounded-full bg-sky-600 transition-all duration-500"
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

  return (
    <div className="space-y-4">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
        Rozkład trudności (rating)
      </div>
      <div className="flex h-40 items-end gap-1">
        {bins.map((bin) => (
          <div
            key={bin.bin}
            className="group relative flex-1 bg-amber-400/80 transition-all hover:bg-amber-500"
            style={{ height: `${(bin.count / maxBinCount) * chartHeight}px` }}
          >
            <div className="absolute -top-10 left-1/2 hidden -translate-x-1/2 rounded bg-zinc-900 px-2 py-1 text-[10px] text-white group-hover:block">
              {bin.bin}: {bin.count}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between border-t border-zinc-200 pt-2 text-[10px] font-medium text-zinc-400">
        <span>Min: {min}</span>
        <span className="text-zinc-600">Średnia: {avg}</span>
        <span>Max: {max}</span>
      </div>
    </div>
  );
}

export function SubTagStatList({ stats }: { stats: GlobalStats }) {
  const sortedTags = Object.values(stats.bySubTag).sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-4">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
        Najczęstsze tematy (sub-tagi)
      </div>
      <div className="overflow-x-auto rounded-[1.5rem] border border-zinc-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Temat</th>
              <th className="px-4 py-3 font-semibold text-right">Zadań</th>
              <th className="px-4 py-3 font-semibold text-right">Śr. Trudność</th>
              <th className="px-4 py-3 font-semibold text-right">Punkty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {sortedTags.map((tag) => (
              <tr key={tag.subTag} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <div className="font-medium text-zinc-950">{formatSubTag(tag.subTag)}</div>
                  <div className="text-[10px] text-zinc-400">{formatMegaTag(tag.megaTag)}</div>
                </td>
                <td className="px-4 py-3 text-right text-zinc-700">{tag.count}</td>
                <td className="px-4 py-3 text-right font-medium text-zinc-900">{tag.avgDifficulty}</td>
                <td className="px-4 py-3 text-right text-zinc-500">{tag.totalPoints}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TrendWidget({ trends }: { trends: Array<{ subTag: string; megaTag: string; ratio: number; recentAvg: number }> }) {
  const topTrends = trends.filter(t => t.recentAvg > 0.5).slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
        Trendy: Rosnąca obecność w ostatnich 3 latach
      </div>
      <div className="grid gap-3">
        {topTrends.map((trend) => (
          <div key={trend.subTag} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm border border-zinc-100">
            <div>
              <div className="font-semibold text-zinc-950">{formatSubTag(trend.subTag as SubTag)}</div>
              <div className="text-xs text-zinc-400">{formatMegaTag(trend.megaTag as MegaTag)}</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-emerald-600">+{Math.round((trend.ratio - 1) * 100)}%</div>
              <div className="text-[10px] text-zinc-400 text-uppercase">wzrost częstotliwości</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
