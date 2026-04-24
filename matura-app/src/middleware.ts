import { NextResponse, type NextRequest } from "next/server";

// SSO model: algoacademy.pl owns the user + session tables; the session
// cookie lives on `.algoacademy.pl` and reaches this subdomain automatically.
// See docs/adr/0006-sso-via-algoacademy-better-auth.md.
const AUTH_URL = process.env.AUTH_URL ?? "https://www.algoacademy.pl";
const SESSION_ENDPOINT = `${AUTH_URL}/api/auth/matura-check`;

// `/` is the public landing — anonymous visitors should see it, authenticated
// ones bounce into the app.
const PUBLIC_PATHS = new Set(["/"]);

// Public API prefixes — the feedback widget on the landing page needs to work
// without a session. `/api/grade` stays gated through its own server-side
// check (auth gate is in the route handler). `/api/payment/webhook` is called
// by Stripe servers, not browsers, so it must bypass session checks.
const PUBLIC_API_PREFIXES = [
  "/api/feedback",
  "/api/grading-dispute",
  "/api/payment/webhook",
  "/api/auth/session", // client-side auth check — returns 401 if not logged in
  // Guarded by ARKUSZ_IMAGES_SYNC_SECRET inside the route (no session cookie).
  "/api/admin/sync-arkusz-images",
];

// Dev-only escape hatch — skips the HTTP session check entirely when
// DEV_MOCK_USER_EMAIL is set and we are not in production.
const DEV_MOCK_USER_EMAIL = process.env.DEV_MOCK_USER_EMAIL;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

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

  if (!isLoggedIn && !PUBLIC_PATHS.has(pathname)) {
    const loginUrl = new URL("/auth/login", AUTH_URL);
    loginUrl.searchParams.set("redirectTo", request.nextUrl.href);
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
