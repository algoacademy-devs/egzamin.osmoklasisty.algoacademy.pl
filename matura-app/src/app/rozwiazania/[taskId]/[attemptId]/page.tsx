import { notFound } from "next/navigation";
import { getTaskById } from "@/lib/tasks";
import { AttemptAnalysisClient } from "@/components/rozwiazania/attempt-analysis-client";

export default async function AttemptAnalysisPage({
  params,
}: {
  params: Promise<{ taskId: string; attemptId: string }>;
}) {
  const { taskId, attemptId } = await params;
  const task = getTaskById(taskId);

  if (!task) {
    notFound();
  }

  return <AttemptAnalysisClient task={task} attemptId={attemptId} />;
}
