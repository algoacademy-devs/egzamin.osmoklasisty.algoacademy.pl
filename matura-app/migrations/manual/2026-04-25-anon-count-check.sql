-- 2026-04-25 — anon_grade_counters defense-in-depth CHECK constraint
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
-- Founder action: paste this entire file into Drizzle Gateway against
-- the prod `db.algoacademy.pl` instance. Idempotency-safe via DO block —
-- re-running is a no-op once the constraint exists.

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
