// Self-grade validation — pure helper, no I/O.
// Extracted from route.ts so it can be unit-tested without the Next.js route
// machinery, and to avoid exporting non-handler names from a route module
// (Next.js App Router only allows specific export names from route.ts files).

export type SelfGradeValidationError =
  | { ok: false; code: "NOTE_TOO_LONG" }
  | { ok: false; code: "POINTS_OUT_OF_RANGE" };

export type SelfGradeValidationResult = { ok: true } | SelfGradeValidationError;

/**
 * Validates self-grade payload fields on the server side.
 *
 * Rules:
 * - note is OPTIONAL — empty / missing accepted. Only upper bound enforced (2000)
 *   as a sanity guard against accidental large payloads.
 * - pointsAwarded must be an integer in [0, maxPoints].
 */
export function validateSelfGradePayload({
  note,
  pointsAwarded,
  maxPoints,
}: {
  note: string;
  pointsAwarded: number;
  maxPoints: number;
}): SelfGradeValidationResult {
  if (note.length > 2000) return { ok: false, code: "NOTE_TOO_LONG" };
  if (
    !Number.isInteger(pointsAwarded) ||
    pointsAwarded < 0 ||
    pointsAwarded > maxPoints
  ) {
    return { ok: false, code: "POINTS_OUT_OF_RANGE" };
  }
  return { ok: true };
}
