/**
 * Public URL layout for CKE *arkusz* stem PNGs (same naming as
 * `matura-scraper/data/assets/matura/{pp|pr}/{year}/arkusz-images/`, but served from Next):
 *
 *   public/matura-arkusz/{pp|pr}/{year}/{year}_task{n}_page{PPP}.png
 *
 * Copy (or sync) from the scraper output into `matura-app/public/matura-arkusz/…`.
 * From `matura-app` run: `npm run sync-arkusz-assets` (also runs at the start of `npm run dev`).
 */
import type { Level } from "@/lib/types";

export const ARKUSZ_TASK_IMAGE_PUBLIC_PREFIX = "/matura-arkusz" as const;

function levelToFolder(level: Level): "pp" | "pr" {
  return level === "PP" ? "pp" : "pr";
}

/**
 * One rendered stem PNG, e.g. `2020_task1_page002.png` (year, task `number`, 1-based PDF page).
 * Matches `extract-arkusz-images` output when using `--render-task-pages`.
 */
export function getArkuszTaskPageImageFilename(
  year: number,
  taskNumber: string,
  arkuszPdfPage: number,
): string {
  const page = Math.max(0, Math.floor(arkuszPdfPage));
  return `${year}_task${taskNumber}_page${String(page).padStart(3, "0")}.png`;
}

/**
 * URL path for `<img src>` / `next/image` (leading slash, no host).
 */
export function getArkuszTaskPageImageSrc(
  level: Level,
  year: number,
  taskNumber: string,
  arkuszPdfPage: number,
): string {
  const folder = levelToFolder(level);
  const file = getArkuszTaskPageImageFilename(year, taskNumber, arkuszPdfPage);
  return `${ARKUSZ_TASK_IMAGE_PUBLIC_PREFIX}/${folder}/${year}/${file}`;
}
