import { NextResponse } from "next/server";

import { getArkuszImageBytesFromDb } from "@/db/queries";

export const runtime = "nodejs";

/**
 * GET /api/solve/arkusz-image?year=&level=pp|pr&problemNr=&page=
 *
 * `page` keeps URL aligned with task JSON; lookup uses (year, level, problemNr)
 * matching `image.task_nr` from the filename stem at sync time.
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

  const buf = await getArkuszImageBytesFromDb(
    String(yearNum),
    levelLower,
    problemNr,
  );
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
