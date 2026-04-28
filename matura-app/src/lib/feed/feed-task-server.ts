import "server-only";

import { getAllTasks } from "@/lib/tasks";
import type { FeedTaskItem } from "./feed-task";

export function getFeedTaskItems(): FeedTaskItem[] {
  return getAllTasks().map((t) => ({
    id: t.id,
    number: t.number,
    title: t.title,
    task_type: t.task_type,
    max_points: t.max_points,
    cke_percent: t.cke_percent,
    difficulty_rating: t.difficulty_rating,
    mega_tag: t.mega_tag,
    sub_tag: t.sub_tag,
    source_year: t.source_year,
    source_level: t.source_level,
    answer_key: t.answer_key,
    arkusz_pdf_url: t.pdf_urls.arkusz,
    arkusz_pdf_page: t.arkusz_pdf_page,
  }));
}
