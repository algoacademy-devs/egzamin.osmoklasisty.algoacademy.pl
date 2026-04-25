import { readdir } from "node:fs/promises";
import { join } from "node:path";

/** Same stem pattern as `GET /api/arkusz-images` and the scraper extractor. */
const STEM_RE = /^(\d{4})_task([^_]+)_page(\d+)\.png$/;

export type ParsedArkuszStem = {
  year: number;
  problemNr: string;
};

export function parseArkuszStemFileName(file: string): ParsedArkuszStem | null {
  const m = STEM_RE.exec(file);
  if (!m) return null;
  const year = Number(m[1]);
  const problemNr = m[2]!;
  if (!Number.isFinite(year)) return null;
  return { year, problemNr };
}

export type ArkuszImageRow = {
  year: number;
  level: "PP" | "PR";
  problemNr: string;
};

export function scraperMaturaAssetsRoot(): string {
  return join(
    process.cwd(),
    "..",
    "matura-scraper",
    "data",
    "assets",
    "matura",
  );
}

export type ScanArkuszImageRegistryFilter = {
  year?: number;
  level?: "PP" | "PR";
};

/**
 * Scan `data/assets/matura/{pp|pr}/{year}/arkusz-images/*.png` and return
 * registry rows (filename must match stem pattern; folder year must match stem).
 */
export async function scanArkuszImageRegistryRows(
  filter?: ScanArkuszImageRegistryFilter,
): Promise<ArkuszImageRow[]> {
  const root = scraperMaturaAssetsRoot();
  const out: ArkuszImageRow[] = [];

  const allLevels = [
    { dir: "pp" as const, level: "PP" as const },
    { dir: "pr" as const, level: "PR" as const },
  ];
  const levelLoops = allLevels.filter(
    (x) => !filter?.level || x.level === filter.level,
  );

  for (const { dir: levelLower, level } of levelLoops) {
    const levelDir = join(root, levelLower);
    let yearNames: string[];
    try {
      yearNames = await readdir(levelDir);
    } catch {
      continue;
    }

    for (const yearStr of yearNames) {
      if (!/^(19|20)\d{2}$/.test(yearStr)) continue;
      const folderYear = Number(yearStr);
      if (filter?.year !== undefined && folderYear !== filter.year) continue;
      const imgDir = join(levelDir, yearStr, "arkusz-images");
      let files: string[];
      try {
        files = await readdir(imgDir);
      } catch {
        continue;
      }

      for (const file of files) {
        if (!file.endsWith(".png")) continue;
        const parsed = parseArkuszStemFileName(file);
        if (!parsed) continue;
        if (parsed.year !== folderYear) continue;
        out.push({
          year: parsed.year,
          level,
          problemNr: parsed.problemNr,
        });
      }
    }
  }

  return out;
}

export type ArkuszImageFileForDb = {
  filePath: string;
  year: number;
  /** Lowercase for `image.level` CHECK. */
  level: "pp" | "pr";
  /** Task number from filename stem (`{year}_task{this}_page*.png`). */
  problemNr: string;
};

/**
 * Like `scanArkuszImageRegistryRows` but includes absolute file path and stem `problemNr`.
 */
export async function scanArkuszImageFilesForDb(
  filter?: ScanArkuszImageRegistryFilter,
): Promise<ArkuszImageFileForDb[]> {
  const root = scraperMaturaAssetsRoot();
  const out: ArkuszImageFileForDb[] = [];

  const allLevels = [
    { dir: "pp" as const, level: "pp" as const },
    { dir: "pr" as const, level: "pr" as const },
  ];
  const levelLoops = allLevels.filter(
    (x) =>
      !filter?.level ||
      (filter.level === "PP" && x.level === "pp") ||
      (filter.level === "PR" && x.level === "pr"),
  );

  for (const { dir: levelLower, level } of levelLoops) {
    const levelDir = join(root, levelLower);
    let yearNames: string[];
    try {
      yearNames = await readdir(levelDir);
    } catch {
      continue;
    }

    for (const yearStr of yearNames) {
      if (!/^(19|20)\d{2}$/.test(yearStr)) continue;
      const folderYear = Number(yearStr);
      if (filter?.year !== undefined && folderYear !== filter.year) continue;
      const imgDir = join(levelDir, yearStr, "arkusz-images");
      let files: string[];
      try {
        files = await readdir(imgDir);
      } catch {
        continue;
      }

      for (const file of files) {
        if (!file.endsWith(".png")) continue;
        const parsed = parseArkuszStemFileName(file);
        if (!parsed) continue;
        if (parsed.year !== folderYear) continue;
        out.push({
          filePath: join(imgDir, file),
          year: parsed.year,
          level,
          problemNr: parsed.problemNr,
        });
      }
    }
  }

  return out;
}
