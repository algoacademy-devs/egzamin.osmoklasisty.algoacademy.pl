import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/tasks";
import {
  callOpenAIGrader,
  fileToDataUrl,
  getProviderConfigsWithFallback,
  GradingProviderError,
  validateSubmissionFile,
} from "@/lib/grading";
import { getUser } from "@/lib/auth/get-user";
import { buildLoginUrl } from "@/lib/auth/auth-urls";
import { upsertUser, isUserPremium, insertAttempt } from "@/db/queries";
import { safeLogEvent, requestContext, errorPayload } from "@/lib/events";

export const runtime = "nodejs";

type JsonSubmissionBody = {
  taskId?: unknown;
  studentText?: unknown;
  photoDataUrl?: unknown;
  photoBase64?: unknown;
  photoMimeType?: unknown;
};

// EVERY exit from /api/grade (success or failure) produces an event row with
// full context. See docs/tasks/.../postgres-oauth-persistence for the rule:
// "w events każda podejrzana zła rzecz musi mieć swój log z ful context".
//
// Event types:
//   grading.requested                  — POST accepted, about to call AI
//   grading.rejected_unauthenticated   — no session cookie
//   grading.rejected_no_provider       — OPENAI_API_KEY missing
//   grading.rejected_invalid_body      — multipart/JSON parse failed
//   grading.rejected_task_not_found    — taskId doesn't match static data
//   grading.rejected_no_photo          — photo param empty
//   grading.provider_error             — one provider failed (logged on fall-through)
//   grading.failed                     — ALL providers failed (user sees 502)
//   grading.succeeded                  — returned 200 + attempt row inserted
//   grading.db_persist_failed          — grade returned but DB insert died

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
    { status, headers: { "Cache-Control": "no-store" } },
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

const ROUTE = "/api/grade";

function buildCtx(data: {
  request: Request;
  requestId: string;
  userId?: string | null;
  taskId?: string;
  extra?: Record<string, unknown>;
}): Record<string, unknown> {
  const ctx = requestContext({
    request: data.request,
    requestId: data.requestId,
    userId: data.userId ?? null,
    route: ROUTE,
    extra: data.extra,
  });
  if (data.taskId) ctx.task_id = data.taskId;
  return ctx;
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const startMs = Date.now();

  // ── STAGE 1: Auth gate ────────────────────────────────────────────────────
  const user = await getUser();
  if (!user) {
    safeLogEvent(
      "grading.rejected_unauthenticated",
      null,
      buildCtx({ request, requestId }),
    );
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

  // Persist / refresh user cache — errors logged but non-fatal.
  try {
    await upsertUser(user);
  } catch (e) {
    safeLogEvent("grading.upsert_user_failed", user.id, {
      ...buildCtx({ request, requestId, userId: user.id }),
      ...errorPayload(e),
    });
  }

  // ── STAGE 2: Premium resolution (drives model selection) ──────────────────
  let isPremium = false;
  try {
    isPremium = await isUserPremium(user.id);
  } catch (e) {
    safeLogEvent("grading.is_premium_check_failed", user.id, {
      ...buildCtx({ request, requestId, userId: user.id }),
      ...errorPayload(e),
    });
  }

  // ── STAGE 3: Provider config (OPENAI_API_KEY presence) ────────────────────
  // Tier mapping is provisional here — Task 8 will wire the proper anon path
  // (no cookie → "anon") at the route handler. For now we only distinguish
  // logged-free vs logged-premium since this branch only runs for cookie holders.
  const providerConfigs = getProviderConfigsWithFallback({
    tier: isPremium ? "premium" : "free",
  });
  if (providerConfigs.length === 0) {
    safeLogEvent(
      "grading.rejected_no_provider",
      user.id,
      buildCtx({
        request,
        requestId,
        userId: user.id,
        extra: {
          is_premium: isPremium,
          has_openai_api_key: Boolean(process.env.OPENAI_API_KEY?.trim()),
          openai_base_url_env: process.env.OPENAI_BASE_URL ?? null,
        },
      }),
    );
    return errorResponse(
      503,
      "provider_configuration_missing",
      "Ocena AI nie jest skonfigurowana.",
      "Ustaw `OPENAI_API_KEY`, aby włączyć ocenianie.",
      ["OPENAI_API_KEY"],
    );
  }

  // ── STAGE 4: Body parsing (multipart or JSON) ─────────────────────────────
  const contentType = request.headers.get("content-type") ?? "";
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
    const message = error instanceof Error ? error.message : "Invalid grading request.";
    safeLogEvent("grading.rejected_invalid_body", user.id, {
      ...buildCtx({ request, requestId, userId: user.id }),
      ...errorPayload(error),
    });
    return errorResponse(400, "invalid_request", message);
  }

  // ── STAGE 5: Task existence check ────────────────────────────────────────
  const task = getTaskById(taskId);
  if (!task) {
    safeLogEvent("grading.rejected_task_not_found", user.id, {
      ...buildCtx({ request, requestId, userId: user.id, taskId }),
    });
    return errorResponse(404, "task_not_found", `Nie znaleziono zadania ${taskId}.`);
  }

  // ── STAGE 6: Photo present ───────────────────────────────────────────────
  if (!photoDataUrl) {
    safeLogEvent("grading.rejected_no_photo", user.id, {
      ...buildCtx({ request, requestId, userId: user.id, taskId }),
      photo_size_bytes: photoSizeBytes ?? null,
    });
    return errorResponse(400, "invalid_request", "Brakuje zdjęcia rozwiązania.");
  }

  // ── STAGE 7: Valid request — mark started ────────────────────────────────
  safeLogEvent("grading.requested", user.id, {
    ...buildCtx({ request, requestId, userId: user.id, taskId }),
    is_premium: isPremium,
    photo_size_bytes: photoSizeBytes ?? null,
    model: providerConfigs[0]!.model,
    source_level: task.source_level,
    source_year: task.source_year,
  });

  // ── STAGE 8: Grading loop (with per-provider failure logs) ───────────────
  const failures: { provider: string; model: string; error: string }[] = [];

  for (const providerConfig of providerConfigs) {
    try {
      const result = await callOpenAIGrader(providerConfig, task, photoDataUrl, studentText);
      const durationMs = Date.now() - startMs;

      if (failures.length > 0) {
        console.warn(
          `[grade] ${providerConfig.provider} succeeded after ${failures.length} fallback(s)`,
        );
      }

      // Shared UUID so DB attempt row and client-side LS row use the same id
      // (otherwise LS hydration from DB creates phantom duplicates).
      const attemptId = crypto.randomUUID();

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
          safeLogEvent("grading.succeeded", user.id, {
            ...buildCtx({ request, requestId, userId: user.id, taskId }),
            attempt_id: attemptId,
            provider: result.provider,
            model: result.model,
            points_awarded: result.points_awarded,
            max_points: result.max_points,
            confidence: result.confidence,
            rejection_reason: result.rejection_reason ?? "none",
            need_human_review: result.need_human_review,
            duration_ms: durationMs,
            input_tokens: result.usage?.input_tokens ?? null,
            output_tokens: result.usage?.output_tokens ?? null,
            is_premium: isPremium,
          });
        })
        .catch((e) => {
          safeLogEvent("grading.db_persist_failed", user.id, {
            ...buildCtx({ request, requestId, userId: user.id, taskId }),
            ...errorPayload(e),
            attempt_id: attemptId,
          });
        });

      return NextResponse.json(
        { ...result, attempt_id: attemptId },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({
        provider: providerConfig.provider,
        model: providerConfig.model,
        error: message,
      });
      // Log every provider failure as a separate event — even if another
      // provider succeeds afterwards, we want to see the first error.
      safeLogEvent("grading.provider_error", user.id, {
        ...buildCtx({ request, requestId, userId: user.id, taskId }),
        ...errorPayload(error),
        // Structured OpenAI error fields — available when the throw came
        // from GradingProviderError (i.e. OpenAI returned a parseable 4xx/5xx
        // envelope). Filterable in SQL per ADR 0008 query patterns:
        //   WHERE payload->>'openai_error_type' = 'insufficient_quota'
        //   WHERE (payload->>'http_status')::int = 429
        ...(error instanceof GradingProviderError
          ? {
              http_status: error.httpStatus,
              openai_error_type: error.openaiErrorType,
              openai_error_code: error.openaiErrorCode,
              openai_request_id: error.openaiRequestId,
            }
          : {}),
        provider: providerConfig.provider,
        model: providerConfig.model,
        base_url: providerConfig.baseUrl || null,
        is_premium: isPremium,
        // Boolean safety checks — temperature_sent answers "did we pass the
        // param that caused the 2026-04-24 outage?" without substring-matching
        // the error.message; has_openai_api_key mirrors what
        // grading.rejected_no_provider already records, so failures and
        // rejections share the same diagnostic shape.
        has_openai_api_key: Boolean(process.env.OPENAI_API_KEY?.trim()),
        temperature_sent: providerConfig.model !== "gpt-5-mini",
        duration_ms_so_far: Date.now() - startMs,
      });
      console.error(`[grade] ${providerConfig.provider}/${providerConfig.model} failed:`, message);
    }
  }

  // ── STAGE 9: All providers failed ────────────────────────────────────────
  safeLogEvent("grading.failed", user.id, {
    ...buildCtx({ request, requestId, userId: user.id, taskId }),
    is_premium: isPremium,
    failures,
    duration_ms: Date.now() - startMs,
  });

  return errorResponse(
    502,
    "grading_provider_error",
    "Nie udało się uzyskać oceny od żadnego dostawcy AI.",
    failures.map((f) => `${f.provider}/${f.model}: ${f.error}`).join(" | "),
  );
}
