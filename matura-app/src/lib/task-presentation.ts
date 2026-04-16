import type { Level, MegaTag, SubTag, TaskType } from "@/lib/types";

export const MEGA_TAG_LABELS: Record<MegaTag, string> = {
  Algebra: "Algebra",
  Dyskretna: "Dyskretna",
  Funkcje_i_Ciągi: "Funkcje i ciągi",
  Geometria: "Geometria",
};

export const LEVEL_LABELS: Record<Level, string> = {
  PP: "PP",
  PR: "PR",
};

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

const RATING_FLOOR = 800;
const RATING_CEIL = 2200;

export type DifficultyClass = "easy" | "medium" | "hard" | "extreme";

export type DifficultyBandId = "all" | DifficultyClass;

export type DifficultyBand = {
  id: DifficultyClass;
  label: string;
  min: number;
  max: number;
};

// 0–100 score: 0 = łatwiejsze, 100 = najtrudniejsze
export function difficultyTo100(rating: number): number {
  const pct = ((rating - RATING_FLOOR) / (RATING_CEIL - RATING_FLOOR)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function difficultyClass(rating: number): DifficultyClass {
  const score = difficultyTo100(rating);
  if (score < 30) return "easy";
  if (score < 60) return "medium";
  if (score < 85) return "hard";
  return "extreme";
}

const DIFFICULTY_LABELS: Record<DifficultyClass, string> = {
  easy: "łatwe",
  medium: "średnie",
  hard: "trudne",
  extreme: "bardzo trudne",
};

export function difficultyLabel(rating: number): string {
  return DIFFICULTY_LABELS[difficultyClass(rating)];
}

// Smooth green → terracotta hue based on 0-100 score.
export function difficultyColor(rating: number): string {
  const score = difficultyTo100(rating);
  const hue = 130 - score * 1.3; // 130 (green) → 0 (red)
  const sat = score < 30 ? 80 : score < 60 ? 75 : 85;
  const lit = score < 30 ? 35 : score < 60 ? 38 : 40;
  return `hsl(${hue.toFixed(0)} ${sat}% ${lit}%)`;
}

const DIFFICULTY_CLASS_COLORS: Record<DifficultyClass, string> = {
  easy: "#16a34a",
  medium: "#ca8a04",
  hard: "#ea580c",
  extreme: "#dc2626",
};

export function difficultyClassColor(cls: DifficultyClass): string {
  return DIFFICULTY_CLASS_COLORS[cls];
}

export const DIFFICULTY_BANDS: DifficultyBand[] = [
  { id: "easy", label: "Łatwe", min: RATING_FLOOR, max: 1219 },
  { id: "medium", label: "Średnie", min: 1220, max: 1639 },
  { id: "hard", label: "Trudne", min: 1640, max: 1989 },
  { id: "extreme", label: "Bardzo trudne", min: 1990, max: RATING_CEIL },
];

export function matchesDifficultyBand(
  rating: number,
  band: DifficultyBandId,
): boolean {
  if (band === "all") return true;
  return difficultyClass(rating) === band;
}
