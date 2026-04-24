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
 */
export async function countUserGrades(userId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
  `);
  return result.rows[0]?.count ?? 0;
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
