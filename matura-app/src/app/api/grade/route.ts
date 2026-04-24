import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/tasks";
import {
  ANON_TIER_GRADE_QUOTA,
  FREE_TIER_GRADE_QUOTA,
  PREMIUM_PER_DAY,
  PREMIUM_PER_MINUTE,
  callOpenAIGrader,
  fileToDataUrl,
  getProviderConfigsWithFallback,
  GradingProviderError,
  validateSubmissionFile,
} from "@/lib/grading";
import { getUser, type MaturaUser } from "@/lib/auth/get-user";
import { buildLoginUrl } from "@/lib/auth/auth-urls";
import { getClientIp } from "@/lib/client-ip";
import { hashClientIp } from "@/lib/grading-quota";
import {
  countAnonGradesByIpHash,
  countUserGrades,
  countUserGradesLastMinute,
  countUserGradesToday,
  incrementAnonGradeCounter,
  insertAttempt,
  isUserPremium,
  upsertUser,
} from "@/db/queries";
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
//   grading.requested                       — POST accepted, about to call AI
//   grading.rejected_no_ip                  — anon path but X-Forwarded-For missing
//   grading.rejected_no_pepper              — GRADING_IP_PEPPER env missing
//   grading.rejected_anon_quota_exceeded    — anon used their 1 free grade
//   grading.rejected_quota_exceeded         — logged-free hit FREE_TIER_GRADE_QUOTA
//   grading.rejected_premium_rate_limit     — premium 5/min or 50/day cap
//   grading.rejected_no_provider            — OPENAI_API_KEY missing
//   grading.rejected_invalid_body           — multipart/JSON parse failed
//   grading.rejected_task_not_found         — taskId doesn't match static data
//   grading.rejected_no_photo               — photo param empty
//   grading.provider_error                  — one provider failed (logged on fall-through)
//   grading.failed                          — ALL providers failed (user sees 502)
//   grading.succeeded                       — returned 200 + attempt row inserted
//   grading.db_persist_failed               — grade returned but DB insert died
//   grading.upsert_user_failed              — users-cache upsert raised
//   grading.is_premium_check_failed         — payments lookup raised
//   grading.quota_count_failed              — countUserGrades raised (fail-open)
//   grading.anon_counter_increment_failed   — UPSERT into anon_grade_counters raised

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

  // ── STAGE 1: Tier resolution + quota gates ───────────────────────────────
  // Three-tier model per ADR 0010:
  //   no cookie       → anon, 1 lifetime grade by hashed IP
  //   cookie + free   → 20 lifetime grades, gpt-5-mini
  //   cookie + paid   → unlimited, 5/min + 50/day, gpt-5.4
  let tier: "anon" | "free" | "premium";
  let userId: string | null = null;
  let user: MaturaUser | null = null;
  let isPremium = false;
  let ipHash: string | null = null;

  const sessionUser = await getUser();

  if (!sessionUser) {
    // ── ANON branch ───────────────────────────────────────────────────────
    const ip = getClientIp(request);
    if (!ip) {
      safeLogEvent(
        "grading.rejected_no_ip",
        null,
        buildCtx({ request, requestId }),
      );
      return errorResponse(
        400,
        "anon_grading_requires_ip",
        "Nie można sprawdzić limitu anonimowego — zaloguj się, żeby kontynuować.",
        undefined,
        ["X-Forwarded-For"],
      );
    }
    const pepper = process.env.GRADING_IP_PEPPER?.trim();
    if (!pepper) {
      safeLogEvent(
        "grading.rejected_no_pepper",
        null,
        buildCtx({ request, requestId }),
      );
      return errorResponse(
        503,
        "ip_pepper_missing",
        "Konfiguracja serwera niekompletna.",
        undefined,
        ["GRADING_IP_PEPPER"],
      );
    }
    ipHash = hashClientIp(ip, pepper);
    const anonCount = await countAnonGradesByIpHash(ipHash);
    if (anonCount >= ANON_TIER_GRADE_QUOTA) {
      safeLogEvent("grading.rejected_anon_quota_exceeded", null, {
        ...buildCtx({ request, requestId }),
        ip_hash_present: true,
        count: anonCount,
        cap: ANON_TIER_GRADE_QUOTA,
      });
      return NextResponse.json(
        {
          error: {
            type: "anon_quota_exceeded",
            message:
              "Wykorzystałeś darmową ocenę. Zaloguj się, żeby dostać 20 więcej.",
            login_url: buildLoginUrl(),
          },
        },
        { status: 402, headers: { "Cache-Control": "no-store" } },
      );
    }
    tier = "anon";
  } else {
    // ── LOGGED branch (free or premium) ──────────────────────────────────
    user = sessionUser;
    userId = user.id;

    // Persist / refresh user cache — errors logged but non-fatal.
    try {
      await upsertUser(user);
    } catch (e) {
      safeLogEvent("grading.upsert_user_failed", user.id, {
        ...buildCtx({ request, requestId, userId: user.id }),
        ...errorPayload(e),
      });
    }

    try {
      isPremium = await isUserPremium(user.id);
    } catch (e) {
      safeLogEvent("grading.is_premium_check_failed", user.id, {
        ...buildCtx({ request, requestId, userId: user.id }),
        ...errorPayload(e),
      });
    }

    if (isPremium) {
      // ── PREMIUM rate limit (5/min + 50/day) ───────────────────────────
      const [perMinute, perDay] = await Promise.all([
        countUserGradesLastMinute(user.id),
        countUserGradesToday(user.id),
      ]);
      if (perMinute >= PREMIUM_PER_MINUTE) {
        safeLogEvent("grading.rejected_premium_rate_limit", user.id, {
          ...buildCtx({ request, requestId, userId: user.id }),
          window: "minute",
          count: perMinute,
          cap: PREMIUM_PER_MINUTE,
        });
        return NextResponse.json(
          {
            error: {
              type: "premium_rate_limit_minute",
              message: "Limit per-minute (5/min) wyczerpany. Spróbuj za moment.",
              retry_after_seconds: 60,
            },
          },
          {
            status: 429,
            headers: {
              "Cache-Control": "no-store",
              "Retry-After": "60",
            },
          },
        );
      }
      if (perDay >= PREMIUM_PER_DAY) {
        safeLogEvent("grading.rejected_premium_rate_limit", user.id, {
          ...buildCtx({ request, requestId, userId: user.id }),
          window: "day",
          count: perDay,
          cap: PREMIUM_PER_DAY,
        });
        return NextResponse.json(
          {
            error: {
              type: "premium_rate_limit_day",
              message:
                "Limit dzienny (50/day) wyczerpany. Reset o północy CET.",
              retry_after_seconds: null,
            },
          },
          { status: 429, headers: { "Cache-Control": "no-store" } },
        );
      }
      tier = "premium";
    } else {
      // ── FREE 20-lifetime quota ───────────────────────────────────────
      let lifetimeCount = 0;
      try {
        lifetimeCount = await countUserGrades(user.id);
      } catch (e) {
        safeLogEvent("grading.quota_count_failed", user.id, {
          ...buildCtx({ request, requestId, userId: user.id }),
          ...errorPayload(e),
        });
        // Fail-open on count error — don't block legitimate users on a
        // transient DB hiccup. Counter desync is recoverable next request.
      }
      if (lifetimeCount >= FREE_TIER_GRADE_QUOTA) {
        safeLogEvent("grading.rejected_quota_exceeded", user.id, {
          ...buildCtx({ request, requestId, userId: user.id }),
          count: lifetimeCount,
          cap: FREE_TIER_GRADE_QUOTA,
        });
        return NextResponse.json(
          {
            error: {
              type: "free_tier_quota_exceeded",
              message:
                "Limit 20 darmowych ocen wykorzystany. Premium daje nieograniczone.",
              details:
                "Możesz dalej rozwiązywać i self-grade'ować — AI grading wraca z premium.",
            },
          },
          { status: 402, headers: { "Cache-Control": "no-store" } },
        );
      }
      tier = "free";
    }
  }

  // ── STAGE 2: Provider config (tier-aware model selection) ────────────────
  const providerConfigs = getProviderConfigsWithFallback({ tier });
  if (providerConfigs.length === 0) {
    safeLogEvent(
      "grading.rejected_no_provider",
      userId,
      buildCtx({
        request,
        requestId,
        userId,
        extra: {
          tier,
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
    safeLogEvent("grading.rejected_invalid_body", userId, {
      ...buildCtx({ request, requestId, userId }),
      ...errorPayload(error),
    });
    return errorResponse(400, "invalid_request", message);
  }

  // ── STAGE 5: Task existence check ────────────────────────────────────────
  const task = getTaskById(taskId);
  if (!task) {
    safeLogEvent("grading.rejected_task_not_found", userId, {
      ...buildCtx({ request, requestId, userId, taskId }),
    });
    return errorResponse(404, "task_not_found", `Nie znaleziono zadania ${taskId}.`);
  }

  // ── STAGE 6: Photo present ───────────────────────────────────────────────
  if (!photoDataUrl) {
    safeLogEvent("grading.rejected_no_photo", userId, {
      ...buildCtx({ request, requestId, userId, taskId }),
      photo_size_bytes: photoSizeBytes ?? null,
    });
    return errorResponse(400, "invalid_request", "Brakuje zdjęcia rozwiązania.");
  }

  // ── STAGE 7: Valid request — mark started ────────────────────────────────
  safeLogEvent("grading.requested", userId, {
    ...buildCtx({ request, requestId, userId, taskId }),
    tier,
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

      // Anon attempts are NOT persisted to `attempts` (per ADR 0010 — anon
      // footprint is the `anon_grade_counters` row + `events` audit trail).
      // Logged users (free + premium) get the full attempts row.
      if (tier !== "anon" && userId) {
        insertAttempt({
          id: attemptId,
          userId,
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
            safeLogEvent("grading.succeeded", userId, {
              ...buildCtx({ request, requestId, userId, taskId }),
              attempt_id: attemptId,
              tier,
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
            safeLogEvent("grading.db_persist_failed", userId, {
              ...buildCtx({ request, requestId, userId, taskId }),
              ...errorPayload(e),
              attempt_id: attemptId,
            });
          });
      } else {
        // Anon success path — log directly (no DB attempt row to await).
        safeLogEvent("grading.succeeded", null, {
          ...buildCtx({ request, requestId, taskId }),
          attempt_id: attemptId,
          tier,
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
          is_premium: false,
        });
      }

      // Bump anon counter — only after grade succeeds (don't pre-increment).
      // Failure here is logged but not surfaced — user already got their
      // grade, counter desync is recoverable on next request.
      if (tier === "anon" && ipHash) {
        try {
          await incrementAnonGradeCounter(ipHash);
        } catch (e) {
          safeLogEvent("grading.anon_counter_increment_failed", null, {
            ...buildCtx({ request, requestId }),
            ...errorPayload(e),
            ip_hash_present: true,
          });
        }
      }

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
      safeLogEvent("grading.provider_error", userId, {
        ...buildCtx({ request, requestId, userId, taskId }),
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
        tier,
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
  safeLogEvent("grading.failed", userId, {
    ...buildCtx({ request, requestId, userId, taskId }),
    tier,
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
