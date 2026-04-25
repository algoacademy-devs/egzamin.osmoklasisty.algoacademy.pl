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
 * Port stripping: most proxies emit XFF without a port (`1.2.3.4`), but
 * some configurations (HAProxy with `option forwardfor`, certain nginx
 * setups) include the source port (`1.2.3.4:54321`). Without stripping,
 * each ephemeral port from the same client would hash to a different
 * `ip_hash` and the anon quota becomes effectively unenforceable
 * (every request = "first attempt"). We strip `:PORT` for IPv4 here as
 * defense-in-depth — Traefik's default doesn't append port, but we don't
 * want a future proxy-chain change to silently break the quota gate.
 * IPv6 is left untouched because bracketed-port form (`[2001:db8::1]:443`)
 * is rare in XFF and full IPv6 addresses contain `:` already; the /64
 * canonicalization in `grading-quota.ts` masks the host bits regardless.
 *
 * Pre-launch readiness item: see `docs/launch-readiness.md` "X-Forwarded-For"
 * subsection. If we ever serve direct (no proxy), this needs revisiting.
 */
export function getClientIp(request: Request): string | null {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return stripIpv4Port(first);
  }
  const real = request.headers.get("x-real-ip");
  if (real) {
    const trimmed = real.trim();
    if (trimmed) return stripIpv4Port(trimmed);
  }
  return null;
}

// IPv4-only port strip. `1.2.3.4:54321` → `1.2.3.4`. IPv6 left as-is —
// the `:` count distinguishes them (IPv4 has at most 3 dots and 1 colon
// when port-suffixed; IPv6 always has 2+ colons). Bracketed IPv6
// (`[2001:db8::1]:443`) is rare in XFF and not handled here on purpose.
function stripIpv4Port(ip: string): string {
  // IPv4 with port: exactly one ":" and a "." in the address portion.
  if (ip.includes(".") && ip.split(":").length === 2) {
    return ip.split(":")[0]!;
  }
  return ip;
}
