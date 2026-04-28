import { FeedShell } from "@/components/feed/feed-shell";
import { getFeedTaskItems } from "@/lib/feed/feed-task-server";

export const dynamic = "force-static";

export default function FeedPage() {
  const tasks = getFeedTaskItems();
  return <FeedShell tasks={tasks} />;
}
