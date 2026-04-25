-- 2026-04-25 — anon_grade_counters defense-in-depth CHECK constraint
--
-- ⚠️ SUPERSEDED BY: 2026-04-25-anon-grade-counters.sql (which contains
-- both CREATE TABLE and this CHECK in one idempotent file). New deploys
-- should paste THAT file alone; this file is kept as a no-op patch for
-- environments that already have the table but lack the CHECK.
--
-- Adds a DB-level cap of 1 on `anon_grade_counters.count`, enforcing the
-- ADR 0010 anon-tier "1 lifetime grade per IP" invariant at the storage
-- layer instead of relying solely on the route.ts gate.
--
-- Why: route.ts gates at ANON_TIER_GRADE_QUOTA (1) before granting grade
-- access, but a bug in any helper that bypassed that gate would silently
-- grant unlimited grades to an IP. With this CHECK in place, an UPSERT
-- that would push count past 1 raises a CHECK violation, surfaces in the
-- events audit log, and refuses to corrupt the row.
--
-- If product ever bumps the anon cap (e.g. to 2 or 3), update both this
-- CHECK and ANON_TIER_GRADE_QUOTA in src/lib/grading-quota.ts AND
-- supersede ADR 0010 explicitly.
--
-- Idempotency: safe to re-paste. Uses `to_regclass()` which returns NULL
-- if the table doesn't exist yet (vs `::regclass` which raises) — so
-- this file silently no-ops on a fresh DB and only adds the CHECK once
-- the table has been created (e.g. by the companion file). Either-order
-- application now reaches the same final state.

DO $$
BEGIN
  IF to_regclass('anon_grade_counters') IS NULL THEN
    -- Table does not exist yet — apply the companion file
    -- (`2026-04-25-anon-grade-counters.sql`) first. No-op here.
    RETURN;
  END IF;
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
