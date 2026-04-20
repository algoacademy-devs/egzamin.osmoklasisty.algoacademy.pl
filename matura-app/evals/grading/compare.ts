import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Run, RunEntry } from "./types";

const __filename = fileURLToPath(import.meta.url);
const EVAL_DIR = path.dirname(__filename);
const RUNS_DIR = path.join(EVAL_DIR, "runs");

function listRunFiles(): string[] {
  if (!fs.existsSync(RUNS_DIR)) return [];
  return fs
    .readdirSync(RUNS_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();
}

function loadRun(filePath: string): Run {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as Run;
}

function formatDelta(a: number, b: number, unit: string, lowerIsBetter = false): string {
  const delta = b - a;
  const sign = delta > 0 ? "+" : "";
  const better = lowerIsBetter ? delta < 0 : delta > 0;
  const worse = lowerIsBetter ? delta > 0 : delta < 0;
  const marker = better ? "UP" : worse ? "DOWN" : "==";
  return `d=${sign}${delta.toFixed(unit === "pp" || unit === "%" ? 1 : 3)}${unit} ${marker}`;
}

function diffRuns(a: Run, b: Run): string {
  const lines: string[] = [];
  lines.push("");
  lines.push("=".repeat(78));
  lines.push("COMPARE");
  const aThinking = a.thinking_budget !== null ? ` thinking=${a.thinking_budget}` : "";
  const bThinking = b.thinking_budget !== null ? ` thinking=${b.thinking_budget}` : "";
  lines.push(`A: ${a.timestamp}  ${a.provider}/${a.model}${aThinking}`);
  lines.push(`B: ${b.timestamp}  ${b.provider}/${b.model}${bThinking}`);
  lines.push("=".repeat(78));
  lines.push("");
  lines.push("Aggregate:");
  lines.push(
    `  Exact match:    A=${(a.metrics.exact_match_rate * 100).toFixed(1)}%  B=${(b.metrics.exact_match_rate * 100).toFixed(1)}%  ${formatDelta(a.metrics.exact_match_rate * 100, b.metrics.exact_match_rate * 100, "pp")}`,
  );
  lines.push(
    `  MAE raw:        A=${a.metrics.mae_raw.toFixed(2)}    B=${b.metrics.mae_raw.toFixed(2)}    ${formatDelta(a.metrics.mae_raw, b.metrics.mae_raw, "", true)}`,
  );
  lines.push(
    `  MAE normalized: A=${a.metrics.mae_normalized.toFixed(3)}   B=${b.metrics.mae_normalized.toFixed(3)}   ${formatDelta(a.metrics.mae_normalized, b.metrics.mae_normalized, "", true)}`,
  );
  if (a.metrics.path_match_rate > 0 || b.metrics.path_match_rate > 0) {
    lines.push(
      `  Path match:     A=${(a.metrics.path_match_rate * 100).toFixed(1)}%  B=${(b.metrics.path_match_rate * 100).toFixed(1)}%  ${formatDelta(a.metrics.path_match_rate * 100, b.metrics.path_match_rate * 100, "pp")}`,
    );
  }
  lines.push(
    `  Avg latency:    A=${(a.metrics.avg_latency_ms / 1000).toFixed(1)}s   B=${(b.metrics.avg_latency_ms / 1000).toFixed(1)}s   ${formatDelta(a.metrics.avg_latency_ms / 1000, b.metrics.avg_latency_ms / 1000, "s", true)}`,
  );
  if (a.metrics.total_cost_usd > 0 || b.metrics.total_cost_usd > 0) {
    lines.push(
      `  Cost total:     A=$${a.metrics.total_cost_usd.toFixed(4)}  B=$${b.metrics.total_cost_usd.toFixed(4)}  ${formatDelta(a.metrics.total_cost_usd, b.metrics.total_cost_usd, "", true)}`,
    );
  }
  lines.push("");

  const byId = new Map<string, { a?: RunEntry; b?: RunEntry }>();
  for (const e of a.entries) {
    const prev = byId.get(e.entry.id) ?? {};
    byId.set(e.entry.id, { ...prev, a: e });
  }
  for (const e of b.entries) {
    const prev = byId.get(e.entry.id) ?? {};
    byId.set(e.entry.id, { ...prev, b: e });
  }

  const regressed: string[] = [];
  const improved: string[] = [];
  const unchanged: string[] = [];
  const missing: string[] = [];

  for (const [id, pair] of byId) {
    const aResult = pair.a?.result;
    const bResult = pair.b?.result;
    const expected = pair.a?.entry.expected_points ?? pair.b?.entry.expected_points;
    if (expected === undefined || !aResult || !bResult) {
      if (!aResult && bResult) missing.push(`  ${id.padEnd(28)} added in B`);
      else if (aResult && !bResult) missing.push(`  ${id.padEnd(28)} removed/errored in B`);
      continue;
    }

    const aCorrect = aResult.points_awarded === expected;
    const bCorrect = bResult.points_awarded === expected;
    const aDelta = Math.abs(aResult.points_awarded - expected);
    const bDelta = Math.abs(bResult.points_awarded - expected);

    const line = `  ${id.padEnd(28)} A=${aResult.points_awarded}/${aResult.max_points} B=${bResult.points_awarded}/${bResult.max_points} exp=${expected}`;
    if (aCorrect && !bCorrect) regressed.push(`${line}  (was correct)`);
    else if (!aCorrect && bCorrect) improved.push(`${line}  (now correct)`);
    else if (aDelta > bDelta) improved.push(`${line}  (closer)`);
    else if (aDelta < bDelta) regressed.push(`${line}  (further)`);
    else unchanged.push(line);
  }

  if (improved.length > 0) {
    lines.push(`Improved (${improved.length}):`);
    improved.forEach((l) => lines.push(l));
    lines.push("");
  }
  if (regressed.length > 0) {
    lines.push(`Regressed (${regressed.length}):`);
    regressed.forEach((l) => lines.push(l));
    lines.push("");
  }
  if (missing.length > 0) {
    lines.push(`Missing in one run (${missing.length}):`);
    missing.forEach((l) => lines.push(l));
    lines.push("");
  }
  if (unchanged.length > 0) {
    lines.push(`Unchanged (${unchanged.length})`);
    lines.push("");
  }

  return lines.join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  const files = listRunFiles();

  let fileA: string;
  let fileB: string;

  if (args.length >= 2) {
    const first = args[0];
    const second = args[1];
    if (!first || !second) {
      console.error("Two run file paths required.");
      process.exit(1);
    }
    fileA = path.resolve(first);
    fileB = path.resolve(second);
  } else if (files.length >= 2) {
    const second = files[files.length - 2];
    const last = files[files.length - 1];
    if (!second || !last) {
      console.error("Could not resolve last two runs.");
      process.exit(1);
    }
    fileA = path.join(RUNS_DIR, second);
    fileB = path.join(RUNS_DIR, last);
  } else {
    console.error(
      "Need at least 2 runs. Run `npm run eval:grading` first, make changes, run again.",
    );
    console.error(`Found ${files.length} run(s) in ${path.relative(process.cwd(), RUNS_DIR)}.`);
    process.exit(1);
  }

  const a = loadRun(fileA);
  const b = loadRun(fileB);
  console.log(diffRuns(a, b));
}

main();
