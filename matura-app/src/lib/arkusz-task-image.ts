import type { Task } from "@/lib/types";

/**
 * App URL for per-task arkusz page PNGs. The route `GET /api/arkusz-images/...`
 * reads the file from `../matura-scraper/data/assets/matura/<pp|pr>/<year>/arkusz-images/`
 * when present, then falls back to `public/arkusz-images/` (e.g. after `sync-data.sh`).
 * Files come from `matura-scraper extract-arkusz-images --render-task-pages`.
 */
export const ARKUSZ_TASK_IMAGES_PUBLIC_BASE = "/api/arkusz-images";

type TaskArkuszImageFields = Pick<
  Task,
  "source_year" | "source_level" | "number" | "arkusz_pdf_page"
>;

/**
 * Filename for the stem page render, matching
 * `matura_scraper.extract_arkusz_images` (`{year}_task{number}_page{page:03d}.png`).
 */
export function getArkuszTaskImageFileName(
  task: TaskArkuszImageFields,
): string {
  const year = task.source_year;
  const page = task.arkusz_pdf_page;
  const page3 = String(page).padStart(3, "0");
  return `${year}_task${task.number}_page${page3}.png`;
}

/**
 * URL path (e.g. `/api/arkusz-images/pp/2020/2020_task1_page003.png`).
 */
export function getArkuszTaskImagePublicPath(
  task: TaskArkuszImageFields,
): string {
  const level = task.source_level.toLowerCase();
  const y = task.source_year;
  const file = getArkuszTaskImageFileName(task);
  return `${ARKUSZ_TASK_IMAGES_PUBLIC_BASE}/${level}/${y}/${file}`;
}

/**
 * Solve flow: stem PNG from `image` BYTEA when DB is available; otherwise same files as
 * {@link ARKUSZ_TASK_IMAGES_PUBLIC_BASE} (scraper dir or `public/arkusz-images/`).
 * Query includes `page` so the filename matches CKE PDF page in task JSON.
 */
export function getSolveArkuszImagePublicUrl(task: TaskArkuszImageFields): string {
  const params = new URLSearchParams({
    year: String(task.source_year),
    level: task.source_level.toLowerCase(),
    problemNr: task.number,
    page: String(task.arkusz_pdf_page),
  });
  return `/api/solve/arkusz-image?${params.toString()}`;
}
