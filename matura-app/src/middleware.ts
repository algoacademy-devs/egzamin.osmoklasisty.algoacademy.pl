import { NextResponse, type NextRequest } from "next/server";
import { rateLimitAllow } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/client-ip";

// SSO model: algoacademy.pl owns the user + session tables; the session
// cookie lives on `.algoacademy.pl` and reaches this subdomain automatically.
// See docs/adr/0006-sso-via-algoacademy-better-auth.md.
const AUTH_URL = process.env.AUTH_URL ?? "https://www.algoacademy.pl";
const SESSION_ENDPOINT = `${AUTH_URL}/api/auth/matura-check`;
// In dev the prod URL would send the user to matura.algoacademy.pl after
// login instead of back to their local server, so the default flips on
// NODE_ENV. Override with `MATURA_ORIGIN=` in `.env.local` if your dev
// runs on a non-default port.
const MATURA_ORIGIN =
  process.env.MATURA_ORIGIN ??
  (process.env.NODE_ENV === "production"
    ? "https://matura.algoacademy.pl"
    : "http://localhost:3001");

// Public surfaces — anonymous visitors can browse without login. Submission
// (photo upload, ABCD/PF/3-digit click on /solve/[id]) is gated client-side
// by RegistrationPromptModal, not by middleware (per [HUMAN] 2026-04-27).
// `/api/grade` is in PUBLIC_API_PREFIXES below; the route handler itself
// can still enforce three-tier quotas (defense-in-depth, ADR 0010).
const PUBLIC_PATHS = new Set(["/"]);
const PUBLIC_PATH_PREFIXES = ["/zadania", "/solve/", "/task/", "/trening"];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  return PUBLIC_PATH_PREFIXES.some(
    (prefix) => pathname === prefix.replace(/\/$/, "") || pathname.startsWith(prefix),
  );
}

// Public API prefixes — the feedback widget on the landing page needs to work
// without a session. `/api/grade` is also public per ADR 0010 three-tier
// quota: anon visitors get 1 grade by hashed-IP, the route handler dispatches
// on tier and rejects with 402/429 as appropriate. `/api/payment/webhook` is
// called by Stripe servers, not browsers, so it must bypass session checks.
const PUBLIC_API_PREFIXES = [
  "/api/feedback",
  "/api/grade",
  "/api/grading-dispute",
  "/api/payment/webhook",
  "/api/auth/session", // client-side auth check — returns 401 if not logged in
  // Guarded by ARKUSZ_IMAGES_SYNC_SECRET inside the route (no session cookie).
  "/api/admin/sync-arkusz-images",
  // Arkusz image renderer — /solve/[id] page is public per the [HUMAN]
  // 2026-04-27 anon-can-browse decision, so its image fetch must be public
  // too. Otherwise anon sees text-only solve view (image 307→SSO→fail).
  "/api/solve/arkusz-image",
];

// Dev-only escape hatch — skips the HTTP session check entirely when
// DEV_MOCK_USER_EMAIL is set and we are not in production.
const DEV_MOCK_USER_EMAIL = process.env.DEV_MOCK_USER_EMAIL;

// Per-IP rate limit for `/api/grade` — 30 req / 1 hour / IP. Anon-tier
// quota is 1 lifetime by ip_hash, but a single IP rotating user_id (or
// abusing the logged-free 20-cap across multiple accounts) can still
// drive cost. 30/h/IP is loose enough for legit study sessions (one
// grade every 2 minutes) and tight enough that automated abuse hits it
// fast. Rate limit BEFORE auth check so the throttle applies to anon
// AND logged callers identically.
const GRADE_RATE_LIMIT_MAX = 30;
const GRADE_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── /api/grade — CORS lock + per-IP rate limit ─────────────────────────
  // Cheaper origin check first, then rate limit, then bypass auth (route
  // handler does its own three-tier dispatch per ADR 0010). Run BEFORE
  // PUBLIC_API_PREFIXES so the throttle applies to anon AND logged callers.
  if (pathname.startsWith("/api/grade")) {
    // CORS lock: cross-site script can otherwise fire /api/grade from
    // attacker.com via fetch/multipart. Browser sends `Origin` on
    // cross-origin POSTs; if present and not OUR origin, reject.
    //
    // Origin-missing case: cross-site `<form method="POST"
    // enctype="multipart/form-data">` can fire WITHOUT an Origin header in
    // some browsers, slipping past a naive same-origin check. We close that
    // gap with `Sec-Fetch-Site` — a fetch-metadata header that browsers set
    // automatically and that JavaScript CANNOT spoof. In production:
    //   - Origin present + matches MATURA_ORIGIN  → allow
    //   - Origin present + mismatch               → 403
    //   - Origin missing + Sec-Fetch-Site present + != "same-origin" → 403
    //     (browser-issued cross-site form CSRF)
    //   - Origin missing + Sec-Fetch-Site missing → allow (curl, Postman,
    //     server-to-server — non-browser clients don't set the header)
    // Dev keeps a localhost escape hatch so MATURA_ORIGIN pointing at prod
    // doesn't break local testing.
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    const selfOrigin = new URL(request.url).origin;
    if (origin) {
      if (origin !== MATURA_ORIGIN) {
        const isLocalhostDev =
          process.env.NODE_ENV !== "production" && origin === selfOrigin;
        if (!isLocalhostDev) {
          return NextResponse.json(
            {
              error: {
                type: "cors_blocked",
                message: "Cross-origin requests are not permitted.",
              },
            },
            { status: 403, headers: { "Cache-Control": "no-store" } },
          );
        }
      }
    } else if (
      process.env.NODE_ENV === "production" &&
      fetchSite &&
      fetchSite !== "same-origin"
    ) {
      // Browser sent the request (Sec-Fetch-Site present) but it's not
      // same-origin — classic cross-site form CSRF without an Origin header.
      return NextResponse.json(
        {
          error: {
            type: "cors_blocked",
            message: "Cross-site request blocked (Sec-Fetch-Site).",
          },
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const ip = getClientIp(request);
    if (
      ip &&
      !rateLimitAllow(
        ip,
        "grade",
        GRADE_RATE_LIMIT_MAX,
        GRADE_RATE_LIMIT_WINDOW_MS,
      )
    ) {
      return NextResponse.json(
        {
          error: {
            type: "rate_limited",
            message:
              "Za dużo prób z tego IP. Spróbuj za godzinę.",
          },
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(
              Math.ceil(GRADE_RATE_LIMIT_WINDOW_MS / 1000),
            ),
          },
        },
      );
    }
    // Fall through into the public-prefix branch below — auth bypass for
    // /api/grade is intentional (route handler implements three-tier).
  }

  if (PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const devMockActive =
    process.env.NODE_ENV !== "production" && !!DEV_MOCK_USER_EMAIL;

  let isLoggedIn = devMockActive;

  if (!devMockActive) {
    const cookieHeader = request.headers.get("cookie") ?? "";
    if (cookieHeader.includes("better-auth")) {
      const res = await fetch(SESSION_ENDPOINT, {
        headers: { cookie: cookieHeader },
        cache: "no-store",
      }).catch(() => null);
      isLoggedIn = !!res?.ok;
    }
  }

  if (!isLoggedIn && !isPublicPath(pathname)) {
    const loginUrl = new URL("/auth/login", AUTH_URL);
    // Use MATURA_ORIGIN, not request.nextUrl.href: in Dokploy / Next.js
    // standalone the request URL leaks the container's internal bind
    // (https://0.0.0.0:3000), which the algoacademy.pl proxy then rejects
    // against its subdomain allow-list and falls back to /app.
    loginUrl.searchParams.set(
      "redirectTo",
      `${MATURA_ORIGIN}${pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(loginUrl);
  }

  if (isLoggedIn && pathname === "/") {
    return NextResponse.redirect(new URL("/zadania", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth).*)"],
};
