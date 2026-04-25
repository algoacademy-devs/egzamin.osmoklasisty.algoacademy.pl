import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { image } from "./schema";
import type * as fullSchema from "./schema";

type Db = NodePgDatabase<typeof fullSchema>;
export type ImageRowInsert = typeof image.$inferInsert;

/** Insert or update by natural key (year, level, task_nr); `id` is stable on update. */
export async function upsertArkuszImageRows(
  db: Db,
  rows: ImageRowInsert[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const chunkSize = 50;
  let n = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    await db
      .insert(image)
      .values(chunk)
      .onConflictDoUpdate({
        target: [image.year, image.level, image.taskNr],
        set: { image: sql`excluded.image` },
      });
    n += chunk.length;
  }
  return n;
}
