/**
 * Extract the trusted client IP for quota / rate-limit / audit purposes.
 *
 * Priority order:
 *   1. X-Forwarded-For (leftmost) — set by the Dokploy/Traefik proxy chain
 *   2. X-Real-IP — alternative proxy header
 *   3. null — caller MUST handle (treat as unknown for quota)
 *
 * SECURITY ASSUMPTION (verify at deploy time): the upstream proxy MUST
 * strip any client-supplied X-Forwarded-For before re-injecting the real
 * edge IP as leftmost. Traefik does NOT do this by default — it APPENDS
 * to the existing chain. Configure Traefik with
 * `forwardedHeaders.trustedIPs` set to the load-balancer/CDN CIDR so that
 * untrusted upstreams have their XFF discarded. If the trust chain is
 * misconfigured, leftmost-XFF is attacker-controllable and the per-IP
 * quota gate (`ANON_TIER_GRADE_QUOTA = 1`) becomes trivially bypassable
 * via header spoofing.
 *
 * Pre-launch readiness item: see `docs/launch-readiness.md` "X-Forwarded-For"
 * subsection. If we ever serve direct (no proxy), this needs revisiting.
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
