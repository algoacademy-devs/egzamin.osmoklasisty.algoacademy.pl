import type { Task } from "@/lib/types";

/**
 * PR „wpisz cyfry w kratki” tasks: three digits, 2 pkt all-or-nothing in CKE zasady.
 * Instant local check (no AI) — answers from `answer_key` except known scraper gaps
 * and PR 2019 (multiple accepted encodings).
 */
const INSTANT_THREE_DIGIT_TASK_IDS = new Set<string>([
  "matura_pr_2015_06",
  "matura_pr_2016_06",
  "matura_pr_2017_05",
  "matura_pr_2018_05",
  "matura_pr_2019_05",
  "matura_pr_2020_05",
  "matura_pr_2021_05",
  "matura_pr_2022_05",
]);

const ANSWER_OVERRIDES: Record<string, readonly string[]> = {
  /** CKE: any of the cyclic digit triplets from the official rubric. */
  matura_pr_2019_05: ["952", "523", "238", "380", "809", "095"],
  /** Scraper left `answer_key` blank; rubric shows 9 5 5. */
  matura_pr_2020_05: ["955"],
};

export function getInstantThreeDigitAcceptedAnswers(
  task: Task,
): readonly string[] | null {
  if (!INSTANT_THREE_DIGIT_TASK_IDS.has(task.id)) return null;
  const override = ANSWER_OVERRIDES[task.id];
  if (override) return override;
  const k = task.answer_key.trim();
  if (/^\d{3}$/.test(k)) return [k];
  return null;
}

/** Polish summary for the instant result card (matches ABCD tone). */
export function instantThreeDigitSummary(
  correct: boolean,
  accepted: readonly string[],
): string {
  if (correct) {
    if (accepted.length === 1) {
      return `Prawidłowa odpowiedź: ${accepted[0]}.`;
    }
    return "Prawidłowe zakodowanie cyfr (zgodnie z zasadami CKE).";
  }
  if (accepted.length === 1) {
    return `Błąd — prawidłowa odpowiedź to ${accepted[0]}.`;
  }
  return "Błąd — ta kolejność cyfr nie jest na liście poprawnych kodowań w zasadach CKE.";
}
