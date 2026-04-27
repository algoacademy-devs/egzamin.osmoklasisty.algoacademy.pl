/**
 * Heuristic parser for CKE grading rubrics ("zasady oceniania").
 *
 * Two formats are supported:
 *   - Modern (2021+): `X pkt – opis` (single line per tier).
 *   - Older (2015-2020): `Zdający otrzymuje ........ X p.\n gdy <opis>`.
 *
 * Returns ordered tiers (highest first). Returns `null` when the rubric is
 * unparseable, when fewer than 2 unique tiers are found, or when the highest
 * tier does not match `maxPoints`. Callers (SelfGradeForm) treat `null` as a
 * cue to fall back to plain rubric text rendering — the parser is enhancement
 * only, not load-bearing.
 *
 * Pure function. Zero deps. Safe to use in client and server components.
 */

export interface RubricTier {
  /** Points for this tier (0..maxPoints). */
  points: number;
  /** First line of the tier description, trimmed; cap at 250 chars. */
  description: string;
}

const MAX_DESC_LEN = 250;

/**
 * Parse a CKE grading rubric into ordered tiers.
 *
 * @param rubric Raw rubric text (full `grading_rubric` field from the task JSON).
 * @param maxPoints Task `max_points`. Tiers with `points > maxPoints` are dropped;
 *                  tiers with `points < 0` are impossible (regex matches `\d+`).
 * @returns Tiers sorted descending by points, or `null` when unparseable.
 */
export function parseTieredRubric(
  rubric: string | null | undefined,
  maxPoints: number,
): RubricTier[] | null {
  if (!rubric || maxPoints < 2) return null;

  const tierMap = new Map<number, string>();

  // Format A (2021+): "X pkt – opis", "X pkt - opis", "X pkt: opis", etc.
  // Allowed point keywords: pkt, p., p, punkt, punkty, punktów.
  // Allowed separators: en-dash, em-dash, hyphen, colon.
  // Leading bullet/whitespace tolerated.
  const newFmt =
    /^[\s•·*\-]*(\d+)\s*(?:pkt|p\.?|punkt(?:y|ów)?)\s*[–\-—:]\s*(.+?)$/gim;
  for (const m of rubric.matchAll(newFmt)) {
    const ptsStr = m[1];
    const descRaw = m[2];
    if (ptsStr === undefined || descRaw === undefined) continue;
    const pts = Number.parseInt(ptsStr, 10);
    if (!Number.isFinite(pts) || pts < 0 || pts > maxPoints) continue;
    if (tierMap.has(pts)) continue;
    const desc = descRaw.trim();
    if (!desc) continue;
    tierMap.set(pts, desc.slice(0, MAX_DESC_LEN));
  }

  // Format B (2015-2020): "Zdający otrzymuje ........ X p.\n gdy <opis>"
  // The dotted line varies in length; we tolerate up to 200 chars between
  // "Zdają..." and the points marker (some rubrics also include "Zdający może
  // otrzymać" variants that we still want to capture).
  const oldFmt =
    /Zdają[^.\n]{0,200}\.{2,}\s*(\d+)\s*p\.?\s*\n?\s*(?:gdy[:\s]*)?(.{0,200})/gi;
  for (const m of rubric.matchAll(oldFmt)) {
    const ptsStr = m[1];
    const descRaw = m[2];
    if (ptsStr === undefined) continue;
    const pts = Number.parseInt(ptsStr, 10);
    if (!Number.isFinite(pts) || pts < 0 || pts > maxPoints) continue;
    if (tierMap.has(pts)) continue;
    // Keep first chunk up to a newline / "albo" alternative / sentence break.
    const firstChunk = (descRaw ?? "")
      .split(/\n|\balbo\b|\.\s/i)[0]
      ?.trim();
    if (!firstChunk) continue;
    tierMap.set(pts, firstChunk.slice(0, MAX_DESC_LEN));
  }

  // Validation: at least 2 unique tiers AND the top tier must be `maxPoints`.
  if (tierMap.size < 2) return null;
  if (!tierMap.has(maxPoints)) return null;

  return Array.from(tierMap.entries())
    .sort(([a], [b]) => b - a)
    .map(([points, description]) => ({ points, description }));
}

export interface RubricBlock {
  /** Points for this tier (0..maxPoints). */
  points: number;
  /** First-line description (after "X pkt – ", trimmed; cap 250). */
  headline: string;
  /** Continuation lines until next "N pkt – " marker or end of rubric.
   *  Includes "ALBO" alternatives and example lines. Empty when tier is one-liner. */
  body: string[];
}

/**
 * Slice a CKE rubric into per-tier blocks (full content, not just headline).
 *
 * Used for structured rendering: each tier becomes a card with header
 * (`X pkt`) + main text + alternatives. Returns null when zero tiers found
 * (callers fall back to plain `<pre>` of full rubric).
 *
 * Unlike `parseTieredRubric`, this preserves the entire multi-line block
 * for each tier — including "ALBO" alternatives and inline math examples.
 */
export function parseRubricBlocks(
  rubric: string | null | undefined,
  maxPoints: number,
): RubricBlock[] | null {
  if (!rubric || maxPoints < 2) return null;

  const lines = rubric.split("\n");
  const tierStart = /^[\s•·*\-]*(\d+)\s*(?:pkt|p\.?|punkt(?:y|ów)?)\s*[–\-—:]\s*(.*)$/i;

  const matches: Array<{ idx: number; points: number; headline: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i]?.match(tierStart);
    if (!m) continue;
    const ptsStr = m[1];
    const headlineRaw = m[2];
    if (ptsStr === undefined || headlineRaw === undefined) continue;
    const pts = Number.parseInt(ptsStr, 10);
    if (!Number.isFinite(pts) || pts < 0 || pts > maxPoints) continue;
    if (matches.some((x) => x.points === pts)) continue;
    matches.push({ idx: i, points: pts, headline: headlineRaw.trim().slice(0, MAX_DESC_LEN) });
  }

  if (matches.length === 0) return null;

  const blocks: RubricBlock[] = [];
  for (let k = 0; k < matches.length; k++) {
    const cur = matches[k]!;
    const nextIdx = matches[k + 1]?.idx ?? lines.length;
    const body = lines
      .slice(cur.idx + 1, nextIdx)
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    blocks.push({ points: cur.points, headline: cur.headline, body });
  }

  return blocks.sort((a, b) => b.points - a.points);
}
