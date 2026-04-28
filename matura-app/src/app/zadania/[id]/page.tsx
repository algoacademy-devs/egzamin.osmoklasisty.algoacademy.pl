import { notFound } from "next/navigation";
import { ZadaniaFeedClient } from "./zadania-feed-client";
import { getUser } from "@/lib/auth/get-user";
import { getFeedTaskItems } from "@/lib/feed/feed-task-server";
import { getAllTaskIds, getTaskById, getTaskListItems } from "@/lib/tasks";

/**
 * `/zadania/[id]` — Baza zadań w trybie feed (TikTok-style snap pionowy).
 *
 * Zastępuje dawne `/solve/[id]` solo-view dla flow z Bazy zadań. Lista
 * zadań jest skończona i odpowiada filtrom + sortowaniu z URL-a, w
 * dokładnie tym samym kierunku co `task-browser.tsx` (helper
 * `buildFilteredOrderedList`). Klient liczy listę po hydratacji bo sort
 * `worst_score` wymaga `loadAttempts()` z localStorage.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllTaskIds().map((id) => ({ id }));
}

export default async function ZadaniaTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = getTaskById(id);
  if (!task) notFound();

  const user = await getUser();

  return (
    <ZadaniaFeedClient
      taskId={id}
      taskListItems={getTaskListItems()}
      feedItems={getFeedTaskItems()}
      userId={user?.id ?? null}
    />
  );
}
