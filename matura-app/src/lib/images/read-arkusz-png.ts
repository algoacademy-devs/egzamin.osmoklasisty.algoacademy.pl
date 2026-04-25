import { readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

export function scraperArkuszAssetsRoot(): string {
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

/**
 * Load a stem PNG from scraper assets dir, then `public/arkusz-images/`.
 */
export async function readArkuszStemPng(
  levelLower: "pp" | "pr",
  year: number,
  fileName: string,
): Promise<Buffer | null> {
  const maturaRoot = scraperArkuszAssetsRoot();
  const yearStr = String(year);
  const scraperFile = resolve(
    maturaRoot,
    levelLower,
    yearStr,
    "arkusz-images",
    fileName,
  );
  if (!isUnderDir(scraperFile, maturaRoot)) return null;
  const publicFile = publicArkuszFile(levelLower, yearStr, fileName);
  for (const absPath of [scraperFile, publicFile]) {
    try {
      return await readFile(absPath);
    } catch {
      // try next
    }
  }
  return null;
}
