import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth/get-user";
import { db } from "@/db/client";
import { attempts } from "@/db/schema";
import { upsertUser } from "@/db/queries";
import { safeLogEvent, requestContext, errorPayload } from "@/lib/events";
import type { Level } from "@/lib/types";
import { validateSelfGradePayload } from "./validation";

export const runtime = "nodejs";

const ROUTE = "/api/attempts";

// Shape returned to the client — matches StoredAttempt in src/lib/attempts.ts.
// Keep in sync!
type StoredAttemptDto = {
  id: string;
  taskId: string;
  taskNumber: string;
  taskTitle: string;
  sourceYear: number;
  sourceLevel: Level;
  fileName: string;
  fileSize: number;
  userAnswer?: string;
  createdAt: string;
  // Self-grade attempts persist with provider='self'; instant ABCD/TF never
  // hit DB (legacy) but now may also be mirrored for authed users. We persist
  // instant attempts with provider='instant' so the client can label them.
  // 'self' → "self", 'instant' → "instant", otherwise (typically 'openai') → "ai".
  source: "ai" | "self" | "instant";
  result: unknown;
};

// GET /api/attempts — returns the current user's attempts from DB.
// Anonymous users get an empty array (they keep using localStorage only).
export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  const user = await getUser();
  if (!user) {
    // Anon GET is expected (hydrate still runs) — log at info-ish level so we
    // can spot pathological "anon calls /api/attempts a lot" patterns.
    safeLogEvent(
      "attempts.fetched_anon",
      null,
      requestContext({ request, requestId, route: ROUTE }),
    );
    return NextResponse.json([] as StoredAttemptDto[], {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  try {
    const rows = await db
      .select()
      .from(attempts)
      .where(eq(attempts.userId, user.id))
      .orderBy(desc(attempts.createdAt));

    const dto: StoredAttemptDto[] = rows.map((r) => ({
      id: r.id,
      taskId: r.taskId,
      taskNumber: r.taskNumber,
      taskTitle: r.taskTitle,
      sourceYear: r.sourceYear,
      sourceLevel: r.sourceLevel as Level,
      fileName: r.imageFilename ?? "",
      fileSize: r.imageSizeBytes ?? 0,
      userAnswer: r.userAnswer ?? undefined,
      createdAt: r.createdAt.toISOString(),
      // Self-grade rows have provider='self'; AI rows have provider='openai'.
      // Without this explicit tag, LS backfill on the client mis-classifies
      // self-grades as 'instant' (because fileName=""+fileSize=0), and the
      // AttemptSourceBadge then renders ⚡ Auto instead of ✏️ Własna.
      source:
        r.provider === "self" ? "self" : r.provider === "instant" ? "instant" : "ai",
      result: r.result,
    }));

    return NextResponse.json(dto, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    safeLogEvent("attempts.fetch_db_failed", user.id, {
      ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
      ...errorPayload(e),
    });
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

// POST /api/attempts — client-side write path. AI grades also flow through
// /api/grade which writes directly; this endpoint mainly catches self-grades
// and any LS-only attempts being migrated on first login.
// Idempotent on `id` — re-submitting the same UUID is a no-op.
type PostBody = {
  id?: unknown;
  taskId?: unknown;
  taskNumber?: unknown;
  taskTitle?: unknown;
  sourceYear?: unknown;
  sourceLevel?: unknown;
  fileName?: unknown;
  fileSize?: unknown;
  userAnswer?: unknown;
  createdAt?: unknown;
  source?: unknown;
  note?: unknown;
  result?: unknown;
};

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const user = await getUser();
  if (!user) {
    safeLogEvent(
      "attempts.rejected_unauthenticated",
      null,
      requestContext({ request, requestId, route: ROUTE }),
    );
    return NextResponse.json(
      { error: "unauthenticated" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: PostBody;
  try {
    body = (await request.json()) as PostBody;
  } catch (e) {
    safeLogEvent("attempts.rejected_invalid_json", user.id, {
      ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
      ...errorPayload(e),
    });
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : null;
  const taskId = typeof body.taskId === "string" ? body.taskId : null;
  const taskNumber = typeof body.taskNumber === "string" ? body.taskNumber : null;
  const taskTitle = typeof body.taskTitle === "string" ? body.taskTitle : null;
  const sourceYear = typeof body.sourceYear === "number" ? body.sourceYear : null;
  const sourceLevel =
    body.sourceLevel === "PP" || body.sourceLevel === "PR" ? body.sourceLevel : null;
  const userAnswer = typeof body.userAnswer === "string" ? body.userAnswer : null;

  if (!id || !taskId || !taskNumber || !taskTitle || sourceYear === null || !sourceLevel) {
    safeLogEvent("attempts.rejected_invalid_attempt", user.id, {
      ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
      received: {
        id_type: typeof body.id,
        task_id_type: typeof body.taskId,
        task_number_type: typeof body.taskNumber,
        task_title_type: typeof body.taskTitle,
        source_year: body.sourceYear,
        source_level: body.sourceLevel,
      },
    });
    return NextResponse.json({ error: "invalid_attempt" }, { status: 400 });
  }

  // Resolve attempt source — top-level body field takes precedence over
  // whatever may be inside `result`. Default is "ai" for all legacy/migrated
  // attempts that don't declare a source.
  const source: "ai" | "self" | "instant" =
    body.source === "self" || body.source === "instant" ? body.source : "ai";

  const result = (body.result ?? {}) as Record<string, unknown>;
  const pointsAwarded = numOr(result.points_awarded ?? result.pointsAwarded, 0);
  const maxPoints = numOr(result.max_points ?? result.maxPoints, 1);

  // Self-grade branch: validate note + points, then override all AI-specific
  // fields with server-authoritative values so clients can't fake provider/model.
  if (source === "self") {
    // Note may arrive at top-level (server contract) or inside result (client
    // wires it both ways per spec § 7). Accept either; top-level wins.
    const noteForValidation =
      typeof body.note === "string"
        ? body.note
        : typeof result.note === "string"
          ? result.note
          : "";

    const validation = validateSelfGradePayload({
      note: noteForValidation,
      pointsAwarded,
      maxPoints,
    });

    if (!validation.ok) {
      safeLogEvent("attempts.rejected_self_grade_validation", user.id, {
        ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
        attempt_id: id,
        task_id: taskId,
        code: validation.code,
        note_length: noteForValidation.length,
        points_awarded: pointsAwarded,
        max_points: maxPoints,
      });
      return NextResponse.json(
        { error: "invalid_attempt", code: validation.code },
        { status: 400 },
      );
    }
  }

  // Ensure users row exists before the FK.
  try {
    await upsertUser(user);
  } catch (e) {
    safeLogEvent("attempts.upsert_user_failed", user.id, {
      ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
      ...errorPayload(e),
    });
  }

  // Resolve per-field values. For source="self" the AI-specific fields are
  // overridden server-side — clients cannot claim provider="openai" on a self-grade.
  let provider: string;
  let model: string;
  let confidence: number;
  let needHumanReview: boolean;
  let rejectionReason: string;
  let inputTokens: number | null;
  let outputTokens: number | null;

  if (source === "self") {
    provider = "self";
    model = "self";
    confidence = 1.0;
    needHumanReview = false;
    rejectionReason = "none";
    inputTokens = null;
    outputTokens = null;
  } else if (source === "instant") {
    // Instant-grade closed tasks (ABCD/TF/3-digit) are computed client-side.
    // Persist with provider='instant' so reads can distinguish them from self-grade.
    provider = "instant";
    model = "instant";
    confidence = 1.0;
    needHumanReview = false;
    rejectionReason = "none";
    inputTokens = null;
    outputTokens = null;
  } else {
    confidence = clamp01(numOr(result.confidence, 1));
    needHumanReview = Boolean(result.need_human_review ?? result.needHumanReview);
    rejectionReason = normalizeRejection(result.rejection_reason ?? result.rejectionReason);
    provider = typeof result.provider === "string" ? result.provider : "self";
    model = typeof result.model === "string" ? result.model : "self";
    const usage = (result.usage ?? {}) as { input_tokens?: unknown; output_tokens?: unknown };
    inputTokens = typeof usage.input_tokens === "number" ? usage.input_tokens : null;
    outputTokens = typeof usage.output_tokens === "number" ? usage.output_tokens : null;
  }

  try {
    await db
      .insert(attempts)
      .values({
        id,
        userId: user.id,
        taskId,
        taskNumber,
        taskTitle,
        sourceYear,
        sourceLevel,
        imageFilename: typeof body.fileName === "string" ? body.fileName : null,
        imageSizeBytes: typeof body.fileSize === "number" ? body.fileSize : null,
        userAnswer,
        provider,
        model,
        pointsAwarded,
        maxPoints,
        confidence,
        needHumanReview,
        rejectionReason,
        inputTokens,
        outputTokens,
        result,
      })
      .onConflictDoNothing({ target: attempts.id });

    // Compute note_length for self-grade logging (never log note content).
    const noteLength =
      source === "self"
        ? typeof body.note === "string"
          ? body.note.length
          : typeof result.note === "string"
            ? result.note.length
            : 0
        : undefined;

    safeLogEvent("attempt.saved_from_client", user.id, {
      ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
      attempt_id: id,
      task_id: taskId,
      provider,
      model,
      source,
      points_awarded: pointsAwarded,
      max_points: maxPoints,
      source_level: sourceLevel,
      source_year: sourceYear,
      parser_hit: result.rubric_tier_index !== null && result.rubric_tier_index !== undefined,
      ...(source === "self" ? { note_length: noteLength } : {}),
    });

    return NextResponse.json({ id }, { status: 200 });
  } catch (e) {
    safeLogEvent("attempts.insert_db_failed", user.id, {
      ...requestContext({ request, requestId, userId: user.id, route: ROUTE }),
      ...errorPayload(e),
      attempt_id: id,
      task_id: taskId,
      provider,
    });
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

function numOr(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function normalizeRejection(v: unknown): string {
  const allowed = new Set([
    "none",
    "blank",
    "unreadable",
    "not_a_solution",
    "wrong_task",
    "figure_missing",
  ]);
  if (typeof v === "string" && allowed.has(v)) return v;
  return "none";
}
