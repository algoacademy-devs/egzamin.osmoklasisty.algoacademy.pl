import { notFound } from "next/navigation";
import { SolveTaskShell } from "@/components/solve/solve-task-shell";
import { getUser } from "@/lib/auth/get-user";
import { checkFreeQuota, isUserPremium } from "@/db/queries";
import { FREE_TIER_GRADE_QUOTA } from "@/lib/grading";
import { getAllTaskIds, getTaskById, getTaskListItems } from "@/lib/tasks";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllTaskIds().map((id) => ({ id }));
}

export default async function SolvePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = getTaskById(id);

  if (!task) {
    notFound();
  }

  const isDevMockGrading =
    process.env.NODE_ENV !== "production" &&
    process.env.DEV_MOCK_GRADING === "1";

  let freeTierAiQuotaExhausted = false;
  const user = await getUser();
  // With DEV_MOCK_GRADING, /api/grade skips quota — do not block the solve
  // shell (no photo → loading) for UX / notification testing when the real
  // cap is already hit.
  if (user && !isDevMockGrading) {
    try {
      const premium = await isUserPremium(user.id);
      if (!premium) {
        const quota = await checkFreeQuota(user.id, FREE_TIER_GRADE_QUOTA);
        freeTierAiQuotaExhausted = !quota.allowed;
      }
    } catch {
      // Fail open: /api/grade is fail-closed on quota/premium DB errors; avoid
      // blocking the client preflight for a hiccup.
      freeTierAiQuotaExhausted = false;
    }
  }

  return (
    <SolveTaskShell
      task={task}
      allTasks={getTaskListItems()}
      freeTierAiQuotaExhausted={freeTierAiQuotaExhausted}
    />
  );
}
