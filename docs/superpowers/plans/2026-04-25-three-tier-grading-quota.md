# Three-Tier Grading Quota Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce three-tier AI grading quota (anon=1 by IP+gpt-5.4 / logged-free=20 by user_id+gpt-5-mini / logged-premium=unlimited+5min+50day+gpt-5.4) with bypass-resistant server-side checks, plus dual upgrade-trigger UX (quality + speed).

**Architecture:**
- Quota enforcement = Postgres queries (`SELECT COUNT(*)` over `attempts` table for logged users; new lightweight `anon_grade_counters` table keyed by `ip_hash` for anon).
- IP enforcement = SHA-256(IP + secret pepper) → never log or store raw IP (GDPR).
- Model selection = `getProviderConfigsWithFallback({ tier })` returns `gpt-5.4` for `anon`/`premium`, `gpt-5-mini` for `free`.
- Premium rate-limit window = `Europe/Warsaw` 00:00 day boundary via `date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')`.
- Upgrade UI = two distinct CTAs (after thumbs-down for quality; during loader >8s for speed), neither auto-trigger.

**Tech Stack:** Next.js 16 / React 19 / TypeScript strict / Postgres on Dokploy via Drizzle ORM / OpenAI REST direct (per ADR 0009) / Vitest.

**Spec source-of-truth:** [`memory/project_grading_quota_spec.md`](../../../.claude/projects/-Users-mcjmk-matura-algoacademy-pl/memory/project_grading_quota_spec.md) (canonical) + [`docs/tasks/active/2026-04-25-three-tier-grading-quota.md`](../../tasks/active/2026-04-25-three-tier-grading-quota.md) (task notes).

**Pre-conditions verified:**
- HEAD as of 2026-04-25 has `FREE_TIER_GRADE_QUOTA = 30` constant elsewhere TBD; `route.ts` has H2/M2 structured-error event payload (uncommitted, see `git diff`).
- `/tmp/grading-combined.ts` + `/tmp/route-combined.ts` snapshots from earlier surgical reset are obsolete (most useful content already restored to HEAD-side WIP).
- `OPENAI_API_KEY` set in prod Dokploy env (verified 2026-04-25 by founder).
- `X-Forwarded-For` setup status: PRE-LAUNCH CRITICAL flag in `launch-readiness-ops`; needs verification in Dokploy proxy config before anon IP enforcement ships.

---

## File Structure

**Created:**
- `matura-app/src/lib/grading-quota.ts` — pure quota logic helpers (count windows, tier router, hash IP). Server-only, no DB I/O — receives counts as input, returns decisions.
- `matura-app/src/lib/grading-quota.test.ts` — vitest unit tests for quota logic (boundary cases, timezone math).
- `matura-app/src/lib/client-ip.ts` — extract trusted client IP from `X-Forwarded-For` per Dokploy/Traefik chain.
- `matura-app/src/lib/client-ip.test.ts` — vitest unit tests.
- `matura-app/src/db/anon-grade-counters.ts` — Drizzle schema + helpers for `anon_grade_counters` table (ip_hash primary key, count column, last_grade_at).
- `matura-app/migrations/00XX_anon_grade_counters.sql` — Drizzle-generated migration.
- `matura-app/src/components/solve/SpeedUpgradeCard.tsx` — speed CTA shown after 8s loader.
- `matura-app/src/components/solve/QualityUpgradeCard.tsx` — quality CTA shown after thumbs-down.
- `docs/adr/0010-three-tier-grading-quota.md` — permanent policy lock + amends ADR 0006.
- `docs/superpowers/plans/2026-04-25-three-tier-grading-quota.md` — this file (already saved).

**Modified:**
- `matura-app/src/lib/grading.ts` — `FREE_TIER_GRADE_QUOTA = 30 → 20`; add `ANON_PER_MINUTE = 5` / `PREMIUM_PER_DAY = 50` constants; extend `getProviderConfigsWithFallback({ tier: "anon" | "free" | "premium" })` to pick model per tier.
- `matura-app/src/db/queries.ts` — add `countUserGradesLastMinute(userId)`, `countUserGradesToday(userId)` with Warsaw timezone, `countAnonGradesByIpHash(ipHash)`, `incrementAnonGradeCounter(ipHash)`.
- `matura-app/src/app/api/grade/route.ts` — restructure Stage 2 (Auth & Quota) to dispatch on tier (anon/free/premium); add IP extraction + hashing for anon; add 429 rate-limit response for premium; new event types (`grading.rejected_anon_quota_exceeded`, `grading.rejected_premium_rate_limit`).
- `matura-app/src/components/solve/solve-task-shell.tsx` — wire SpeedUpgradeCard into loader at 8s threshold.
- `matura-app/src/components/solve/grade-feedback.tsx` — wire QualityUpgradeCard after thumbs-down submit.
- `matura-app/src/lib/events.ts` — extend `errorPayload` to also include enumerable fields (used by `GradingProviderError`, future quota errors); add docs comment.
- `docs/state/current.md` — mark task in-progress; on completion move to "Recently done".

**Out of scope** (deliberately):
- Stripe checkout wiring for "kup premium" CTAs — separate task. The CTAs link to `/api/payment` which already exists.
- Anon-to-logged migration (lifetime transfer of 1 used grade) — keeping fresh-start-on-login behavior.
- ADR 0006 redaction beyond marking the anon-zero-DB clause as superseded.
- Backfill / data migration for existing `attempts` table — schema is additive, not breaking.

---

## Phase A — Bug fixes & restoration of lost session work

### Task 1: Recreate ADR 0009 (lost in stash dance)

**Files:**
- Create: `docs/adr/0009-openai-direct-only.md`

- [ ] **Step 1: Write the ADR from memory/project_infra_direction.md**

  Pull canonical content from the memory file. Header:
  ```
  # ADR 0009 — OpenAI direct only, no provider abstraction
  **Date:** 2026-04-25
  **Status:** Accepted [HUMAN]
  **Supersedes:** [ADR 0003 — Dokploy + OpenRouter](0003-dokploy-openrouter.md) (OpenRouter half only)
  **Superseded by:** n/a
  ```

  Body sections: Context, Decision, Locked rules (1-5), Consequences (good/neutral), How to revisit. See `~/.claude/projects/-Users-mcjmk-matura-algoacademy-pl/memory/project_infra_direction.md` for canonical text.

- [ ] **Step 2: Add SUPERSEDED banner to ADR 0003**

  In `docs/adr/0003-dokploy-openrouter.md` line 4, replace `**Status:** Accepted (planned, not yet implemented)` with `**Status:** Partially **SUPERSEDED** by [ADR 0009](0009-openai-direct-only.md) on 2026-04-25 — OpenRouter half only; Dokploy deploy half remains valid.`

- [ ] **Step 3: Commit**

  ```bash
  git add docs/adr/0009-openai-direct-only.md docs/adr/0003-dokploy-openrouter.md
  git commit -m "docs(adr): lock OpenAI direct only as ADR 0009; mark 0003 OpenRouter half superseded"
  ```

  Pre-commit hook will check `docs/tasks|adr|state|changelog` touch — satisfied by ADR files.

### Task 2: Update `FREE_TIER_GRADE_QUOTA` constant

**Files:**
- Modify: `matura-app/src/lib/grading.ts` (find line with `FREE_TIER_GRADE_QUOTA = 30`)

- [ ] **Step 1: Verify current value**

  ```bash
  grep -n 'FREE_TIER_GRADE_QUOTA' matura-app/src/lib/grading.ts
  ```
  Expected: `export const FREE_TIER_GRADE_QUOTA = 30;` (or value other than 20)

- [ ] **Step 2: Change 30 → 20 and add premium rate-limit constants**

  Edit the constants block (find the comment "Three-tier usage model"). Final shape:
  ```ts
  // Three-tier usage model ([HUMAN] 2026-04-25 — see ADR 0010):
  //   anon (no cookie)    → 1 free AI grade, by IP-hash, gpt-5.4
  //   logged free         → FREE_TIER_GRADE_QUOTA lifetime grades, gpt-5-mini
  //   logged premium      → unlimited, rate-limited 5/min + 50/day, gpt-5.4
  // Quota counts ALL attempts rows (including rejects) — tokens were spent.
  export const FREE_TIER_GRADE_QUOTA = 20;
  export const ANON_TIER_GRADE_QUOTA = 1;
  export const PREMIUM_PER_MINUTE = 5;
  export const PREMIUM_PER_DAY = 50;
  ```

- [ ] **Step 3: Verify**

  ```bash
  cd matura-app && npx tsc --noEmit && npm run lint
  ```
  Both must pass.

- [ ] **Step 4: Commit (with task file touch for hook)**

  ```bash
  git add matura-app/src/lib/grading.ts docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "fix(grading): FREE_TIER_GRADE_QUOTA 30 → 20 per [HUMAN] 2026-04-25"
  ```

---

## Phase B — Anon enforcement infrastructure

### Task 3: Client IP extraction utility

**Files:**
- Create: `matura-app/src/lib/client-ip.ts`
- Create: `matura-app/src/lib/client-ip.test.ts`

- [x] **Step 1: Write the failing test**

  Create `matura-app/src/lib/client-ip.test.ts`:
  ```ts
  import { describe, expect, it } from "vitest";
  import { getClientIp } from "./client-ip";

  function makeRequest(headers: Record<string, string>): Request {
    return new Request("https://example.com/", { headers });
  }

  describe("getClientIp", () => {
    it("extracts the leftmost IP from X-Forwarded-For", () => {
      const r = makeRequest({ "x-forwarded-for": "1.2.3.4, 10.0.0.1, 172.16.0.1" });
      expect(getClientIp(r)).toBe("1.2.3.4");
    });

    it("trims whitespace", () => {
      const r = makeRequest({ "x-forwarded-for": "  1.2.3.4  , 10.0.0.1" });
      expect(getClientIp(r)).toBe("1.2.3.4");
    });

    it("falls back to X-Real-IP when XFF missing", () => {
      const r = makeRequest({ "x-real-ip": "5.6.7.8" });
      expect(getClientIp(r)).toBe("5.6.7.8");
    });

    it("returns null when no IP header is present", () => {
      const r = makeRequest({});
      expect(getClientIp(r)).toBeNull();
    });

    it("returns null for empty XFF value", () => {
      const r = makeRequest({ "x-forwarded-for": "" });
      expect(getClientIp(r)).toBeNull();
    });
  });
  ```

- [x] **Step 2: Run test to verify FAIL**

  ```bash
  cd matura-app && npx vitest run src/lib/client-ip.test.ts
  ```
  Expected: ALL FAIL (module doesn't exist). ✓ Confirmed.

- [x] **Step 3: Implement**

  Create `matura-app/src/lib/client-ip.ts`:
  ```ts
  /**
   * Extract the trusted client IP for quota / rate-limit / audit purposes.
   *
   * Priority order:
   *   1. X-Forwarded-For (leftmost) — set by Dokploy / Traefik proxy chain
   *   2. X-Real-IP — alternative proxy header
   *   3. null — caller MUST handle (treat as unknown for quota)
   *
   * SECURITY: never trust XFF without a known proxy chain. In our setup,
   * Dokploy + Traefik strip and rebuild XFF, so leftmost is the real client.
   * If we ever serve direct (no proxy), this needs revisiting.
   */
  export function getClientIp(request: Request): string | null {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0]?.trim();
      if (first) return first;
    }
    const real = request.headers.get("x-real-ip");
    if (real) {
      const trimmed = real.trim();
      if (trimmed) return trimmed;
    }
    return null;
  }
  ```

- [x] **Step 4: Run test to verify PASS**

  ```bash
  cd matura-app && npx vitest run src/lib/client-ip.test.ts
  ```
  Expected: ALL PASS. ✓ 6/6 passing.

- [x] **Step 5: Commit**

  ```bash
  git add matura-app/src/lib/client-ip.ts matura-app/src/lib/client-ip.test.ts docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(grading): add client-ip extraction utility for anon quota enforcement"
  ```

### Task 4: IP hashing utility (in `grading-quota.ts`)

**Files:**
- Create: `matura-app/src/lib/grading-quota.ts`
- Create: `matura-app/src/lib/grading-quota.test.ts`

- [ ] **Step 1: Write the failing test**

  Create `matura-app/src/lib/grading-quota.test.ts`:
  ```ts
  import { describe, expect, it } from "vitest";
  import { hashClientIp } from "./grading-quota";

  describe("hashClientIp", () => {
    it("returns a 64-char hex SHA-256 hash", () => {
      const h = hashClientIp("1.2.3.4", "test-pepper");
      expect(h).toMatch(/^[0-9a-f]{64}$/);
    });

    it("is deterministic for the same input", () => {
      expect(hashClientIp("1.2.3.4", "p")).toBe(hashClientIp("1.2.3.4", "p"));
    });

    it("differs when pepper differs", () => {
      const a = hashClientIp("1.2.3.4", "pepperA");
      const b = hashClientIp("1.2.3.4", "pepperB");
      expect(a).not.toBe(b);
    });

    it("differs when IP differs", () => {
      expect(hashClientIp("1.2.3.4", "p")).not.toBe(hashClientIp("1.2.3.5", "p"));
    });
  });
  ```

- [ ] **Step 2: Run test to verify FAIL**

  ```bash
  cd matura-app && npx vitest run src/lib/grading-quota.test.ts
  ```
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement**

  Create `matura-app/src/lib/grading-quota.ts`:
  ```ts
  import "server-only";
  import { createHash } from "node:crypto";

  /**
   * Hash a client IP with a secret pepper for storage in the
   * `anon_grade_counters` table. Raw IP is PII per GDPR — this hash
   * lets us count "unique anon devices" without retaining identifiable
   * data. Pepper rotation = effective forget for anon quota counts.
   *
   * Pepper source: GRADING_IP_PEPPER env var. Without it, throws — this
   * is a hard requirement, do not fall back to no-pepper hashing.
   */
  export function hashClientIp(ip: string, pepper: string): string {
    if (!pepper) {
      throw new Error("hashClientIp: pepper is required (set GRADING_IP_PEPPER env)");
    }
    return createHash("sha256").update(`${ip}|${pepper}`).digest("hex");
  }
  ```

- [ ] **Step 4: Run test to verify PASS**

  ```bash
  cd matura-app && npx vitest run src/lib/grading-quota.test.ts
  ```
  Expected: ALL PASS.

- [ ] **Step 5: Commit**

  ```bash
  git add matura-app/src/lib/grading-quota.ts matura-app/src/lib/grading-quota.test.ts docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(grading): add hashClientIp helper for anon quota by IP"
  ```

### Task 5: `anon_grade_counters` table schema

**Files:**
- Create: `matura-app/src/db/anon-grade-counters.ts`
- Create: `matura-app/migrations/00XX_anon_grade_counters.sql` (XX = next available migration number)

- [ ] **Step 1: Write Drizzle schema**

  Create `matura-app/src/db/anon-grade-counters.ts`:
  ```ts
  import { pgTable, text, integer, timestamp, primaryKey } from "drizzle-orm/pg-core";

  /**
   * Anon grade counter: how many AI grades a hashed IP has consumed.
   * One row per unique ip_hash. Lifetime cap = 1 (per spec, [HUMAN] 2026-04-25).
   *
   * Stored hash = SHA-256(ip + GRADING_IP_PEPPER). Raw IP never persisted.
   * Pepper rotation = effective amnesia (all hashes mismatch new pepper).
   */
  export const anonGradeCounters = pgTable("anon_grade_counters", {
    ipHash: text("ip_hash").primaryKey(),
    count: integer("count").notNull().default(0),
    firstGradeAt: timestamp("first_grade_at", { withTimezone: true }).notNull().defaultNow(),
    lastGradeAt: timestamp("last_grade_at", { withTimezone: true }).notNull().defaultNow(),
  });
  ```

- [ ] **Step 2: Generate migration**

  ```bash
  cd matura-app && npx drizzle-kit generate
  ```
  Expected: new file in `matura-app/migrations/00XX_<auto>.sql`. Verify the SQL creates `anon_grade_counters` with `ip_hash TEXT PRIMARY KEY` etc.

- [ ] **Step 3: Apply migration via Drizzle Gateway (manual)**

  Open Drizzle Gateway at `db.algoacademy.pl` (per ADR 0007 setup), paste SQL from generated migration, execute. Verify with:
  ```sql
  SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'anon_grade_counters';
  ```

- [ ] **Step 4: Commit schema + migration**

  ```bash
  git add matura-app/src/db/anon-grade-counters.ts matura-app/migrations/ docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(db): anon_grade_counters table for IP-hashed anon AI grade quota"
  ```

### Task 6: DB query helpers in `queries.ts`

**Files:**
- Modify: `matura-app/src/db/queries.ts`
- Modify: `matura-app/src/db/queries.test.ts` (create if not exists)

- [ ] **Step 1: Write failing tests**

  Append to `matura-app/src/db/queries.test.ts`:
  ```ts
  import { describe, expect, it, beforeEach } from "vitest";
  import { db } from "./client";
  import { attempts } from "./schema";
  import { anonGradeCounters } from "./anon-grade-counters";
  import {
    countUserGradesLastMinute,
    countUserGradesToday,
    countAnonGradesByIpHash,
    incrementAnonGradeCounter,
  } from "./queries";

  beforeEach(async () => {
    await db.delete(attempts);
    await db.delete(anonGradeCounters);
  });

  describe("quota queries", () => {
    it("countUserGradesLastMinute counts only attempts within last 60s", async () => {
      // setup: insert one attempt now, one 2 minutes ago
      // ... (full test code)
    });

    it("countUserGradesToday counts attempts since Warsaw 00:00", async () => {
      // ... full test
    });

    it("incrementAnonGradeCounter increments existing or inserts new row", async () => {
      // ... full test
    });
  });
  ```

  (Detailed test code: assert exact returned counts before/after inserts, assert UPSERT semantics with `ON CONFLICT (ip_hash) DO UPDATE`.)

- [ ] **Step 2: Run tests — verify FAIL**

  ```bash
  cd matura-app && npx vitest run src/db/queries.test.ts
  ```
  Expected: FAIL (functions undefined).

- [ ] **Step 3: Implement**

  Append to `matura-app/src/db/queries.ts`:
  ```ts
  import { sql } from "drizzle-orm";
  import { eq } from "drizzle-orm";
  import { anonGradeCounters } from "./anon-grade-counters";

  /**
   * Count grades (any rejection_reason) for a given user in the last 60 seconds.
   * Used for premium per-minute rate limit (5/min cap per ADR 0010).
   */
  export async function countUserGradesLastMinute(userId: string): Promise<number> {
    const result = await db.execute<{ count: number }>(sql`
      SELECT COUNT(*)::int AS count FROM attempts
      WHERE user_id = ${userId}
        AND created_at > NOW() - INTERVAL '1 minute'
    `);
    return result.rows[0]?.count ?? 0;
  }

  /**
   * Count grades for a given user in the current Europe/Warsaw day.
   * Used for premium per-day rate limit (50/day cap per ADR 0010).
   */
  export async function countUserGradesToday(userId: string): Promise<number> {
    const result = await db.execute<{ count: number }>(sql`
      SELECT COUNT(*)::int AS count FROM attempts
      WHERE user_id = ${userId}
        AND created_at >= date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')
                          AT TIME ZONE 'Europe/Warsaw'
    `);
    return result.rows[0]?.count ?? 0;
  }

  /**
   * Look up anon grade count for a hashed IP. Returns 0 if no row exists.
   */
  export async function countAnonGradesByIpHash(ipHash: string): Promise<number> {
    const rows = await db
      .select({ count: anonGradeCounters.count })
      .from(anonGradeCounters)
      .where(eq(anonGradeCounters.ipHash, ipHash))
      .limit(1);
    return rows[0]?.count ?? 0;
  }

  /**
   * Increment (or insert) the anon grade counter for a hashed IP.
   * UPSERT: first call inserts count=1, subsequent calls increment.
   */
  export async function incrementAnonGradeCounter(ipHash: string): Promise<void> {
    await db.execute(sql`
      INSERT INTO anon_grade_counters (ip_hash, count, first_grade_at, last_grade_at)
      VALUES (${ipHash}, 1, NOW(), NOW())
      ON CONFLICT (ip_hash) DO UPDATE
        SET count = anon_grade_counters.count + 1,
            last_grade_at = NOW()
    `);
  }
  ```

- [ ] **Step 4: Run tests — verify PASS**

  ```bash
  cd matura-app && npx vitest run src/db/queries.test.ts
  ```
  Expected: ALL PASS.

- [ ] **Step 5: Commit**

  ```bash
  git add matura-app/src/db/queries.ts matura-app/src/db/queries.test.ts docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(db): quota count helpers (per-minute, per-day Warsaw, anon by ip_hash)"
  ```

---

## Phase C — Tier router & model selection

### Task 7: Add tier-aware model selection to `grading.ts`

**Files:**
- Modify: `matura-app/src/lib/grading.ts` (find `getProviderConfigsWithFallback` function)

- [ ] **Step 1: Locate current implementation**

  ```bash
  grep -n 'getProviderConfigsWithFallback' matura-app/src/lib/grading.ts
  ```

- [ ] **Step 2: Add tier param**

  Change signature from `(opts: { premium: boolean })` to `(opts: { tier: "anon" | "free" | "premium" })`. Map:
  - `tier === "free"` → `OPENAI_MODEL_FREE_DEFAULT` (`gpt-5-mini`)
  - `tier === "anon"` or `tier === "premium"` → `OPENAI_MODEL_PREMIUM_DEFAULT` (`gpt-5.4`)

  Code:
  ```ts
  export function getProviderConfigsWithFallback(opts: { tier: "anon" | "free" | "premium" }): ProviderConfig[] {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) return [];

    const usePremiumModel = opts.tier === "anon" || opts.tier === "premium";
    const model = usePremiumModel
      ? (process.env.OPENAI_MODEL_PREMIUM?.trim() || OPENAI_MODEL_PREMIUM_DEFAULT)
      : (process.env.OPENAI_MODEL_FREE?.trim() || OPENAI_MODEL_FREE_DEFAULT);

    return [{
      provider: "openai",
      apiKey,
      model,
      baseUrl: process.env.OPENAI_BASE_URL?.trim() || OPENAI_DEFAULT_BASE_URL,
      timeoutMs: parseTimeoutMs(process.env.OPENAI_TIMEOUT_MS),
    }];
  }
  ```

- [ ] **Step 3: Update all callers**

  ```bash
  grep -rn 'getProviderConfigsWithFallback' matura-app/src/ matura-app/evals/ 2>/dev/null
  ```
  Expected callers: `route.ts`, `evals/grading/runner.ts` (if applicable). Update each call to pass `{ tier: ... }`.

- [ ] **Step 4: Verify**

  ```bash
  cd matura-app && npx tsc --noEmit && npm run lint
  ```

- [ ] **Step 5: Commit**

  ```bash
  git add matura-app/src/lib/grading.ts matura-app/src/app/api/grade/route.ts matura-app/evals/grading/runner.ts docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(grading): tier-aware model selection (anon/premium=gpt-5.4, free=gpt-5-mini)"
  ```

---

## Phase D — Route.ts dispatch on tier

### Task 8: Restructure Stage 2 (Auth & Quota) for three tiers

**Files:**
- Modify: `matura-app/src/app/api/grade/route.ts`

- [ ] **Step 1: Read current Stage 2 implementation**

  ```bash
  grep -n 'STAGE 2\|STAGE 3' matura-app/src/app/api/grade/route.ts
  ```

  Skim the area between STAGE 1 and STAGE 3 to understand existing flow.

- [ ] **Step 2: Replace Stage 2 with tier dispatch**

  Pseudocode (translate to actual code based on real handler shape):
  ```ts
  // ── STAGE 2: Auth & Quota ─────────────────────────────────────────────────
  const user = await getUser();
  let tier: "anon" | "free" | "premium";
  let userId: string | null;
  let ipHash: string | null = null;

  if (!user) {
    // ANON branch: enforce 1-grade lifetime by IP hash.
    const ip = getClientIp(request);
    if (!ip) {
      // Cannot enforce without IP — refuse safely, log event.
      safeLogEvent("grading.rejected_no_ip", null, {
        ...buildCtx({ request, requestId, userId: null, taskId: null }),
        reason: "anon_grading_requires_ip_for_enforcement",
      });
      return errorResponse(401, "anon_quota_enforcement_unavailable",
        "Nie można sprawdzić limitu anonimowego — zaloguj się, żeby kontynuować.",
        null, ["X-Forwarded-For"]);
    }
    const pepper = process.env.GRADING_IP_PEPPER?.trim();
    if (!pepper) {
      // Server misconfigured — fail closed.
      safeLogEvent("grading.rejected_no_pepper", null, {
        ...buildCtx({ request, requestId, userId: null, taskId: null }),
      });
      return errorResponse(503, "ip_pepper_missing",
        "Konfiguracja serwera niekompletna.", null, ["GRADING_IP_PEPPER"]);
    }
    ipHash = hashClientIp(ip, pepper);
    const anonCount = await countAnonGradesByIpHash(ipHash);
    if (anonCount >= ANON_TIER_GRADE_QUOTA) {
      safeLogEvent("grading.rejected_anon_quota_exceeded", null, {
        ...buildCtx({ request, requestId, userId: null, taskId: null }),
        ip_hash: ipHash,
        count: anonCount,
        cap: ANON_TIER_GRADE_QUOTA,
      });
      return errorResponse(402, "anon_quota_exceeded",
        "Wykorzystałeś darmową ocenę. Zaloguj się, żeby dostać 20 więcej.",
        "Zaloguj się", []);
    }
    tier = "anon";
    userId = null;
  } else {
    userId = user.id;
    const isPremium = await isUserPremium(user.id);
    if (isPremium) {
      // PREMIUM branch: enforce 5/min + 50/day rate limits.
      const [perMinute, perDay] = await Promise.all([
        countUserGradesLastMinute(user.id),
        countUserGradesToday(user.id),
      ]);
      if (perMinute >= PREMIUM_PER_MINUTE) {
        safeLogEvent("grading.rejected_premium_rate_limit", user.id, {
          ...buildCtx({ request, requestId, userId: user.id, taskId: null }),
          window: "minute", count: perMinute, cap: PREMIUM_PER_MINUTE,
        });
        return errorResponse(429, "premium_rate_limit_minute",
          "Limit per-minute (5/min) wyczerpany. Spróbuj za moment.",
          "Pojawi się ponownie za chwilę.", []);
      }
      if (perDay >= PREMIUM_PER_DAY) {
        safeLogEvent("grading.rejected_premium_rate_limit", user.id, {
          ...buildCtx({ request, requestId, userId: user.id, taskId: null }),
          window: "day", count: perDay, cap: PREMIUM_PER_DAY,
        });
        return errorResponse(429, "premium_rate_limit_day",
          "Limit dzienny (50/day) wyczerpany. Reset o północy CET.",
          "Reset o północy.", []);
      }
      tier = "premium";
    } else {
      // FREE branch: enforce 20-grade lifetime cap.
      const used = await countUserAiGrades(user.id);
      if (used >= FREE_TIER_GRADE_QUOTA) {
        safeLogEvent("grading.rejected_quota_exceeded", user.id, {
          ...buildCtx({ request, requestId, userId: user.id, taskId: null }),
          count: used, cap: FREE_TIER_GRADE_QUOTA,
        });
        return errorResponse(402, "free_tier_quota_exceeded",
          "Limit darmowych ocen wykorzystany (20). Premium daje nieograniczone.",
          "Możesz dalej rozwiązywać i self-grade'ować.", []);
      }
      tier = "free";
    }
  }
  ```

- [ ] **Step 3: Wire tier into provider config call (if not done in Task 7)**

  Replace `getProviderConfigsWithFallback({ premium: isPremium })` with `getProviderConfigsWithFallback({ tier })`.

- [ ] **Step 4: After successful grade, increment anon counter**

  In the success path (Stage 7 / Stage 8), if `tier === "anon"` and `ipHash !== null`, call:
  ```ts
  await incrementAnonGradeCounter(ipHash);
  ```
  Place AFTER the grade succeeds, BEFORE returning the response. If this throws, log and continue (do not fail the response — user got their grade, counter desync is recoverable).

- [ ] **Step 5: Verify**

  ```bash
  cd matura-app && npx tsc --noEmit && npm run lint && npm run build
  ```
  All three must pass.

- [ ] **Step 6: Commit**

  ```bash
  git add matura-app/src/app/api/grade/route.ts docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(grading): three-tier quota dispatch in /api/grade Stage 2

  Anon: IP-hash 1-grade enforcement via anon_grade_counters table.
  Free: 20-grade lifetime via attempts user_id count (existing).
  Premium: 5/min + 50/day rate limit via attempts time windows.
  All branches log structured events; raw IP never persisted."
  ```

---

## Phase E — Dual upgrade UI

### Task 9: Speed upgrade card (during loader)

**Files:**
- Create: `matura-app/src/components/solve/SpeedUpgradeCard.tsx`
- Modify: `matura-app/src/components/solve/solve-task-shell.tsx`

- [ ] **Step 1: Build the card component**

  Create `SpeedUpgradeCard.tsx`. Visual: subtle inline notice (no modal) that appears next to the loader. Copy:
  ```
  Czeka się długo? Premium ocenia ~3× szybciej.
  [Sprawdź premium]
  ```
  Click → POST `/api/payment` → redirect to Stripe checkout (existing flow).

  Visual rules: respect Pass D tokens (no shadows, `bg-chip`, `text-ink-muted`, `rounded-pill` for CTA). Hide on premium-tier users (don't show upgrade to those who already have it).

- [ ] **Step 2: Wire into solve-task-shell.tsx**

  Track elapsed time during grading via `useEffect` + `setTimeout(8000)`. Render card when `gradingStartedAt && Date.now() - gradingStartedAt > 8000 && tier !== "premium"`.

- [ ] **Step 3: Manual smoke test**

  ```bash
  cd matura-app && npm run dev
  ```
  Open `localhost:3001/solve/<id>`, submit photo, verify card appears at 8s. Verify it does NOT appear for premium user (when one exists; otherwise mock locally).

- [ ] **Step 4: Commit**

  ```bash
  git add matura-app/src/components/solve/SpeedUpgradeCard.tsx matura-app/src/components/solve/solve-task-shell.tsx docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(ui): speed upgrade CTA during grading loader (>8s, non-premium)"
  ```

### Task 10: Quality upgrade card (after thumbs-down)

**Files:**
- Create: `matura-app/src/components/solve/QualityUpgradeCard.tsx`
- Modify: `matura-app/src/components/solve/grade-feedback.tsx`

- [ ] **Step 1: Build component**

  Create `QualityUpgradeCard.tsx`. Visual: same Pass D rules as SpeedUpgradeCard. Copy:
  ```
  Złe ocenił? Premium używa lepszego modelu (gpt-5.4) — sprawdź ponownie.
  [Sprawdź premium]
  ```

- [ ] **Step 2: Wire into grade-feedback.tsx**

  Show after thumbs-down submit success. Hide for premium users.

- [ ] **Step 3: Manual smoke test**

  Open existing graded attempt, click thumbs-down with reason, submit, verify card appears.

- [ ] **Step 4: Commit**

  ```bash
  git add matura-app/src/components/solve/QualityUpgradeCard.tsx matura-app/src/components/solve/grade-feedback.tsx docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "feat(ui): quality upgrade CTA after thumbs-down (non-premium)"
  ```

---

## Phase F — Docs & policy lock

### Task 11: ADR 0010 — three-tier policy

**Files:**
- Create: `docs/adr/0010-three-tier-grading-quota.md`
- Modify: `docs/adr/0006-sso-via-algoacademy-better-auth.md` (add SUPERSEDED note for anon-zero-DB clause)

- [ ] **Step 1: Write ADR 0010**

  Header:
  ```
  # ADR 0010 — Three-tier grading quota with model differentiation
  **Date:** 2026-04-25
  **Status:** Accepted [HUMAN]
  **Supersedes:** Partial supersede of [ADR 0006](0006-sso-via-algoacademy-better-auth.md) — anon-zero-DB-footprint clause only.
  **Superseded by:** n/a
  ```

  Body sections:
  - Context (why three tiers, why model differentiation, founder quote 2026-04-25)
  - Decision (tier table, models, enforcement mechanisms, GDPR/IP-hash handling)
  - Locked rules (1-N, including no provider abstraction per ADR 0009)
  - Consequences (good: bypass-resistant, asymmetric incentive; neutral: VPN bypass, IP false-positives on shared NAT)
  - Revisit conditions

- [ ] **Step 2: Add note to ADR 0006**

  At top of ADR 0006, add:
  ```
  **Note 2026-04-25**: The "anon = browse + manual self-grade only, zero DB footprint" rule from this ADR is partially **SUPERSEDED** by [ADR 0010](0010-three-tier-grading-quota.md): anon now gets 1 AI grade lifetime tracked via hashed IP in `anon_grade_counters` (raw IP never stored). Login + cookie-verification rules from ADR 0006 remain authoritative.
  ```

- [ ] **Step 3: Update memory + state/current.md**

  - Confirm `~/.claude/projects/.../memory/project_grading_quota_spec.md` reflects the final spec (anon=1 by IP+gpt-5.4, etc.) — already done in this session.
  - Move task entry in `docs/state/current.md` from "In progress" to "Recently done" with commit SHA.

- [ ] **Step 4: Commit**

  ```bash
  git add docs/adr/0010-three-tier-grading-quota.md docs/adr/0006-sso-via-algoacademy-better-auth.md docs/state/current.md docs/tasks/active/2026-04-25-three-tier-grading-quota.md
  git commit -m "docs(adr): lock three-tier grading quota as ADR 0010; amend 0006 anon-zero-DB clause"
  ```

### Task 12: Move task file to done/

**Files:**
- Move: `docs/tasks/active/2026-04-25-three-tier-grading-quota.md` → `docs/tasks/done/`

- [ ] **Step 1: Update Stan pracy section to final state**

  Mark all acceptance criteria as `[x]`. Add „2026-04-25 — completed; commits <list of SHAs>".

- [ ] **Step 2: git mv**

  ```bash
  git mv docs/tasks/active/2026-04-25-three-tier-grading-quota.md docs/tasks/done/
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add docs/tasks/
  git commit -m "docs(tasks): close three-tier-grading-quota; move to done/"
  ```

---

## Phase G — End-to-end smoke test

### Task 13: Manual smoke test all 3 tiers

- [ ] **Step 1: Anon path**

  Browser incognito → `localhost:3001/solve/<id>` → submit photo → verify grade with model `gpt-5.4`. Try second submit → verify 402 + soft modal "zaloguj się".

- [ ] **Step 2: Logged-free path**

  Login as dev mock user (DEV_MOCK_USER_EMAIL set). Submit 21 grades → 21st returns 402 with soft modal. Verify model is `gpt-5-mini` for all 20 successful.

- [ ] **Step 3: Premium path**

  Toggle `is_premium` on dev mock user via Drizzle Gateway SQL. Burst 6 submits within 1 minute → 6th returns 429. Wait 1 min → next succeeds. Verify model is `gpt-5.4`.

- [ ] **Step 4: Observability check**

  In Drizzle Gateway:
  ```sql
  SELECT type, COUNT(*) FROM events
  WHERE type LIKE 'grading.%' AND created_at > NOW() - INTERVAL '15 minutes'
  GROUP BY type;
  ```
  Expected types: `grading.requested`, `grading.succeeded`, `grading.rejected_anon_quota_exceeded`, `grading.rejected_quota_exceeded`, `grading.rejected_premium_rate_limit` (with `payload->>'window'` of `minute` and `day`).

- [ ] **Step 5: Final verify + push**

  ```bash
  cd matura-app && npx tsc --noEmit && npm run lint && npm run build
  git push
  ```

---

## Acceptance — done when

- [x] Spec source-of-truth locked (`memory/project_grading_quota_spec.md`)
- [ ] All 12 phase-tasks above committed and pushed
- [ ] ADR 0009 + ADR 0010 + ADR 0006 amendment landed
- [ ] Three-tier smoke test passes (anon / free / premium)
- [ ] `events` table shows expected event types post-test
- [ ] `tsc/lint/build/vitest` green throughout (pre-commit hooks enforce)
- [ ] No `Co-Authored-By` lines in commits (per project rule)

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Dokploy/Traefik not setting XFF correctly → anon enforcement broken in prod | Verify XFF in Dokploy proxy config BEFORE Task 8 ships. If not configured, do that first as separate task. |
| `GRADING_IP_PEPPER` env not set in prod → anon path returns 503 | Add to Dokploy env config; document in `.env.local.example`. |
| Drizzle migration breaks on missing extension/permissions in prod DB | Test migration on staging DB first; have rollback SQL ready. |
| Premium user hits 5/min rate limit during legitimate burst (e.g. uploading 6 photos quickly) | 5/min is by design; if user feedback shows real friction, raise via supersede ADR. |
| Shared NAT / school WiFi → multiple legit users see "anon quota exceeded" on first try | Accepted per `[HUMAN]` 2026-04-25; encourage signup as primary path. |
