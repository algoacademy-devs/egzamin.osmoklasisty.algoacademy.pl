-- 2026-04-28 — user_settings table for per-user local preferences
--
-- Stores locally-owned preferences (starting with target_level = PP/PR
-- matura level). Kept separate from `users` (the SSO cache) so that
-- bulk re-syncs from algoacademy.pl never accidentally overwrite user
-- choices. One row per user, 1:1, ON DELETE CASCADE.
--
-- Founder action: paste this entire file into Drizzle Gateway.
-- Idempotency-safe — re-running is a no-op once the table + CHECK exist.
--
-- If you already ran the previous draft that added target_level to the
-- users table, also run:
--   ALTER TABLE users DROP COLUMN IF EXISTS target_level;
--
-- Schema source-of-truth: src/db/schema.ts § userSettings.

CREATE TABLE IF NOT EXISTS user_settings (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  target_level TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'user_settings_target_level_check'
      AND conrelid = 'user_settings'::regclass
  ) THEN
    ALTER TABLE user_settings
      ADD CONSTRAINT user_settings_target_level_check
      CHECK (target_level IS NULL OR target_level IN ('PP','PR'));
  END IF;
END
$$;
