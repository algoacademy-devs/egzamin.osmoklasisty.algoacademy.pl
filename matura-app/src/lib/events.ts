import "server-only";
import { logEvent } from "@/db/queries";

// ═══════════════════════════════════════════════════════════════════════════
// LOGGING SAFETY POLICY — read before adding fields to event payloads
// ═══════════════════════════════════════════════════════════════════════════
// DO log: user.id (UUID, not email/name), request_id, route, task_id,
//         task_number/title (public task metadata), Boolean env presence
//         (e.g. `has_openai_api_key`), error.message, first 8 lines of stack,
//         content-type, user-agent, Stripe error codes/types/params,
//         Stripe object IDs (session_id, payment_intent_id — already in
//         Stripe dashboard, not secret), photo_size_bytes (metadata only).
//
// DO NOT log: the raw photoDataUrl / photoBase64 (student PII), studentText
//             (their solution), user.email / user.name / user.imageUrl,
//             ANY env var VALUES (only `Boolean(process.env.FOO)` allowed),
//             cookie header, authorization header, Stripe card details,
//             API response bodies from OpenAI (may echo prompt text).
//
// When in doubt: log a Boolean instead of the value. log `has_X: true`
// instead of `X: "actual-value"`. A future reader grepping DB events for
// debugging should never be able to reconstruct secrets or student PII.
// ═══════════════════════════════════════════════════════════════════════════

// Centralised event emitter — every API route uses this so payload shapes
// and error-fallback behaviour stay consistent. Fire-and-forget: never awaits,
// never throws. If the DB itself is down, the event data is stringified to
// console.error so at least Docker/Dokploy container logs preserve it.
//
// Event naming convention (dot-namespaced, past tense where applicable):
//   <surface>.<action>[_<qualifier>]
// Examples:
//   grading.rejected_no_provider
//   stripe.checkout.created
//   attempt.saved_from_client
//   auth.session_fetch_failed
export function safeLogEvent(
  type: string,
  userId: string | null,
  payload: Record<string, unknown>,
  idempotencyKey?: string,
): void {
  logEvent({
    userId: userId ?? undefined,
    type,
    payload,
    idempotencyKey,
  }).catch((e) => {
    console.error(`[events] logEvent(${type}) FAILED — event lost:`, {
      type,
      user_id: userId,
      payload,
      db_error: e instanceof Error ? e.message : String(e),
    });
  });
}

// Request-level context included on every event from an API route. Use it
// to filter / aggregate events in Drizzle Gateway (e.g. "all events for
// request_id X across stages").
export function requestContext(data: {
  request: Request;
  requestId: string;
  userId?: string | null;
  route: string;
  extra?: Record<string, unknown>;
}): Record<string, unknown> {
  const { request, requestId, userId, route, extra } = data;
  return {
    request_id: requestId,
    route,
    user_id: userId ?? null,
    content_type: request.headers.get("content-type") ?? null,
    user_agent: request.headers.get("user-agent") ?? null,
    ...(extra ?? {}),
  };
}

// Serialize an Error instance into a logger-safe payload (message + trimmed stack).
// Defense-in-depth: cap message at 1000 chars so a future contributor who
// bundles user-input verbatim into a thrown Error.message can't bloat the
// events table or leak large prompt fragments. See LOGGING SAFETY POLICY above.
export function errorPayload(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const message =
      error.message.length > 1000 ? error.message.slice(0, 997) + "..." : error.message;
    return {
      error: message,
      stack: error.stack?.split("\n").slice(0, 8) ?? null,
    };
  }
  return { error: String(error).slice(0, 1000) };
}
