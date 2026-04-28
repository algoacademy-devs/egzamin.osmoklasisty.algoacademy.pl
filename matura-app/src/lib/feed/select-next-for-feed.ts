import type { StoredAttempt } from "@/lib/attempts";
import type { EloRating } from "@/lib/ratings";
import { selectNextTask, type SelectableTask, type TaskSelection } from "@/lib/task-selection";
import type { SubTag } from "@/lib/types";
import type { FeedTaskItem } from "./feed-task";

const SAME_SUBTAG_RUN_LIMIT = 3;

export interface FeedSelectOptions {
  recentSubTags: SubTag[];
  blockedIds: Set<string>;
  excludeIds: Set<string>;
}

export function selectNextForFeed(
  tasks: FeedTaskItem[],
  eloRatings: Map<SubTag, EloRating>,
  attempts: StoredAttempt[],
  options: FeedSelectOptions,
): TaskSelection | null {
  const recent = options.recentSubTags.slice(0, SAME_SUBTAG_RUN_LIMIT);
  const inRunStreak =
    recent.length === SAME_SUBTAG_RUN_LIMIT &&
    recent.every((s) => s === recent[0]);

  const pool: SelectableTask[] = tasks
    .filter((t) => !options.blockedIds.has(t.id))
    .filter((t) => !options.excludeIds.has(t.id))
    .filter((t) => (inRunStreak ? t.sub_tag !== recent[0] : true))
    .map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    }));

  const selection = selectNextTask(pool, eloRatings, attempts);
  if (selection) return selection;

  const fallbackPool: SelectableTask[] = tasks
    .filter((t) => !options.excludeIds.has(t.id))
    .map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    }));
  return selectNextTask(fallbackPool, eloRatings, attempts);
}
