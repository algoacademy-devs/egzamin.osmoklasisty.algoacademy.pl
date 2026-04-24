import { NextResponse } from "next/server";
import Stripe from "stripe";

export const runtime = "nodejs";

/**
 * Ad-hoc PLN line items. Prefer Stripe Price IDs in Dashboard once products stabilize;
 * then switch to `line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }]`.
 */
const PRODUCTS: Record<string, { name: string; unitAmount: number }> = {
  default: { name: "Matura Premium", unitAmount: 50 * 100 },
};

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY_MISSING");
  }
  return new Stripe(key);
}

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
      /**
       * `card` — karty; `blik` — BLIK; `p24` — Przelewy24; `revolut_pay` — Revolut Pay.
       * Włącz każdą metodę w Stripe: Settings → Payment methods (test / live zgodnie z kluczem).
       * PLN: p24, blik, revolut_pay wspierają (Revolut: m.in. gbp, eur, pln, …).
       */
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "pln",
            unit_amount: product.unitAmount,
            product_data: {
              name: product.name,
            },
          },
        },
      ],
      success_url: returnTo,
      cancel_url: returnTo,
      payment_intent_data: {
        metadata: { product: key },
      },
    });

    if (!session.url) {
      return errorResponse(
        502,
        "stripe_no_checkout_url",
        "Nie udało się utworzyć sesji płatności.",
      );
    }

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
    return errorResponse(
      500,
      "internal_error",
      "Nie udało się rozpocząć płatności.",
    );
  }
}
