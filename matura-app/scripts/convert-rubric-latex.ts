/**
 * One-shot rubric → LaTeX converter.
 * Usage: npx tsx --env-file=.env scripts/convert-rubric-latex.ts <task-id>
 *
 * Reads grading_rubric from the app's task JSON, sends it to OpenAI for
 * LaTeX conversion, and writes the result to:
 *   src/data/rubrics-katex/<task-id>.txt
 *
 * The task page reads that file at render time (server component).
 * Leaves the source JSON untouched — no JSON corruption risk.
 */
import fs from "fs";
import path from "path";

const TASKS_DIR = path.join(__dirname, "../src/data/tasks");
const OUT_DIR = path.join(__dirname, "../src/data/rubrics-katex");

const SYSTEM_PROMPT = `You are a LaTeX formatter for Polish matura mathematics grading rubrics.

Your job: take the plain-text rubric (extracted from a PDF) and return an IDENTICAL copy where every mathematical expression is wrapped in $...$ for inline LaTeX.

Rules:
- Wrap ALL math in $...$: numbers in equations, variables, fractions, derivatives, intervals, inequalities, set notation, square roots, absolute values, limits.
- Reconstruct broken fractions: when a numerator and denominator appear on separate lines (PDF extraction artifact), convert to \\frac{numerator}{denominator} inside $...$. Example: "60000\\nx" → $\\frac{60000}{x}$.
- Use standard LaTeX: ^{} for exponents, _{} for subscripts, \\sqrt{}, \\frac{}{}, \\cdot, \\geq, \\leq, \\infty, \\in, \\left( \\right), \\prime for prime notation.
- Derivatives: f'(x) → $f'(x)$, P′(x) → $P'(x)$.
- Intervals: (a, +∞) → $\\left(a, +\\infty\\right)$.
- Preserve ALL Polish text exactly as-is, including bullet points (·), section headers, point annotations (........1p.), and newlines.
- Do NOT add display math ($$...$$) — inline $...$ only.
- Do NOT change any Polish words, sentence structure, or punctuation.
- Return ONLY the converted rubric text. No explanation, no code fences, no preamble.`;

async function convertRubric(taskId: string) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    console.error("OPENAI_API_KEY not set");
    process.exit(1);
  }

  const outFile = path.join(OUT_DIR, `${taskId}.txt`);
  if (fs.existsSync(outFile) && !process.argv.includes("--force")) {
    console.log(`Already converted: ${outFile}  (pass --force to overwrite)`);
    process.exit(0);
  }

  // Find which JSON file contains this task
  const year = taskId.match(/(\d{4})/)?.[1];
  const level = taskId.includes("_pp_") ? "pp" : "pr";
  const jsonFile = path.join(TASKS_DIR, `${level}_${year}.json`);

  if (!fs.existsSync(jsonFile)) {
    console.error(`JSON not found: ${jsonFile}`);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(jsonFile, "utf8")) as {
    tasks: Array<{ id: string; grading_rubric: string }>;
  };
  const task = data.tasks.find((t) => t.id === taskId);
  if (!task) {
    console.error(`Task ${taskId} not found in ${jsonFile}`);
    process.exit(1);
  }

  console.log(`Converting ${taskId} (${task.grading_rubric.length} chars)…`);

  const baseUrl = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL ?? "gpt-4.1";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: task.grading_rubric },
      ],
    }),
  });

  if (!res.ok) {
    console.error(`OpenAI error ${res.status}: ${await res.text()}`);
    process.exit(1);
  }

  const payload = await res.json() as { choices: Array<{ message: { content: string } }> };
  const converted = payload.choices[0]?.message?.content?.trim();
  if (!converted) {
    console.error("Empty response from OpenAI");
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(outFile, converted, "utf8");
  console.log(`Written: ${outFile}`);
  console.log("\n--- Preview (first 600 chars) ---");
  console.log(converted.slice(0, 600));
}

const taskId = process.argv[2];
if (!taskId) {
  console.error("Usage: npx tsx --env-file=.env scripts/convert-rubric-latex.ts <task-id>");
  process.exit(1);
}

convertRubric(taskId).catch((err) => { console.error(err); process.exit(1); });
