import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Public routes: accessible without authentication.
// `/` serves the "under construction" landing — visible to everyone.
// `/login` is the credential entry point.
const PUBLIC_PATHS = new Set(["/", "/login"]);

// Authenticated users on the landing or login page jump straight to the app.
const AUTH_BOUNCE_FROM = new Set(["/", "/login"]);
const AUTH_BOUNCE_TO = "/zadania";

export function middleware(request: NextRequest) {
  const user = request.cookies.get("user");
  const { pathname } = request.nextUrl;

  // Anonymous visitor on a protected page → login.
  if (!user && !PUBLIC_PATHS.has(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Authenticated visitor on a public teaser page → app.
  if (user && AUTH_BOUNCE_FROM.has(pathname)) {
    return NextResponse.redirect(new URL(AUTH_BOUNCE_TO, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth).*)"],
};
