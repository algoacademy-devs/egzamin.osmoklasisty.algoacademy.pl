import type { Level, MegaTag, SubTag, TaskType } from "@/lib/types";

export interface FeedTaskItem {
  id: string;
  number: string;
  title: string;
  task_type: TaskType;
  max_points: number;
  cke_percent: number;
  difficulty_rating: number;
  mega_tag: MegaTag;
  sub_tag: SubTag;
  source_year: number;
  source_level: Level;
  answer_key: string;
  arkusz_pdf_url: string;
  arkusz_pdf_page: number;
}

export function findFeedTask(
  tasks: FeedTaskItem[],
  id: string,
): FeedTaskItem | null {
  return tasks.find((t) => t.id === id) ?? null;
}
