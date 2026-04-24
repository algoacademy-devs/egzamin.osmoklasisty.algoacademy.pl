const AUTH_URL = process.env.AUTH_URL ?? "https://www.algoacademy.pl";
const MATURA_ORIGIN =
  process.env.MATURA_ORIGIN ?? "https://matura.algoacademy.pl";

// Login and logout are both hosted by algoacademy.pl (SSO). These helpers
// build the canonical URLs with a `redirectTo` back to matura; the primary
// app validates redirect targets against its subdomain whitelist.
// See docs/adr/0006-sso-via-algoacademy-better-auth.md.

export function buildLoginUrl(redirectTo?: string): string {
  const url = new URL("/auth/login", AUTH_URL);
  url.searchParams.set("redirectTo", redirectTo ?? MATURA_ORIGIN);
  return url.toString();
}

export function buildLogoutUrl(): string {
  const url = new URL("/auth/logout", AUTH_URL);
  url.searchParams.set("redirectTo", MATURA_ORIGIN);
  return url.toString();
}
