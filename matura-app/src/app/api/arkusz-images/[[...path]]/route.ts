import { NextResponse } from "next/server";

import { readArkuszStemPng } from "@/lib/images/read-arkusz-png";

export const runtime = "nodejs";

/** Match extract-arkusz-images stem output: e.g. 2020_task13_page016.png (task number may include dots). */
const ARKUSZ_PNG = /^\d{4}_task[^/\\<>:"|?*]+\.png$/;

type RouteCtx = { params: Promise<{ path?: string[] }> };

export async function GET(_req: Request, context: RouteCtx) {
  const { path: segments } = await context.params;
  if (!segments || segments.length !== 3) {
    return new NextResponse("Not Found", { status: 404 });
  }
  const level = segments[0];
  const year = segments[1];
  const file = segments[2];
  if (level == null || year == null || file == null) {
    return new NextResponse("Not Found", { status: 404 });
  }
  if (level !== "pp" && level !== "pr") {
    return new NextResponse("Not Found", { status: 404 });
  }
  if (!/^(19|20)\d{2}$/.test(year)) {
    return new NextResponse("Not Found", { status: 404 });
  }
  if (!ARKUSZ_PNG.test(file)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const y = Number(year);
  if (!Number.isFinite(y)) {
    return new NextResponse("Not Found", { status: 404 });
  }
  const buf = await readArkuszStemPng(level, y, file);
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
