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

export type DifficultyTier = {
  id: DifficultyBandId;
  accentClassName: string;
  badgeClassName: string;
  glowClassName: string;
  label: string;
};

export type DifficultyBandId =
  | "below-1200"
  | "1200-1399"
  | "1400-1599"
  | "1600-1899"
  | "1900-1999"
  | "2000-plus";

const DIFFICULTY_TIERS: Array<{
  min: number;
  tier: DifficultyTier;
}> = [
  {
    min: 2000,
    tier: {
      id: "2000-plus",
      accentClassName: "text-orange-700",
      badgeClassName: "border-orange-200 bg-orange-50 text-orange-700",
      glowClassName:
        "border-orange-200 bg-[linear-gradient(135deg,rgba(255,237,213,0.95),rgba(255,255,255,0.95))]",
      label: "master",
    },
  },
  {
    min: 1900,
    tier: {
      id: "1900-1999",
      accentClassName: "text-fuchsia-700",
      badgeClassName: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700",
      glowClassName:
        "border-fuchsia-200 bg-[linear-gradient(135deg,rgba(250,232,255,0.95),rgba(255,255,255,0.95))]",
      label: "candidate master",
    },
  },
  {
    min: 1600,
    tier: {
      id: "1600-1899",
      accentClassName: "text-blue-700",
      badgeClassName: "border-blue-200 bg-blue-50 text-blue-700",
      glowClassName:
        "border-blue-200 bg-[linear-gradient(135deg,rgba(219,234,254,0.95),rgba(255,255,255,0.95))]",
      label: "expert",
    },
  },
  {
    min: 1400,
    tier: {
      id: "1400-1599",
      accentClassName: "text-cyan-700",
      badgeClassName: "border-cyan-200 bg-cyan-50 text-cyan-700",
      glowClassName:
        "border-cyan-200 bg-[linear-gradient(135deg,rgba(207,250,254,0.95),rgba(255,255,255,0.95))]",
      label: "specialist",
    },
  },
  {
    min: 1200,
    tier: {
      id: "1200-1399",
      accentClassName: "text-emerald-700",
      badgeClassName: "border-emerald-200 bg-emerald-50 text-emerald-700",
      glowClassName:
        "border-emerald-200 bg-[linear-gradient(135deg,rgba(209,250,229,0.95),rgba(255,255,255,0.95))]",
      label: "pupil",
    },
  },
  {
    min: 0,
    tier: {
      id: "below-1200",
      accentClassName: "text-slate-600",
      badgeClassName: "border-slate-200 bg-slate-100 text-slate-600",
      glowClassName:
        "border-slate-200 bg-[linear-gradient(135deg,rgba(241,245,249,0.95),rgba(255,255,255,0.95))]",
      label: "newbie",
    },
  },
];

export function getDifficultyTier(rating: number): DifficultyTier {
  return (
    DIFFICULTY_TIERS.find((entry) => rating >= entry.min)?.tier ??
    DIFFICULTY_TIERS[DIFFICULTY_TIERS.length - 1]!.tier
  );
}

export function getDifficultyBands(): DifficultyTier[] {
  return DIFFICULTY_TIERS.map((entry) => entry.tier);
}

export function matchesDifficultyBand(
  rating: number,
  difficultyBand: DifficultyBandId | "all",
): boolean {
  if (difficultyBand === "all") {
    return true;
  }

  return getDifficultyTier(rating).id === difficultyBand;
}
