import fs from "fs";
import path from "path";
import type { DifficultyClass, MegaTag, SubTag, Task, TaskListItem, TaskSet } from "./types";
import { computePercentileClasses } from "./task-presentation";

const DATA_DIR = path.join(process.cwd(), "src/data/tasks");

let _cache: TaskSet[] | null = null;
let _difficultyClassMap: Map<string, DifficultyClass> | null = null;

function getDifficultyClassMap(): Map<string, DifficultyClass> {
  if (_difficultyClassMap) return _difficultyClassMap;
  _difficultyClassMap = computePercentileClasses(getAllTasks());
  return _difficultyClassMap;
}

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

/** Lightweight task summaries for browser views. Includes precomputed difficulty_class. */
export function getTaskListItems(): TaskListItem[] {
  const allTasks = getAllTasks();
  const difficultyClasses = getDifficultyClassMap();
  return allTasks.map(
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
      difficulty_class: difficultyClasses.get(id) ?? "medium",
    }),
  );
}

/** Find a single task by its unique id. Includes precomputed difficulty_class. */
export function getTaskById(id: string): (Task & { difficulty_class: DifficultyClass }) | undefined {
  const task = getAllTasks().find((t) => t.id === id);
  if (!task) return undefined;
  return { ...task, difficulty_class: getDifficultyClassMap().get(id) ?? "medium" };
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
