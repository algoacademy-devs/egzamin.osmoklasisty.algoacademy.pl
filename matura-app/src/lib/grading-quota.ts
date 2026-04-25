import "server-only";
import { createHash } from "node:crypto";

/**
 * Hash a client IP with a secret pepper for storage in the
 * `anon_grade_counters` table. Raw IP is PII per GDPR — this hash
 * lets us count "unique anon devices" without retaining identifiable
 * data. Pepper rotation = effective forget for anon quota counts.
 *
 * IPv6 canonicalization: addresses are reduced to their /64 prefix
 * before hashing. This bounds the abuse vector where an attacker with
 * a residential /64 allocation rotates addresses inside the block to
 * get fresh quotas. /64 is the standard end-user IPv6 allocation, so
 * "1 grade per /64" = "1 grade per household-shaped network", which
 * matches IPv4 "1 grade per address" semantics. No /48 or /56
 * aggregation — those are ISP-level and would block too many legit
 * users on shared connections.
 *
 * IPv4: full address used as-is.
 *
 * Pepper source: GRADING_IP_PEPPER env var. Without it, throws — this
 * is a hard requirement, do not fall back to no-pepper hashing.
 *
 * @throws Error when pepper is empty or whitespace-only.
 */
export function hashClientIp(ip: string, pepper: string): string {
  if (!pepper || !pepper.trim()) {
    throw new Error("hashClientIp: pepper is required (set GRADING_IP_PEPPER env)");
  }
  const canonical = canonicalizeIpForQuota(ip);
  return createHash("sha256").update(`${canonical}|${pepper}`).digest("hex");
}

/**
 * Reduce an IP address to a stable canonical form for quota hashing.
 * - IPv4 (`a.b.c.d`): unchanged.
 * - IPv6: take the first 4 16-bit groups (the /64 prefix) and zero the
 *   remaining 4 groups. Handles both expanded form `2001:db8:0:1:0:0:0:0`
 *   and compressed form `2001:db8::1`.
 * - Anything we don't recognize (malformed): returned as-is. The caller
 *   already handled missing IPs upstream; we don't add more validation
 *   here because partial-trust is sufficient for this use case (worst
 *   case = an attacker-controlled token gets hashed, which is what
 *   the route's 503-fail-CLOSED on missing IP exists to prevent).
 */
function canonicalizeIpForQuota(ip: string): string {
  // Quick IPv4 check: contains a "." and no ":"-style IPv6 markers.
  if (ip.includes(".") && !ip.includes(":")) return ip;
  // Quick IPv4-mapped-IPv6 check (e.g. "::ffff:1.2.3.4"): take the IPv4 tail.
  const v4MappedMatch = ip.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4MappedMatch) return v4MappedMatch[1]!;
  // IPv6 path: expand "::" then take first 4 groups.
  if (!ip.includes(":")) return ip; // not IPv6 either — return as-is
  const groups = expandIpv6(ip);
  if (groups.length !== 8) return ip; // malformed — return as-is
  return groups.slice(0, 4).concat(["0", "0", "0", "0"]).join(":");
}

function expandIpv6(ip: string): string[] {
  // "::"  → 8 groups of "0"
  // "1::"  → "1:0:0:0:0:0:0:0"
  // "::1" → "0:0:0:0:0:0:0:1"
  // "1::2" → "1:0:0:0:0:0:0:2"
  if (!ip.includes("::")) return ip.split(":");
  const [head, tail] = ip.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const fillCount = 8 - headGroups.length - tailGroups.length;
  if (fillCount < 0) return ip.split(":"); // malformed
  return [...headGroups, ...Array.from({ length: fillCount }, () => "0"), ...tailGroups];
}
