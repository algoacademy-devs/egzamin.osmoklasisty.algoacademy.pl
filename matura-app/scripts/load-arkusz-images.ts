/**
 * Copy stem PNGs from matura-scraper into Postgres `image` (BYTEA).
 * Inserts/updates only for files that exist on disk. Existing DB rows are never removed
 * when a file is missing from arkusz-images.
 *
 * Usage (from matura-app, requires DATABASE_URL in .env):
 *   npx tsx --env-file=.env scripts/load-arkusz-images.ts all
 *     → every pp+pr year under assets (upsert from scan)
 *
 *   npx tsx --env-file=.env scripts/load-arkusz-images.ts all pp
 *     → all years, pp only
 *
 *   npx tsx --env-file=.env scripts/load-arkusz-images.ts 2024
 *     → both pp and pr for that year
 *
 *   npx tsx --env-file=.env scripts/load-arkusz-images.ts 2024 pp
 *     → that year + level only
 */
import { readFile } from "node:fs/promises";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { upsertArkuszImageRows } from "../src/db/image-arkusz-writes";
import * as fullSchema from "../src/db/schema";
import {
  scanArkuszImageFilesForDb,
  type ScanArkuszImageRegistryFilter,
} from "../src/lib/images/arkusz-image-registry";

function usage() {
  console.error(`Usage:
  npx tsx --env-file=.env scripts/load-arkusz-images.ts all [pp|pr]
  npx tsx --env-file=.env scripts/load-arkusz-images.ts <year> [pp|pr]`);
}

async function main() {
  const first = process.argv[2];
  const levelArg = (process.argv[3] ?? "").toLowerCase();
  if (!first) {
    usage();
    process.exit(1);
  }
  if (levelArg !== "" && levelArg !== "pp" && levelArg !== "pr") {
    console.error("optional level must be pp or pr");
    process.exit(1);
  }

  const isAll = first.toLowerCase() === "all";
  if (!isAll && !/^(19|20)\d{2}$/.test(first)) {
    usage();
    process.exit(1);
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL missing");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: url });

  await pool
    .query(
      `ALTER TABLE image ALTER COLUMN task_nr TYPE text USING task_nr::text`,
    )
    .then(() => {
      console.log("image.task_nr is TEXT (ok for dotted numbers)");
    })
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        !msg.includes("does not exist") &&
        !msg.includes("relation") &&
        !msg.includes("column")
      ) {
        console.warn("Could not alter task_nr (if already TEXT, ignore):", msg);
      }
    });

  const db = drizzle(pool, { schema: fullSchema });

  let scanFilter: ScanArkuszImageRegistryFilter | undefined;
  if (isAll) {
    if (levelArg === "pp") scanFilter = { level: "PP" };
    else if (levelArg === "pr") scanFilter = { level: "PR" };
    else scanFilter = undefined;
  } else {
    const yearNum = Number(first);
    scanFilter = { year: yearNum };
    if (levelArg === "pp") scanFilter.level = "PP";
    if (levelArg === "pr") scanFilter.level = "PR";
  }

  const files = await scanArkuszImageFilesForDb(scanFilter);

  const uniqueKey = new Set<string>();
  const deduped: typeof files = [];
  for (const r of files) {
    const k = `${r.year}\0${r.level}\0${r.problemNr}`;
    if (uniqueKey.has(k)) continue;
    uniqueKey.add(k);
    deduped.push(r);
  }

  console.log(`Scanned ${files.length} files, ${deduped.length} after dedupe`);

  const rows = await Promise.all(
    deduped.map(async (f) => ({
      image: await readFile(f.filePath),
      taskNr: f.problemNr,
      year: String(f.year),
      level: f.level,
    })),
  );
  const upserted = await upsertArkuszImageRows(db, rows);

  await pool.end();
  console.log(
    JSON.stringify(
      {
        upserted,
        mode: isAll ? `all${levelArg ? `_${levelArg}` : ""}` : first,
      },
      null,
      2,
    ),
  );
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
