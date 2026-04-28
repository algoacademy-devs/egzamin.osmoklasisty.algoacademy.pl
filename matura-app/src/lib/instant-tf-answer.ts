/**
 * Prawda/Fałsz instant tasks use `answer_key` like "FF" or "PF / FP"
 * (Wersja A / B). All versions must be the same length, only P and F.
 */

export function parseInstantTfAnswerVersions(
  answerKey: string,
): string[] | null {
  const parts = answerKey.split(" / ").map((s) => s.trim().toUpperCase());
  if (parts.length === 0) return null;
  const n = parts[0]!.length;
  if (n === 0) return null;
  for (const p of parts) {
    if (p.length !== n) return null;
    for (const ch of p) {
      if (ch !== "P" && ch !== "F") return null;
    }
  }
  return parts;
}

/** Human-readable spacing between P/F chars for summaries. */
export function formatTfKeyForSummary(s: string): string {
  return [...s].join(" – ");
}
