-- 2026-04-25 — anon_grade_counters table for IP-hashed anon AI-grade quota
--
-- One row per unique ip_hash, lifetime cap = 1 (per ADR 0010 / [HUMAN]
-- 2026-04-25). The hash is SHA-256(IP + GRADING_IP_PEPPER) — raw IP is
-- never persisted (PII per GDPR; pseudonymous via secret pepper).
-- Pepper rotation = effective amnesia for the entire table.
--
-- Why a dedicated table rather than reusing `events`: enforcement is a hot
-- read path (every anon /api/grade call). Single-row PK lookup beats
-- `SELECT COUNT(*) FROM events WHERE …` and avoids vacuum/bloat on the
-- audit table.
--
-- Founder action: paste this entire file into Drizzle Gateway against
-- `db.algoacademy.pl` BEFORE merging the feat/three-tier-grading-quota
-- PR. Idempotency-safe — re-running is a no-op once the table + CHECK
-- exist. **This single file is sufficient** — it contains BOTH the
-- CREATE TABLE and the CHECK constraint. The sibling file
-- `2026-04-25-anon-count-check.sql` is now a no-op patch for legacy
-- environments that already have the table but lack the CHECK; new
-- deploys paste THIS file alone.
--
-- Schema source-of-truth: src/db/schema.ts § anonGradeCounters.

CREATE TABLE IF NOT EXISTS anon_grade_counters (
  ip_hash         TEXT PRIMARY KEY,
  count           INTEGER NOT NULL DEFAULT 0,
  first_grade_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_grade_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Defense-in-depth: route.ts gates at ANON_TIER_GRADE_QUOTA (1), but a
-- bug in any helper that bypassed the gate would silently grant unlimited
-- grades. DB-level cap protects the invariant. If product ever bumps the
-- anon cap (e.g. to 2 or 3), update both this CHECK and
-- ANON_TIER_GRADE_QUOTA in src/lib/grading.ts and supersede ADR 0010.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'anon_count_within_cap'
      AND conrelid = 'anon_grade_counters'::regclass
  ) THEN
    ALTER TABLE anon_grade_counters
      ADD CONSTRAINT anon_count_within_cap
      CHECK (count >= 0 AND count <= 1);
  END IF;
END
$$;
