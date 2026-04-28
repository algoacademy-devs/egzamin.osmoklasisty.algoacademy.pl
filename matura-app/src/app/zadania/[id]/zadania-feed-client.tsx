"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { FeedShell } from "@/components/feed/feed-shell";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { buildFilteredOrderedList } from "@/lib/task-filter";
import type { TaskListItem } from "@/lib/types";

export interface ZadaniaFeedClientProps {
  /** The task the user clicked on (or the one already pinned in the URL). */
  taskId: string;
  /** Browser-shape corpus, used for filter + sort. */
  taskListItems: TaskListItem[];
  /** Feed-shape corpus (with arkusz_pdf_url, answer_key) used by the cards. */
  feedItems: FeedTaskItem[];
  userId: string | null;
}

export function ZadaniaFeedClient({
  taskId,
  taskListItems,
  feedItems,
  userId,
}: ZadaniaFeedClientProps) {
  const searchParams = useSearchParams();
  // worst_score sort + "attempted/not_attempted" filter both depend on
  // localStorage attempts. Subscribe so the list re-orders if the user
  // grades a card and swipes back.
  const attempts = useSyncExternalStore<StoredAttempt[]>(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const orderedFeedItems = useMemo(() => {
    const usp = new URLSearchParams(searchParams.toString());
    // Strip non-filter params so they don't pollute the helper. Keep the
    // canonical filter / sort keys only.
    for (const key of [...usp.keys()]) {
      if (
        ![
          "mega_tag",
          "sub_tag",
          "level",
          "year",
          "task_type",
          "attempt_status",
          "rating_min",
          "rating_max",
          "difficulty",
          "sort",
          "dir",
          "q",
        ].includes(key)
      ) {
        usp.delete(key);
      }
    }
    const ordered = buildFilteredOrderedList(taskListItems, attempts, usp);
    const feedById = new Map(feedItems.map((t) => [t.id, t]));
    return ordered
      .map((t) => feedById.get(t.id))
      .filter((t): t is FeedTaskItem => Boolean(t));
  }, [searchParams, taskListItems, attempts, feedItems]);

  const initialIndex = useMemo(() => {
    const idx = orderedFeedItems.findIndex((t) => t.id === taskId);
    if (idx >= 0) return idx;
    // Task didn't survive the current filter (e.g. user shared a /zadania/<X>
    // link with mismatching `?level=`). Fall back to "list of one" so the
    // user still sees the task they asked for, with a single end-card after.
    return 0;
  }, [orderedFeedItems, taskId]);

  // If the task isn't in the filtered list at all, render it as a single-item
  // list using the feed-shape lookup. Keeps the deep-link working without
  // silently re-filtering.
  const finalItems = useMemo(() => {
    if (orderedFeedItems.some((t) => t.id === taskId)) return orderedFeedItems;
    const single = feedItems.find((t) => t.id === taskId);
    return single ? [single] : orderedFeedItems;
  }, [orderedFeedItems, feedItems, taskId]);

  const bazaHref = useMemo(() => {
    const q = searchParams.toString();
    return q.length > 0 ? `/zadania?${q}` : "/zadania";
  }, [searchParams]);

  return (
    <FeedShell
      source={{
        mode: "list",
        items: finalItems,
        initialIndex,
        bazaHref,
        basePath: "/zadania",
      }}
      userId={userId}
    />
  );
}

export default ZadaniaFeedClient;
