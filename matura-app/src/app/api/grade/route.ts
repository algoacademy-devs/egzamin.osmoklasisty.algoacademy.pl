import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/tasks";
import {
  ANON_TIER_GRADE_QUOTA,
  LOGGED_IN_PER_MINUTE,
  PER_TASK_AI_CAP,
  PER_TASK_MAX_SCORE_CAP,
  callOpenAIGrader,
  fileToDataUrl,
  getProviderConfigsWithFallback,
  GradingProviderError,
  type GradingResult,
  type GradingTier,
  validateSubmissionFile,
} from "@/lib/grading";
import { MAX_PHOTO_BYTES, isAllowedPhotoMime } from "@/lib/file-validation";
import { getUser, type MaturaUser } from "@/lib/auth/get-user";
import { buildLoginUrl } from "@/lib/auth/auth-urls";
import { getClientIp, isPrivateOrLoopback } from "@/lib/client-ip";
import { hashClientIp } from "@/lib/grading-quota";
import {
  countPerTaskAiAttempts,
  countPerTaskMaxScoreAttempts,
  countUserGradesLastMinute,
  insertAttempt,
  isUserPremium,
  tryReserveAnonGrade,
  upsertUser,
} from "@/db/queries";
import { safeLogEvent, requestContext, errorPayload } from "@/lib/events";
import { buildExemplaryGradingResult } from "@/lib/exemplary-grading-payload";

export const runtime = "nodejs";

/**
 * dev-only: `DEV_MOCK_GRADING=1` in `.env.local` — no OpenAI, optional delay, ignores quota.
 * **Ships off** — re-enable for local notification/loading tests by setting the return
 * to `process.env.NODE_ENV !== "production" && process.env.DEV_MOCK_GRADING === "1"`.
 */
function isDevMockGradingEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" && process.env.DEV_MOCK_GRADING === "1"
  );
}

function getDevMockGradingDelayMs(): number {
  const raw = process.env.DEV_MOCK_GRADING_DELAY_MS;
  const n = parseInt(String(raw ?? "25000"), 10);
  if (!Number.isFinite(n) || n < 0) return 25_000;
  return Math.min(120_000, n);
}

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
//   grading.requested                            — POST accepted, about to call AI
//   grading.rejected_no_ip                       — anon path but X-Forwarded-For missing
//   grading.rejected_no_pepper                   — GRADING_IP_PEPPER env missing
//   grading.rejected_anon_quota_exceeded         — anon used their 1 free grade
//   grading.rejected_per_minute_rate_limit       — logged-in user hit 5/min cap
//   grading.rejected_per_task_quota_exceeded     — logged-in user hit 20 AI/task cap
//   grading.rejected_per_task_max_score_exceeded — logged-in user hit 2 max-AI/task cap
//   grading.rejected_no_provider                 — OPENAI_API_KEY missing
//   grading.rejected_invalid_body                — multipart/JSON parse failed
//   grading.rejected_invalid_content_type        — request shape invalid (STAGE 0)
//   grading.rejected_task_not_found              — taskId doesn't match static data
//   grading.rejected_no_photo                    — photo param empty
//   grading.provider_error                       — one provider failed (logged on fall-through)
//   grading.failed                               — ALL providers failed (user sees 502)
//   grading.succeeded                            — returned 200 + attempt row inserted
//   grading.db_persist_failed                    — grade returned but DB insert died
//   grading.upsert_user_failed                   — users-cache upsert raised
//   grading.is_premium_check_failed              — payments lookup raised (fail-CLOSED 503)
//   grading.quota_count_failed                   — per-user/per-task count raised (fail-CLOSED 503)
//   grading.anon_reservation_failed              — tryReserveAnonGrade raised (fail-CLOSED 503)

function errorResponse(
  status: number,
  type: string,
  message: string,
  details?: string | null,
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

// Upper-bound the decoded byte length of a base64 string without actually
// decoding (Buffer.from + length would double the memory cost). Ignores
// trailing `=` padding for the upper bound — accurate to within 2 bytes.
function base64DecodedByteLength(base64: string): number {
  return Math.ceil((base64.length * 3) / 4);
}

// Parse a `data:image/png;base64,…` URL into MIME + base64 body. Returns
// null for anything that doesn't strictly match the data: URL grammar
// (no data: prefix, missing ;base64 marker, no comma separator).
function parseDataUrl(value: string): { mime: string; base64: string } | null {
  if (!value.startsWith("data:")) return null;
  const commaIdx = value.indexOf(",");
  if (commaIdx === -1) return null;
  const meta = value.slice("data:".length, commaIdx);
  const base64 = value.slice(commaIdx + 1);
  // Only accept base64-encoded data URLs — text/url-encoded form is not
  // something a legit photo upload ever produces and we don't want to
  // grow a code path for it.
  if (!meta.endsWith(";base64")) return null;
  const mime = meta.slice(0, -";base64".length).trim().toLowerCase();
  return { mime, base64 };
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

  // ── photoDataUrl path ──
  // Multipart goes through validateSubmissionFile (15 MB cap + MIME
  // allowlist). The JSON path historically did NEITHER, so an attacker
  // could send a 200 MB base64 blob with an arbitrary MIME ("image/svg+xml"
  // for prompt-injection polyglot, or no MIME at all) straight into
  // OpenAI Vision with detail: "high". That's a single-curl OpenAI bill
  // bomb that bypasses the per-tier quota gate (anon burns 1 grade but
  // gets a $$$$$ Vision call). Mirror the multipart validation here.
  if (typeof body.photoDataUrl === "string" && body.photoDataUrl.trim()) {
    const trimmed = body.photoDataUrl.trim();
    const parsed = parseDataUrl(trimmed);
    if (!parsed) {
      throw new Error("Nieprawidłowy format zdjęcia (oczekiwano data: URL).");
    }
    if (!isAllowedPhotoMime(parsed.mime)) {
      throw new Error("Plik musi być obrazem (JPEG, PNG, WebP, HEIC).");
    }
    if (base64DecodedByteLength(parsed.base64) > MAX_PHOTO_BYTES) {
      throw new Error("Plik ze zdjęciem jest zbyt duży. Maksymalny rozmiar to 15 MB.");
    }
    if (parsed.base64.length === 0) {
      throw new Error("Plik ze zdjęciem jest pusty.");
    }
    return { taskId, studentText: studentText || undefined, photoDataUrl: trimmed };
  }

  // ── photoBase64 + photoMimeType path ──
  if (
    typeof body.photoBase64 === "string" &&
    body.photoBase64.trim() &&
    typeof body.photoMimeType === "string" &&
    body.photoMimeType.trim()
  ) {
    const mime = body.photoMimeType.trim().toLowerCase();
    const base64 = body.photoBase64.trim();
    if (!isAllowedPhotoMime(mime)) {
      throw new Error("Plik musi być obrazem (JPEG, PNG, WebP, HEIC).");
    }
    if (base64DecodedByteLength(base64) > MAX_PHOTO_BYTES) {
      throw new Error("Plik ze zdjęciem jest zbyt duży. Maksymalny rozmiar to 15 MB.");
    }
    return {
      taskId,
      studentText: studentText || undefined,
      photoDataUrl: `data:${mime};base64,${base64}`,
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

  // ── STAGE 0: Cheap request-shape validation (no DB) ───────────────────────
  // Reject obviously-malformed requests BEFORE we burn DB queries on tier
  // dispatch. Bots sending GET-via-POST with no body would otherwise hit the
  // anon quota path and rack up DB load. Header-only check is cheap; full
  // body parse stays in STAGE 3.
  const contentType = request.headers.get("content-type") ?? "";
  if (
    !contentType.includes("multipart/form-data") &&
    !contentType.includes("application/json")
  ) {
    safeLogEvent("grading.rejected_invalid_content_type", null, {
      ...buildCtx({ request, requestId }),
      content_type: contentType || null,
      tier: "unknown",
    });
    return errorResponse(
      400,
      "invalid_content_type",
      "Nieprawidłowy typ żądania.",
      null,
      [],
    );
  }

  // ── STAGE 1: Tier resolution + per-user gates ───────────────────────────
  // Quota model per ADR 0011 (supersedes 0010):
  //   no cookie       → anon, 1 lifetime grade by hashed IP, gpt-5.4
  //   cookie + free   → 5/min, gpt-5-mini, no lifetime cap
  //   cookie + paid   → 5/min, gpt-5.4, no lifetime cap
  // Logged-in tiers share the same per-user gates here (5/min); per-task
  // gates (20 AI submissions, 2 max-score AI grades) fire at STAGE 5b
  // after taskId is verified to exist. Tier still drives model selection
  // in STAGE 2.
  let tier: GradingTier;
  let userId: string | null = null;
  let user: MaturaUser | null = null;
  let isPremium = false;
  let ipHash: string | null = null;

  const sessionUser = await getUser();
  const isDevMockGrading = isDevMockGradingEnabled();

  if (isDevMockGrading) {
    // Local UX testing: same loading UI + persistence path, no quota, no OpenAI.
    if (sessionUser) {
      user = sessionUser;
      userId = user.id;
      try {
        await upsertUser(user);
      } catch (e) {
        safeLogEvent("grading.upsert_user_failed", user.id, {
          ...buildCtx({ request, requestId, userId: user.id }),
          ...errorPayload(e),
          tier: "resolving",
        });
      }
      try {
        isPremium = await isUserPremium(user.id);
      } catch (e) {
        safeLogEvent("grading.is_premium_check_failed", user.id, {
          ...buildCtx({ request, requestId, userId: user.id }),
          ...errorPayload(e),
          tier: "resolving",
        });
        return errorResponse(
          503,
          "premium_check_unavailable",
          "Sprawdzenie konta premium chwilowo niedostępne. Spróbuj ponownie za chwilę.",
          null,
          [],
        );
      }
      tier = isPremium ? "premium" : "free";
    } else {
      const ip = getClientIp(request);
      if (!ip) {
        safeLogEvent("grading.rejected_no_ip", null, {
          ...buildCtx({ request, requestId }),
          tier: "anon",
        });
        return errorResponse(
          400,
          "anon_grading_requires_ip",
          "Nie można sprawdzić limitu anonimowego — zaloguj się, żeby kontynuować.",
          undefined,
          ["X-Forwarded-For"],
        );
      }
      tier = "anon";
    }
  } else if (!sessionUser) {
    // ── ANON branch ───────────────────────────────────────────────────────
    const ip = getClientIp(request);
    if (!ip) {
      safeLogEvent("grading.rejected_no_ip", null, {
        ...buildCtx({ request, requestId }),
        tier: "anon",
      });
      return errorResponse(
        400,
        "anon_grading_requires_ip",
        "Nie można sprawdzić limitu anonimowego — zaloguj się, żeby kontynuować.",
        undefined,
        ["X-Forwarded-For"],
      );
    }
    // Suspicious-XFF signal: when the leftmost XFF address is RFC1918 /
    // loopback / link-local in production, Traefik's `forwardedHeaders.
    // trustedIPs` is almost certainly misconfigured (or absent). Real
    // internet clients NEVER appear with these prefixes. Emit a
    // structured event so a SQL probe can spot the misconfig before
    // the anon quota gate becomes silently bypassable. Fail-open (we
    // still proceed with the request) — closing on this would 503
    // legit local-dev curls and health probes; the signal is what
    // matters. Skipped in dev (would fire on every localhost call).
    if (
      process.env.NODE_ENV === "production" &&
      isPrivateOrLoopback(ip)
    ) {
      safeLogEvent("grading.suspicious_xff", null, {
        ...buildCtx({ request, requestId }),
        tier: "anon",
        // Log only the FIRST OCTET of an IPv4 / first hextet of IPv6
        // for diagnostic purposes; full IP is PII even in events.
        ip_first_segment: ip.split(/[.:]/)[0] ?? null,
      });
    }
    const pepper = process.env.GRADING_IP_PEPPER?.trim();
    if (!pepper) {
      safeLogEvent("grading.rejected_no_pepper", null, {
        ...buildCtx({ request, requestId }),
        tier: "anon",
      });
      return errorResponse(
        503,
        "ip_pepper_missing",
        "Konfiguracja serwera niekompletna.",
        undefined,
        ["GRADING_IP_PEPPER"],
      );
    }
    ipHash = hashClientIp(ip, pepper);

    // Atomic INSERT-OR-NOTHING replaces the legacy count-then-increment
    // race window. tryReserveAnonGrade returns reserved=true iff the
    // INSERT actually landed (first attempt for this ip_hash); a second
    // attempt hits ON CONFLICT DO NOTHING and returns reserved=false
    // without touching count, so the F1 CHECK `count <= 1` always
    // holds and the user gets a clean 402, not a 503 from a CHECK
    // violation. Slot stays consumed even if grading later fails
    // (per ADR 0010 Q1 — counts ALL attempts including rejects).
    //
    // The slot is reserved BEFORE body parse / task lookup / photo check
    // (STAGE 3-5). ADR 0010 Q1 ("counts ALL attempts including rejects")
    // aligns with this: an anon user with a malformed multipart upload
    // still consumes their lifetime grade. The alternative (reserve
    // after STAGE 5) opens a DoS surface where anons can spam cheap
    // validation requests at no quota cost — moving the gate later is a
    // strictly worse trade for the launch window. Trade-off accepted;
    // UX mitigation is in the upload-form copy ("ostatnia darmowa").
    let reservation: { reserved: boolean; count: number };
    try {
      reservation = await tryReserveAnonGrade(ipHash, ANON_TIER_GRADE_QUOTA);
    } catch (e) {
      // Fail-CLOSED on reservation failure: a malicious anon retrying during
      // a DB hiccup could otherwise spam OpenAI calls. 503 is recoverable.
      safeLogEvent("grading.anon_reservation_failed", null, {
        ...buildCtx({ request, requestId }),
        ...errorPayload(e),
        ip_hash_present: true,
        tier: "anon",
      });
      return errorResponse(
        503,
        "anon_quota_unavailable",
        "Sprawdzenie limitu chwilowo niedostępne. Spróbuj ponownie.",
        null,
        [],
      );
    }
    if (!reservation.reserved) {
      safeLogEvent("grading.rejected_anon_quota_exceeded", null, {
        ...buildCtx({ request, requestId }),
        ip_hash_present: true,
        count: reservation.count,
        cap: ANON_TIER_GRADE_QUOTA,
        tier: "anon",
      });
      return NextResponse.json(
        {
          error: {
            type: "anon_quota_exceeded",
            message:
              "Darmowa ocena wykorzystana. Zaloguj się, żeby kontynuować.",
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
        tier: "resolving",
      });
    }

    // Fail-CLOSED on isUserPremium() error: silently demoting a paying
    // customer to free tier (gpt-5-mini + 20-cap + upgrade CTA) during a DB
    // hiccup is trust-fatal. 503 with retry hint is recoverable.
    try {
      isPremium = await isUserPremium(user.id);
    } catch (e) {
      safeLogEvent("grading.is_premium_check_failed", user.id, {
        ...buildCtx({ request, requestId, userId: user.id }),
        ...errorPayload(e),
        tier: "resolving",
      });
      return errorResponse(
        503,
        "premium_check_unavailable",
        "Sprawdzenie konta premium chwilowo niedostępne. Spróbuj ponownie za chwilę.",
        null,
        [],
      );
    }

    // ── Shared 5/min rate limit (free + premium) ────────────────────────
    // Per ADR 0011: same rate limit applies to all logged-in users.
    // Lifetime caps (formerly free=20) and per-day caps (formerly
    // premium=50) are removed — per-task caps in STAGE 5b take their
    // place. Tier (free/premium) is still resolved above for STAGE 2
    // model selection.
    let perMinute: number;
    try {
      perMinute = await countUserGradesLastMinute(user.id);
    } catch (e) {
      safeLogEvent("grading.quota_count_failed", user.id, {
        ...buildCtx({ request, requestId, userId: user.id }),
        ...errorPayload(e),
        tier: isPremium ? "premium" : "free",
        gate: "per_minute",
      });
      return errorResponse(
        503,
        "rate_limit_check_unavailable",
        "Sprawdzenie limitu chwilowo niedostępne. Spróbuj ponownie.",
        null,
        [],
      );
    }
    if (perMinute >= LOGGED_IN_PER_MINUTE) {
      safeLogEvent("grading.rejected_per_minute_rate_limit", user.id, {
        ...buildCtx({ request, requestId, userId: user.id }),
        count: perMinute,
        cap: LOGGED_IN_PER_MINUTE,
        tier: isPremium ? "premium" : "free",
      });
      return NextResponse.json(
        {
          error: {
            type: "per_minute_rate_limit",
            message: "Limit 5 ocen na minutę wykorzystany. Spróbuj za moment.",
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
    tier = isPremium ? "premium" : "free";
  }

  // ── STAGE 2: Provider config (tier-aware model selection) ────────────────
  const providerConfigs = isDevMockGrading
    ? [
        {
          provider: "openai" as const,
          apiKey: "dev-mock",
          model: "dev-mock",
          baseUrl: "",
          timeoutMs: 120_000,
        },
      ]
    : getProviderConfigsWithFallback({ tier });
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
          // Boolean per ADR 0008 banner — env var VALUES never logged.
          // Was previously the raw URL string; sufficient signal for
          // "is this a customised proxy?" without leaking the URL.
          has_openai_base_url_override: Boolean(process.env.OPENAI_BASE_URL?.trim()),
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

  // ── STAGE 3: Body parsing (multipart or JSON) ─────────────────────────────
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
      tier,
    });
    return errorResponse(400, "invalid_request", message);
  }

  // ── STAGE 4: Task existence check ────────────────────────────────────────
  const task = getTaskById(taskId);
  if (!task) {
    safeLogEvent("grading.rejected_task_not_found", userId, {
      ...buildCtx({ request, requestId, userId, taskId }),
      tier,
    });
    return errorResponse(404, "task_not_found", `Nie znaleziono zadania ${taskId}.`);
  }

  // ── STAGE 5: Photo present ───────────────────────────────────────────────
  if (!photoDataUrl) {
    safeLogEvent("grading.rejected_no_photo", userId, {
      ...buildCtx({ request, requestId, userId, taskId }),
      photo_size_bytes: photoSizeBytes ?? null,
      tier,
    });
    return errorResponse(400, "invalid_request", "Brakuje zdjęcia rozwiązania.");
  }

  // ── STAGE 5b: Per-task gates (logged-in only, ADR 0011) ──────────────────
  // Two caps per (user_id, task_id):
  //   1. PER_TASK_AI_CAP (20)        — total AI submissions on this task
  //   2. PER_TASK_MAX_SCORE_CAP (2)  — max-scoring AI grades on this task
  // After 2 max-scoring grades, AI is blocked for that task — token
  // conservation on already-mastered tasks. Self-grade and closed-form
  // retry stay open. Anon skips these gates: anon only ever gets 1 grade
  // total (gated in STAGE 1), so per-task limits can't bind.
  // Fail-CLOSED on count error: a malicious user retrying during a DB
  // hiccup could otherwise blow past the cap. 503 is recoverable.
  if (tier !== "anon" && userId) {
    let perTaskAi: number;
    let perTaskMaxScore: number;
    try {
      [perTaskAi, perTaskMaxScore] = await Promise.all([
        countPerTaskAiAttempts(userId, task.id),
        countPerTaskMaxScoreAttempts(userId, task.id),
      ]);
    } catch (e) {
      safeLogEvent("grading.quota_count_failed", userId, {
        ...buildCtx({ request, requestId, userId, taskId: task.id }),
        ...errorPayload(e),
        tier,
        gate: "per_task",
      });
      return errorResponse(
        503,
        "rate_limit_check_unavailable",
        "Sprawdzenie limitu chwilowo niedostępne. Spróbuj ponownie.",
        null,
        [],
      );
    }
    // Max-score cap checked FIRST: it's the more specific signal.
    // A user at 2 max-scores AND 19 submissions seeing "20 wykorzystanych"
    // would be misled — the right message is "rozwiązałeś idealnie 2×".
    if (perTaskMaxScore >= PER_TASK_MAX_SCORE_CAP) {
      safeLogEvent("grading.rejected_per_task_max_score_exceeded", userId, {
        ...buildCtx({ request, requestId, userId, taskId: task.id }),
        count: perTaskMaxScore,
        cap: PER_TASK_MAX_SCORE_CAP,
        tier,
      });
      return NextResponse.json(
        {
          error: {
            type: "per_task_max_score_exceeded",
            message:
              "Już rozwiązałeś to zadanie idealnie 2×. AI dla tego zadania zablokowane — przejdź do następnego.",
          },
        },
        { status: 402, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (perTaskAi >= PER_TASK_AI_CAP) {
      safeLogEvent("grading.rejected_per_task_quota_exceeded", userId, {
        ...buildCtx({ request, requestId, userId, taskId: task.id }),
        count: perTaskAi,
        cap: PER_TASK_AI_CAP,
        tier,
      });
      return NextResponse.json(
        {
          error: {
            type: "per_task_quota_exceeded",
            message:
              "Limit 20 ocen AI dla tego zadania wykorzystany. Możesz dalej rozwiązywać i self-grade'ować.",
          },
        },
        { status: 402, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  // ── STAGE 6: Valid request — mark started ────────────────────────────────
  safeLogEvent("grading.requested", userId, {
    ...buildCtx({ request, requestId, userId, taskId }),
    tier,
    photo_size_bytes: photoSizeBytes ?? null,
    model: providerConfigs[0]!.model,
    source_level: task.source_level,
    source_year: task.source_year,
  });

  // ── STAGE 7: Grading loop (with per-provider failure logs) ───────────────
  const failures: { provider: string; model: string; error: string }[] = [];

  for (const providerConfig of providerConfigs) {
    try {
      const result: GradingResult = isDevMockGrading
        ? await (async () => {
            const delayMs = getDevMockGradingDelayMs();
            if (process.env.NODE_ENV !== "production") {
              console.info(
                `[grade] DEV_MOCK_GRADING: waiting ${delayMs}ms (no OpenAI call)`,
              );
            }
            await new Promise<void>((resolve) => {
              setTimeout(resolve, delayMs);
            });
            return buildExemplaryGradingResult(task);
          })()
        : await callOpenAIGrader(providerConfig, task, photoDataUrl, studentText);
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
        // Extract JPEG bytes from data URL for photo_data column.
        // Never log the buffer (PII — student handwriting).
        let photoBuffer: Buffer | null = null;
        try {
          const commaIdx = photoDataUrl.indexOf(",");
          if (commaIdx !== -1) {
            photoBuffer = Buffer.from(photoDataUrl.slice(commaIdx + 1), "base64");
          }
        } catch {
          // Non-fatal — attempt persists without photo
        }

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
          photoData: photoBuffer ?? undefined,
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
            });
          })
          .catch((e) => {
            safeLogEvent("grading.db_persist_failed", userId, {
              ...buildCtx({ request, requestId, userId, taskId }),
              ...errorPayload(e),
              attempt_id: attemptId,
              tier,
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
        });
      }

      // Anon: omit attempt_id from the response — no DB row exists for it
      // (per ADR 0010). Including a UUID that doesn't resolve in DB would
      // mislead the client-side feedback widget which keys off attempt_id.
      if (tier === "anon") {
        return NextResponse.json(result, {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        });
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
      // GradingProviderError.toJSON() (added in F2) folds in name, message,
      // http_status, openai_error_type, openai_error_code, openai_request_id.
      // Filterable in SQL per ADR 0008 query patterns:
      //   WHERE payload->>'openai_error_type' = 'insufficient_quota'
      //   WHERE (payload->>'http_status')::int = 429
      safeLogEvent("grading.provider_error", userId, {
        ...buildCtx({ request, requestId, userId, taskId }),
        ...errorPayload(error),
        ...(error instanceof GradingProviderError ? error.toJSON() : {}),
        provider: providerConfig.provider,
        model: providerConfig.model,
        base_url: providerConfig.baseUrl || null,
        tier,
        // has_openai_api_key mirrors what grading.rejected_no_provider already
        // records, so failures and rejections share the same diagnostic shape.
        has_openai_api_key: Boolean(process.env.OPENAI_API_KEY?.trim()),
        // temperature_param_value: null = we OMITTED the param (gpt-5-mini
        // locks temperature server-side, sending it caused the 2026-04-24
        // outage); 0 = we sent temperature: 0. Logging the actual value
        // beats a derived boolean — future locked models won't silently lie.
        temperature_param_value:
          providerConfig.model === "gpt-5-mini" ? null : 0,
        duration_ms_so_far: Date.now() - startMs,
      });
      console.error(`[grade] ${providerConfig.provider}/${providerConfig.model} failed:`, message);
    }
  }

  // ── STAGE 8: All providers failed ────────────────────────────────────────
  safeLogEvent("grading.failed", userId, {
    ...buildCtx({ request, requestId, userId, taskId }),
    tier,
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
