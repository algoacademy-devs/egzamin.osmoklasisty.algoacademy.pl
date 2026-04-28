import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FeedShell } from "@/components/feed/feed-shell";
import { OnboardingOverlay } from "@/components/onboarding/onboarding-overlay";
import { getUser } from "@/lib/auth/get-user";
import { getFeedTaskItems } from "@/lib/feed/feed-task-server";
import { getAllTaskIds, getTaskById } from "@/lib/tasks";

/**
 * `/trening/[id]` — endless feed startujący od wybranego zadania.
 *
 * Mirror /trening, ale `initialTaskId` pinned na params.id. Po przewinięciu
 * pierwszej karty hook dorabia kolejne przez Elo. Onboarding overlay
 * propagowany tak jak na samym /trening.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllTaskIds().map((id) => ({ id }));
}

export default async function TreningTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = getTaskById(id);
  if (!task) notFound();

  const user = await getUser();

  return (
    <>
      <Suspense fallback={null}>
        <OnboardingOverlay />
      </Suspense>
      <FeedShell
        source={{
          mode: "endless",
          tasks: getFeedTaskItems(),
          initialTaskId: id,
        }}
        userId={user?.id ?? null}
      />
    </>
  );
}
