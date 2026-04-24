import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getUser } from "@/lib/auth/get-user";
import { buildLoginUrl } from "@/lib/auth/auth-urls";
import { upsertUser, logEvent } from "@/db/queries";
import { db } from "@/db/client";
import { payments } from "@/db/schema";

export const runtime = "nodejs";

/**
 * Creates a Stripe Checkout Session (one-time payment, PLN) and returns its URL.
 *
 * **POST** (`/api/payment`) — only supported method (GET returns 405).
 *
 * **Request body** (JSON):
 * - `product` (optional string) — key into `PRODUCTS`; defaults to `"default"`. Unknown keys → 400 `unknown_product`.
 * - `return_url` (optional string) — path (e.g. `/solve/...`) or full URL **on the same origin** as the app;
 *   used for both Stripe `success_url` and `cancel_url`. Other origins are ignored (fallback: app root on same origin).
 *
 * **Response 200:** `{ url: string }` — open in the browser to complete payment.
 *
 * **Error responses:** JSON `{ error: { type: string, message: string, required_env?: string[] } }`
 * with appropriate HTTP status (e.g. 503 when app URL or Stripe is not configured).
 *
 * **Environment:** `STRIPE_SECRET_KEY` (server); public origin from `NEXT_PUBLIC_APP_URL` or `NEXT_PUBLIC_API_URL`,
 * else `VERCEL_URL` on Vercel. Without a resolvable origin, returns 503 `app_url_not_configured`.
 */

/**
 * Ad-hoc PLN line items. Prefer Stripe Price IDs in Dashboard once products stabilize;
 * then switch to `line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }]`.
 */
const PRODUCTS: Record<string, { name: string; unitAmount: number }> = {
  default: { name: "Matura Premium", unitAmount: 50 * 100 },
};

/** Returns a Stripe SDK instance; throws if `STRIPE_SECRET_KEY` is missing (caller maps to 503). */
function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY_MISSING");
  }
  return new Stripe(key);
}

/** Public HTTPS origin for redirect URLs (no trailing slash). Null if nothing is configured. */
function getAppOrigin(): string | null {
  const fromEnv =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "");
  }
  if (process.env.VERCEL_URL) {
    const host = process.env.VERCEL_URL.replace(/^https?:\/\//, "");
    return `https://${host}`;
  }
  return null;
}

/** JSON error body for clients; `required_env` hints which env vars to set in dev/deploy. */
function errorResponse(
  status: number,
  type: string,
  message: string,
  requiredEnv?: string[],
) {
  return NextResponse.json(
    {
      error: {
        type,
        message,
        ...(requiredEnv ? { required_env: requiredEnv } : {}),
      },
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

type JsonBody = {
  product?: unknown;
  /** Path (e.g. `/z/...`) or full URL on the same origin; used for Stripe redirect back. */
  return_url?: unknown;
};

/**
 * Resolves `return_url` to an absolute same-origin URL for Stripe redirects.
 * Rejects cross-origin values (falls back to `origin + /`).
 */
function resolveStripeReturnUrl(origin: string, raw: unknown): string {
  const fallback = `${origin}/`;
  if (typeof raw !== "string") {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }
  try {
    const base = new URL(origin);
    const resolved =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? new URL(trimmed)
        : new URL(trimmed.startsWith("/") ? trimmed : `/${trimmed}`, origin);
    if (resolved.origin !== base.origin) {
      return fallback;
    }
    return resolved.href;
  } catch {
    return fallback;
  }
}

export async function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export async function POST(request: Request) {
  // Payment requires a logged-in user so we can link the payment row to them.
  const user = await getUser();
  if (!user) {
    return NextResponse.json(
      { error: { type: "unauthenticated", message: "Zaloguj się, aby dokonać płatności.", login_url: buildLoginUrl() } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Ensure user row exists in DB before we create the payment row.
  await upsertUser(user).catch((e) =>
    console.error("[payment] upsertUser failed:", e),
  );

  let body: JsonBody;
  try {
    body = (await request.json()) as JsonBody;
  } catch {
    return errorResponse(400, "invalid_json", "Nie udało się odczytać treści.");
  }

  const key =
    typeof body.product === "string" && body.product.trim().length > 0
      ? body.product.trim()
      : "default";
  if (!Object.hasOwn(PRODUCTS, key)) {
    return errorResponse(400, "unknown_product", "Nieznany produkt.");
  }
  const product = PRODUCTS[key as keyof typeof PRODUCTS]!;

  const origin = getAppOrigin();
  if (!origin) {
    return errorResponse(
      503,
      "app_url_not_configured",
      "Brak skonfigurowanego adresu aplikacji (NEXT_PUBLIC_APP_URL lub VERCEL_URL).",
      ["NEXT_PUBLIC_APP_URL"],
    );
  }
  const returnTo = resolveStripeReturnUrl(origin, body.return_url);

  let stripe: Stripe;
  try {
    stripe = getStripe();
  } catch {
    return errorResponse(
      503,
      "stripe_not_configured",
      "Płatności są chwilowo niedostępne.",
      ["STRIPE_SECRET_KEY"],
    );
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // card always works; enable blik/p24/revolut_pay in Stripe Dashboard → Payment methods.
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "pln",
            unit_amount: product.unitAmount,
            product_data: { name: product.name },
          },
        },
      ],
      // success_url gets a ?payment=success marker so the client can fire
      // a celebration on return; cancel_url stays clean so nothing triggers.
      success_url: (() => {
        try {
          const u = new URL(returnTo);
          u.searchParams.set("payment", "success");
          return u.toString();
        } catch {
          return returnTo;
        }
      })(),
      cancel_url: returnTo,
      // user_id in metadata lets the webhook link this session back to our DB user.
      metadata: { user_id: user.id, product: key },
      payment_intent_data: {
        metadata: { user_id: user.id, product: key },
      },
    });

    if (!session.url) {
      return errorResponse(502, "stripe_no_checkout_url", "Nie udało się utworzyć sesji płatności.");
    }

    // Insert a pending payment row — webhook will flip it to 'completed'.
    await db
      .insert(payments)
      .values({
        userId: user.id,
        stripeCheckoutSessionId: session.id,
        productKey: key,
        amountPln: product.unitAmount,
        status: "pending",
      })
      .onConflictDoNothing()
      .catch((e) => console.error("[payment] insert pending payment failed:", e));

    await logEvent({
      userId: user.id,
      type: "stripe.checkout.created",
      payload: { session_id: session.id, product: key, amount_pln: product.unitAmount },
    }).catch((e) => console.error("[payment] logEvent failed:", e));

    return NextResponse.json(
      { url: session.url },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof Stripe.errors.StripeError) {
      console.error(`[payment] Stripe: ${e.type} — ${e.message}`);
      return errorResponse(502, "stripe_error", e.message);
    }
    console.error(`[payment] ${e instanceof Error ? e.message : String(e)}`);
    return errorResponse(500, "internal_error", "Nie udało się rozpocząć płatności.");
  }
}
