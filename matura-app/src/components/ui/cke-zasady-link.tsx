import type { Task } from "@/lib/types";

/**
 * CkeZasadyLink — link to the official CKE "zasady oceniania" PDF, jumping to
 * the rubric page for this specific task when known.
 *
 * Reused on the attempt analysis view (`/rozwiazania/[task]/[attempt]`) and the
 * manual self-grade view (`/solve/[id]`) so both surfaces look identical.
 */
export function CkeZasadyLink({
  task,
}: {
  task: Pick<Task, "pdf_urls" | "zasady_pdf_page">;
}) {
  if (!task.pdf_urls.zasady) return null;

  const href =
    task.zasady_pdf_page && task.zasady_pdf_page > 0
      ? `${task.pdf_urls.zasady}#page=${task.zasady_pdf_page}`
      : task.pdf_urls.zasady;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-chip px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:text-ink-muted"
    >
      Schemat oceniania CKE →
    </a>
  );
}
