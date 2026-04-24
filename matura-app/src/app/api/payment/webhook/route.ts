import { NextResponse } from "next/server";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { payments } from "@/db/schema";
import { safeLogEvent, requestContext, errorPayload } from "@/lib/events";

export const runtime = "nodejs";

const ROUTE = "/api/payment/webhook";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("STRIPE_SECRET_KEY_MISSING");
  return new Stripe(key);
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const ctx = (extra?: Record<string, unknown>) =>
    requestContext({ request, requestId, route: ROUTE, extra });

  const sig = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!secret) {
    safeLogEvent("webhook.rejected_not_configured", null, ctx());
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 503 });
  }

  if (!sig) {
    safeLogEvent("webhook.rejected_missing_signature", null, ctx());
    return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(rawBody, sig, secret);
  } catch (e) {
    safeLogEvent("webhook.rejected_invalid_signature", null, {
      ...ctx(),
      ...errorPayload(e),
      body_size_bytes: rawBody.length,
    });
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.user_id ?? null;
      const paymentIntentId =
        typeof session.payment_intent === "string" ? session.payment_intent : null;
      const stripeCustomerId =
        typeof session.customer === "string" ? session.customer : null;

      if (!userId) {
        // Metadata is authoritative for user_id — refuse loudly when missing.
        safeLogEvent("stripe.checkout.completed_missing_user_id", null, {
          ...ctx(),
          session_id: session.id,
          payment_intent: paymentIntentId,
          amount_total: session.amount_total,
          event_id: event.id,
        });
      } else {
        // UPSERT — /api/payment's pending INSERT could still be in flight when
        // this webhook arrives (race on fast Stripe responses). UPDATE-only
        // would silently affect 0 rows on race loss; UPSERT guarantees a
        // completed row either way.
        try {
          await db
            .insert(payments)
            .values({
              userId,
              stripeCheckoutSessionId: session.id,
              stripePaymentIntentId: paymentIntentId,
              stripeCustomerId,
              productKey: session.metadata?.product ?? "default",
              amountPln: session.amount_total ?? 0,
              currency: session.currency ?? "pln",
              status: "completed",
              completedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: payments.stripeCheckoutSessionId,
              set: {
                status: "completed",
                stripePaymentIntentId: paymentIntentId,
                stripeCustomerId,
                completedAt: new Date(),
              },
            });
        } catch (e) {
          safeLogEvent("webhook.db_upsert_failed", userId, {
            ...ctx({ user_id: userId }),
            ...errorPayload(e),
            session_id: session.id,
            event_id: event.id,
          });
          throw e; // re-throw so Stripe retries (500 response below)
        }
      }

      safeLogEvent(
        "stripe.checkout.completed",
        userId,
        {
          ...ctx({ user_id: userId }),
          session_id: session.id,
          payment_intent: paymentIntentId,
          amount_total: session.amount_total,
          currency: session.currency,
          product: session.metadata?.product ?? "default",
          event_id: event.id,
        },
        `stripe.checkout.completed.${session.id}`,
      );
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;
      const piId =
        typeof charge.payment_intent === "string" ? charge.payment_intent : null;

      if (piId) {
        try {
          await db
            .update(payments)
            .set({ status: "refunded" })
            .where(eq(payments.stripePaymentIntentId, piId));
        } catch (e) {
          safeLogEvent("webhook.refund_update_failed", null, {
            ...ctx(),
            ...errorPayload(e),
            charge_id: charge.id,
            payment_intent: piId,
          });
          throw e;
        }
      } else {
        safeLogEvent("stripe.charge.refunded_missing_payment_intent", null, {
          ...ctx(),
          charge_id: charge.id,
          amount_refunded: charge.amount_refunded,
        });
      }

      safeLogEvent(
        "stripe.charge.refunded",
        null,
        {
          ...ctx(),
          charge_id: charge.id,
          payment_intent: piId,
          amount_refunded: charge.amount_refunded,
          event_id: event.id,
        },
        `stripe.charge.refunded.${charge.id}`,
      );
    } else {
      // Unknown Stripe event types — log so we can spot new ones we should handle.
      safeLogEvent("webhook.unhandled_event_type", null, {
        ...ctx(),
        event_type: event.type,
        event_id: event.id,
      });
    }
  } catch (e) {
    // Caught handler errors get logged + we return 500 so Stripe retries.
    // idempotency_key above makes retries safe (no duplicate events).
    safeLogEvent("webhook.handler_error", null, {
      ...ctx(),
      ...errorPayload(e),
      event_type: event.type,
      event_id: event.id,
    });
    return NextResponse.json({ error: "handler_error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
