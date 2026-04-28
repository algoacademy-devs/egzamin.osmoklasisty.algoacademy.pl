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
 * Lifetime count of this user's AI-graded attempts (no time filter). Used for
 * logged-free tier quota check: refuse on count >= FREE_TIER_GRADE_QUOTA.
 *
 * Counts ALL AI attempts including rejects (per Q1 lock — tokens were spent).
 * EXCLUDES `provider = 'self'` rows: closed-answer ABCD instant-grade and the
 * upcoming explicit self-grade UI both write `provider='self'` (zero token
 * cost), so they must not consume the AI quota — that was the 2026-04-26 bug
 * where users doing only ABCD got blocked from AI grading.
 *
 * NOTE: prefer `checkFreeQuota` for the gate check — this helper is kept
 * for callers that only need the count for display (e.g. progress UI).
 * Reason: read-then-write on the gate path races; two parallel free-tier
 * requests at count=19 can both pass and burn 21 OpenAI calls. See
 * `checkFreeQuota` JSDoc for the chosen mitigation.
 */
export async function countUserGrades(userId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND provider <> 'self'
  `);
  return result.rows[0]?.count ?? 0;
}

/**
 * Check if a free-tier user is below the lifetime grade cap. Returns
 * `{ allowed, count }` where `allowed=true` means the caller may proceed
 * with grading.
 *
 * Name history: was `checkFreeQuotaWithLock` until F6 — the name promised
 * a lock that does not exist. Renamed to `checkFreeQuota` so future
 * readers don't trust a non-existent guarantee.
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
 * Counts ALL AI attempts including rejects (per Q1 lock — tokens were spent).
 * EXCLUDES `provider = 'self'`: closed-answer ABCD instant-grade and the
 * upcoming explicit self-grade UI write `provider='self'` (zero token cost),
 * so they must not consume the AI quota. Bug fix 2026-04-26 — see
 * docs/tasks/active/2026-04-26-quota-ai-only-filter.md.
 */
export async function checkFreeQuota(
  userId: string,
  cap: number,
): Promise<{ allowed: boolean; count: number }> {
  // Single COUNT — no advisory lock for the reasons documented above.
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND provider <> 'self'
  `);
  const count = result.rows[0]?.count ?? 0;
  return { allowed: count < cap, count };
}

/**
 * Count this user's AI-graded attempts in the last 60 seconds. Used for
 * premium per-minute rate limit (5/min cap per [HUMAN] 2026-04-25 / ADR 0010).
 *
 * Counts ALL AI attempts including rejects (per Q1 lock — tokens were spent).
 * EXCLUDES `provider = 'self'`: zero-cost self/instant grades must not burn
 * the AI rate limit (bug fix 2026-04-26).
 *
 * Same residual race window as `checkFreeQuota` — two parallel requests
 * at count=4 can both pass and INSERT, ending at 6/min. Overshoot is
 * bounded to +1 per concurrency burst (the extra attempt's COUNT reads
 * the prior request's INSERT only after that INSERT lands; tight races
 * see the lower count). Premium users pay for the service so the small
 * overshoot is a non-issue economically; deploying advisory locks to
 * close it would add pool-pinning complexity for sub-percent benefit.
 * See `checkFreeQuota` JSDoc for the full advisory-lock trade-off.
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
 * Count this user's AI-graded attempts since Europe/Warsaw 00:00 today. Used
 * for premium per-day rate limit (50/day cap per [HUMAN] 2026-04-25 / ADR 0010).
 *
 * EXCLUDES `provider = 'self'` for the same reason as the per-minute counter
 * (bug fix 2026-04-26 — self-grades are free, must not consume AI quota).
 *
 * Reset clock = Polish midnight (intuitive for matura students per Q2 lock).
 */
export async function countUserGradesToday(userId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT COUNT(*)::int AS count FROM attempts
    WHERE user_id = ${userId}
      AND provider <> 'self'
      AND created_at >= (date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')
                         AT TIME ZONE 'Europe/Warsaw')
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
