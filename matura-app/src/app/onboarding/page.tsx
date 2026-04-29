import { notFound, redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getUser } from "@/lib/auth/get-user";
import { getFeedTaskItems } from "@/lib/feed/feed-task-server";

/**
 * `/onboarding` — public 4-card scroll-snap walkthrough for first-time
 * visitors. Replaces the old modal-style `OnboardingOverlay` triggered by
 * `?onboarding=1`. See docs/tasks/active/2026-04-29-onboarding-feed-flow.md.
 *
 * Cards:
 *  1. Intro — "Przesuń w górę, żeby zobaczyć zadanie."
 *  2. ABCD instant grade — `matura_pp_2017_24` (statystyka, 94% solve rate).
 *  3. Open AI grade — `matura_pp_2019_27` (nierówność kwadratowa, 2 pkt,
 *     76% solve rate). Anon visitors may submit ONE photo (covered by the
 *     existing 1-grade-per-IP anon allowance, ADR 0010).
 *  4. Register — features list + "Załóż konto za darmo" → registers and
 *     redirects to /zadania.
 */

const ABCD_TASK_ID = "matura_pp_2017_24";
const OPEN_TASK_ID = "matura_pp_2019_27";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  // Logged-in visitors skip the onboarding feed — they already have an
  // account, the register-card pitch is moot. Send them straight to the
  // task browser ([HUMAN] 2026-04-29: "Zobacz jak to działa" → baza
  // zadań for logged-in). Done at the page level so direct hits on
  // /onboarding (deep link, share link, history) honour it too — the
  // landing CTA isn't the only way in.
  const user = await getUser();
  if (user) {
    redirect("/zadania");
  }
  const all = getFeedTaskItems();
  const abcdTask = all.find((t) => t.id === ABCD_TASK_ID);
  const openTask = all.find((t) => t.id === OPEN_TASK_ID);
  if (!abcdTask || !openTask) {
    notFound();
  }
  return (
    <OnboardingFlow
      abcdTask={abcdTask}
      openTask={openTask}
      userId={null}
    />
  );
}
