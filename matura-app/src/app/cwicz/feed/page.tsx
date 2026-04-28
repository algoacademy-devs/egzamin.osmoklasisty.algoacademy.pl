import { FeedShell } from "@/components/feed/feed-shell";
import { getFeedTaskItems } from "@/lib/feed/feed-task-server";
import { getUser } from "@/lib/auth/get-user";

// Per-request rendering is required so getUser() sees the SSO cookie —
// the previous force-static config skipped server-side auth entirely.
// Tasks are still loaded from the in-memory cache; only the user lookup
// is per-request work.
export const dynamic = "force-dynamic";

export default async function FeedPage() {
  const tasks = getFeedTaskItems();
  const user = await getUser();
  return <FeedShell tasks={tasks} userId={user?.id ?? null} />;
}
