/**
 * Extract the trusted client IP for quota / rate-limit / audit purposes.
 *
 * Priority order:
 *   1. X-Forwarded-For (leftmost) — set by Dokploy / Traefik proxy chain
 *   2. X-Real-IP — alternative proxy header
 *   3. null — caller MUST handle (treat as unknown for quota)
 *
 * SECURITY: never trust XFF without a known proxy chain. In our setup,
 * Dokploy + Traefik strip and rebuild XFF so leftmost is the real client.
 * If we ever serve direct (no proxy), this needs revisiting.
 */
export function getClientIp(request: Request): string | null {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = request.headers.get("x-real-ip");
  if (real) {
    const trimmed = real.trim();
    if (trimmed) return trimmed;
  }
  return null;
}
