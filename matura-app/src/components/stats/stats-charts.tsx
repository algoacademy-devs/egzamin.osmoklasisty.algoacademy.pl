import Link from "next/link";
import {
  difficultyLabel,
  difficultyTo100,
  formatMegaTag,
  formatSubTag,
  type DifficultyClass,
} from "@/lib/task-presentation";
import {
  getEasyPoints,
  getEverPresent,
  getMegaTagPointsPerArkusz,
  getPulapki,
  type GlobalStats,
  type TagStats,
} from "@/lib/stats";
import { ArrowRightIcon, SparkleIcon, TargetIcon } from "@/components/ui/icons";

/**
 * Stats charts — insight-first redesign (2026-04-27).
 *
 * Replaces raw-data widgets (Elo histogram, 3-year growth ratios, raw rating
 * tables) with student-facing insights. Source plan:
 * `/Users/mcjmk/.claude/plans/vivid-foraging-wreath.md`. Task file:
 * `docs/tasks/active/2026-04-27-stats-insights-redesign.md`.
 */

const HEADING_CLASS =
  "text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle";

function presentSolveRate(rate: number): { pct: number; tier: "ok" | "warn" | "bad" } {
  const pct = Math.round(rate);
  const tier: "ok" | "warn" | "bad" = pct >= 60 ? "ok" : pct >= 45 ? "warn" : "bad";
  return { pct, tier };
}

function difficultyChipClass(rate: number): string {
  // Higher cke_percent = lower difficulty (more students solve).
  // Mapping mirrors recommended-task-card tiers but inverted.
  if (rate >= 60) return "bg-ok text-surface";
  if (rate >= 45) return "bg-highlight text-ink";
  if (rate >= 30) return "bg-bad text-surface";
  return "bg-[#8b1538] text-surface";
}

/**
 * Sekcja 1 — "5 tematów, które są w każdej maturze".
 * Sub-tagi pojawiające się w KAŻDYM roku, top 5 po liczbie zadań.
 * Mobile: stack pionowy. Desktop (lg:): 3 kolumny.
 */
export function EverPresentCards({ stats }: { stats: GlobalStats }) {
  const items = getEverPresent(stats, 5);
  if (items.length === 0) return null;

  return (
    <section className="space-y-3" aria-labelledby="ever-present-heading">
      <div className="flex items-center gap-2">
        <TargetIcon className="text-accent" aria-hidden />
        <h2
          id="ever-present-heading"
          className="font-serif text-xl leading-tight text-ink"
        >
          5 pewniaków
        </h2>
        <span className="text-xs text-ink-subtle">w każdym arkuszu</span>
      </div>
      <div className="grid gap-2 lg:grid-cols-2">
        {items.map((item) => (
          <EverPresentCard key={item.subTag} item={item} />
        ))}
      </div>
    </section>
  );
}

function EverPresentCard({ item }: { item: TagStats }) {
  const solve = presentSolveRate(item.avgSolveRate);
  return (
    <Link
      href={`/zadania?sub_tag=${encodeURIComponent(item.subTag)}`}
      className="group flex items-center gap-3 rounded-md border border-border bg-surface px-4 py-3 transition hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <div className="min-w-0 flex-1">
        <div className="font-serif text-base leading-tight text-ink">
          {formatSubTag(item.subTag)}
        </div>
        <div className="text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
          {formatMegaTag(item.megaTag)}
        </div>
      </div>
      <span
        className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-pill px-2 py-0.5 text-[10px] font-medium tabular-nums ${difficultyChipClass(item.avgSolveRate)}`}
      >
        {solve.pct}%
      </span>
      <ArrowRightIcon
        width={16}
        height={16}
        className="shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
      />
    </Link>
  );
}

/**
 * Sekcja 2 — "Łatwe punkty".
 * Tematy z najwyższym avg_cke_percent (przy count >= 8).
 */
export function EasyPointsList({ stats }: { stats: GlobalStats }) {
  const items = getEasyPoints(stats, 8, 6);
  if (items.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="easy-points-heading">
      <div className="flex items-center gap-2">
        <SparkleIcon className="text-accent" aria-hidden />
        <h2
          id="easy-points-heading"
          className="font-serif text-xl leading-tight text-ink"
        >
          Łatwe punkty
        </h2>
      </div>
      <ul className="overflow-hidden rounded-md border border-border bg-surface">
        {items.map((item, idx) => (
          <li
            key={item.subTag}
            className={idx === items.length - 1 ? "" : "border-b border-border"}
          >
            <Link
              href={`/zadania?sub_tag=${encodeURIComponent(item.subTag)}`}
              className="group flex items-center gap-3 px-4 py-3 transition hover:bg-chip/40 focus-visible:bg-chip/60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium text-ink">{formatSubTag(item.subTag)}</div>
                <div className="text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
                  {formatMegaTag(item.megaTag)}
                </div>
              </div>
              <span className="shrink-0 font-serif text-lg tabular-nums text-ok">
                {Math.round(item.avgSolveRate)}%
              </span>
              <ArrowRightIcon
                width={16}
                height={16}
                className="shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Sekcja 3 — "Pułapki".
 * Tematy z najniższym avg_cke_percent (przy count >= 8). Akcent ostrzegawczy.
 */
export function PulapkiList({ stats }: { stats: GlobalStats }) {
  const items = getPulapki(stats, 8, 6);
  if (items.length === 0) return null;
  return (
    <section className="space-y-3" aria-labelledby="pulapki-heading">
      <h2
        id="pulapki-heading"
        className="font-serif text-xl leading-tight text-ink"
      >
        Pułapki
      </h2>
      <ul className="overflow-hidden rounded-md border-l-2 border-warn bg-surface">
        {items.map((item, idx) => {
          const heavy = item.totalPoints >= 50;
          return (
            <li
              key={item.subTag}
              className={idx === items.length - 1 ? "" : "border-b border-border"}
            >
              <Link
                href={`/zadania?sub_tag=${encodeURIComponent(item.subTag)}`}
                className="group flex items-center gap-3 px-4 py-3 transition hover:bg-chip/40 focus-visible:bg-chip/60 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-medium text-ink">
                    {heavy ? (
                      <span
                        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-bad"
                        aria-label="duża waga punktowa"
                        title="duża waga punktowa (≥50 pkt)"
                      />
                    ) : null}
                    {formatSubTag(item.subTag)}
                  </div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
                    {formatMegaTag(item.megaTag)}
                  </div>
                </div>
                <span className="shrink-0 font-serif text-lg tabular-nums text-bad">
                  {Math.round(item.avgSolveRate)}%
                </span>
                <ArrowRightIcon
                  width={16}
                  height={16}
                  className="shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-bad"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Sekcja 4 — "Z czego składa się arkusz".
 * Średnia liczba punktów per mega_tag w jednym arkuszu.
 */
export function PointsPerArkuszChart({ stats }: { stats: GlobalStats }) {
  const items = getMegaTagPointsPerArkusz(stats);
  const maxAvg = Math.max(...items.map((i) => i.avgPointsPerArkusz), 1);
  const totalAvg = items.reduce((sum, i) => sum + i.avgPointsPerArkusz, 0);

  void totalAvg;
  return (
    <section className="space-y-3" aria-labelledby="points-per-arkusz-heading">
      <h2
        id="points-per-arkusz-heading"
        className="font-serif text-xl leading-tight text-ink"
      >
        Z czego składa się arkusz
      </h2>
      <div className="grid gap-3 rounded-md border border-border bg-surface p-4">
        {items.map((item) => (
          <div key={item.megaTag} className="space-y-1">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-ink">
                {formatMegaTag(item.megaTag)}
              </span>
              <span className="tabular-nums text-ink-muted">
                <span className="font-serif text-lg text-ink">
                  {Math.round(item.avgPointsPerArkusz)}
                </span>{" "}
                <span className="text-xs">pkt</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-pill bg-chip">
              <div
                className="h-full rounded-pill bg-accent transition-all"
                style={{ width: `${(item.avgPointsPerArkusz / maxAvg) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Sekcja 6 — pełna tabela 22 sub-tagów (reference).
 * Sortowanie: częstotliwość DESC, potem count DESC.
 */
export function SubTagStatList({ stats }: { stats: GlobalStats }) {
  const sortedTags = Object.values(stats.bySubTag).sort((a, b) => {
    if (b.yearsAppeared !== a.yearsAppeared) {
      return b.yearsAppeared - a.yearsAppeared;
    }
    return b.count - a.count;
  });

  return (
    <details className="group rounded-md border border-border bg-surface">
      <summary
        id="all-tags-heading"
        className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <span>
          <span className="font-serif text-base text-ink">Wszystkie tematy</span>{" "}
          <span className="text-xs text-ink-subtle">({sortedTags.length})</span>
        </span>
        <span
          aria-hidden="true"
          className="text-xs text-ink-subtle transition-transform group-open:rotate-90"
        >
          ▶
        </span>
      </summary>
      <div className="overflow-x-auto border-t border-border">
        <table className="min-w-full text-left text-sm">
          <thead className={`bg-chip ${HEADING_CLASS}`}>
            <tr>
              <th className="px-4 py-3">Temat</th>
              <th className="px-4 py-3 text-right">Częstotliwość</th>
              <th className="px-4 py-3 text-right">Trudność</th>
              <th className="px-4 py-3 text-right">Zadań · Punkty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sortedTags.map((tag) => {
              const freqPct = Math.round((tag.yearsAppeared / stats.totalYears) * 100);
              // Average difficulty rating across this sub-tag's tasks.
              // Compose a synthetic input so we can reuse difficultyLabel/100
              // helpers from task-presentation. We don't have per-tag
              // cke_percent here (we have avgSolveRate ≈ avg cke_percent), so
              // we fake the input — class falls back to PP rating-based bins
              // since we set source_level=PP.
              const score = difficultyTo100(tag.avgDifficulty);
              const diffCls: DifficultyClass =
                score < 15
                  ? "very_easy"
                  : score < 40
                    ? "easy"
                    : score < 70
                      ? "medium"
                      : score < 90
                        ? "hard"
                        : "very_hard";
              const label = difficultyLabel({ difficulty_class: diffCls });
              return (
                <tr key={tag.subTag} className="hover:bg-chip/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">
                      {formatSubTag(tag.subTag)}
                    </div>
                    <div className="text-[10px] text-ink-subtle">
                      {formatMegaTag(tag.megaTag)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className="font-medium text-ink">{freqPct}%</span>
                    <div className="text-[10px] text-ink-subtle">
                      {tag.yearsAppeared}/{stats.totalYears} lat
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className="font-medium text-ink">{score}</span>
                    <span className="text-ink-subtle">/100</span>
                    <div className="text-[10px] text-ink-subtle">{label}</div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink-muted">
                    <span className="font-medium text-ink">{tag.count}</span>
                    <span className="text-ink-subtle"> · </span>
                    <span className="font-medium text-ink">{tag.totalPoints}</span>
                    <span className="text-ink-subtle"> pkt</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
