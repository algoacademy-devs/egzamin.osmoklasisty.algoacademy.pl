import { GoogleGenAI } from "@google/genai";
import type { Task } from "@/lib/types";

export type GradingProviderName = "openai" | "gemini";

export interface GradingCriterion {
  criterion: string;
  points: number;
  explanation: string;
}

export interface GradingResult {
  provider: GradingProviderName;
  model: string;
  task_id: string;
  task_number: string;
  points_awarded: number;
  max_points: number;
  criteria: GradingCriterion[];
  errors: string[];
  strengths: string[];
  key_mistake: string;
  summary: string;
  confidence: number;
  need_human_review: boolean;
  extracted_solution?: string;
  raw_response_text?: string;
  pointsAwarded?: number;
  maxPoints?: number;
  needHumanReview?: boolean;
  taskId?: string;
  taskNumber?: string;
}

export interface ProviderConfig {
  provider: GradingProviderName;
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
}

export interface GradingSubmission {
  task: Task;
  photo: File;
  studentText?: string;
}

export interface GradingErrorBody {
  error: {
    type: string;
    message: string;
    details?: string;
    required_env?: string[];
  };
}

const OPENAI_DEFAULT_MODEL = "gpt-5.4";
const OPENAI_DEFAULT_BASE_URL = "https://api.openai.com/v1";
const OPENAI_DEFAULT_TIMEOUT_MS = 120_000;
const GEMINI_DEFAULT_MODEL = "gemini-2.5-flash";
const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const GRADING_RESPONSE_SCHEMA = {
  additionalProperties: false,
  properties: {
    confidence: {
      maximum: 1,
      minimum: 0,
      type: "number",
    },
    criteria: {
      items: {
        additionalProperties: false,
        properties: {
          criterion: { type: "string" },
          explanation: { type: "string" },
          points: { minimum: 0, type: "number" },
        },
        required: ["criterion", "points", "explanation"],
        type: "object",
      },
      type: "array",
    },
    errors: {
      items: { type: "string" },
      type: "array",
    },
    key_mistake: { type: "string" },
    max_points: {
      minimum: 0,
      type: "number",
    },
    need_human_review: { type: "boolean" },
    points_awarded: {
      minimum: 0,
      type: "number",
    },
    strengths: {
      items: { type: "string" },
      type: "array",
    },
    summary: { type: "string" },
  },
  required: [
    "points_awarded",
    "max_points",
    "criteria",
    "errors",
    "key_mistake",
    "strengths",
    "summary",
    "confidence",
    "need_human_review",
  ],
  type: "object",
} as const;

function coercePositiveInteger(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(0, Math.floor(value));
}

function coerceBoundedNumber(
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(maximum, Math.max(minimum, value));
}

function parseTimeoutMs(value: string | undefined): number {
  if (!value) {
    return OPENAI_DEFAULT_TIMEOUT_MS;
  }

  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : OPENAI_DEFAULT_TIMEOUT_MS;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter((entry) => entry.length > 0);
}

function toCriteriaArray(value: unknown): GradingCriterion[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => {
      if (typeof entry !== "object" || entry === null) {
        return null;
      }

      const criterion = typeof (entry as { criterion?: unknown }).criterion === "string"
        ? (entry as { criterion: string }).criterion.trim()
        : "";
      const explanation = typeof (entry as { explanation?: unknown }).explanation === "string"
        ? (entry as { explanation: string }).explanation.trim()
        : "";
      const pointsRaw = (entry as { points?: unknown }).points;
      const points =
        typeof pointsRaw === "number" && Number.isFinite(pointsRaw) ? pointsRaw : 0;

      if (!criterion && !explanation && points === 0) {
        return null;
      }

      return {
        criterion: criterion || "Niewskazane kryterium",
        points: Math.max(0, Math.round(points)),
        explanation: explanation || "Brak uzasadnienia",
      };
    })
    .filter((entry): entry is GradingCriterion => entry !== null);
}

function stripMarkdownCodeFences(text: string): string {
  const trimmed = text.trim();

  if (!trimmed.startsWith("```")) {
    return trimmed;
  }

  const firstNewline = trimmed.indexOf("\n");
  const lastFence = trimmed.lastIndexOf("```");

  if (firstNewline === -1 || lastFence <= firstNewline) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  }

  return trimmed.slice(firstNewline + 1, lastFence).trim();
}

function extractJsonCandidate(text: string): string {
  const cleaned = stripMarkdownCodeFences(text);

  if (cleaned.startsWith("{") && cleaned.endsWith("}")) {
    return cleaned;
  }

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned;
}

function buildPrompt(task: Task, studentText?: string): string {
  const rubrics = task.grading_rubric.trim() || "Brak rubryki w danych wejściowych.";
  const optionalStudentText = studentText?.trim();

  const lines = [
    "You are grading a Polish matura mathematics solution.",
    "Use ONLY the official CKE grading rubric below.",
    "Award points strictly according to the rubric. If the student uses a different but valid method, award credit only if the rubric allows it.",
    "IMPORTANT — grade mathematical content, not notation: if the student uses different but equivalent units (e.g. dm² instead of m²), a different variable name, or a different but algebraically equivalent form, award the points. Only penalise notation if the rubric explicitly requires a specific form.",
    "IMPORTANT — distinguish correct from complete: a domain that is not wrong but insufficiently narrowed, a missing unit in the final answer, or an omitted verification are completeness errors (list in `errors`), not mathematical errors. Do not call something 'correct' if it is correct but incomplete.",
    "In `key_mistake`: write exactly ONE sentence naming the single most important mathematical error the student made. If there are no errors, write an empty string.",
    "`summary`: maximum 2 sentences. State the main strength (if any) and the main problem. No preamble like 'Uczeń...'.",
    "If the photo is unreadable, the solution is incomplete, or the rubric is ambiguous, set `need_human_review` to true.",
    "All natural-language fields (`criteria.criterion`, `criteria.explanation`, `errors`, `strengths`, `key_mistake`, `summary`) must be in Polish.",
    "Return ONLY a valid JSON object with this exact shape:",
    "{",
    '  "points_awarded": number,',
    '  "max_points": number,',
    '  "criteria": [{"criterion": string, "points": number, "explanation": string}],',
    '  "errors": [string],',
    '  "key_mistake": string,',
    '  "strengths": [string],',
    '  "summary": string,',
    '  "confidence": number,',
    '  "need_human_review": boolean',
    "}",
    "",
    "Task metadata:",
    `- task_id: ${task.id}`,
    `- task_number: ${task.number}`,
    `- source_year: ${task.source_year}`,
    `- source_level: ${task.source_level}`,
    `- max_points: ${task.max_points}`,
    `- cke_requirement_code: ${task.cke_requirement_code}`,
    `- cke_area: ${task.cke_area}`,
    "",
    "Task description (may be abbreviated — the student sees the full version in the PDF):",
    task.title,
    "",
    ...(task.answer_key
      ? ["Correct answer (from CKE answer key):", task.answer_key, ""]
      : []),
    "Official CKE grading rubric:",
    rubrics,
  ];

  if (optionalStudentText) {
    lines.push("", "Transkrypcja ucznia:", optionalStudentText);
  }

  return lines.join("\n");
}

export function getProviderConfig(): ProviderConfig | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    return {
      provider: "gemini",
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL,
      baseUrl: "",
      timeoutMs: parseTimeoutMs(process.env.GEMINI_TIMEOUT_MS),
    };
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (openaiKey) {
    return {
      provider: "openai",
      apiKey: openaiKey,
      model: process.env.OPENAI_MODEL?.trim() || OPENAI_DEFAULT_MODEL,
      baseUrl: process.env.OPENAI_BASE_URL?.trim() || OPENAI_DEFAULT_BASE_URL,
      timeoutMs: parseTimeoutMs(process.env.OPENAI_TIMEOUT_MS),
    };
  }

  return null;
}

export function validateSubmissionFile(photo: File): string | null {
  if (!(photo instanceof File)) {
    return "Brakuje zdjęcia albo plik jest nieprawidłowy.";
  }

  if (!photo.type.startsWith("image/")) {
    return "Plik musi być obrazem.";
  }

  if (photo.size <= 0) {
    return "Plik ze zdjęciem jest pusty.";
  }

  if (photo.size > MAX_PHOTO_BYTES) {
    return "Plik ze zdjęciem jest zbyt duży. Maksymalny rozmiar to 15 MB.";
  }

  return null;
}

export async function fileToDataUrl(photo: File): Promise<string> {
  const buffer = Buffer.from(await photo.arrayBuffer());
  const mimeType = photo.type || "image/jpeg";
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

export function buildGradingRequest(
  task: Task,
  photoDataUrl: string,
  model: string,
  studentText?: string,
) {
  return {
    instructions: [
      "You are an expert Polish matura mathematics examiner.",
      "Grade the student's handwritten solution using the official CKE rubric.",
      "Do not invent rubric rules.",
      "Return a JSON object that exactly matches the requested schema.",
    ].join(" "),
    model,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: buildPrompt(task, studentText),
          },
          {
            type: "input_image",
            image_url: photoDataUrl,
            detail: "high",
          },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "matura_grading_result",
        strict: true,
        schema: GRADING_RESPONSE_SCHEMA,
      },
    },
  };
}

export function parseGradingModelOutput(
  text: string,
  task: Task,
  model: string,
): GradingResult {
  const candidate = extractJsonCandidate(text);
  const parsed = JSON.parse(candidate) as Record<string, unknown>;

  const pointsAwarded = coercePositiveInteger(
    parsed.points_awarded ?? parsed.pointsAwarded ?? parsed.awarded_points,
    0,
  );
  const maxPoints = coercePositiveInteger(
    parsed.max_points ?? parsed.maxPoints ?? task.max_points,
    task.max_points,
  );

  const summary =
    typeof parsed.summary === "string" && parsed.summary.trim().length > 0
      ? parsed.summary.trim()
      : "Brak podsumowania.";

  const confidence = coerceBoundedNumber(parsed.confidence, 0.5, 0, 1);

  const needHumanReview =
    typeof parsed.need_human_review === "boolean"
      ? parsed.need_human_review
      : typeof parsed.needHumanReview === "boolean"
        ? parsed.needHumanReview
        : confidence < 0.5;

  const criteria = toCriteriaArray(parsed.criteria);
  const errors = toStringArray(parsed.errors);
  const strengths = toStringArray(parsed.strengths);
  const keyMistake =
    typeof parsed.key_mistake === "string" ? parsed.key_mistake.trim() : "";

  const normalizedPoints = Math.min(task.max_points, maxPoints);
  const awardedPoints = Math.min(normalizedPoints, pointsAwarded);

  return {
    provider: "openai",
    model,
    task_id: task.id,
    task_number: task.number,
    points_awarded: awardedPoints,
    max_points: normalizedPoints,
    criteria:
      criteria.length > 0
        ? criteria
        : [
            {
              criterion: "Ocena modelu",
              points: awardedPoints,
              explanation: summary,
            },
          ],
    errors,
    key_mistake: keyMistake,
    strengths,
    summary,
    confidence,
    need_human_review: needHumanReview,
    raw_response_text: text,
    pointsAwarded: awardedPoints,
    maxPoints: normalizedPoints,
    needHumanReview,
    taskId: task.id,
    taskNumber: task.number,
  };
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);

  if (!match) {
    return { mimeType: "image/jpeg", base64: dataUrl };
  }

  return { mimeType: match[1]!, base64: match[2]! };
}

function buildExtractionPrompt(task: Task, studentText?: string): string {
  const lines = [
    "Poniżej jest zdjęcie ręcznie napisanego rozwiązania zadania matematycznego z polskiej matury.",
    "",
    `Zadanie nr ${task.number}, rok ${task.source_year}, poziom ${task.source_level}.`,
    `Typ: ${task.task_type}. Maks. punktów: ${task.max_points}.`,
    "",
    "Treść zadania:",
    task.title,
    "",
    "Twoim jedynym zadaniem jest DOKŁADNE przepisanie rozwiązania ucznia ze zdjęcia.",
    "Uwzględnij:",
    "- Wszystkie wyrażenia matematyczne, równania, nierówności",
    "- Rysunki/wykresy opisz słownie (np. 'narysowano wykres paraboli z wierzchołkiem w (2,3)')",
    "- Obliczenia pomocnicze, skreślenia, poprawki",
    "- Odpowiedź końcową",
    "",
    "NIE oceniaj rozwiązania. NIE komentuj poprawności. Tylko przepisz to, co widać na zdjęciu.",
    "Użyj notacji LaTeX dla wzorów (np. $\\Delta = b^2 - 4ac$).",
    "Pisz po polsku.",
  ];

  if (studentText?.trim()) {
    lines.push("", "Uczeń dodał też opis słowny:", studentText.trim());
  }

  return lines.join("\n");
}

function buildGeminiGradingPrompt(
  task: Task,
  extractedSolution: string,
): string {
  const rubrics = task.grading_rubric.trim() || "Brak rubryki w danych wejściowych.";

  return [
    "Jesteś egzaminatorem polskiej matury z matematyki.",
    "Oceniasz przepisane rozwiązanie ucznia ŚCIŚLE według oficjalnej rubryki CKE.",
    "Przyznawaj punkty TYLKO zgodnie z rubryką. Jeśli uczeń użył innej ale poprawnej metody, przyznaj punkty tylko wtedy, gdy rubryka na to pozwala.",
    "WAŻNE — oceniaj poprawność matematyczną, nie zapis: jeśli uczeń użył innych, ale równoważnych jednostek (np. dm² zamiast m²), innej nazwy zmiennej lub innej algebraicznie równoważnej postaci, przyznaj punkty. Karz za zapis tylko wtedy, gdy rubryka wymaga konkretnej formy.",
    "WAŻNE — rozróżniaj 'poprawne' od 'kompletne': niepełne zawężenie dziedziny, brak jednostki w odpowiedzi końcowej, pominięcie sprawdzenia to błędy niekompletności (wpisz do `errors`), nie błędy merytoryczne. Nie pisz że coś jest 'poprawne', jeśli jest poprawne ale niekompletne.",
    "W polu `key_mistake`: wpisz JEDNO zdanie opisujące najważniejszy błąd merytoryczny ucznia. Jeśli uczeń nie popełnił błędu, wpisz pusty string.",
    "Pole `summary`: maksymalnie 2 zdania. Powiedz co było główną zaletą (jeśli była) i głównym problemem. Bez wstępów w stylu 'Uczeń...'.",
    "Jeśli rozwiązanie jest niekompletne lub nieczytelne, ustaw `need_human_review` na true.",
    "",
    "Metadane zadania:",
    `- task_id: ${task.id}`,
    `- numer: ${task.number}`,
    `- rok: ${task.source_year}`,
    `- poziom: ${task.source_level}`,
    `- maks. punktów: ${task.max_points}`,
    `- kod wymagania CKE: ${task.cke_requirement_code}`,
    `- obszar CKE: ${task.cke_area}`,
    "",
    "Oficjalna rubryka CKE (zasady oceniania):",
    rubrics,
    "",
    "Przepisane rozwiązanie ucznia:",
    extractedSolution,
  ].join("\n");
}

const GEMINI_GRADING_SCHEMA = {
  type: "object" as const,
  properties: {
    points_awarded: { type: "number" as const },
    max_points: { type: "number" as const },
    criteria: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          criterion: { type: "string" as const },
          points: { type: "number" as const },
          explanation: { type: "string" as const },
        },
        required: ["criterion", "points", "explanation"] as const,
      },
    },
    errors: { type: "array" as const, items: { type: "string" as const } },
    key_mistake: { type: "string" as const },
    strengths: { type: "array" as const, items: { type: "string" as const } },
    summary: { type: "string" as const },
    confidence: { type: "number" as const },
    need_human_review: { type: "boolean" as const },
  },
  required: [
    "points_awarded",
    "max_points",
    "criteria",
    "errors",
    "key_mistake",
    "strengths",
    "summary",
    "confidence",
    "need_human_review",
  ] as const,
};

async function extractSolutionWithGemini(
  config: ProviderConfig,
  task: Task,
  photoDataUrl: string,
  studentText?: string,
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: config.apiKey });
  const { mimeType, base64 } = parseDataUrl(photoDataUrl);

  const response = await ai.models.generateContent({
    model: config.model,
    contents: [
      {
        role: "user",
        parts: [
          { text: buildExtractionPrompt(task, studentText) },
          { inlineData: { mimeType, data: base64 } },
        ],
      },
    ],
    config: {
      httpOptions: { timeout: config.timeoutMs },
    },
  });

  const text = response.text?.trim();

  if (!text) {
    throw new Error("Gemini nie zwróciło transkrypcji rozwiązania.");
  }

  return text;
}

async function gradeSolutionWithGemini(
  config: ProviderConfig,
  task: Task,
  extractedSolution: string,
): Promise<GradingResult> {
  const ai = new GoogleGenAI({ apiKey: config.apiKey });

  const response = await ai.models.generateContent({
    model: config.model,
    contents: buildGeminiGradingPrompt(task, extractedSolution),
    config: {
      responseMimeType: "application/json",
      responseSchema: GEMINI_GRADING_SCHEMA,
      httpOptions: { timeout: config.timeoutMs },
    },
  });

  const text = response.text?.trim();

  if (!text) {
    throw new Error("Gemini nie zwróciło oceny.");
  }

  const result = parseGradingModelOutput(text, task, config.model);
  result.extracted_solution = extractedSolution;
  return result;
}

export async function callGeminiGrader(
  config: ProviderConfig,
  task: Task,
  photoDataUrl: string,
  studentText?: string,
): Promise<GradingResult> {
  const extractedSolution = await extractSolutionWithGemini(
    config,
    task,
    photoDataUrl,
    studentText,
  );

  return gradeSolutionWithGemini(config, task, extractedSolution);
}

export async function callOpenAIGrader(
  config: ProviderConfig,
  task: Task,
  photoDataUrl: string,
  studentText?: string,
): Promise<GradingResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...buildGradingRequest(task, photoDataUrl, config.model, studentText),
      }),
      signal: controller.signal,
    });

    const responseText = await response.text();

    if (!response.ok) {
      throw new Error(
        `OpenAI request failed with status ${response.status}: ${responseText}`,
      );
    }

    const payload = JSON.parse(responseText) as {
      output_text?: string;
      output?: Array<{
        content?: Array<{ parsed?: Record<string, unknown>; refusal?: string; text?: string; type?: string }>;
      }>;
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
    };

    const parsedOutput =
      payload.output
        ?.flatMap((item) => item.content ?? [])
        .find((item) => item.type === "output_text" && item.parsed)?.parsed ??
      null;

    if (parsedOutput) {
      return parseGradingModelOutput(
        JSON.stringify(parsedOutput),
        task,
        config.model,
      );
    }

    const refusal =
      payload.output
        ?.flatMap((item) => item.content ?? [])
        .find((item) => item.type === "refusal" && typeof item.refusal === "string")
        ?.refusal ?? null;

    if (refusal) {
      throw new Error(`OpenAI grading refusal: ${refusal}`);
    }

    const text =
      payload.output_text ??
      payload.output
        ?.flatMap((item) => item.content ?? [])
        .find((item) => typeof item.text === "string" && item.text.trim().length > 0)
        ?.text ??
      payload.choices?.[0]?.message?.content ??
      "";

    if (!text.trim()) {
      throw new Error("OpenAI response did not include any textual output.");
    }

    return parseGradingModelOutput(text, task, config.model);
  } finally {
    clearTimeout(timeout);
  }
}
