import type { Level, MegaTag, SubTag, TaskType } from "@/lib/types";

export const MEGA_TAG_LABELS: Record<MegaTag, string> = {
  Algebra: "Algebra",
  Dyskretna: "Kombinatoryka i prawdopodobieństwo",
  Funkcje_i_Ciągi: "Funkcje, ciągi i trygonometria",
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

// CKE statements arrive as `"Zadanie N. (0–M) <actual content>"`. Every
// surface that renders the title already shows the number and point total
// as separate chips/cells, so the prefix is pure noise. Strips leading
// "Zadanie N." / "Zadanie N.M." with optional "(0–M)" or "(0-M)" tail.
const TASK_PREFIX_RE = /^Zadanie\s+\d+(?:\.\d+)?\.?\s*(?:\(0[–-]\d+\))?\s*/;

export function stripTaskPrefix(title: string): string {
  return title.replace(TASK_PREFIX_RE, "").trim();
}

const RATING_FLOOR = 800;
const RATING_CEIL = 2200;

export type DifficultyClass = "very_easy" | "easy" | "medium" | "hard" | "very_hard";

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

export function difficultyClass(rating: number): DifficultyClass {
  const score = difficultyTo100(rating);
  if (score < 20) return "very_easy";
  if (score < 45) return "easy";
  if (score < 65) return "medium";
  if (score < 85) return "hard";
  return "very_hard";
}

const DIFFICULTY_LABELS: Record<DifficultyClass, string> = {
  very_easy: "bardzo łatwe",
  easy: "łatwe",
  medium: "średnie",
  hard: "trudne",
  very_hard: "bardzo trudne",
};

export function difficultyLabel(rating: number): string {
  return DIFFICULTY_LABELS[difficultyClass(rating)];
}

const DIFFICULTY_CLASS_COLORS: Record<DifficultyClass, string> = {
  very_easy: "#16a34a",
  easy: "#65a30d",
  medium: "#ca8a04",
  hard: "#c2410c",
  very_hard: "#b91c1c",
};

export function difficultyColor(rating: number): string {
  return DIFFICULTY_CLASS_COLORS[difficultyClass(rating)];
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
  rating: number,
  band: DifficultyBandId,
): boolean {
  if (band === "all") return true;
  return difficultyClass(rating) === band;
}
