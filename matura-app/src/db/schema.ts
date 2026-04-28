import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  doublePrecision,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  check,
  customType,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const pgBytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

// users: local cache of algoacademy.pl better-auth users.
// id = UUID from better-auth — never generated here.
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey(),
    email: text("email"),
    name: text("name"),
    imageUrl: text("image_url"),
    role: text("role"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_users_email")
      .on(t.email)
      .where(sql`${t.email} IS NOT NULL`),
  ],
);

// user_settings: locally-owned user preferences. Separate from `users`
// (SSO cache) so upsertUser calls can never accidentally overwrite
// user choices. userId is the PK — one row per user, 1:1 with users.
export const userSettings = pgTable(
  "user_settings",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    // Per-user matura level choice, set via profile UI.
    // NULL = not picked yet. 'PP' = podstawowa, 'PR' = rozszerzona.
    // [HUMAN] 2026-04-28: a student studies for ONE level, no "both" option.
    targetLevel: text("target_level"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "user_settings_target_level_check",
      sql`${t.targetLevel} IS NULL OR ${t.targetLevel} IN ('PP','PR')`,
    ),
  ],
);

// attempts: one row per AI grading call.
// rejection_reason = 'none' for successful grades; one of the enum values otherwise.
export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Task identity — denormalized at grade time, frozen in history.
    taskId: text("task_id").notNull(),
    taskNumber: text("task_number").notNull(),
    taskTitle: text("task_title").notNull(),
    sourceYear: integer("source_year").notNull(),
    sourceLevel: text("source_level").notNull(),

    // Upload metadata.
    imageFilename: text("image_filename"),
    imageSizeBytes: integer("image_size_bytes"),

    // For instant-grade closed tasks (ABCD/TF/3-digit) and self-grade flows:
    // the user's submitted answer/entry, stored as plain text.
    userAnswer: text("user_answer"),

    // AI provider used.
    provider: text("provider").notNull(),
    model: text("model").notNull(),

    // Grading output.
    pointsAwarded: integer("points_awarded").notNull(),
    maxPoints: integer("max_points").notNull(),
    confidence: doublePrecision("confidence").notNull(),
    needHumanReview: boolean("need_human_review").notNull(),
    // 'none' = successful grade; others match RejectionReason in grading.ts.
    rejectionReason: text("rejection_reason").notNull().default("none"),

    // Token & perf analytics.
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    isPremiumGrade: boolean("is_premium_grade").notNull().default(false),
    durationMs: integer("duration_ms"),

    // Full GradingResult JSONB (minus raw_response_text — too large, goes to events).
    result: jsonb("result").notNull(),

    // JPEG bytes of the submitted solution photo. NULL for pre-2026-04-28
    // attempts and for instant/self-grade attempts (no photo involved).
    // Only set by /api/grade; /api/attempts POST (self/instant) never carries a photo.
    photoData: pgBytea("photo_data"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "attempts_source_level_check",
      sql`${t.sourceLevel} IN ('PP','PR')`,
    ),
    check(
      "attempts_confidence_check",
      sql`${t.confidence} BETWEEN 0 AND 1`,
    ),
    check(
      "attempts_rejection_reason_check",
      sql`${t.rejectionReason} IN ('none','blank','unreadable','not_a_solution','wrong_task','figure_missing')`,
    ),
    index("idx_attempts_user_time").on(t.userId, t.createdAt),
    index("idx_attempts_user_task").on(t.userId, t.taskId, t.createdAt),
    index("idx_attempts_task").on(t.taskId),
    index("idx_attempts_review")
      .on(t.needHumanReview, t.createdAt)
      .where(sql`${t.needHumanReview} = TRUE`),
  ],
);

// payments: one row per Stripe Checkout Session initiated.
// PR #5 uses mode='payment' (one-time), NOT mode='subscription'.
// Premium check: EXISTS(SELECT 1 FROM payments WHERE user_id=$1 AND status='completed').
// status flow: pending → completed (Stripe webhook) | refunded | disputed.
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    stripeCustomerId: text("stripe_customer_id"),
    // Set when checkout session is created; idempotency key for the webhook.
    stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
    // Set on webhook confirmation (checkout.session.completed).
    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),

    // Matches key in PRODUCTS map in /api/payment/route.ts.
    productKey: text("product_key").notNull().default("default"),
    // In grosz (e.g. 5000 = 50.00 PLN) — snapshot of unitAmount at purchase time.
    amountPln: integer("amount_pln").notNull(),
    currency: text("currency").notNull().default("pln"),

    status: text("status").notNull().default("pending"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Set when webhook confirms payment.
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "payments_status_check",
      sql`${t.status} IN ('pending','completed','refunded','disputed')`,
    ),
    index("idx_payments_user").on(t.userId),
    // Partial index — fast "is this user premium?" lookup.
    index("idx_payments_user_completed")
      .on(t.userId, t.status)
      .where(sql`${t.status} = 'completed'`),
  ],
);

// anon_grade_counters: per-IP-hash AI-grade counter for anonymous visitors.
// One row per unique ip_hash. Lifetime cap = 1 (per quota spec, [HUMAN]
// 2026-04-25; ADR 0010 — drafted in Task 11 of three-tier-grading-quota plan).
//
// Stored hash = SHA-256(ip + GRADING_IP_PEPPER) per src/lib/grading-quota.ts.
// Raw IP is NEVER persisted (PII per GDPR). Pepper rotation = effective amnesia
// (every existing hash mismatches the new pepper, equivalent to wiping the
// table without touching its rows).
//
// Why a dedicated table rather than reusing `events`: enforcement is a hot
// read path (every anon /api/grade call). Single-row PK lookup beats
// `SELECT COUNT(*) FROM events WHERE …` and avoids vacuum/bloat on the
// audit table.
export const anonGradeCounters = pgTable(
  "anon_grade_counters",
  {
    ipHash: text("ip_hash").primaryKey(),
    count: integer("count").notNull().default(0),
    firstGradeAt: timestamp("first_grade_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastGradeAt: timestamp("last_grade_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Defense-in-depth: route.ts gates at ANON_TIER_GRADE_QUOTA (1), but a
    // bug in any helper that bypassed the gate would silently grant
    // unlimited grades. DB-level cap protects the invariant — an UPSERT
    // that would push count above 1 raises a CHECK violation, surfaces in
    // events log, and refuses to corrupt the row. If product ever bumps
    // the anon cap (e.g. to 2 or 3), update both this CHECK and
    // ANON_TIER_GRADE_QUOTA in src/lib/grading-quota.ts and supersede
    // ADR 0010 explicitly.
    check("anon_count_within_cap", sql`${t.count} >= 0 AND ${t.count} <= 1`),
  ],
);

export type AnonGradeCounter = typeof anonGradeCounters.$inferSelect;
export type NewAnonGradeCounter = typeof anonGradeCounters.$inferInsert;

// events: generic audit/analytics log.
// type uses dot-namespaced strings: "grading.requested", "auth.verify_failed",
// "stripe.checkout.completed", "stripe.payment.refunded", etc.
// idempotency_key is used for Stripe webhook dedup.
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // NULL for anonymous/system events; ON DELETE SET NULL preserves the audit trail.
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    idempotencyKey: text("idempotency_key").unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_events_user_time")
      .on(t.userId, t.createdAt)
      .where(sql`${t.userId} IS NOT NULL`),
    index("idx_events_type_time").on(t.type, t.createdAt),
    index("idx_events_created_at").on(t.createdAt),
    // GIN index on payload is defined in the raw SQL migration only —
    // drizzle-kit cannot generate USING GIN via the builder API.
  ],
);

// Per-task arkusz stem PNG bytes. Sync via POST /api/admin/sync-arkusz-images.
// id: UUID default gen_random_uuid(); task_nr: stem from filename `{year}_task{nr}_page*.png`.
// Natural key: (year, level, task_nr) — one row per exam sheet stem.
export const image = pgTable(
  "image",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    image: pgBytea("image").notNull(),
    taskNr: text("task_nr").notNull(),
    year: text("year").notNull(),
    level: text("level").notNull(),
  },
  (t) => [
    check("image_level_check", sql`${t.level} IN ('pp','pr')`),
    uniqueIndex("image_year_level_task_uq").on(t.year, t.level, t.taskNr),
  ],
);
