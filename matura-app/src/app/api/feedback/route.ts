import { NextResponse } from "next/server";
import { getFriendlyHandle } from "@/lib/feedback/identity";
import { getUser } from "@/lib/auth/get-user";
import { safeLogEvent, requestContext, errorPayload } from "@/lib/events";

export const runtime = "nodejs";

const ROUTE = "/api/feedback";

// Rate limit: 10 requests / hour / sessionId. Fixed-window, in-memory Map.
// Single-replica friendly — feedback spam is low-value (no $ blast radius
// like /api/grade), so fixed window + per-sessionId is enough. No
// X-Forwarded-For gymnastics required.
const RATE_LIMIT_MAX = 10;
const RATE_WINDOW_MS = 60 * 60 * 1000;

const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;
const SCREENSHOT_MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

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

type Category = "bug" | "idea" | "other";

const CATEGORY_META: Record<Category, { emoji: string; label: string; color: number }> = {
  bug: { emoji: "🐛", label: "Bug", color: 0xff4b4b },
  idea: { emoji: "💡", label: "Pomysł", color: 0xff9600 },
  other: { emoji: "💬", label: "Daj znać", color: 0x58cc02 },
};

interface PassiveContext {
  locale: string;
  timezone: string;
  referrer: string;
  docTitle: string;
  sessionDurationSec: number;
  connection?: {
    effectiveType: string;
    downlinkMbps?: number;
    saveData?: boolean;
  };
  screen?: { w: number; h: number; dpr: number };
  attemptCount: number;
  recentErrors: string[];
}

interface FeedbackPayload {
  message: string;
  category: Category;
  nickname?: string;
  email?: string;
  pathname: string;
  breadcrumb: string[];
  viewport: { w: number; h: number };
  userAgent: string;
  sessionId: string;
  timestamp: string;
  passive?: PassiveContext;
}

function errorResponse(status: number, type: string, message: string) {
  return NextResponse.json(
    { error: { type, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isCategory(value: unknown): value is Category {
  return value === "bug" || value === "idea" || value === "other";
}

function asString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.slice(0, maxLen);
}

function parsePassive(value: unknown): PassiveContext | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;

  const connectionRaw = raw.connection as Record<string, unknown> | undefined;
  const connection = connectionRaw && typeof connectionRaw === "object"
    ? {
        effectiveType: typeof connectionRaw.effectiveType === "string"
          ? connectionRaw.effectiveType.slice(0, 32)
          : "unknown",
        downlinkMbps: typeof connectionRaw.downlinkMbps === "number" ? connectionRaw.downlinkMbps : undefined,
        saveData: typeof connectionRaw.saveData === "boolean" ? connectionRaw.saveData : undefined,
      }
    : undefined;

  const screenRaw = raw.screen as Record<string, unknown> | undefined;
  const screen = screenRaw && typeof screenRaw === "object"
    ? {
        w: Number(screenRaw.w) || 0,
        h: Number(screenRaw.h) || 0,
        dpr: Number(screenRaw.dpr) || 1,
      }
    : undefined;

  const recentErrors: string[] = Array.isArray(raw.recentErrors)
    ? raw.recentErrors
        .filter((x): x is string => typeof x === "string")
        .slice(0, 5)
        .map((s) => s.slice(0, 200))
    : [];

  return {
    locale: asString(raw.locale, 32) || "unknown",
    timezone: asString(raw.timezone, 64) || "unknown",
    referrer: asString(raw.referrer, 512),
    docTitle: asString(raw.docTitle, 200),
    sessionDurationSec: Math.max(0, Math.min(Number(raw.sessionDurationSec) || 0, 86400)),
    connection,
    screen,
    attemptCount: Math.max(0, Math.min(Number(raw.attemptCount) || 0, 100000)),
    recentErrors,
  };
}

function parsePayload(raw: unknown): FeedbackPayload | string {
  if (!raw || typeof raw !== "object") return "Brakuje treści.";
  const body = raw as Record<string, unknown>;

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 3) return "Wiadomość jest za krótka.";
  if (message.length > 2000) return "Wiadomość jest za długa (max 2000 znaków).";

  if (!isCategory(body.category)) return "Nieznana kategoria.";
  const category: Category = body.category;

  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!sessionId || sessionId.length > 128) return "Brakuje identyfikatora sesji.";

  let email: string | undefined;
  if (typeof body.email === "string" && body.email.trim().length > 0) {
    const candidate = body.email.trim();
    if (!isValidEmail(candidate) || candidate.length > 254) {
      return "Email wygląda niepoprawnie.";
    }
    email = candidate;
  }

  const nickname = typeof body.nickname === "string" && body.nickname.trim().length > 0
    ? body.nickname.trim().slice(0, 40)
    : undefined;

  const pathname = asString(body.pathname, 512);
  const userAgent = asString(body.userAgent, 512);
  const timestamp =
    typeof body.timestamp === "string" && body.timestamp.length <= 64
      ? body.timestamp
      : new Date().toISOString();

  const viewport: { w: number; h: number } =
    body.viewport && typeof body.viewport === "object"
      ? {
          w: Number((body.viewport as Record<string, unknown>).w) || 0,
          h: Number((body.viewport as Record<string, unknown>).h) || 0,
        }
      : { w: 0, h: 0 };

  const breadcrumb: string[] = Array.isArray(body.breadcrumb)
    ? body.breadcrumb
        .filter((x): x is string => typeof x === "string")
        .slice(0, 10)
        .map((p) => p.slice(0, 512))
    : [];

  const passive = parsePassive(body.passive);

  return {
    message,
    category,
    nickname,
    email,
    pathname,
    breadcrumb,
    viewport,
    userAgent,
    sessionId,
    timestamp,
    passive,
  };
}

function formatConnection(p: PassiveContext): string {
  const c = p.connection;
  if (!c) return "nieznane";
  const parts = [c.effectiveType];
  if (typeof c.downlinkMbps === "number") parts.push(`${c.downlinkMbps.toFixed(1)} Mbps`);
  if (c.saveData) parts.push("saveData on");
  return parts.join(" · ");
}

function formatScreenAndViewport(p: FeedbackPayload): string {
  const vp = `${p.viewport.w}×${p.viewport.h}`;
  if (!p.passive?.screen) return vp;
  const s = p.passive.screen;
  return `${vp} (ekran ${s.w}×${s.h} @ ${s.dpr}x)`;
}

function formatSession(p: FeedbackPayload): string {
  const sec = p.passive?.sessionDurationSec ?? 0;
  const mins = Math.floor(sec / 60);
  const human = mins > 0 ? `${mins}m ${sec % 60}s` : `${sec}s`;
  const attempts = p.passive?.attemptCount ?? 0;
  return `${human} · ${attempts} ocen`;
}

function formatLocale(p: PassiveContext | undefined): string {
  if (!p) return "nieznane";
  return `${p.locale} · ${p.timezone}`;
}

function formatWho(p: FeedbackPayload, handle: string): string {
  if (p.nickname) return `${p.nickname} (${handle})`;
  return handle;
}

function buildDiscordPayload(p: FeedbackPayload, screenshotFilename?: string) {
  const meta = CATEGORY_META[p.category];
  const handle = getFriendlyHandle(p.sessionId);
  const crumb = p.breadcrumb.length > 0 ? p.breadcrumb.join(" → ") : "—";
  const errors = p.passive?.recentErrors ?? [];

  const fields: Array<{ name: string; value: string; inline: boolean }> = [
    { name: "👤 Kto", value: formatWho(p, handle), inline: false },
    {
      name: "📍 Strona",
      value: p.passive?.docTitle
        ? `${p.passive.docTitle} (\`${p.pathname || "—"}\`)`
        : `\`${p.pathname || "—"}\``,
      inline: false,
    },
    { name: "🧭 Ścieżka", value: crumb.slice(0, 1024), inline: false },
    { name: "📱 Viewport", value: formatScreenAndViewport(p).slice(0, 128), inline: true },
    { name: "🌐 Lokal", value: formatLocale(p.passive).slice(0, 128), inline: true },
    { name: "📶 Sieć", value: formatConnection(p.passive ?? { } as PassiveContext).slice(0, 128), inline: true },
    { name: "⏱ Sesja", value: formatSession(p), inline: true },
    { name: "📧 Email", value: p.email ?? "brak", inline: true },
    {
      name: "🔗 Skąd",
      value: p.passive?.referrer ? p.passive.referrer.slice(0, 256) : "direct",
      inline: true,
    },
  ];

  if (errors.length > 0) {
    fields.push({
      name: `🐛 Ostatnie błędy JS (${errors.length})`,
      value: errors.map((e, i) => `${i + 1}. \`${e}\``).join("\n").slice(0, 1024),
      inline: false,
    });
  }

  fields.push({
    name: "🌐 UA",
    value: `\`${p.userAgent.slice(0, 300) || "?"}\``,
    inline: false,
  });

  const embed: Record<string, unknown> = {
    title: `${meta.emoji} ${meta.label}`,
    description: p.message.length > 1800 ? `${p.message.slice(0, 1800)}…` : p.message,
    color: meta.color,
    timestamp: p.timestamp,
    fields,
  };

  // Discord renders an inline preview when the embed image references a
  // file attached in the same multipart body via the magic
  // `attachment://<filename>` URL.
  if (screenshotFilename) {
    embed.image = { url: `attachment://${screenshotFilename}` };
  }

  return {
    username: "matura-feedback",
    embeds: [embed],
  };
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  // Feedback is public — user may or may not be authenticated.
  const user = await getUser().catch(() => null);
  const userId = user?.id ?? null;
  const ctx = (extra?: Record<string, unknown>) =>
    requestContext({ request, requestId, userId, route: ROUTE, extra });

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || webhookUrl.length === 0) {
    safeLogEvent("feedback.rejected_no_webhook_config", userId, {
      ...ctx(),
      has_discord_webhook_url: false,
    });
    return errorResponse(
      503,
      "webhook_not_configured",
      "Kanał feedbacku jest chwilowo niedostępny.",
    );
  }

  // Two wire formats:
  //  - JSON (legacy / no screenshot) — Content-Type: application/json
  //  - multipart/form-data with `payload` (JSON string) + `screenshot` (File)
  //    when the user attaches an image. We forward the file straight to
  //    Discord as a real attachment so it renders inline in the channel.
  const contentType = request.headers.get("content-type") ?? "";
  const isMultipart = contentType.includes("multipart/form-data");

  let rawBody: unknown;
  let screenshot: File | null = null;
  try {
    if (isMultipart) {
      const form = await request.formData();
      const payloadField = form.get("payload");
      if (typeof payloadField !== "string") {
        safeLogEvent("feedback.rejected_invalid_payload", userId, {
          ...ctx(),
          validation_error: "missing_payload_field",
        });
        return errorResponse(400, "invalid_request", "Brakuje treści.");
      }
      try {
        rawBody = JSON.parse(payloadField);
      } catch (e) {
        safeLogEvent("feedback.rejected_invalid_json", userId, {
          ...ctx(),
          ...errorPayload(e),
        });
        return errorResponse(400, "invalid_json", "Nie udało się odczytać treści.");
      }
      const file = form.get("screenshot");
      if (file instanceof File && file.size > 0) {
        if (!SCREENSHOT_MIME_TO_EXT[file.type]) {
          safeLogEvent("feedback.rejected_invalid_payload", userId, {
            ...ctx(),
            validation_error: "screenshot_unsupported_mime",
            screenshot_mime: file.type || "unknown",
          });
          return errorResponse(
            400,
            "invalid_request",
            "Obsługujemy tylko PNG, JPEG, WebP albo GIF.",
          );
        }
        if (file.size > SCREENSHOT_MAX_BYTES) {
          safeLogEvent("feedback.rejected_invalid_payload", userId, {
            ...ctx(),
            validation_error: "screenshot_too_large",
            screenshot_size_bytes: file.size,
          });
          return errorResponse(400, "invalid_request", "Plik jest za duży (max 5 MB).");
        }
        screenshot = file;
      }
    } else {
      rawBody = await request.json();
    }
  } catch (e) {
    safeLogEvent("feedback.rejected_invalid_json", userId, {
      ...ctx(),
      ...errorPayload(e),
    });
    return errorResponse(400, "invalid_json", "Nie udało się odczytać treści.");
  }

  const parsed = parsePayload(rawBody);
  if (typeof parsed === "string") {
    safeLogEvent("feedback.rejected_invalid_payload", userId, {
      ...ctx(),
      validation_error: parsed,
    });
    return errorResponse(400, "invalid_request", parsed);
  }

  if (!checkRateLimit(parsed.sessionId)) {
    safeLogEvent("feedback.rejected_rate_limited", userId, {
      ...ctx(),
      session_id: parsed.sessionId,
      pathname: parsed.pathname,
    });
    return errorResponse(
      429,
      "rate_limited",
      "Dostaliśmy sporo feedbacku z tej przeglądarki — daj nam chwilę (max 10/godzinę).",
    );
  }

  // Fields we log for every feedback event (success or fail after validation).
  // We DO NOT log the message body itself, email, or nickname — those are PII
  // and are already in Discord (the primary destination). Events table just
  // gets enough to answer "did it reach Discord?" and "who/where/when".
  const screenshotFilename = screenshot
    ? `screenshot.${SCREENSHOT_MIME_TO_EXT[screenshot.type]}`
    : undefined;

  const feedbackMeta = {
    category: parsed.category,
    session_id: parsed.sessionId,
    pathname: parsed.pathname,
    message_length: parsed.message.length,
    has_email: Boolean(parsed.email),
    has_nickname: Boolean(parsed.nickname),
    breadcrumb_length: parsed.breadcrumb.length,
    recent_js_errors: parsed.passive?.recentErrors?.length ?? 0,
    has_screenshot: Boolean(screenshot),
    screenshot_size_bytes: screenshot?.size ?? 0,
    screenshot_mime: screenshot?.type ?? null,
  };

  try {
    const discordPayload = buildDiscordPayload(parsed, screenshotFilename);

    let webhookInit: RequestInit;
    if (screenshot && screenshotFilename) {
      // Discord multipart upload: `payload_json` carries the embed,
      // `files[0]` carries the binary. The embed references it via
      // `attachment://<filename>` so Discord renders inline.
      const form = new FormData();
      form.append("payload_json", JSON.stringify(discordPayload));
      form.append("files[0]", screenshot, screenshotFilename);
      webhookInit = { method: "POST", body: form };
    } else {
      webhookInit = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(discordPayload),
      };
    }

    const discordResponse = await fetch(webhookUrl, webhookInit);

    if (!discordResponse.ok) {
      const bodyText = await discordResponse.text().catch(() => "");
      if (discordResponse.status === 429) {
        safeLogEvent("feedback.webhook_throttled", userId, {
          ...ctx(),
          ...feedbackMeta,
          discord_status: 429,
          discord_body_preview: bodyText.slice(0, 300),
        });
        return errorResponse(
          503,
          "webhook_throttled",
          "Discord chwilowo odrzuca wiadomości. Spróbuj za moment.",
        );
      }
      safeLogEvent("feedback.webhook_error", userId, {
        ...ctx(),
        ...feedbackMeta,
        discord_status: discordResponse.status,
        discord_body_preview: bodyText.slice(0, 300),
      });
      return errorResponse(
        502,
        "webhook_error",
        "Nie udało się wysłać wiadomości na kanał feedbacku.",
      );
    }
  } catch (error) {
    safeLogEvent("feedback.webhook_unreachable", userId, {
      ...ctx(),
      ...feedbackMeta,
      ...errorPayload(error),
    });
    return errorResponse(502, "webhook_unreachable", "Kanał feedbacku nie odpowiada.");
  }

  safeLogEvent("feedback.submitted", userId, { ...ctx(), ...feedbackMeta });

  return NextResponse.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
