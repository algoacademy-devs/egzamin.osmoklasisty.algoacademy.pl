import type { MegaTag, SubTag, TaskListItem, Level } from "./types";

export interface TagStats {
  megaTag: MegaTag;
  subTag: SubTag;
  count: number;
  avgDifficulty: number;
  avgSolveRate: number;
  totalPoints: number;
  byYear: Record<number, number>;
  byLevel: Record<Level, number>;
  yearsAppeared: number;
}

export interface MegaTagAggregate {
  megaTag: MegaTag;
  count: number;
  totalPoints: number;
  avgPointsPerArkusz: number;
}

export interface GlobalStats {
  totalTasks: number;
  totalArkusze: number;
  totalYears: number;
  byMegaTag: Record<MegaTag, number>;
  byMegaTagPoints: Record<MegaTag, number>;
  bySubTag: Record<SubTag, TagStats>;
  byYear: Record<number, number>;
}

export function computeStats(tasks: TaskListItem[]): GlobalStats {
  const byMegaTag: Record<MegaTag, number> = {
    Algebra: 0,
    Funkcje_i_Ciągi: 0,
    Geometria: 0,
    Dyskretna: 0,
  };
  const byMegaTagPoints: Record<MegaTag, number> = {
    Algebra: 0,
    Funkcje_i_Ciągi: 0,
    Geometria: 0,
    Dyskretna: 0,
  };

  const bySubTag: Record<string, TagStats> = {};
  const byYear: Record<number, number> = {};
  const arkuszKeys = new Set<string>();

  for (const task of tasks) {
    byMegaTag[task.mega_tag]++;
    byMegaTagPoints[task.mega_tag] += task.max_points;

    byYear[task.source_year] = (byYear[task.source_year] ?? 0) + 1;
    arkuszKeys.add(`${task.source_year}_${task.source_level}`);

    if (!bySubTag[task.sub_tag]) {
      bySubTag[task.sub_tag] = {
        megaTag: task.mega_tag,
        subTag: task.sub_tag,
        count: 0,
        avgDifficulty: 0,
        avgSolveRate: 0,
        totalPoints: 0,
        byYear: {},
        byLevel: { PP: 0, PR: 0 },
        yearsAppeared: 0,
      };
    }
    const s = bySubTag[task.sub_tag]!;
    s.count++;
    s.avgDifficulty += task.difficulty_rating;
    s.avgSolveRate += task.cke_percent;
    s.totalPoints += task.max_points;
    s.byYear[task.source_year] = (s.byYear[task.source_year] ?? 0) + 1;
    s.byLevel[task.source_level]++;
  }

  for (const subTag in bySubTag) {
    const s = bySubTag[subTag]!;
    s.avgDifficulty = Math.round(s.avgDifficulty / s.count);
    s.avgSolveRate = Math.round((s.avgSolveRate / s.count) * 10) / 10;
    s.yearsAppeared = Object.keys(s.byYear).length;
  }

  return {
    totalTasks: tasks.length,
    totalArkusze: arkuszKeys.size,
    totalYears: Object.keys(byYear).length,
    byMegaTag,
    byMegaTagPoints,
    bySubTag: bySubTag as Record<SubTag, TagStats>,
    byYear,
  };
}

// Sub-tagi pojawiające się w KAŻDYM roku, posortowane po liczbie zadań DESC.
// Dla maturzysty: "tych nie pominiesz".
export function getEverPresent(stats: GlobalStats, topN = 5): TagStats[] {
  return Object.values(stats.bySubTag)
    .filter((s) => s.yearsAppeared === stats.totalYears)
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);
}

// Łatwe punkty: count >= minCount, sorted by avgSolveRate DESC.
// Dla maturzysty: "ucz się tego pierwszego — pewne punkty".
export function getEasyPoints(
  stats: GlobalStats,
  minCount = 8,
  topN = 6,
): TagStats[] {
  return Object.values(stats.bySubTag)
    .filter((s) => s.count >= minCount)
    .sort((a, b) => b.avgSolveRate - a.avgSolveRate)
    .slice(0, topN);
}

// Pułapki: count >= minCount, sorted by avgSolveRate ASC.
// Dla maturzysty: "uważaj — mało osób to rozwiązuje".
export function getPulapki(
  stats: GlobalStats,
  minCount = 8,
  topN = 6,
): TagStats[] {
  return Object.values(stats.bySubTag)
    .filter((s) => s.count >= minCount)
    .sort((a, b) => a.avgSolveRate - b.avgSolveRate)
    .slice(0, topN);
}

// Średnia liczba punktów per mega_tag w jednym arkuszu — pokazuje gdzie
// inwestować czas. Sortowane DESC po wadze punktowej.
export function getMegaTagPointsPerArkusz(
  stats: GlobalStats,
): MegaTagAggregate[] {
  const tags: MegaTag[] = ["Funkcje_i_Ciągi", "Geometria", "Algebra", "Dyskretna"];
  return tags
    .map((megaTag) => {
      const totalPoints = stats.byMegaTagPoints[megaTag] ?? 0;
      const count = stats.byMegaTag[megaTag] ?? 0;
      const avgPointsPerArkusz =
        stats.totalArkusze > 0
          ? Math.round((totalPoints / stats.totalArkusze) * 10) / 10
          : 0;
      return { megaTag, count, totalPoints, avgPointsPerArkusz };
    })
    .sort((a, b) => b.avgPointsPerArkusz - a.avgPointsPerArkusz);
}
