-- One row per (year, level, task_nr); required for ON CONFLICT upserts on natural key.
-- Run after deploy when applying schema change from image table.

-- Remove duplicate (year, level, task_nr) rows, keeping a single row (lowest id) per key.
DELETE FROM image a
USING image b
WHERE a.year = b.year
  AND a.level = b.level
  AND a.task_nr = b.task_nr
  AND a.id::text > b.id::text;

DROP INDEX IF EXISTS idx_image_year_level_task;

CREATE UNIQUE INDEX IF NOT EXISTS image_year_level_task_uq
  ON image (year, level, task_nr);
