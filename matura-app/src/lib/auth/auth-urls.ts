const AUTH_URL = process.env.AUTH_URL ?? "https://www.algoacademy.pl";
// Mirror the NODE_ENV-aware default from middleware.ts: in dev fall back
// to the local server so post-login lands back on the dev instance.
const MATURA_ORIGIN =
  process.env.MATURA_ORIGIN ??
  (process.env.NODE_ENV === "production"
    ? "https://matura.algoacademy.pl"
    : "http://localhost:3001");

// Login and logout are both hosted by algoacademy.pl (SSO). These helpers
// build the canonical URLs with a `redirectTo` back to matura; the primary
// app validates redirect targets against its subdomain whitelist.
// See docs/adr/0006-sso-via-algoacademy-better-auth.md.

export function buildLoginUrl(redirectTo?: string): string {
  const url = new URL("/auth/login", AUTH_URL);
  url.searchParams.set("redirectTo", redirectTo ?? MATURA_ORIGIN);
  return url.toString();
}

export function buildRegisterUrl(redirectTo?: string): string {
  const url = new URL("/auth/register", AUTH_URL);
  url.searchParams.set("redirectTo", redirectTo ?? MATURA_ORIGIN);
  return url.toString();
}

export function buildLogoutUrl(): string {
  const url = new URL("/auth/logout", AUTH_URL);
  url.searchParams.set("redirectTo", MATURA_ORIGIN);
  return url.toString();
}
