/**
 * One-off: apply `drizzle/0001_image_unique_year_level_task.sql` for ON CONFLICT upserts.
 * Usage: npx tsx --env-file=.env scripts/apply-0001-image-unique-migration.ts
 */
import { Pool } from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL missing");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query(`DELETE FROM image a
USING image b
WHERE a.year = b.year
  AND a.level = b.level
  AND a.task_nr = b.task_nr
  AND a.id::text > b.id::text`);
    await pool.query("DROP INDEX IF EXISTS idx_image_year_level_task");
    await pool.query(
      "CREATE UNIQUE INDEX IF NOT EXISTS image_year_level_task_uq ON image (year, level, task_nr)",
    );
    console.log("OK: unique index image_year_level_task_uq (run load-arkusz-images after this)");
  } finally {
    await pool.end();
  }
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
