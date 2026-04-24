import { readFile } from "node:fs/promises";

import { NextResponse } from "next/server";

import { deleteImageRowsForYearLevelPairs, insertArkuszImageRows } from "@/db/queries";
import { scanArkuszImageFilesForDb } from "@/lib/images/arkusz-image-registry";
import { safeLogEvent } from "@/lib/events";

export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json(
    {
      error: {
        type: "unauthorized",
        message: "Invalid or missing sync secret.",
      },
    },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

function serviceUnavailable(message: string) {
  return NextResponse.json(
    {
      error: {
        type: "service_unavailable",
        message,
      },
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * POST /api/admin/sync-arkusz-images
 *
 * Scans `matura-scraper/data/assets/matura/{pp|pr}/{year}/arkusz-images/*.png`
 * and writes PNG bytes into `image` (BYTEA + task_nr + year TEXT + level pp|pr).
 *
 * Before insert, deletes existing `image` rows only for `(year, level)` pairs that
 * appear in this scan (so e.g. PP 2024 sync does not remove PR 2024).
 *
 * Auth: header `x-arkusz-sync-secret` must match env `ARKUSZ_IMAGES_SYNC_SECRET`.
 *
 * Optional JSON body: `{ "year": 2024, "level": "pp" }` (level: pp|pr, case-insensitive)
 * to scan a single exam year + level; omit both for a full scan.
 */
export async function POST(request: Request) {
  const expected = process.env.ARKUSZ_IMAGES_SYNC_SECRET;
  if (!expected?.length) {
    return serviceUnavailable(
      "ARKUSZ_IMAGES_SYNC_SECRET is not configured on the server.",
    );
  }
  const secret = request.headers.get("x-arkusz-sync-secret");
  if (secret !== expected) {
    void safeLogEvent("admin.sync_arkusz_images.rejected_bad_secret", null, {});
    return unauthorized();
  }

  let dryRun = false;
  let yearFilter: number | undefined;
  let levelFilter: "PP" | "PR" | undefined;
  try {
    const ct = request.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      const body = (await request.json()) as {
        dryRun?: unknown;
        year?: unknown;
        level?: unknown;
      };
      dryRun = body.dryRun === true;
      if (typeof body.year === "number" && Number.isFinite(body.year)) {
        yearFilter = body.year;
      }
      if (typeof body.level === "string") {
        const L = body.level.trim().toLowerCase();
        if (L === "pp") levelFilter = "PP";
        else if (L === "pr") levelFilter = "PR";
      }
    }
  } catch {
    // no body is fine
  }

  const scanFilter =
    yearFilter !== undefined || levelFilter !== undefined
      ? { year: yearFilter, level: levelFilter }
      : undefined;

  const files = await scanArkuszImageFilesForDb(scanFilter);
  const uniqueKey = new Set<string>();
  const deduped: typeof files = [];
  for (const r of files) {
    const k = `${r.year}\0${r.level}\0${r.problemNr}`;
    if (uniqueKey.has(k)) continue;
    uniqueKey.add(k);
    deduped.push(r);
  }

  const filterPayload = {
    year: yearFilter ?? null,
    level: levelFilter ?? null,
  };

  if (dryRun) {
    return NextResponse.json(
      {
        dryRun: true,
        filter: filterPayload,
        scanned: files.length,
        deduped: deduped.length,
        inserted: 0,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const pairsToReplace = Array.from(
    new Map(
      deduped.map((f) => [
        `${String(f.year)}\0${f.level}`,
        { year: String(f.year), level: f.level },
      ]),
    ).values(),
  );
  await deleteImageRowsForYearLevelPairs(pairsToReplace);

  const rowsToInsert = await Promise.all(
    deduped.map(async (f) => ({
      image: await readFile(f.filePath),
      taskNr: f.problemNr,
      year: String(f.year),
      level: f.level,
    })),
  );

  const inserted = await insertArkuszImageRows(rowsToInsert);

  void safeLogEvent("admin.sync_arkusz_images.completed", null, {
    scanned: files.length,
    deduped: deduped.length,
    inserted,
    filter_year: yearFilter ?? null,
    filter_level: levelFilter ?? null,
  });

  return NextResponse.json(
    {
      dryRun: false,
      filter: filterPayload,
      scanned: files.length,
      deduped: deduped.length,
      inserted,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
