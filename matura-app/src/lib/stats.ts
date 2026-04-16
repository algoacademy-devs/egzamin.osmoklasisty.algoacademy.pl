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
}

export interface GlobalStats {
  totalTasks: number;
  byMegaTag: Record<MegaTag, number>;
  bySubTag: Record<SubTag, TagStats>;
  byYear: Record<number, number>;
  difficultyDistribution: {
    min: number;
    max: number;
    avg: number;
    bins: { bin: number; count: number }[];
  };
}

export function computeStats(tasks: TaskListItem[]): GlobalStats {
  const byMegaTag: Record<MegaTag, number> = {
    Algebra: 0,
    Funkcje_i_Ciągi: 0,
    Geometria: 0,
    Dyskretna: 0,
  };

  const bySubTag: Record<string, TagStats> = {};
  const byYear: Record<number, number> = {};

  let minDiff = Infinity;
  let maxDiff = -Infinity;
  let sumDiff = 0;

  for (const task of tasks) {
    // Mega Tag
    byMegaTag[task.mega_tag]++;

    // Year
    byYear[task.source_year] = (byYear[task.source_year] ?? 0) + 1;

    // Sub Tag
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
      };
    }
    const s = bySubTag[task.sub_tag]!;
    s.count++;
    s.avgDifficulty += task.difficulty_rating;
    s.avgSolveRate += task.cke_percent;
    s.totalPoints += task.max_points;
    s.byYear[task.source_year] = (s.byYear[task.source_year] ?? 0) + 1;
    s.byLevel[task.source_level]++;

    // Difficulty range
    if (task.difficulty_rating < minDiff) minDiff = task.difficulty_rating;
    if (task.difficulty_rating > maxDiff) maxDiff = task.difficulty_rating;
    sumDiff += task.difficulty_rating;
  }

  // Finalize averages
  for (const subTag in bySubTag) {
    const s = bySubTag[subTag]!;
    s.avgDifficulty = Math.round(s.avgDifficulty / s.count);
    s.avgSolveRate = Math.round((s.avgSolveRate / s.count) * 10) / 10;
  }

  // Difficulty Bins (100-point increments)
  const binSize = 100;
  const binMap = new Map<number, number>();
  for (const task of tasks) {
    const bin = Math.floor(task.difficulty_rating / binSize) * binSize;
    binMap.set(bin, (binMap.get(bin) ?? 0) + 1);
  }

  const sortedBins = Array.from(binMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([bin, count]) => ({ bin, count }));

  return {
    totalTasks: tasks.length,
    byMegaTag,
    bySubTag: bySubTag as Record<SubTag, TagStats>,
    byYear,
    difficultyDistribution: {
      min: minDiff,
      max: maxDiff,
      avg: Math.round(sumDiff / tasks.length),
      bins: sortedBins,
    },
  };
}

export function getTrends(stats: GlobalStats) {
  const years = Object.keys(stats.byYear).map(Number).sort((a, b) => a - b);
  const recentYears = years.slice(-3);

  const subTags = Object.values(stats.bySubTag);
  
  // Growth: average count in recent years vs all years
  const trends = subTags.map(s => {
    let recentSum = 0;
    for (const y of recentYears) {
      recentSum += s.byYear[y] ?? 0;
    }
    const recentAvg = recentSum / recentYears.length;
    const globalAvg = s.count / years.length;
    
    return {
      subTag: s.subTag,
      megaTag: s.megaTag,
      recentAvg,
      globalAvg,
      ratio: globalAvg > 0 ? recentAvg / globalAvg : 0,
    };
  });

  return trends.sort((a, b) => b.ratio - a.ratio);
}
