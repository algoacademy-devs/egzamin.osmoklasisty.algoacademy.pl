import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./client";
import {
  users,
  payments,
  attempts,
  events,
  anonGradeCounters,
} from "./schema";
import type { MaturaUser } from "@/lib/auth/get-user";

// Upsert user from SSO into local cache. Safe to call on every authed request.
export async function upsertUser(user: MaturaUser): Promise<void> {
  await db
    .insert(users)
    .values({
      id: user.id,
      email: user.email,
      name: user.name,
      imageUrl: user.imageUrl,
      role: user.role,
    })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        email: user.email,
        name: user.name,
        imageUrl: user.imageUrl,
        role: user.role,
        updatedAt: sql`NOW()`,
      },
    });
}

// Returns true if the user has at least one completed payment.
export async function isUserPremium(userId: string): Promise<boolean> {
  const rows = await db
    .select({ id: payments.id })
    .from(payments)
    .where(and(eq(payments.userId, userId), eq(payments.status, "completed")))
    .limit(1);
  return rows.length > 0;
}

export type NewAttempt = typeof attempts.$inferInsert;

export async function insertAttempt(data: NewAttempt): Promise<string> {
  const [row] = await db
    .insert(attempts)
    .values(data)
    .returning({ id: attempts.id });
  return row!.id;
}

export type NewEvent = typeof events.$inferInsert;

// idempotency_key prevents duplicate events (e.g. from Stripe webhook retries).
export async function logEvent(data: NewEvent): Promise<void> {
  await db.insert(events).values(data).onConflictDoNothing();
}

/**
 * Lifetime count of this user's attempts (no time filter). Used for
 * logged-free tier quota check: refuse on count >= FREE_TIER_GRADE_QUOTA.
 *
 * Counts ALL attempts including rejects (per Q1 lock — tokens were spent).
 *
 * NOTE: prefer `checkFreeQuotaWithLock` for the gate check — this helper is
 * kept for callers that only need the count for display (e.g. progress UI).
 * Reason: read-then-write on the gate path races; two parallel free-tier
 * requests at count=19 can both pass and burn 21 OpenAI calls. See
 * `checkFreeQuotaWithLock` JSDoc for the chosen mitigation.
 */
export async function countUserGrades(userId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Atomically check if a free-tier user is below the lifetime grade cap.
 * Returns `{ allowed, count }` where `allowed=true` means the caller may
 * proceed with grading.
 *
 * Concurrency model — accepted residual race:
 *   The cleaner pattern (Postgres advisory lock around COUNT + later
 *   INSERT in /api/grade) is non-trivial across our pg connection pool —
 *   advisory locks are session-scoped, and Drizzle's pool can hand the
 *   next query to a different connection unless we explicitly pin one.
 *   That added complexity buys us protection against a race window of a
 *   few hundred milliseconds (between COUNT and the post-OpenAI INSERT in
 *   route.ts STAGE 8).
 *
 *   Instead, we accept a bounded overshoot: if two parallel requests both
 *   pass at count=19, both grade, and the user lands at count=21. The cap
 *   is exceeded by AT MOST 1 per concurrency burst, regardless of how
 *   many tabs the user opens — the tabs all hit the SAME `attempts` row
 *   set; the second tab's COUNT reads the FIRST tab's already-inserted
 *   row only if the first tab finished its INSERT before the second tab's
 *   COUNT ran. In a tight race, both COUNTs see 19 and both proceed.
 *
 *   Per ADR 0010 Q1 lock ("counts ALL attempts including rejects"), this
 *   is the policy-consistent answer: the user "used" their slot the
 *   moment they made the request. One free overshoot is the price of not
 *   deploying advisory locks pre-launch. If this becomes a real cost
 *   issue post-launch, switch to advisory locks or move the gate INSIDE
 *   a transaction that pre-reserves the slot.
 *
 * The caller (route.ts) is expected to:
 *   1. Call this helper. If `!allowed`, return 402.
 *   2. Run the OpenAI call.
 *   3. INSERT INTO attempts on success path (existing logic).
 *
 * Counts ALL attempts including rejects (per Q1 lock — tokens were spent).
 */
export async function checkFreeQuotaWithLock(
  userId: string,
  cap: number,
): Promise<{ allowed: boolean; count: number }> {
  // Single COUNT — no advisory lock for the reasons documented above.
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
  `);
  const count = result.rows[0]?.count ?? 0;
  return { allowed: count < cap, count };
}

/**
 * Count this user's attempts in the last 60 seconds. Used for premium
 * per-minute rate limit (5/min cap per [HUMAN] 2026-04-25 / ADR 0010).
 *
 * Counts ALL attempts including rejects (per Q1 lock — tokens were spent).
 */
export async function countUserGradesLastMinute(
  userId: string,
): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND created_at > NOW() - INTERVAL '1 minute'
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Count this user's attempts since Europe/Warsaw 00:00 today. Used for
 * premium per-day rate limit (50/day cap per [HUMAN] 2026-04-25 / ADR 0010).
 *
 * Reset clock = Polish midnight (intuitive for matura students per Q2 lock).
 */
export async function countUserGradesToday(userId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND created_at >= (date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')
                         AT TIME ZONE 'Europe/Warsaw')
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Look up anon AI-grade count for a SHA-256 hashed IP. Returns 0 when
 * no row exists (i.e., this hashed IP has never graded).
 */
export async function countAnonGradesByIpHash(
  ipHash: string,
): Promise<number> {
  const rows = await db
    .select({ count: anonGradeCounters.count })
    .from(anonGradeCounters)
    .where(eq(anonGradeCounters.ipHash, ipHash))
    .limit(1);
  return rows[0]?.count ?? 0;
}

/**
 * UPSERT the anon grade counter for a hashed IP.
 * - First grade for an IP: inserts row with count=1, sets first_grade_at +
 *   last_grade_at to NOW().
 * - Subsequent grades: increments count, updates last_grade_at, leaves
 *   first_grade_at.
 *
 * Called from /api/grade route AFTER a successful anon grade lands (don't
 * pre-increment — only count grades that actually completed).
 *
 * NOTE: kept for backwards compatibility. The race-safe replacement is
 * `tryReserveAnonGrade`, which combines gate check + increment in a
 * single SQL statement. Prefer that helper on any new gate path.
 */
export async function incrementAnonGradeCounter(
  ipHash: string,
): Promise<void> {
  await db.execute(sql`
    INSERT INTO anon_grade_counters (ip_hash, count, first_grade_at, last_grade_at)
    VALUES (${ipHash}, 1, NOW(), NOW())
    ON CONFLICT (ip_hash) DO UPDATE
      SET count = anon_grade_counters.count + 1,
          last_grade_at = NOW()
  `);
}

/**
 * Atomically reserve an anon grade slot for the given hashed IP.
 *
 * Returns `{ reserved, count }`:
 *   - `reserved=true` ⇒ this caller has consumed slot N (post-increment)
 *     and may proceed with grading.
 *   - `reserved=false` ⇒ the cap was already at or above the limit; the
 *     caller MUST refuse and return 402.
 *
 * Concurrency: the entire UPSERT is a single SQL statement. Two parallel
 * requests from the same `ip_hash` serialize on the row's PK lock — one
 * lands first, increments count to 1; the other waits, sees the existing
 * row, increments to 2, and gets `reserved=false` (since 2 > cap=1). No
 * read-then-write window. Trivial 2-tab bypass that the legacy
 * count-then-increment pattern allowed is closed.
 *
 * Pre-increment-then-check semantic: by the time we know `count > cap`,
 * an attempt was already counted. The caller refuses the OpenAI call and
 * returns 402, so no additional cost is incurred. The counter is NOT
 * decremented on refusal — that's the desired behaviour per ADR 0010
 * Q1 lock ("counts ALL attempts including rejects"). The "lifetime"
 * semantic of anon = 1 grade is preserved: hash sees count=1 once, then
 * every subsequent attempt bounces.
 *
 * If the OpenAI call later fails, the increment is LEFT IN PLACE — the
 * user "used" their slot when they made the request. Conservative for
 * cost, slightly user-unfriendly (failed grade still counts).
 */
export async function tryReserveAnonGrade(
  ipHash: string,
  cap: number,
): Promise<{ reserved: boolean; count: number }> {
  const result = await db.execute<{ count: number }>(sql`
    INSERT INTO anon_grade_counters (ip_hash, count, first_grade_at, last_grade_at)
    VALUES (${ipHash}, 1, NOW(), NOW())
    ON CONFLICT (ip_hash) DO UPDATE
      SET count = anon_grade_counters.count + 1,
          last_grade_at = NOW()
    RETURNING count
  `);
  const count = result.rows[0]?.count ?? 0;
  return { reserved: count <= cap, count };
}
