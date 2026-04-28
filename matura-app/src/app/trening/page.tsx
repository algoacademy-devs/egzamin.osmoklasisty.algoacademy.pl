import { Suspense } from "react";
import { TreningRedirect } from "@/components/trening/trening-redirect";
import { OnboardingOverlay } from "@/components/onboarding/onboarding-overlay";
import { getTaskListItems } from "@/lib/tasks";

/**
 * `/trening` — endless trening entry point.
 *
 * Renders a client-side redirect that reads localStorage attempts + sessionStorage
 * skip set, runs the Elo `selectNextTask` algorithm and pushes `/trening/${id}`.
 * Anonymous users (zero attempts) get a difficulty-1500 closest pick — works
 * fine because the corpus is large.
 *
 * Onboarding: when `?onboarding=1` is present, the OnboardingOverlay walks the
 * 4-step intro before / during the redirect — same flow that previously lived
 * on `/zadania?view=trening&onboarding=1` (removed 2026-04-28).
 */
export default function TreningRedirectPage() {
  const tasks = getTaskListItems();

  return (
    <main className="min-h-screen bg-ground px-4 py-8 sm:px-6">
      <Suspense fallback={null}>
        <OnboardingOverlay />
      </Suspense>
      <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center">
        <TreningRedirect tasks={tasks} />
      </div>
    </main>
  );
}
