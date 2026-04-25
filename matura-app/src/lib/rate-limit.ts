import "server-only";

/**
 * In-memory per-key rate limit, fixed-window.
 *
 * Why in-memory and not Redis: Dokploy single-replica per pre-launch
 * deployment plan. A second replica would mean each replica has its own
 * Map and the effective cap doubles — when we hit horizontal scaling, we
 * either move to Redis OR keep this file and accept the multiplier. For
 * /api/grade, even a 2× overshoot of 30/h/IP = 60/h/IP is still bounded
 * cost ($), so this is fine for now.
 *
 * Why not pulled into a shared util with feedback/grading-dispute: those
 * routes key on `sessionId` (NOT IP) and have their own RATE_LIMIT_MAX
 * tuned to "feedback spam = low blast radius". This module exists for
 * the IP-keyed `/api/grade` path where the blast radius is API cost.
 *
 * Window semantic: fixed (not sliding). On a hit:
 *   - if no entry OR window expired: start new window, count=1, allow
 *   - if window active and count < max: increment, allow
 *   - if window active and count >= max: deny (caller returns 429)
 *
 * Memory bound: when the Map grows past `MAX_ENTRIES`, prune any bucket
 * whose `windowStart + windowMs <= now`. Worst-case retention is
 * MAX_ENTRIES distinct keys all hammering simultaneously, which on a
 * single-replica server is bounded by client count anyway.
 */

interface Bucket {
  count: number;
  windowStart: number;
}

const MAX_ENTRIES = 10_000;

// One Map per (namespace) so different routes don't share buckets.
const buckets = new Map<string, Map<string, Bucket>>();

function bucketFor(namespace: string): Map<string, Bucket> {
  let m = buckets.get(namespace);
  if (!m) {
    m = new Map<string, Bucket>();
    buckets.set(namespace, m);
  }
  return m;
}

function pruneStale(
  map: Map<string, Bucket>,
  now: number,
  windowMs: number,
  namespace: string,
): void {
  let pruned = 0;
  for (const [key, entry] of map.entries()) {
    if (now - entry.windowStart >= windowMs) {
      map.delete(key);
      pruned++;
    }
  }
  // Observability: if we're past MAX_ENTRIES but pruned nothing, the cache
  // is in a degraded state (sustained high traffic with all windows fresh).
  // Log a Dokploy-stdout breadcrumb. Cannot use safeLogEvent — that module
  // is `import "server-only"` and rate-limit runs in middleware/Edge runtime
  // where Node-only DB access is not available. console.warn lands in
  // Dokploy logs; founder can grep "prune_starved" if memory growth is
  // suspected.
  if (pruned === 0 && map.size > MAX_ENTRIES) {
    console.warn(
      `[rate-limit] prune_starved: namespace=${namespace}, size=${map.size}, ` +
        `windowMs=${windowMs}, max=${MAX_ENTRIES}. All entries fresh — memory ` +
        `may grow until windows roll over. Observable only here (no structured ` +
        `event from Edge runtime).`,
    );
  }
}

/**
 * Returns `true` if this hit is allowed (and consumes one slot), `false`
 * if the window's cap is exhausted.
 *
 * @param key       Identifier (e.g. client IP for /api/grade, sessionId
 *                  for feedback). Pre-extract; this util doesn't parse
 *                  request headers.
 * @param namespace Logical bucket — separates /api/grade limits from
 *                  hypothetical future IP-keyed routes.
 * @param max       Cap per window.
 * @param windowMs  Fixed-window length in ms.
 */
export function rateLimitAllow(
  key: string,
  namespace: string,
  max: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const map = bucketFor(namespace);

  const entry = map.get(key);
  if (!entry || now - entry.windowStart >= windowMs) {
    map.set(key, { count: 1, windowStart: now });
    if (map.size > MAX_ENTRIES) pruneStale(map, now, windowMs, namespace);
    return true;
  }
  if (entry.count >= max) return false;
  entry.count++;
  return true;
}

// Test-only escape hatch — not used by production code paths.
export function __resetRateLimitForTests(): void {
  buckets.clear();
}
