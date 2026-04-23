import { NextResponse } from "next/server";
import { getFriendlyHandle } from "@/lib/feedback/identity";

export const runtime = "nodejs";

// Rate limit: 20 requests / hour / sessionId. Slightly looser than the
// general feedback widget (10/h) because a student studying hard can
// legitimately dispute multiple grades in a session.
const RATE_LIMIT_MAX = 20;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB; Discord webhook accepts 10, leave margin.

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateLimit = new Map<string, RateBucket>();

function checkRateLimit(sessionId: string): boolean {
  const now = Date.now();
  const entry = rateLimit.get(sessionId);
  if (entry && entry.resetAt > now) {
    if (entry.count >= RATE_LIMIT_MAX) return false;
    entry.count++;
    return true;
  }
  rateLimit.set(sessionId, { count: 1, resetAt: now + RATE_WINDOW_MS });
  if (rateLimit.size > 5000) pruneStaleBuckets(now);
  return true;
}

function pruneStaleBuckets(now: number): void {
  for (const [key, entry] of rateLimit.entries()) {
    if (entry.resetAt <= now) rateLimit.delete(key);
  }
}

interface DisputePayload {
  taskId: string;
  taskNumber: string;
  taskMaxPoints: number;
  taskSubTag: string;
  taskMegaTag: string;
  attemptId: string;
  studentText: string | null;
  disputeText: string | null;
  aiPointsAwarded?: number;
  aiSummary?: string;
  aiKeyMistake?: string;
  aiScoreRationale?: string;
  aiMatchedRubricClause?: string;
  aiConfidence?: number;
  aiRejectionReason?: string;
  sessionId: string;
  nickname?: string;
  email?: string;
  handle: string;
  pathname: string;
  breadcrumb: string[];
  viewport: { w: number; h: number };
  userAgent: string;
  timestamp: string;
}

function errorResponse(status: number, type: string, message: string) {
  return NextResponse.json(
    { error: { type, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function asString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.slice(0, maxLen);
}

function parsePayload(raw: unknown): DisputePayload | string {
  if (!raw || typeof raw !== "object") return "Brakuje treści.";
  const body = raw as Record<string, unknown>;

  const taskId = asString(body.taskId, 128);
  if (!taskId) return "Brakuje identyfikatora zadania.";

  const sessionId = asString(body.sessionId, 128);
  if (!sessionId) return "Brakuje identyfikatora sesji.";

  const attemptId = asString(body.attemptId, 128);
  if (!attemptId) return "Brakuje identyfikatora próby.";

  const breadcrumb: string[] = Array.isArray(body.breadcrumb)
    ? body.breadcrumb
        .filter((x): x is string => typeof x === "string")
        .slice(0, 10)
        .map((p) => p.slice(0, 512))
    : [];

  const viewportRaw = body.viewport as Record<string, unknown> | undefined;
  const viewport = {
    w: Number(viewportRaw?.w) || 0,
    h: Number(viewportRaw?.h) || 0,
  };

  return {
    taskId,
    taskNumber: asString(body.taskNumber, 32),
    taskMaxPoints: Number(body.taskMaxPoints) || 0,
    taskSubTag: asString(body.taskSubTag, 64),
    taskMegaTag: asString(body.taskMegaTag, 64),
    attemptId,
    studentText: typeof body.studentText === "string" ? body.studentText.slice(0, 2000) : null,
    disputeText: typeof body.disputeText === "string" && body.disputeText.trim().length > 0
      ? body.disputeText.trim().slice(0, 2000)
      : null,
    aiPointsAwarded: typeof body.aiPointsAwarded === "number" ? body.aiPointsAwarded : undefined,
    aiSummary: typeof body.aiSummary === "string" ? body.aiSummary.slice(0, 600) : undefined,
    aiKeyMistake: typeof body.aiKeyMistake === "string" ? body.aiKeyMistake.slice(0, 400) : undefined,
    aiScoreRationale: typeof body.aiScoreRationale === "string" ? body.aiScoreRationale.slice(0, 600) : undefined,
    aiMatchedRubricClause:
      typeof body.aiMatchedRubricClause === "string" ? body.aiMatchedRubricClause.slice(0, 200) : undefined,
    aiConfidence: typeof body.aiConfidence === "number" ? body.aiConfidence : undefined,
    aiRejectionReason: typeof body.aiRejectionReason === "string" ? body.aiRejectionReason.slice(0, 64) : undefined,
    sessionId,
    nickname: typeof body.nickname === "string" && body.nickname.trim().length > 0
      ? body.nickname.trim().slice(0, 40)
      : undefined,
    email: typeof body.email === "string" && body.email.trim().length > 0
      ? body.email.trim().slice(0, 254)
      : undefined,
    handle: asString(body.handle, 32) || getFriendlyHandle(sessionId),
    pathname: asString(body.pathname, 512),
    breadcrumb,
    viewport,
    userAgent: asString(body.userAgent, 512),
    timestamp: asString(body.timestamp, 64) || new Date().toISOString(),
  };
}

function formatWho(p: DisputePayload): string {
  const handle = p.handle || getFriendlyHandle(p.sessionId);
  if (p.nickname) return `${p.nickname} (${handle})`;
  return handle;
}

function formatAiVerdict(p: DisputePayload): string {
  const pts =
    typeof p.aiPointsAwarded === "number"
      ? `${p.aiPointsAwarded}/${p.taskMaxPoints} pkt`
      : "?/? pkt";
  const confidence =
    typeof p.aiConfidence === "number"
      ? ` · confidence ${Math.round(p.aiConfidence * 100)}%`
      : "";
  const rejection = p.aiRejectionReason ? ` · rejection: ${p.aiRejectionReason}` : "";
  return `${pts}${confidence}${rejection}`;
}

function formatAiReasoning(p: DisputePayload): string {
  const parts: string[] = [];
  if (p.aiKeyMistake) parts.push(`**Key mistake:** ${p.aiKeyMistake}`);
  if (p.aiScoreRationale) parts.push(`**Rationale:** ${p.aiScoreRationale}`);
  if (p.aiSummary) parts.push(`**Summary:** ${p.aiSummary}`);
  if (p.aiMatchedRubricClause) parts.push(`**Rubric path:** ${p.aiMatchedRubricClause}`);
  return parts.join("\n\n").slice(0, 1024) || "(brak rationale z modelu)";
}

function buildDiscordPayload(p: DisputePayload, photoFilename: string) {
  return {
    username: "matura-grading-dispute",
    embeds: [
      {
        title: "🎓 Nie zgadzam się z oceną",
        description: `Student zgłosił że ocena była niepoprawna. Zdjęcie rozwiązania w załączniku.`,
        color: 0xa855f7, // purple — distinct from general feedback (green/red/orange)
        timestamp: p.timestamp,
        image: { url: `attachment://${photoFilename}` },
        fields: [
          { name: "👤 Kto", value: formatWho(p), inline: true },
          { name: "📧 Email", value: p.email ?? "brak", inline: true },
          {
            name: "📝 Zadanie",
            value: `\`${p.taskId}\` · zad. ${p.taskNumber || "?"} · ${p.taskSubTag || "?"} / ${p.taskMegaTag || "?"}`,
            inline: false,
          },
          { name: "🤖 AI werdykt", value: formatAiVerdict(p), inline: false },
          { name: "🔍 AI uzasadnienie", value: formatAiReasoning(p), inline: false },
          ...(p.disputeText
            ? [{ name: "💬 Dlaczego się nie zgadza", value: p.disputeText.slice(0, 1024), inline: false }]
            : []),
          ...(p.studentText
            ? [{ name: "✍️ Tekst pisany przed gradingiem", value: p.studentText.slice(0, 500), inline: false }]
            : []),
          { name: "🎯 attemptId", value: `\`${p.attemptId.slice(0, 32)}\``, inline: true },
          { name: "🧭 Ścieżka", value: (p.breadcrumb.join(" → ") || "—").slice(0, 1024), inline: false },
        ],
      },
    ],
  };
}

export async function POST(request: Request) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || webhookUrl.length === 0) {
    return errorResponse(
      503,
      "webhook_not_configured",
      "Kanał zgłoszeń jest chwilowo niedostępny.",
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(400, "invalid_multipart", "Nieprawidłowy format zgłoszenia.");
  }

  const photoEntry = formData.get("photo");
  if (!(photoEntry instanceof File) || photoEntry.size === 0) {
    return errorResponse(400, "missing_photo", "Brakuje zdjęcia rozwiązania.");
  }
  if (photoEntry.size > MAX_PHOTO_BYTES) {
    return errorResponse(413, "photo_too_large", "Zdjęcie jest za duże (max 5 MB).");
  }

  const payloadRaw = formData.get("payload");
  if (typeof payloadRaw !== "string") {
    return errorResponse(400, "missing_payload", "Brakuje danych kontekstowych.");
  }

  let payloadObject: unknown;
  try {
    payloadObject = JSON.parse(payloadRaw);
  } catch {
    return errorResponse(400, "invalid_payload_json", "Nieprawidłowy JSON w payload.");
  }

  const parsed = parsePayload(payloadObject);
  if (typeof parsed === "string") {
    return errorResponse(400, "invalid_request", parsed);
  }

  if (!checkRateLimit(parsed.sessionId)) {
    return errorResponse(
      429,
      "rate_limited",
      "Dostaliśmy sporo zgłoszeń z tej przeglądarki — spróbuj później (max 20/godzinę).",
    );
  }

  // Sanitise filename — Discord is forgiving but avoid passing through weird
  // characters from the client. Fall back to a neutral default.
  const photoFilename = (photoEntry.name || "solution.jpg")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 100) || "solution.jpg";

  // Discord multipart webhook: files[N] + payload_json. Discord hosts the
  // image and shows it inline in the embed (via attachment:// URL).
  const discordForm = new FormData();
  discordForm.append("files[0]", photoEntry, photoFilename);
  discordForm.append(
    "payload_json",
    JSON.stringify(buildDiscordPayload(parsed, photoFilename)),
  );

  try {
    const discordResponse = await fetch(webhookUrl, {
      method: "POST",
      body: discordForm,
    });
    if (!discordResponse.ok) {
      if (discordResponse.status === 429) {
        return errorResponse(
          503,
          "webhook_throttled",
          "Discord chwilowo odrzuca wiadomości. Spróbuj za moment.",
        );
      }
      console.error(
        `[grading-dispute] Discord webhook returned ${discordResponse.status}: ${await discordResponse.text().catch(() => "")}`,
      );
      return errorResponse(
        502,
        "webhook_error",
        "Nie udało się wysłać zgłoszenia.",
      );
    }
  } catch (error) {
    console.error(
      `[grading-dispute] webhook fetch failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return errorResponse(502, "webhook_unreachable", "Kanał zgłoszeń nie odpowiada.");
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
