import { NextResponse } from "next/server";

import { getArkuszImageBytesFromDb } from "@/db/queries";
import { readArkuszStemPng } from "@/lib/images/read-arkusz-png";

export const runtime = "nodejs";

/** Same stem rules as GET /api/arkusz-images/... */
const STEM_PNG = /^\d{4}_task[^/\\<>:"|?*]+\.png$/;

/**
 * GET /api/solve/arkusz-image?year=&level=pp|pr&problemNr=&page=
 *
 * `page` keeps URL aligned with task JSON; lookup uses (year, level, problemNr)
 * matching `image.task_nr` from the filename stem at sync time.
 *
 * Tries Postgres first; on failure or missing row falls back to scraper assets /
 * `public/arkusz-images/` (covers local dev without `DATABASE_URL` / Postgres).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const yearRaw = searchParams.get("year");
  const levelRaw = searchParams.get("level");
  const problemNr = searchParams.get("problemNr");
  const pageRaw = searchParams.get("page");

  if (!yearRaw || !levelRaw || problemNr === null || problemNr === "" || !pageRaw) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const yearNum = Number(yearRaw);
  const page = Number(pageRaw);
  if (!Number.isInteger(yearNum) || yearNum < 1990 || yearNum > 2100) {
    return new NextResponse("Not Found", { status: 404 });
  }
  if (!Number.isInteger(page) || page < 1) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const levelLower = levelRaw.trim().toLowerCase();
  if (levelLower !== "pp" && levelLower !== "pr") {
    return new NextResponse("Not Found", { status: 404 });
  }

  const stemFileName = `${yearNum}_task${problemNr}_page${String(page).padStart(3, "0")}.png`;
  if (!STEM_PNG.test(stemFileName)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  let buf: Buffer | null = null;
  try {
    buf = await getArkuszImageBytesFromDb(
      String(yearNum),
      levelLower,
      problemNr,
    );
  } catch {
    // E.g. ECONNREFUSED when Postgres is not running locally.
  }
  if (!buf) {
    buf = await readArkuszStemPng(levelLower, yearNum, stemFileName);
  }
  if (!buf) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
