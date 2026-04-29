import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./client";
import { upsertArkuszImageRows as upsertArkusz } from "./image-arkusz-writes";
import type { ImageRowInsert } from "./image-arkusz-writes";
import { users, userSettings, payments, attempts, events, image } from "./schema";
import type { MaturaUser } from "@/lib/auth/get-user";

export type { ImageRowInsert };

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

export type StoredTargetLevel = "PP" | "PR";

/** Read user's saved matura-level preference. NULL = not picked yet. */
export async function getUserTargetLevel(
  userId: string,
): Promise<StoredTargetLevel | null> {
  const rows = await db
    .select({ targetLevel: userSettings.targetLevel })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  const v = rows[0]?.targetLevel;
  return v === "PP" || v === "PR" ? v : null;
}

/** Persist user's matura-level choice (PP or PR only). */
export async function setUserTargetLevel(
  userId: string,
  level: StoredTargetLevel,
): Promise<void> {
  await db
    .insert(userSettings)
    .values({ userId, targetLevel: level })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { targetLevel: level, updatedAt: sql`NOW()` },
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

/** PNG bytes for solve flow — `taskNr` must match stem extracted from filename / task JSON `number`. */
export async function getArkuszImageBytesFromDb(
  year: string,
  levelLower: "pp" | "pr",
  taskNr: string,
): Promise<Buffer | null> {
  const rows = await db
    .select({ bytes: image.image })
    .from(image)
    .where(
      and(
        eq(image.year, year),
        eq(image.level, levelLower),
        eq(image.taskNr, taskNr),
      ),
    )
    .limit(1);
  const b = rows[0]?.bytes;
  return b ?? null;
}

export async function upsertArkuszImageRows(rows: ImageRowInsert[]) {
  return upsertArkusz(db, rows);
}

/**
 * Count this user's AI-graded attempts in the last 60 seconds. Used for
 * the per-user 5/min rate limit applied to ALL logged-in users (free +
 * premium) per [HUMAN] 2026-04-29 / ADR 0011 (supersedes 0010 which
 * gated this only on premium).
 *
 * Counts ALL AI attempts including rejects (tokens were spent).
 * EXCLUDES `provider = 'self'`: closed-form ABCD instant-grade and
 * manual self-grade write `provider='self'` (zero token cost), must
 * not consume AI rate-limit budget.
 *
 * Concurrency: two parallel requests at count=4 can both pass and
 * INSERT, ending at 6/min. Bounded +1 overshoot per concurrency burst.
 * No advisory locks — pool-pinning complexity not worth sub-percent
 * benefit. See ADR 0011 implementation notes.
 */
export async function countUserGradesLastMinute(
  userId: string,
): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND provider <> 'self'
      AND created_at > NOW() - INTERVAL '1 minute'
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Count this user's AI grades for a single task. Used for the per-task
 * AI submission cap (PER_TASK_AI_CAP=20 per ADR 0011).
 *
 * Counts ALL AI attempts including rejects (rejection_reason ≠ 'none')
 * per ADR 0010 Q1 — tokens were spent. EXCLUDES `provider='self'`
 * (closed-form ABCD instant + manual self-grade are zero-token).
 *
 * Concurrency: same bounded +1 overshoot as `countUserGradesLastMinute`.
 * Two parallel requests at task-count=19 can both pass; user lands at 21
 * on that task. Accepted trade per ADR 0011 — advisory locks would buy
 * sub-percent protection at meaningful pool-pinning cost.
 *
 * Postgres uses `idx_attempts_user_task (user_id, task_id, created_at)`
 * for this query — composite index covers the WHERE prefix.
 */
export async function countPerTaskAiAttempts(
  userId: string,
  taskId: string,
): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND task_id = ${taskId}
      AND provider <> 'self'
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Count this user's max-scoring AI grades for a single task — a grade
 * counts as "max-scoring" when `points_awarded = max_points`. Used for
 * the per-task max-score AI cap (PER_TASK_MAX_SCORE_CAP=2 per ADR 0011).
 *
 * Strategic intent: don't burn tokens grading a task the user has
 * already mastered. After 2 max-scoring AI grades on a task, AI is
 * blocked for that task; self-grade and closed-form retry stay open.
 *
 * EXCLUDES `provider='self'` (only AI grades count toward the AI cap).
 * Includes rejection_reason='none' filter implicitly: rejected grades
 * have points_awarded=0, never equal max_points unless max_points=0
 * (which would be an upstream task-data bug, not a quota concern).
 *
 * Same bounded +1 overshoot as the other counters.
 */
export async function countPerTaskMaxScoreAttempts(
  userId: string,
  taskId: string,
): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND task_id = ${taskId}
      AND provider <> 'self'
      AND points_awarded = max_points
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Atomically reserve an anon grade slot for the given hashed IP.
 *
 * Returns `{ reserved, count }`:
 *   - `reserved=true` ⇒ this caller has just inserted the first row for
 *     this `ip_hash` (count=1). May proceed with grading.
 *   - `reserved=false` ⇒ a row already exists for this `ip_hash`; the
 *     anon already used their lifetime slot. Caller MUST return 402.
 *
 * Implementation: atomic INSERT-OR-NOTHING. The first request from a
 * given `ip_hash` inserts `count=1` and `RETURNING` yields the new row
 * (`reserved=true`). Every subsequent request hits `ON CONFLICT DO
 * NOTHING` — no row is affected, `RETURNING` is empty, and we then
 * SELECT the existing row's count to populate the rejection-path
 * observability event. The counter NEVER exceeds 1, so the F1 CHECK
 * constraint `count <= 1` is always satisfied; the 2nd anon attempt
 * returns a clean 402, not a 503 from a CHECK violation.
 *
 * Concurrency: two parallel requests from the same `ip_hash` serialize
 * on the PK row lock during INSERT. The first to land wins (`reserved=
 * true`, count=1); the second sees the existing row, takes the DO
 * NOTHING branch, and the SELECT reads count=1. No read-then-write race
 * window for the increment because we don't increment.
 *
 * Trade-off: under DO NOTHING, `last_grade_at` is NOT updated on the
 * second attempt. Loses signal for debugging anon retry patterns (when
 * did this hash try again?). ADR 0010 doesn't require it; the audit
 * trail in `events` (grading.rejected_anon_quota_exceeded rows carry
 * the request timestamp) covers the same need.
 *
 * The `cap` parameter is retained for signature stability with the
 * `tryReserveFooQuota(id, cap)` family. We no longer compare against
 * it inside this function — the contract is "did INSERT succeed?",
 * which is equivalent to "was this anon's first attempt?". With cap=1
 * (anon = 1 lifetime grade per ADR 0010), the two phrasings collapse
 * to the same answer.
 */
export async function tryReserveAnonGrade(
  ipHash: string,
  cap: number,
): Promise<{ reserved: boolean; count: number }> {
  void cap; // see JSDoc — kept for signature stability, not used here.
  const insertResult = await db.execute<{ count: number }>(sql`
    INSERT INTO anon_grade_counters (ip_hash, count, first_grade_at, last_grade_at)
    VALUES (${ipHash}, 1, NOW(), NOW())
    ON CONFLICT (ip_hash) DO NOTHING
    RETURNING count
  `);
  if (insertResult.rows[0]) {
    return { reserved: true, count: insertResult.rows[0].count };
  }
  // Row already existed — read current count for the rejection-path event.
  // Non-atomic relative to a hypothetical concurrent decrement, but we
  // never decrement so the read is sound.
  const readResult = await db.execute<{ count: number }>(sql`
    SELECT count FROM anon_grade_counters WHERE ip_hash = ${ipHash}
  `);
  return { reserved: false, count: readResult.rows[0]?.count ?? 0 };
}
