import type { DifficultyClass, Level, MegaTag, SubTag, Task, TaskType } from "@/lib/types";

export type { DifficultyClass };

export const MEGA_TAG_LABELS: Record<MegaTag, string> = {
  Algebra: "Algebra",
  Dyskretna: "Kombinatoryka i prawdopodobieństwo",
  Funkcje_i_Ciągi: "Funkcje, ciągi i trygonometria",
  Geometria: "Geometria",
};

export const LEVEL_LABELS: Record<Level, string> = {
  PP: "Podstawa",
  PR: "Rozszerzenie",
};

export function levelLabel(level: Level): string {
  return LEVEL_LABELS[level];
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  closed_abcd: "Zamknięte ABCD",
  closed_tf: "Zamknięte P/F",
  open: "Otwarte",
};

export function formatMegaTag(megaTag: MegaTag): string {
  return MEGA_TAG_LABELS[megaTag];
}

export function formatSubTag(subTag: SubTag): string {
  const label = subTag.replaceAll("_", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatTaskType(taskType: TaskType): string {
  return TASK_TYPE_LABELS[taskType];
}

export function formatTaskTypeGroup(taskType: TaskType): string {
  return taskType === "open" ? "Otwarte" : "Zamknięte";
}

export function formatSolveRate(ckePercent: number): string {
  return `${ckePercent}% uczniów rozwiązało`;
}

// CKE statements arrive as `"Zadanie N. (0–M) <actual content>"`. Every
// surface that renders the title already shows the number and point total
// as separate chips/cells, so the prefix is pure noise. Strips leading
// "Zadanie N." / "Zadanie N.M." with optional "(0–M)" or "(0-M)" tail.
const TASK_PREFIX_RE = /^Zadanie\s+\d+(?:\.\d+)?\.?\s*(?:\(0[–-]\d+\))?\s*/;

export function stripTaskPrefix(title: string): string {
  return title.replace(TASK_PREFIX_RE, "").trim();
}

/**
 * Canonical task identity for headings, sr-only labels, and metadata.
 * Format locked [HUMAN] 2026-04-27: `PP 2024 Zadanie 5 (4 pkt)`.
 *
 * `pkt` reads as the Polish abbreviation for "punkty"; declension stays the
 * same regardless of count (1 pkt, 2 pkt, 5 pkt) so we don't need to
 * pluralise. `max_points` of 0 should not happen on real tasks but is
 * defensively rendered as `(0 pkt)` rather than blanking.
 */
export function formatTaskIdentity(task: {
  source_level: Level;
  source_year: number;
  number: string;
  max_points: number;
}): string {
  return `${task.source_level} ${task.source_year} Zadanie ${task.number} (${task.max_points} pkt)`;
}

const RATING_FLOOR = 800;
const RATING_CEIL = 2200;

export type DifficultyBandId = "all" | DifficultyClass;

export type DifficultyBand = {
  id: DifficultyClass;
  label: string;
  min: number;
  max: number;
};

// 0–100 score: 0 = najłatwiejsze, 100 = najtrudniejsze
export function difficultyTo100(rating: number): number {
  const pct = ((rating - RATING_FLOOR) / (RATING_CEIL - RATING_FLOOR)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

// difficulty_class is precomputed at load time via computePercentileClasses().
// Percentile bands within each level (PP and PR ranked separately by
// difficulty_rating): 0–15% very_easy, 15–40% easy, 40–70% medium,
// 70–90% hard, 90–100% very_hard.
export type DifficultyInput = { difficulty_class: DifficultyClass };

export function difficultyClass(input: DifficultyInput): DifficultyClass {
  return input.difficulty_class;
}

// Computes percentile-based difficulty class for every task within its level
// (PP and PR ranked separately). Pass the full task list — one call covers all.
export function computePercentileClasses(
  tasks: Pick<Task, "id" | "difficulty_rating" | "source_level">[],
): Map<string, DifficultyClass> {
  const result = new Map<string, DifficultyClass>();
  for (const level of ["PP", "PR"] as const) {
    const levelTasks = [...tasks.filter((t) => t.source_level === level)].sort(
      (a, b) => a.difficulty_rating - b.difficulty_rating,
    );
    const n = levelTasks.length;
    levelTasks.forEach((task, idx) => {
      const pct = n > 1 ? idx / (n - 1) : 0.5;
      let cls: DifficultyClass;
      if (pct < 0.15) cls = "very_easy";
      else if (pct < 0.4) cls = "easy";
      else if (pct < 0.7) cls = "medium";
      else if (pct < 0.9) cls = "hard";
      else cls = "very_hard";
      result.set(task.id, cls);
    });
  }
  return result;
}

const DIFFICULTY_LABELS: Record<DifficultyClass, string> = {
  very_easy: "bardzo łatwe",
  easy: "łatwe",
  medium: "średnie",
  hard: "trudne",
  very_hard: "bardzo trudne",
};

export function difficultyLabel(input: DifficultyInput): string {
  return DIFFICULTY_LABELS[difficultyClass(input)];
}

const DIFFICULTY_CLASS_COLORS: Record<DifficultyClass, string> = {
  very_easy: "#16a34a",
  easy: "#65a30d",
  medium: "#ca8a04",
  hard: "#c2410c",
  very_hard: "#b91c1c",
};

export function difficultyColor(input: DifficultyInput): string {
  return DIFFICULTY_CLASS_COLORS[difficultyClass(input)];
}

export function difficultyClassColor(cls: DifficultyClass): string {
  return DIFFICULTY_CLASS_COLORS[cls];
}

export const DIFFICULTY_BANDS: DifficultyBand[] = [
  { id: "very_easy", label: "Bardzo łatwe", min: RATING_FLOOR, max: 1079 },
  { id: "easy", label: "Łatwe", min: 1080, max: 1429 },
  { id: "medium", label: "Średnie", min: 1430, max: 1709 },
  { id: "hard", label: "Trudne", min: 1710, max: 1989 },
  { id: "very_hard", label: "Bardzo trudne", min: 1990, max: RATING_CEIL },
];

export function matchesDifficultyBand(
  input: DifficultyInput,
  band: DifficultyBandId,
): boolean {
  if (band === "all") return true;
  return difficultyClass(input) === band;
}
