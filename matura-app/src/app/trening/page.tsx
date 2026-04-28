import { Suspense } from "react";
import { FeedShell } from "@/components/feed/feed-shell";
import { OnboardingOverlay } from "@/components/onboarding/onboarding-overlay";
import { getUser } from "@/lib/auth/get-user";
import { getFeedTaskItems } from "@/lib/feed/feed-task-server";

/**
 * `/trening` — endless feed (TikTok-style snap pionowy, Elo-driven selection).
 *
 * Pierwsza karta wybierana przez `useFeedListEndless` (Elo + spaced rep) na
 * mount klienta. Onboarding 4-krokowy (`?onboarding=1`) zachowany, leci
 * pod feed-overlayem. Deep-link `?t=<id>` startuje od konkretnego taska.
 */

export const dynamic = "force-dynamic";

export default async function TreningPage() {
  const tasks = getFeedTaskItems();
  const user = await getUser();
  return (
    <>
      <Suspense fallback={null}>
        <OnboardingOverlay />
      </Suspense>
      <FeedShell
        source={{ mode: "endless", tasks, initialTaskId: null }}
        userId={user?.id ?? null}
      />
    </>
  );
}
