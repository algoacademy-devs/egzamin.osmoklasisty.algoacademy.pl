import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SolveTaskShellTrening } from "@/components/solve/solve-task-shell-trening";
import { OnboardingOverlay } from "@/components/onboarding/onboarding-overlay";
import { getUser } from "@/lib/auth/get-user";
import { checkFreeQuota, isUserPremium } from "@/db/queries";
import { FREE_TIER_GRADE_QUOTA } from "@/lib/grading";
import { getAllTaskIds, getTaskById, getTaskListItems } from "@/lib/tasks";

/**
 * `/trening/[id]` — endless trening task page.
 *
 * Mirror of `/solve/[id]` (auth, quota, static params, task lookup) using
 * `SolveTaskShellTrening` instead of `SolveTaskShell`. The trening shell:
 *  - rewires every internal task link (Następne zadanie, sequential nav,
 *    history, similar-task card) to `/trening/${id}` so the user stays in
 *    the endless flow until they explicitly click "Lista zadań".
 *  - adds a "Pomiń" button on the intro phase that redirects to the next
 *    algorithm-picked task, excluding the current + sessionStorage skip set.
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

  if (!task) {
    notFound();
  }

  let freeTierAiQuotaExhausted = false;
  const user = await getUser();
  if (user) {
    try {
      const premium = await isUserPremium(user.id);
      if (!premium) {
        const quota = await checkFreeQuota(user.id, FREE_TIER_GRADE_QUOTA);
        freeTierAiQuotaExhausted = !quota.allowed;
      }
    } catch {
      freeTierAiQuotaExhausted = false;
    }
  }

  return (
    <>
      <Suspense fallback={null}>
        <OnboardingOverlay />
      </Suspense>
      <SolveTaskShellTrening
        task={task}
        allTasks={getTaskListItems()}
        freeTierAiQuotaExhausted={freeTierAiQuotaExhausted}
        isAuthed={Boolean(user)}
      />
    </>
  );
}
