import { notFound } from "next/navigation";
import { SolveTaskShell } from "@/components/solve/solve-task-shell";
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

  return <SolveTaskShell task={task} allTasks={getTaskListItems()} />;
}
