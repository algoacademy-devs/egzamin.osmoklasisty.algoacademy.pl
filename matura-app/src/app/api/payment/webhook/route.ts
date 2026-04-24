import { NextResponse } from "next/server";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { payments } from "@/db/schema";
import { logEvent } from "@/db/queries";

export const runtime = "nodejs";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("STRIPE_SECRET_KEY_MISSING");
  return new Stripe(key);
}

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!secret) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 503 });
  }

  if (!sig) {
    return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(rawBody, sig, secret);
  } catch (e) {
    console.error("[webhook] signature verification failed:", e instanceof Error ? e.message : e);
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

      // UPSERT — /api/payment's pending INSERT could still be in flight when
      // this webhook arrives (race on fast Stripe responses). UPDATE-only would
      // silently affect 0 rows; UPSERT by stripe_checkout_session_id guarantees
      // a completed row either way. amount/product reconstructed from session
      // for the insert branch (where we don't have the pending row yet).
      if (!userId) {
        // Metadata is authoritative for user_id — refuse silently if missing.
        console.error(`[webhook] checkout.session.completed missing user_id metadata: ${session.id}`);
      } else {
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
      }

      await logEvent({
        userId: userId ?? undefined,
        type: "stripe.checkout.completed",
        payload: {
          session_id: session.id,
          payment_intent: paymentIntentId,
          amount_total: session.amount_total,
          currency: session.currency,
          product: session.metadata?.product ?? "default",
        },
        idempotencyKey: `stripe.checkout.completed.${session.id}`,
      });

      console.log(`[webhook] checkout.session.completed: ${session.id} user=${userId ?? "unknown"}`);
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;
      const piId =
        typeof charge.payment_intent === "string" ? charge.payment_intent : null;

      if (piId) {
        await db
          .update(payments)
          .set({ status: "refunded" })
          .where(eq(payments.stripePaymentIntentId, piId));
      }

      await logEvent({
        type: "stripe.charge.refunded",
        payload: { charge_id: charge.id, payment_intent: piId, amount: charge.amount_refunded },
        idempotencyKey: `stripe.charge.refunded.${charge.id}`,
      });

      console.log(`[webhook] charge.refunded: ${charge.id}`);
    }
    // Other event types are ignored — add handlers here as needed.
  } catch (e) {
    console.error("[webhook] handler error:", e instanceof Error ? e.message : e);
    // Return 500 so Stripe retries — idempotency_key on logEvent prevents duplicate events.
    return NextResponse.json({ error: "handler_error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
