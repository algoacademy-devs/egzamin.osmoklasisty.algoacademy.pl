/**
 * Golden entry = a single hand-graded student solution used as ground truth.
 *
 * Example:
 *   {
 *     "id": "pr2024-z07-method3",
 *     "task_id": "matura_pr_2024_07",
 *     "fixture": "fixtures/pr2024-z07-method3.jpg",
 *     "expected_points": 3,
 *     "expected_matched_path": "Zasady oceniania (dla sposobu III)",
 *     "notes": "student chose Sposób III via y² = xz, reached 3pt (stopped before final wynik)"
 *   }
 *
 * `expected_matched_path` is optional — only fill for tasks with multi-path rubrics
 * (Sposób I/II/III or ALBO variants). Used to verify the grader picked the right path.
 *
 * `uncertain: true` excludes the entry from aggregate metrics (still run, shown in report
 * with an [uncertain] tag) — use when you're not sure about the ground truth yourself.
 */
export interface GoldenEntry {
  id: string;
  task_id: string;
  fixture: string;
  expected_points: number;
  expected_matched_path?: string;
  expected_key_mistake?: string;
  notes?: string;
  uncertain?: boolean;
  graders?: string[];
}

export interface GoldenSet {
  entries: GoldenEntry[];
}

export interface RunEntryResult {
  provider: string;
  model: string;
  points_awarded: number;
  max_points: number;
  confidence: number;
  need_human_review: boolean;
  matched_rubric_clause?: string;
  score_rationale?: string;
  key_mistake: string;
  summary: string;
  usage?: { input_tokens: number; output_tokens: number };
}

export interface RunEntry {
  entry: GoldenEntry;
  result?: RunEntryResult;
  cost_usd?: number;
  latency_ms: number;
  error?: string;
}

export interface RunMetrics {
  total: number;
  completed: number;
  errored: number;
  uncertain_skipped: number;
  human_review: number;
  exact_match: number;
  exact_match_rate: number;
  mae_raw: number;
  mae_normalized: number;
  path_match: number;
  path_match_rate: number;
  avg_latency_ms: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cost_usd: number;
}

export interface Run {
  timestamp: string;
  provider: string;
  model: string;
  thinking_budget: string | null;
  metrics: RunMetrics;
  entries: RunEntry[];
}
