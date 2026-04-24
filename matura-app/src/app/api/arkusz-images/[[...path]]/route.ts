import { readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Match extract-arkusz-images stem output: e.g. 2020_task13_page016.png (task number may include dots). */
const ARKUSZ_PNG = /^\d{4}_task[^/\\<>:"|?*]+\.png$/;

type RouteCtx = { params: Promise<{ path?: string[] }> };

function scraperArkuszDir(): string {
  return resolve(
    process.cwd(),
    "..",
    "matura-scraper",
    "data",
    "assets",
    "matura",
  );
}

function publicArkuszFile(level: string, year: string, file: string): string {
  return join(process.cwd(), "public", "arkusz-images", level, year, file);
}

function isUnderDir(absoluteFile: string, root: string): boolean {
  const rel = relative(root, absoluteFile);
  return rel.length > 0 && !rel.startsWith("..") && !rel.startsWith("/");
}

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

  const maturaRoot = scraperArkuszDir();
  const scraperFile = resolve(
    maturaRoot,
    level,
    year,
    "arkusz-images",
    file,
  );
  if (!isUnderDir(scraperFile, maturaRoot)) {
    return new NextResponse("Not Found", { status: 404 });
  }
  const publicFile = publicArkuszFile(level, year, file);
  for (const absPath of [scraperFile, publicFile]) {
    try {
      const buf = await readFile(absPath);
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        },
      });
    } catch {
      // try next location
    }
  }
  return new NextResponse("Not Found", { status: 404 });
}
