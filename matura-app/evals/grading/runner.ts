import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTaskById } from "@/lib/tasks";
import {
  callGeminiGrader,
  callOpenAIGrader,
  fileToDataUrl,
  getProviderConfig,
  type GradingResult,
} from "@/lib/grading";
import { estimateCostUsd } from "./model-pricing";
import type {
  GoldenEntry,
  GoldenSet,
  Run,
  RunEntry,
  RunEntryResult,
  RunMetrics,
} from "./types";

const __filename = fileURLToPath(import.meta.url);
const EVAL_DIR = path.dirname(__filename);

function mimeTypeFromExt(ext: string): string {
  const map: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".heic": "image/heic",
    ".webp": "image/webp",
  };
  return map[ext.toLowerCase()] ?? "image/jpeg";
}

async function loadFixture(relPath: string): Promise<File> {
  const abs = path.resolve(EVAL_DIR, relPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Fixture not found: ${relPath}`);
  }
  const buffer = fs.readFileSync(abs);
  const mime = mimeTypeFromExt(path.extname(abs));
  return new File([buffer], path.basename(abs), { type: mime });
}

function resultToRunResult(r: GradingResult): RunEntryResult {
  return {
    provider: r.provider,
    model: r.model,
    points_awarded: r.points_awarded,
    max_points: r.max_points,
    confidence: r.confidence,
    need_human_review: r.need_human_review,
    matched_rubric_clause: r.matched_rubric_clause,
    score_rationale: r.score_rationale,
    key_mistake: r.key_mistake,
    summary: r.summary,
    usage: r.usage,
  };
}

async function runEntry(entry: GoldenEntry): Promise<RunEntry> {
  const start = Date.now();
  const config = getProviderConfig();
  if (!config) {
    return { entry, latency_ms: 0, error: "No provider configured" };
  }

  try {
    const task = getTaskById(entry.task_id);
    if (!task) throw new Error(`Task not found: ${entry.task_id}`);
    const photo = await loadFixture(entry.fixture);
    const dataUrl = await fileToDataUrl(photo);
    const result =
      config.provider === "gemini"
        ? await callGeminiGrader(config, task, dataUrl)
        : await callOpenAIGrader(config, task, dataUrl);

    const runResult = resultToRunResult(result);
    const cost = runResult.usage
      ? estimateCostUsd(
          runResult.model,
          runResult.usage.input_tokens,
          runResult.usage.output_tokens,
        )
      : undefined;

    return {
      entry,
      result: runResult,
      cost_usd: cost,
      latency_ms: Date.now() - start,
    };
  } catch (error) {
    return {
      entry,
      latency_ms: Date.now() - start,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function pathMatches(expected: string | undefined, actual: string | undefined): boolean {
  if (!expected || !actual) return false;
  const e = expected.toLowerCase().trim();
  const a = actual.toLowerCase().trim();
  return e === a || a.includes(e) || e.includes(a);
}

function computeMetrics(runs: RunEntry[]): RunMetrics {
  const total = runs.length;
  let completed = 0;
  let errored = 0;
  let uncertainSkipped = 0;
  let humanReview = 0;
  let exact = 0;
  let pathMatched = 0;
  let pathExpected = 0;
  let maeRawSum = 0;
  let maeNormSum = 0;
  let latencySum = 0;
  let tokensIn = 0;
  let tokensOut = 0;
  let costSum = 0;

  for (const r of runs) {
    if (r.error || !r.result) {
      errored++;
      continue;
    }
    if (r.entry.uncertain) {
      uncertainSkipped++;
      continue;
    }
    completed++;
    latencySum += r.latency_ms;
    if (r.result.usage) {
      tokensIn += r.result.usage.input_tokens;
      tokensOut += r.result.usage.output_tokens;
    }
    if (r.cost_usd) costSum += r.cost_usd;
    if (r.result.need_human_review) humanReview++;
    const diff = Math.abs(r.result.points_awarded - r.entry.expected_points);
    maeRawSum += diff;
    if (r.result.max_points > 0) {
      maeNormSum += diff / r.result.max_points;
    }
    if (r.result.points_awarded === r.entry.expected_points) exact++;

    if (r.entry.expected_matched_path) {
      pathExpected++;
      if (pathMatches(r.entry.expected_matched_path, r.result.matched_rubric_clause)) {
        pathMatched++;
      }
    }
  }

  return {
    total,
    completed,
    errored,
    uncertain_skipped: uncertainSkipped,
    human_review: humanReview,
    exact_match: exact,
    exact_match_rate: completed > 0 ? exact / completed : 0,
    mae_raw: completed > 0 ? maeRawSum / completed : 0,
    mae_normalized: completed > 0 ? maeNormSum / completed : 0,
    path_match: pathMatched,
    path_match_rate: pathExpected > 0 ? pathMatched / pathExpected : 0,
    avg_latency_ms: completed > 0 ? latencySum / completed : 0,
    total_input_tokens: tokensIn,
    total_output_tokens: tokensOut,
    total_cost_usd: costSum,
  };
}

function formatRunReport(run: Run): string {
  const lines: string[] = [];
  lines.push("");
  lines.push("=".repeat(78));
  const thinkingSuffix = run.thinking_budget !== null ? ` / thinking=${run.thinking_budget}` : "";
  lines.push(`EVAL  ${run.provider} / ${run.model}${thinkingSuffix}`);
  lines.push(`${run.timestamp}`);
  lines.push(
    `Entries: ${run.metrics.total} (completed: ${run.metrics.completed}, errored: ${run.metrics.errored}, uncertain: ${run.metrics.uncertain_skipped})`,
  );
  lines.push("=".repeat(78));
  lines.push("");

  for (const r of run.entries) {
    if (r.error || !r.result) {
      lines.push(`  [ERR] ${r.entry.id.padEnd(28)} ${r.error ?? "no result"}`);
      continue;
    }
    const got = r.result.points_awarded;
    const exp = r.entry.expected_points;
    const max = r.result.max_points;
    const diff = got - exp;
    const match = diff === 0;
    const sym = match ? "OK " : "XX ";
    const review = r.result.need_human_review ? " [review]" : "";
    const uncertain = r.entry.uncertain ? " [uncertain]" : "";
    const sign = diff > 0 ? "+" : "";
    const lat = (r.latency_ms / 1000).toFixed(1);
    const cost = r.cost_usd !== undefined ? ` $${r.cost_usd.toFixed(4)}` : "";

    lines.push(
      `  ${sym}${r.entry.id.padEnd(28)} exp=${exp}/${max} got=${got}/${max} d=${sign}${diff} conf=${r.result.confidence.toFixed(2)} ${lat}s${cost}${review}${uncertain}`,
    );
    if (!match && r.result.key_mistake) {
      lines.push(`       mistake: ${r.result.key_mistake.slice(0, 100)}`);
    }
    if (r.entry.expected_matched_path) {
      const ok = pathMatches(r.entry.expected_matched_path, r.result.matched_rubric_clause);
      const pathSym = ok ? "OK " : "XX ";
      lines.push(
        `       path ${pathSym}expected=${r.entry.expected_matched_path} got=${r.result.matched_rubric_clause ?? "(none)"}`,
      );
    }
  }

  lines.push("");
  lines.push("-".repeat(78));
  const m = run.metrics;
  if (m.completed > 0) {
    lines.push(
      `  Exact match:       ${m.exact_match}/${m.completed} (${(m.exact_match_rate * 100).toFixed(1)}%)`,
    );
    lines.push(`  MAE raw:           ${m.mae_raw.toFixed(2)} pkt`);
    lines.push(`  MAE normalized:    ${m.mae_normalized.toFixed(3)}`);
    if (m.path_match > 0 || m.path_match_rate > 0) {
      lines.push(
        `  Path match:        ${m.path_match}/${Math.round(m.path_match / Math.max(m.path_match_rate, 0.0001))} (${(m.path_match_rate * 100).toFixed(1)}%)`,
      );
    }
    lines.push(`  Human review:      ${m.human_review}/${m.completed}`);
    lines.push(`  Avg latency:       ${(m.avg_latency_ms / 1000).toFixed(1)}s`);
    if (m.total_input_tokens > 0) {
      lines.push(`  Tokens (in/out):   ${m.total_input_tokens} / ${m.total_output_tokens}`);
    }
    if (m.total_cost_usd > 0) {
      lines.push(`  Est. cost:         $${m.total_cost_usd.toFixed(4)}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

async function main(): Promise<void> {
  const goldenPath = path.join(EVAL_DIR, "golden.json");
  if (!fs.existsSync(goldenPath)) {
    console.error(`golden.json not found at ${goldenPath}`);
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(goldenPath, "utf-8")) as GoldenSet;
  const entries = parsed.entries ?? [];

  if (entries.length === 0) {
    console.log("golden.json is empty.");
    console.log(`Add ground-truth cases to ${path.relative(process.cwd(), goldenPath)}.`);
    console.log("Place fixture photos under evals/grading/fixtures/.");
    console.log("See evals/grading/types.ts for the entry format.");
    process.exit(0);
  }

  const config = getProviderConfig();
  if (!config) {
    console.error(
      "No provider configured. Set GEMINI_API_KEY or OPENAI_API_KEY in .env.local.",
    );
    process.exit(1);
  }

  const thinkingBudget =
    config.provider === "gemini" ? (process.env.GEMINI_THINKING_BUDGET ?? "-1") : null;

  console.log(`Provider: ${config.provider} / ${config.model}`);
  if (thinkingBudget !== null) console.log(`Thinking budget: ${thinkingBudget}`);
  console.log(`Running ${entries.length} entries...\n`);

  const runEntries: RunEntry[] = [];
  for (const entry of entries) {
    process.stdout.write(`  -> ${entry.id}... `);
    const result = await runEntry(entry);
    runEntries.push(result);
    if (result.error) {
      process.stdout.write(`ERR (${result.error.slice(0, 50)})\n`);
    } else {
      process.stdout.write(`ok (${(result.latency_ms / 1000).toFixed(1)}s)\n`);
    }
  }

  const metrics = computeMetrics(runEntries);
  const timestamp = new Date().toISOString();
  const run: Run = {
    timestamp,
    provider: config.provider,
    model: config.model,
    thinking_budget: thinkingBudget,
    metrics,
    entries: runEntries,
  };

  console.log(formatRunReport(run));

  const runsDir = path.join(EVAL_DIR, "runs");
  fs.mkdirSync(runsDir, { recursive: true });
  const safeTimestamp = timestamp.replace(/[:.]/g, "-");
  const safeModel = config.model.replace(/[^a-zA-Z0-9]/g, "_");
  const logFile = path.join(runsDir, `${safeTimestamp}-${config.provider}-${safeModel}.json`);
  fs.writeFileSync(logFile, JSON.stringify(run, null, 2));
  console.log(`Saved: ${path.relative(process.cwd(), logFile)}`);
  console.log(`Compare with previous: npm run eval:grading:compare`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
