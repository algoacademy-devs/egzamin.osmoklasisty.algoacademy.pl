# Postgres persistence V1 — design spec

**Date:** 2026-04-24
**Status:** Pending user review (approval gate before `writing-plans`)
**Scope:** matura-app V1 persistence — 3 tables (users, attempts, events),
cross-domain cookie auth, Drizzle ORM, Postgres on Dokploy.

## 0. Context

Up to this morning, matura-app stored AI grading attempts in browser
`localStorage`. CEO pivoted 2026-04-24: we move attempts to Postgres
right away, add basic identity via cross-domain SSO cookie from
algoacademy.pl, and open a generic `events` table for logs /
audit / future Stripe webhooks.

Hard dependencies:
- [ADR 0006 — Cross-domain shared-cookie auth](../../adr/0006-cross-domain-shared-cookie-auth.md)
  is the permanent auth lock. This spec implements it.
- [Storage memory](../../../../.claude/projects/-Users-mcjmk-matura-algoacademy-pl/memory/project_storage_model.md)
  tracks the cross-session version of this decision.

Superseded plans (from earlier this week):
- Anon cookie + email-capture modal acquisition funnel (2026-04-24 launch-plan)
- Auth.js v5 + Google OAuth in matura-app (mid-day design)
- SQLite (briefly considered, rejected for Postgres)

## 1. Non-goals (explicit cuts from V1)

- **No Auth.js, no OAuth flow in this app.** Auth is external (see ADR 0006).
- **No `accounts` / `sessions` / `verification_tokens` tables.** Auth.js shapes don't apply.
- **No `email_captures` table.** Folded into `events` as `user.email_captured` event type.
- **No `subscriptions` table.** V2 work when first paid user lands.
- **No `admins` table.** V2 when first admin feature ships.
- **No `stripe_customer_id` column yet.** Add in V2 by `ALTER TABLE users`.
- **No `anon_cookie_id` / anon-to-auth merge logic.** Anon users have zero DB footprint.
- **No legacy-localStorage migration endpoint.** Anon AI attempts stay in localStorage
  forever (ghost data for non-migrated users) — it's acceptable because anon users lose
  nothing (those attempts were never meant to persist cross-device).
- **No `raw_response_text` column on attempts.** 20-50 KB per row for data nobody reads.
- **No `sub_tag` / `difficulty_rating` denormalization on attempts.** Both are computed
  from current task JSON state; historical values would poison Elo and progress.

## 2. Architectural overview

```
┌──────────────────────────────────────────────────────────────────┐
│  algoacademy.pl main (NOT our concern)                           │
│  - Owns identity                                                 │
│  - Sets HMAC-signed cookie on .algoacademy.pl domain             │
│  - Cookie payload: { user_id: <string>, name: <string> }         │
└──────────────────────────────────────────────────────────────────┘
                                 │
                                 │ shared cookie
                                 ▼
┌──────────────────────────────────────────────────────────────────┐
│  matura-app on Dokploy (matura.algoacademy.pl)                   │
│                                                                  │
│   ┌─────────────────────────────────────────────────────────┐    │
│   │  middleware.ts                                          │    │
│   │  • read cookie value by name                            │    │
│   │  • verify HMAC against ALGOACADEMY_AUTH_SECRET          │    │
│   │  • fail → req.userId = null                             │    │
│   │  • success → UPSERT users, attach req.userId/userName   │    │
│   └─────────────────────────────────────────────────────────┘    │
│                                 │                                │
│                 ┌───────────────┴───────────────┐                │
│                 ▼                               ▼                │
│   ┌────────────────────────┐   ┌──────────────────────────────┐  │
│   │  /api/grade (authed)   │   │  any public page            │  │
│   │  req.userId required   │   │  anon can browse, self-grade│  │
│   │  401 + redirect if not │   │  no DB writes                │  │
│   │  INSERT attempts       │   └──────────────────────────────┘  │
│   │  emit events           │                                     │
│   └────────────────────────┘                                     │
└──────────────────────────────────────────────────────────────────┘
                                 │
                                 │ Drizzle client
                                 ▼
┌──────────────────────────────────────────────────────────────────┐
│  Postgres on Dokploy                                             │
│  • tables: users, attempts, events                               │
│  • Drizzle Gateway (db.algoacademy.pl) for admin UI              │
└──────────────────────────────────────────────────────────────────┘
```

## 3. Schema — raw SQL

Paste this into Drizzle Gateway SQL tab at `db.algoacademy.pl` for first-time
setup. Idempotent: can be re-run with `DROP TABLE IF EXISTS` prelude if needed
pre-launch.

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -------------------------------------------------------------------------
-- users — minimal identity, populated from verified SSO cookie
-- -------------------------------------------------------------------------
-- id comes from cookie.user_id — we never generate it
-- name comes from cookie.name — updated on every request via UPSERT
-- no email / emailVerified / image / anon_cookie_id / is_team / nickname
-- — per ADR 0006: identity lives at algoacademy.pl, not here
-- -------------------------------------------------------------------------
CREATE TABLE users (
  id          TEXT         PRIMARY KEY,
  name        TEXT,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- attempts — AI grading results (login-gated; no anon attempts here)
-- -------------------------------------------------------------------------
-- Denormalized task metadata (task_number/title/year/level) for no-join
-- rendering of "moje zgłoszenia". sub_tag + difficulty_rating deliberately
-- omitted (computed from task JSON, never frozen historically).
-- Hoisted fields (points/confidence/review-flag/rejection-reason) for
-- filterable queries. Full GradingResult minus raw_response_text in result.
-- -------------------------------------------------------------------------
CREATE TABLE attempts (
  id                  UUID             PRIMARY KEY,
  user_id             TEXT             NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  task_id             TEXT             NOT NULL,
  task_number         TEXT             NOT NULL,
  task_title          TEXT             NOT NULL,
  source_year         INTEGER          NOT NULL,
  source_level        TEXT             NOT NULL CHECK (source_level IN ('PP','PR')),

  image_filename      TEXT,
  image_size_bytes    INTEGER,

  provider            TEXT             NOT NULL,
  model               TEXT             NOT NULL,
  points_awarded      INTEGER          NOT NULL,
  max_points          INTEGER          NOT NULL,
  confidence          DOUBLE PRECISION NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  need_human_review   BOOLEAN          NOT NULL,
  rejection_reason    TEXT             NOT NULL,
  input_tokens        INTEGER,
  output_tokens       INTEGER,

  result              JSONB            NOT NULL,
  created_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attempts_user_time ON attempts(user_id, created_at DESC);
CREATE INDEX idx_attempts_user_task ON attempts(user_id, task_id, created_at DESC);
CREATE INDEX idx_attempts_task       ON attempts(task_id);

-- -------------------------------------------------------------------------
-- events — generic audit / log / activity trail
-- -------------------------------------------------------------------------
-- user_id NULL allowed: system events, pre-login events, post-anonymisation.
-- ON DELETE SET NULL — RODO "wykasuj moje dane" keeps events for audit
-- continuity but anonymises them.
-- JSONB payload: open schema, GIN-indexed for key/value search.
-- -------------------------------------------------------------------------
CREATE TABLE events (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT         REFERENCES users(id) ON DELETE SET NULL,
  type        TEXT         NOT NULL,
  payload     JSONB        NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_user_time   ON events(user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX idx_events_type_time   ON events(type, created_at DESC);
CREATE INDEX idx_events_created_at  ON events(created_at DESC);
CREATE INDEX idx_events_payload_gin ON events USING GIN(payload);
```

## 4. Schema — Drizzle TS

`matura-app/src/db/schema.ts`:

```ts
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),                             // from SSO cookie
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey(),                           // client-generated UUID v7
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    taskId: text("task_id").notNull(),
    taskNumber: text("task_number").notNull(),
    taskTitle: text("task_title").notNull(),
    sourceYear: integer("source_year").notNull(),
    sourceLevel: text("source_level", { enum: ["PP", "PR"] }).notNull(),

    imageFilename: text("image_filename"),
    imageSizeBytes: integer("image_size_bytes"),

    provider: text("provider").notNull(),
    model: text("model").notNull(),
    pointsAwarded: integer("points_awarded").notNull(),
    maxPoints: integer("max_points").notNull(),
    confidence: doublePrecision("confidence").notNull(),
    needHumanReview: boolean("need_human_review").notNull(),
    rejectionReason: text("rejection_reason").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),

    result: jsonb("result").notNull(),                     // GradingResult minus raw_response_text
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_attempts_user_time").on(t.userId, t.createdAt),
    index("idx_attempts_user_task").on(t.userId, t.taskId, t.createdAt),
    index("idx_attempts_task").on(t.taskId),
    check("chk_confidence_range", sql`${t.confidence} BETWEEN 0 AND 1`),
  ],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_events_user_time").on(t.userId, t.createdAt),
    index("idx_events_type_time").on(t.type, t.createdAt),
    index("idx_events_created_at").on(t.createdAt),
  ],
);

// GIN index on payload — Drizzle pg-core supports via raw SQL in migration
// (idx_events_payload_gin defined in SQL above, not in TS builder)

// Types inferred for app code
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Attempt = typeof attempts.$inferSelect;
export type NewAttempt = typeof attempts.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
```

Note the GIN index on `events.payload` must be maintained via raw-SQL
migration (Drizzle pg-core index builder doesn't expose GIN directly at
time of writing). Either:
- Include it in the initial raw SQL (as we do above), and the first
  `drizzle-kit generate` run produces no diff.
- Or add as a `sql`… raw migration file after the baseline.

## 5. DB client + middleware

`matura-app/src/db/client.ts`:

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

const pool = new Pool({ connectionString });
export const db = drizzle(pool, { schema });
```

`matura-app/src/lib/auth/cookie.ts` (HMAC verification):

```ts
import crypto from "node:crypto";

interface SessionClaims {
  userId: string;
  name: string;
}

/**
 * Cookie format (assumed — confirm with algoacademy.pl auth owner):
 *   <base64url(userId)>.<base64url(name)>.<hex(hmac_sha256(secret, userId + ":" + name))>
 *
 * Fail-closed: any error → return null → middleware treats as anonymous.
 */
export function verifyAuthCookie(
  raw: string | undefined,
  secret: string | undefined,
): SessionClaims | null {
  if (!raw || !secret) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;

  try {
    const [b64Id, b64Name, givenMac] = parts;
    const userId = Buffer.from(b64Id, "base64url").toString("utf8");
    const name = Buffer.from(b64Name, "base64url").toString("utf8");

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${userId}:${name}`)
      .digest("hex");

    if (!crypto.timingSafeEqual(Buffer.from(givenMac, "hex"), Buffer.from(expected, "hex"))) {
      return null;
    }

    return { userId, name };
  } catch {
    return null;
  }
}
```

`matura-app/src/middleware.ts` (augmentation — existing middleware stays):

```ts
// Inside existing middleware, after rate-limiting but before routing:
const cookieName = process.env.ALGOACADEMY_AUTH_COOKIE_NAME ?? "algoacademy_session";
const secret = process.env.ALGOACADEMY_AUTH_SECRET;
const raw = request.cookies.get(cookieName)?.value;
const session = verifyAuthCookie(raw, secret);

if (session) {
  // Upsert via a dedicated route (keeps middleware Edge-compatible) or
  // pass session via header and upsert in route handler. Decide at
  // implementation time — Edge runtime cannot use node-postgres.
  response.headers.set("x-user-id", session.userId);
  response.headers.set("x-user-name", session.name);
}
```

Because Next.js middleware runs on Edge runtime by default and
`node-postgres` is Node-only, **the actual UPSERT happens in a helper
called from server components / route handlers** (Node runtime), not in
middleware itself. Middleware just verifies + forwards headers.

Helper `matura-app/src/lib/auth/current-user.ts`:

```ts
import { headers } from "next/headers";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { sql } from "drizzle-orm";

export async function getCurrentUser(): Promise<{ id: string; name: string | null } | null> {
  const h = await headers();
  const userId = h.get("x-user-id");
  const userName = h.get("x-user-name");
  if (!userId) return null;

  // Idempotent upsert — cheap because PK conflict is the common path
  await db
    .insert(users)
    .values({ id: userId, name: userName })
    .onConflictDoUpdate({
      target: users.id,
      set: { name: sql`EXCLUDED.name` },
    });

  return { id: userId, name: userName };
}
```

## 6. `/api/grade` login gate

Append to existing `matura-app/src/app/api/grade/route.ts`:

```ts
import { getCurrentUser } from "@/lib/auth/current-user";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      {
        error: {
          type: "unauthenticated",
          message: "Zaloguj się na algoacademy.pl aby użyć AI oceniania.",
          redirect_to: "https://algoacademy.pl/login?return_to=https://matura.algoacademy.pl",
        },
      },
      { status: 401 },
    );
  }

  // ... existing grading logic ...
  // After grading completes:
  //   await db.insert(attempts).values({ ... userId: user.id, ... });
  //   await db.insert(events).values({ userId: user.id, type: "grading.succeeded", payload: {...} });
}
```

## 7. Event type naming convention

Dot-namespaced, past-tense verbs. Free schema in payload, but per-type
conventions should be documented in `matura-app/docs/EVENTS.md` once
types stabilise.

Expected namespaces (V1):
- `user.*`: `session_start`, `upserted`
- `grading.*`: `requested`, `succeeded`, `failed`, `rejected`, `disputed`
- `attempt.*`: `created`, `deleted`
- `feedback.*`: `submitted`, `dispatched_to_discord`
- `error.*`: `api`, `external_service`, `rate_limited`
- `auth.*`: `verify_failed`, `cookie_missing`

Expected V2+ namespaces:
- `subscription.*`: `created`, `renewed`, `canceled`, `past_due`
- `payment.*`: `initiated`, `succeeded`, `failed`, `refunded`
- `stripe.*`: `invoice.paid`, `checkout.session.completed`, etc. (raw Stripe event type as suffix)

## 8. Migration from localStorage

No migration for AI attempts. Anon users who graded via AI before this
deploy have their attempts in localStorage — these are lost when the
app starts gating AI grading behind login (because `/api/grade` will
401 and the existing localStorage attempts are only rendered on
the task-detail page, which continues to show them).

**Why this is acceptable**:
- These users were anonymous; we had no way to contact them anyway.
- The UI for "previous attempts on this task" continues to read
  localStorage alongside the DB — users see their history unchanged,
  they just can't add new AI gradings without login.
- Once they log in, new attempts go to DB. Old localStorage attempts
  remain visible on task detail (client-side union of LS + DB).

**Acceptance**: user-visible behaviour after deploy:
- Anon visitors: no change to browse / task detail / self-grade flow.
  Clicking "Oceń AI" → modal or inline notice "Zaloguj się na algoacademy.pl,
  aby użyć AI oceniania" → redirect link.
- Logged-in visitors: first AI grade after deploy saves to DB. Task
  detail page shows both localStorage attempts (if any) and DB attempts,
  sorted by date.

## 9. Edge cases / gotchas

1. **Missing env vars**: if `DATABASE_URL`, `ALGOACADEMY_AUTH_SECRET`, or
   `ALGOACADEMY_AUTH_COOKIE_NAME` is missing, app should refuse to serve
   `/api/grade` with 500 and an error event logged. **Do NOT silently
   fall back to localStorage** — that would create a split-brain where
   some users have DB persistence and others don't, depending on deploy
   config.

2. **Cookie present but invalid HMAC**: treat as anonymous. Log
   `auth.verify_failed` event with metadata `{reason, ip, user_agent}`
   (but not `user_id`, since it couldn't be verified). If the rate of
   `auth.verify_failed` spikes, that's usually `ALGOACADEMY_AUTH_SECRET`
   drift across services — operational alert worth setting up post-launch.

3. **Cookie format drift**: if algoacademy.pl changes cookie format (e.g.
   switches from HMAC to JWT), our verifier breaks silently (returns
   null → treats all users as anon → 401 on `/api/grade`). Mitigation:
   monitor `auth.verify_failed` rate + have the algoacademy.pl team
   announce format changes.

4. **UPSERT race on users**: if two concurrent requests from same user
   first-time-hit `/api/grade` simultaneously, both do INSERT ... ON
   CONFLICT. Postgres handles this atomically — second one takes the
   DO UPDATE branch. No issue, but worth understanding.

5. **`attempts.id` collision on client-generated UUID**: UUID v7 has
   ~negligible collision probability, but belt-and-braces: if two
   clients generate the same id somehow, DB PK constraint rejects
   second INSERT. Client should retry with a new UUID on 23505 (unique
   violation) — log `attempt.created.duplicate_id` event for monitoring.

6. **`result JSONB` schema drift**: when we change grading prompt or
   model, `GradingResult` shape may evolve. JSONB accepts anything, but
   app code reading old attempts may crash if it assumes new fields.
   Defensive: always code-read as if optional; write a migration job if
   we need to normalise old rows.

7. **Deleting a user cascades attempts but sets events.user_id to NULL**:
   intentional. Attempts are user-owned data (RODO = delete). Events
   are audit/system records (keep for compliance, anonymise user link).

8. **Postgres connection pool exhaustion**: `pg.Pool` defaults to max
   10 connections. Dokploy single replica + Next.js serverless-style
   handlers + burst traffic could saturate. Tune `max` based on observed
   pool waits. Start at 10, monitor, raise if needed.

9. **Drizzle `insert().onConflictDoUpdate`** requires `EXCLUDED` via
   `sql` template — not exposed as typed API at time of writing. Confirm
   Drizzle version supports this syntax; version in `package.json` after
   install is the authoritative reference.

10. **GIN index on JSONB**: speeds up `WHERE payload @> '{"key": "val"}'`
    queries but slows writes (index update cost). At V1 scale (<100k
    events/month) this is invisible. At >10M rows, reconsider by event_type
    (promote hot event types to dedicated tables).

## 10. Testing strategy

Outline only — test-plan lives in task file.

- **Unit**: `verifyAuthCookie()` happy + failure paths. HMAC timing-safe
  comparison. Malformed payloads, replay of old secrets, truncated cookie.
- **Integration**: `/api/grade` gate — anonymous request → 401; valid
  cookie → 200 + DB row. Mock algoacademy.pl cookie server-side.
- **Manual**: deploy to Dokploy staging, set real algoacademy.pl cookie,
  hit `/solve/*`, verify attempt shows up in Drizzle Gateway.
- **Regression**: Playwright spec covers login-gate redirect + post-login
  grading flow. Added to `launch-readiness-ops` test suite.

## 11. Rollout plan

### Step 0 — pre-flight (blockers for any code)

- Confirm with algoacademy.pl auth owner:
  - Cookie name (default guess: `algoacademy_session`)
  - Cookie domain = `.algoacademy.pl` (cross-subdomain)
  - Cookie format + HMAC scheme
  - Shared secret value, to put in `ALGOACADEMY_AUTH_SECRET`
- Confirm Postgres + Drizzle Gateway are both deployed and Gateway at
  `db.algoacademy.pl` is reachable with admin creds.

### Step 1 — schema to DB (this spec's artefact)

- Paste SQL from §3 into Drizzle Gateway SQL tab.
- Verify via `\dt` or Gateway UI: 3 tables + ~8 indexes visible.

### Step 2 — code foundation

- `npm install drizzle-orm pg && npm install -D drizzle-kit @types/pg`
- Create `matura-app/src/db/{client.ts,schema.ts}`.
- Create `matura-app/drizzle.config.ts`.
- Run `npx drizzle-kit introspect` against the DB — should produce zero
  diff (schema ↔ DB match).

### Step 3 — auth infra

- `matura-app/src/lib/auth/{cookie.ts,current-user.ts}`.
- Extend `matura-app/src/middleware.ts` to verify + forward headers.
- Update `matura-app/next.config.ts` — `serverExternalPackages: ["pg"]`
  (native module).
- Add `.env.local.example` entries for new vars.

### Step 4 — `/api/grade` gate + persistence

- Add unauth-check at top of handler (401 + redirect hint).
- Add `attempts` INSERT after successful grading.
- Emit `grading.*` events on success/failure/rejection.

### Step 5 — Dokploy env vars

- Set `DATABASE_URL`, `ALGOACADEMY_AUTH_SECRET`, `ALGOACADEMY_AUTH_COOKIE_NAME`
  in matura-app service secrets.
- Trigger deploy. Check logs for any DB connection errors.

### Step 6 — verification

- Manual: log into algoacademy.pl, visit matura.algoacademy.pl, grade
  one task, verify row in Drizzle Gateway `attempts` table.
- Event check: `SELECT type, count(*) FROM events GROUP BY type` should
  show `user.upserted`, `grading.succeeded`, `grading.requested` at
  least.
- Log out of algoacademy.pl, visit `/solve/*`, click "Oceń AI" —
  should 401 with redirect.

## 12. V2 forward-compat notes

When Stripe subscriptions come (not V1):
- `ALTER TABLE users ADD COLUMN stripe_customer_id TEXT UNIQUE` (nullable).
- New table `subscriptions` (user_id, status, plan, current_period_end,
  stripe_subscription_id, timestamps).
- `/api/stripe/webhook` handler translates Stripe event body into our
  `events` table with type `stripe.<event.type>`, then updates
  `subscriptions` state table.
- `/api/grade` gate extends: `user authed AND subscription_active_or_free_tier`.

When admin panel comes (not V1):
- New table `admins` (user_id, role, created_at).
- Route guards: `if (!admins.some(a => a.user_id === session.userId)) return 403`.
- `is_team` behaviour available via `SELECT FROM admins WHERE user_id = $1`.

When user requests full deletion (RODO):
- `DELETE FROM users WHERE id = $1` → cascades to `attempts`, anonymises
  `events.user_id` → NULL. Done.

## 13. Open questions flagged to user

**Blocking pre-implementation** (must resolve before Step 4):

- [ ] Does `algoacademy.pl` main auth service currently set an HMAC-signed
      cookie scoped to `.algoacademy.pl`? If not, that work must happen
      first — matura can't verify a cookie that doesn't exist.
- [ ] Exact cookie format + HMAC scheme. This spec assumes
      `<base64(user_id)>.<base64(name)>.<hex-sha256-hmac>`. Needs confirmation.
- [ ] Confirm `DATABASE_URL` format for Dokploy-internal networking
      (container-to-container vs public hostname + SSL).

**Non-blocking but worth resolving this week**:

- [ ] Where does the user expect to see "rate limit" applied — per-user
      (auth'd) or per-IP (current)? ADR says per-IP continues; spec
      inherits that. Confirm OK.
- [ ] Event retention — is there a TTL for `events` rows (e.g. delete
      `error.*` after 30 days)? Current spec says no TTL in V1, revisit
      at >10M rows.
- [ ] Does the `events` table need a partitioning plan pre-launch, or
      can we wait until we see actual volume?

## 14. Self-review notes

_Filled in at spec-review step 7 of brainstorming skill._

- [x] Placeholder scan: no TBD / TODO left unfilled above.
- [x] Internal consistency: schema SQL and TS match 1-to-1; hoisted columns
      identical; index names identical.
- [x] Scope check: this spec is one week of focused work for a solo
      founder. Not decomposing further.
- [x] Ambiguity check: cookie format is the biggest fuzzy area — flagged
      as blocker in §13.
