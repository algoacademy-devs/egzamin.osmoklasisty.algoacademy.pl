import fs from "fs";
import path from "path";
import type { MegaTag, SubTag, Task, TaskListItem, TaskSet } from "./types";

const DATA_DIR = path.join(process.cwd(), "src/data/tasks");

let _cache: TaskSet[] | null = null;

/** Load all TaskSet JSON files. Cached after first call. */
export function getAllTaskSets(): TaskSet[] {
  if (_cache) return _cache;

  const files = fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  _cache = files.map((file) => {
    const raw = fs.readFileSync(path.join(DATA_DIR, file), "utf-8");
    return JSON.parse(raw) as TaskSet;
  });

  return _cache;
}

/** Flat list of all tasks across all sources. */
export function getAllTasks(): Task[] {
  return getAllTaskSets().flatMap((ts) => ts.tasks);
}

/** Lightweight task summaries for browser views. */
export function getTaskListItems(): TaskListItem[] {
  return getAllTasks().map(
    ({
      id,
      number,
      title,
      task_type,
      max_points,
      cke_percent,
      difficulty_rating,
      mega_tag,
      sub_tag,
      tag_refs,
      source_year,
      source_level,
      arkusz_pdf_page,
    }) => ({
      id,
      number,
      title,
      task_type,
      max_points,
      cke_percent,
      difficulty_rating,
      mega_tag,
      sub_tag,
      tag_refs,
      source_year,
      source_level,
      arkusz_pdf_page,
    }),
  );
}

/** Find a single task by its unique id. */
export function getTaskById(id: string): Task | undefined {
  return getAllTasks().find((t) => t.id === id);
}

/** All task ids for static route generation. */
export function getAllTaskIds(): string[] {
  return getAllTasks().map((task) => task.id);
}

/** All unique mega_tag values. */
export function getUniqueMegaTags(): MegaTag[] {
  return [...new Set(getAllTasks().map((t) => t.mega_tag))].sort();
}

/** All unique sub_tag values. */
export function getUniqueSubTags(): SubTag[] {
  return [...new Set(getAllTasks().map((t) => t.sub_tag))].sort();
}

/** Sub-tags for a given mega_tag. */
export function getSubTagsForMega(megaTag: MegaTag): SubTag[] {
  return [
    ...new Set(
      getAllTasks().flatMap((task) =>
        task.tag_refs
          .filter(([refMegaTag]) => refMegaTag === megaTag)
          .map(([, refSubTag]) => refSubTag),
      ),
    ),
  ].sort();
}

/** All unique years. */
export function getYears(): number[] {
  return [...new Set(getAllTasks().map((t) => t.source_year))].sort();
}
