import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/tasks";
import {
  callGeminiGrader,
  callOpenAIGrader,
  fileToDataUrl,
  getProviderConfigsWithFallback,
  validateSubmissionFile,
} from "@/lib/grading";
import { getUser } from "@/lib/auth/get-user";
import { buildLoginUrl } from "@/lib/auth/auth-urls";
import { upsertUser, isUserPremium, insertAttempt, logEvent } from "@/db/queries";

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
      headers: { "Cache-Control": "no-store" },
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

  if (!taskId) throw new Error("Brakuje identyfikatora zadania.");

  const studentText =
    typeof body.studentText === "string" ? body.studentText.trim() : "";

  if (typeof body.photoDataUrl === "string" && body.photoDataUrl.trim()) {
    return { taskId, studentText: studentText || undefined, photoDataUrl: body.photoDataUrl.trim() };
  }

  if (
    typeof body.photoBase64 === "string" &&
    body.photoBase64.trim() &&
    typeof body.photoMimeType === "string" &&
    body.photoMimeType.trim()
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

  if (typeof taskId !== "string" || !taskId.trim()) {
    throw new Error("Brakuje identyfikatora zadania.");
  }

  if (!(photo instanceof File)) throw new Error("Brakuje pliku ze zdjęciem.");

  const validationError = validateSubmissionFile(photo);
  if (validationError) throw new Error(validationError);

  return {
    taskId: taskId.trim(),
    studentText:
      typeof studentText === "string" && studentText.trim()
        ? studentText.trim()
        : undefined,
    photo,
  };
}

export async function POST(request: Request) {
  // Auth gate — AI grading is login-gated per ADR 0006.
  const user = await getUser();
  if (!user) {
    return NextResponse.json(
      {
        error: {
          type: "unauthenticated",
          message: "Zaloguj się, aby ocenić rozwiązanie.",
          login_url: buildLoginUrl(),
        },
      },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Persist / refresh user cache in DB (idempotent).
  try {
    await upsertUser(user);
  } catch (e) {
    console.error("[grade] upsertUser failed:", e);
    // Non-fatal — continue grading even if DB write fails.
  }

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
  let photoSizeBytes: number | undefined;

  try {
    if (contentType.includes("multipart/form-data")) {
      const submission = await readMultipartSubmission(request);
      taskId = submission.taskId;
      studentText = submission.studentText;
      photoSizeBytes = submission.photo.size;
      photoDataUrl = await fileToDataUrl(submission.photo);
    } else {
      const submission = await readJsonSubmission(request);
      taskId = submission.taskId;
      studentText = submission.studentText;
      photoDataUrl = submission.photoDataUrl ?? "";
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid grading request.";
    return errorResponse(400, "invalid_request", message);
  }

  const task = getTaskById(taskId);
  if (!task) {
    return errorResponse(404, "task_not_found", `Nie znaleziono zadania ${taskId}.`);
  }

  if (!photoDataUrl) {
    return errorResponse(400, "invalid_request", "Brakuje zdjęcia rozwiązania.");
  }

  // Check premium status for model selection (non-blocking — default to free tier on error).
  let isPremium = false;
  try {
    isPremium = await isUserPremium(user.id);
  } catch (e) {
    console.error("[grade] isUserPremium failed:", e);
  }

  await logEvent({
    userId: user.id,
    type: "grading.requested",
    payload: { task_id: taskId, is_premium: isPremium },
  }).catch((e) => console.error("[grade] logEvent grading.requested failed:", e));

  const startMs = Date.now();
  const failures: { provider: string; error: string }[] = [];

  for (const providerConfig of providerConfigs) {
    try {
      const result =
        providerConfig.provider === "gemini"
          ? await callGeminiGrader(providerConfig, task, photoDataUrl, studentText)
          : await callOpenAIGrader(providerConfig, task, photoDataUrl, studentText);

      const durationMs = Date.now() - startMs;

      if (failures.length > 0) {
        console.warn(
          `[grade] ${providerConfig.provider} succeeded after ${failures.length} fallback(s): ` +
            failures.map((f) => `${f.provider}: "${f.error}"`).join("; "),
        );
      }

      // Generate the attempt id up front so DB and client-side LS share the same UUID.
      // Without this, LS hydration from DB would create phantom duplicates.
      const attemptId = crypto.randomUUID();

      // Persist attempt to DB (non-blocking — don't fail the response if DB is down).
      // The client will also reconcile via /api/attempts POST if this insert drops.
      insertAttempt({
        id: attemptId,
        userId: user.id,
        taskId: task.id,
        taskNumber: task.number,
        taskTitle: task.title ?? task.id,
        sourceYear: task.source_year,
        sourceLevel: task.source_level,
        imageSizeBytes: photoSizeBytes,
        provider: result.provider,
        model: result.model,
        pointsAwarded: result.points_awarded,
        maxPoints: result.max_points,
        confidence: result.confidence,
        needHumanReview: result.need_human_review,
        rejectionReason: result.rejection_reason ?? "none",
        inputTokens: result.usage?.input_tokens,
        outputTokens: result.usage?.output_tokens,
        isPremiumGrade: isPremium,
        durationMs,
        result: result as unknown as Record<string, unknown>,
      })
        .then(() => {
          return logEvent({
            userId: user.id,
            type: "grading.succeeded",
            payload: {
              attempt_id: attemptId,
              task_id: taskId,
              points_awarded: result.points_awarded,
              max_points: result.max_points,
              rejection_reason: result.rejection_reason ?? "none",
              duration_ms: durationMs,
              is_premium: isPremium,
            },
          });
        })
        .catch((e) => console.error("[grade] DB persist failed:", e));

      // Include attempt_id so the client stores it in LS under the same UUID.
      return NextResponse.json(
        { ...result, attempt_id: attemptId },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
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

  const details = failures.map((f) => `${f.provider}: ${f.error}`).join(" | ");

  await logEvent({
    userId: user.id,
    type: "grading.failed",
    payload: { task_id: taskId, failures },
  }).catch((e) => console.error("[grade] logEvent grading.failed:", e));

  return errorResponse(
    502,
    "grading_provider_error",
    "Nie udało się uzyskać oceny od żadnego dostawcy AI.",
    details,
  );
}
