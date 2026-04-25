import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./client";
import { upsertArkuszImageRows as upsertArkusz } from "./image-arkusz-writes";
import type { ImageRowInsert } from "./image-arkusz-writes";
import { users, payments, attempts, events, image } from "./schema";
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
