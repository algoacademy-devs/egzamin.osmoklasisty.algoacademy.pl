import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import { NextResponse } from "next/server";

import { upsertArkuszImageRows } from "@/db/queries";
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
 * For each distinct `(year, level, task_nr)` found under `arkusz-images/`, **inserts
 * or updates** the PNG bytea (keeps the same `id` on update). DB rows for tasks with
 * no file on disk are **not** removed.
 *
 * Auth: header `x-arkusz-sync-secret` must match env `ARKUSZ_IMAGES_SYNC_SECRET`.
 *
 * Optional JSON body: `{ "year": 2024, "level": "pp" }` (level: pp|pr, case-insensitive)
 * to scan a single exam year + level; omit both for a full scan.
 *
 * Filename → DB mapping (page suffix is not stored; only the stem task id is used):
 * `matura-scraper/data/assets/matura/pr/2023/arkusz-images/2023_task12.1_page020.png`
 * → `year = "2023"`, `level = "pr"`, `task_nr = "12.1"`.
 * Lookup at runtime is by `(year, level, task_nr)`.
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
    const sampleLimit = 80;
    const sample = deduped.slice(0, sampleLimit).map((f) => ({
      year: f.year,
      level: f.level,
      taskNr: f.problemNr,
      fileName: basename(f.filePath),
    }));
    return NextResponse.json(
      {
        dryRun: true,
        filter: filterPayload,
        scanned: files.length,
        deduped: deduped.length,
        upserted: 0,
        sample,
        sampleTruncated: deduped.length > sampleLimit,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const rowsToUpsert = await Promise.all(
    deduped.map(async (f) => ({
      image: await readFile(f.filePath),
      taskNr: f.problemNr,
      year: String(f.year),
      level: f.level,
    })),
  );

  const upserted = await upsertArkuszImageRows(rowsToUpsert);

  void safeLogEvent("admin.sync_arkusz_images.completed", null, {
    scanned: files.length,
    deduped: deduped.length,
    upserted,
    filter_year: yearFilter ?? null,
    filter_level: levelFilter ?? null,
  });

  return NextResponse.json(
    {
      dryRun: false,
      filter: filterPayload,
      scanned: files.length,
      deduped: deduped.length,
      upserted,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
