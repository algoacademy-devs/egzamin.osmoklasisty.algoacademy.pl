import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/tasks";
import {
  callGeminiGrader,
  callOpenAIGrader,
  fileToDataUrl,
  getProviderConfigsWithFallback,
  validateSubmissionFile,
} from "@/lib/grading";

export const runtime = "nodejs";

type JsonSubmissionBody = {
  taskId?: unknown;
  studentText?: unknown;
  photoDataUrl?: unknown;
  photoBase64?: unknown;
  photoMimeType?: unknown;
};

function errorResponse(
  status: number,
  type: string,
  message: string,
  details?: string,
  requiredEnv?: string[],
) {
  return NextResponse.json(
    {
      error: {
        type,
        message,
        ...(details ? { details } : {}),
        ...(requiredEnv ? { required_env: requiredEnv } : {}),
      },
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

async function readJsonSubmission(request: Request): Promise<{
  taskId: string;
  studentText?: string;
  photoDataUrl?: string;
}> {
  const body = (await request.json()) as JsonSubmissionBody;
  const taskId = typeof body.taskId === "string" ? body.taskId.trim() : "";

  if (!taskId) {
    throw new Error("Brakuje identyfikatora zadania.");
  }

  const studentText = typeof body.studentText === "string" ? body.studentText.trim() : "";

  if (typeof body.photoDataUrl === "string" && body.photoDataUrl.trim().length > 0) {
    return {
      taskId,
      studentText: studentText || undefined,
      photoDataUrl: body.photoDataUrl.trim(),
    };
  }

  if (
    typeof body.photoBase64 === "string" &&
    body.photoBase64.trim().length > 0 &&
    typeof body.photoMimeType === "string" &&
    body.photoMimeType.trim().length > 0
  ) {
    return {
      taskId,
      studentText: studentText || undefined,
      photoDataUrl: `data:${body.photoMimeType.trim()};base64,${body.photoBase64.trim()}`,
    };
  }

  throw new Error("Brakuje zdjęcia rozwiązania.");
}

async function readMultipartSubmission(request: Request): Promise<{
  taskId: string;
  studentText?: string;
  photo: File;
}> {
  const formData = await request.formData();
  const taskId = formData.get("taskId");
  const studentText = formData.get("studentText");
  const photo = formData.get("photo");

  if (typeof taskId !== "string" || taskId.trim().length === 0) {
    throw new Error("Brakuje identyfikatora zadania.");
  }

  if (!(photo instanceof File)) {
    throw new Error("Brakuje pliku ze zdjęciem.");
  }

  const validationError = validateSubmissionFile(photo);
  if (validationError) {
    throw new Error(validationError);
  }

  return {
    taskId: taskId.trim(),
    studentText: typeof studentText === "string" && studentText.trim().length > 0
      ? studentText.trim()
      : undefined,
    photo,
  };
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  const providerConfigs = getProviderConfigsWithFallback();

  if (providerConfigs.length === 0) {
    return errorResponse(
      503,
      "provider_configuration_missing",
      "Ocena AI nie jest skonfigurowana.",
      "Ustaw `GEMINI_API_KEY` lub `OPENAI_API_KEY`, aby włączyć ocenianie.",
      ["GEMINI_API_KEY", "OPENAI_API_KEY"],
    );
  }

  let taskId = "";
  let studentText: string | undefined;
  let photoDataUrl = "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const submission = await readMultipartSubmission(request);
      taskId = submission.taskId;
      studentText = submission.studentText;
      photoDataUrl = await fileToDataUrl(submission.photo);
    } else {
      const submission = await readJsonSubmission(request);
      taskId = submission.taskId;
      studentText = submission.studentText;
      photoDataUrl = submission.photoDataUrl ?? "";
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid grading request.";
    return errorResponse(400, "invalid_request", message);
  }

  const task = getTaskById(taskId);
  if (!task) {
    return errorResponse(404, "task_not_found", `Nie znaleziono zadania ${taskId}.`);
  }

  if (!photoDataUrl) {
    return errorResponse(400, "invalid_request", "Brakuje zdjęcia rozwiązania.");
  }

  // Try providers in priority order. If the preferred (Gemini) fails at runtime — timeout,
  // refusal, schema mismatch, rate limit — fall through to OpenAI instead of returning 502.
  // Only if ALL providers fail do we surface the error to the user.
  const failures: { provider: string; error: string }[] = [];

  for (const providerConfig of providerConfigs) {
    try {
      const result =
        providerConfig.provider === "gemini"
          ? await callGeminiGrader(providerConfig, task, photoDataUrl, studentText)
          : await callOpenAIGrader(providerConfig, task, photoDataUrl, studentText);

      if (failures.length > 0) {
        console.warn(
          `[grade] ${providerConfig.provider} succeeded after ${failures.length} fallback(s): ` +
            failures.map((f) => `${f.provider} failed with "${f.error}"`).join("; "),
        );
      }

      return NextResponse.json(result, {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ provider: providerConfig.provider, error: message });
      console.error(
        `[grade] provider ${providerConfig.provider} failed: ${message}` +
          (providerConfigs.indexOf(providerConfig) < providerConfigs.length - 1
            ? " — trying fallback"
            : " — no more fallbacks"),
      );
    }
  }

  const details = failures
    .map((f) => `${f.provider}: ${f.error}`)
    .join(" | ");

  return errorResponse(
    502,
    "grading_provider_error",
    "Nie udało się uzyskać oceny od żadnego dostawcy AI.",
    details,
  );
}
