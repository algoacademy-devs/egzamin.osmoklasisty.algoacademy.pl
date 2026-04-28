import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/tasks";

// Lazy task-detail loader for the /cwicz/feed self-grade form. The feed
// initial payload only ships metadata (id/title/type/answer_key) — full
// rubric text totals ~1 MB across 541 tasks, so pulling it in on demand
// when the user opens self-grade keeps the SSR HTML small.
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const task = getTaskById(id);
  if (!task) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({
    id: task.id,
    number: task.number,
    title: task.title,
    max_points: task.max_points,
    grading_rubric: task.grading_rubric,
    zasady_pdf_page: task.zasady_pdf_page,
    pdf_urls: { zasady: task.pdf_urls.zasady ?? "" },
  });
}
