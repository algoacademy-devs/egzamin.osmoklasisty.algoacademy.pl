/**
 * Normalized grade payload used by the solve flow and by dev exemplars.
 * Mirrors the `/api/grade` JSON (snake_case) plus a copy of the raw object.
 */
export type GradeCriterion = {
  criterion?: string;
  points?: number;
  explanation?: string;
};

export type NormalizedGradeResult = {
  pointsAwarded?: number;
  maxPoints?: number;
  confidence?: number;
  needHumanReview?: boolean;
  summary?: string;
  keyMistake?: string;
  extractedSolution?: string;
  scoreRationale?: string;
  matchedRubricClause?: string;
  rejectionReason?: string;
  /** The answer the student selected (instant-grade tasks only). Absent on old attempts. */
  selectedAnswer?: string;
  /** The correct answer for the student's exam version (instant-grade only). Absent on legacy attempts that stored the full multi-version answer_key. */
  correctAnswer?: string;
  mistakesFound: string[];
  strengths: string[];
  criteria: GradeCriterion[];
  raw: Record<string, unknown>;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string =>
      typeof item === "string" && item.trim().length > 0,
  );
}

function asCriteria(value: unknown): GradeCriterion[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      criterion: asString(item.criterion),
      points: asNumber(item.points),
      explanation: asString(item.explanation),
    }))
    .filter(
      (item) =>
        Boolean(item.criterion) ||
        typeof item.points === "number" ||
        Boolean(item.explanation),
    );
}

export function normalizeGradeResult(payload: unknown): NormalizedGradeResult {
  const raw = isRecord(payload) ? payload : {};
  // Instant-grade submitters historically wrote `selected_answer` /
  // `correct_answer` only into the nested `raw.raw` sub-object. Existing
  // localStorage + DB rows still have that shape — fall through to it when
  // the top-level snake_case fields are absent.
  const nested = isRecord(raw.raw) ? raw.raw : {};

  const pointsAwarded = asNumber(
    raw.points_awarded ?? raw.pointsAwarded ?? raw.awarded_points,
  );
  const maxPoints = asNumber(raw.max_points ?? raw.maxPoints);
  const confidence = asNumber(raw.confidence);
  const needHumanReview = asBoolean(
    raw.need_human_review ?? raw.needHumanReview,
  );
  const summary = asString(raw.summary) ?? asString(raw.note);  // self-grade attempts store student note in `note`, not `summary`
  const scoreRationale = asString(raw.score_rationale);
  const matchedRubricClause = asString(raw.matched_rubric_clause);
  const keyMistakeRaw = raw.key_mistake ?? raw.keyMistake;
  const keyMistake =
    typeof keyMistakeRaw === "string" && keyMistakeRaw.trim().length > 0
      ? keyMistakeRaw.trim()
      : undefined;

  return {
    pointsAwarded,
    maxPoints,
    confidence,
    needHumanReview,
    summary,
    keyMistake,
    extractedSolution: asString(raw.extracted_solution),
    scoreRationale,
    matchedRubricClause,
    rejectionReason: asString(raw.rejection_reason ?? raw.rejectionReason),
    selectedAnswer: asString(
      // canonical snake_case (preferred)
      raw.selected_answer ??
        nested.selected_answer ??
        // canonical camelCase (some client code writes NormalizedGradeResult directly)
        raw.selectedAnswer ??
        (nested as Record<string, unknown>).selectedAnswer ??
        // legacy 3-digit key (older instant writes)
        (raw as Record<string, unknown>).selected_three_digit ??
        (nested as Record<string, unknown>).selected_three_digit,
    ),
    correctAnswer: asString(
      raw.correct_answer ??
        (raw as Record<string, unknown>).correctAnswer ??
        raw.correct_tf ??
        nested.correct_answer ??
        (nested as Record<string, unknown>).correctAnswer ??
        nested.correct_tf,
    ),
    mistakesFound: asStringArray(raw.mistakes_found ?? raw.errors),
    strengths: asStringArray(raw.strengths),
    criteria: asCriteria(raw.criteria),
    raw,
  };
}
