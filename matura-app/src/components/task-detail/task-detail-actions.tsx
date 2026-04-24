"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CameraIcon } from "@/components/ui/icons";

function withQuery(pathname: string, query: string): string {
  return query.length > 0 ? `${pathname}?${query}` : pathname;
}

/**
 * Primary CTA on the task detail page — navigates into the solve flow.
 *
 * Chunk 3-C reskin: reshaped as a full-width primary button with the handoff
 * camera icon + "Rozwiąż i sprawdź z AI" label, plus a subline explaining the
 * ~30–40s turnaround. Logic is unchanged — the existing `href` + query-param
 * propagation (so filters persist across /task → /solve → back) is preserved
 * verbatim.
 */
export function TaskDetailActions({ taskId }: { taskId: string }) {
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  return (
    <div className="flex flex-col gap-1.5">
      <Link
        className={
          "inline-flex h-12 w-full items-center justify-center gap-2 rounded-sm " +
          "bg-accent px-5 text-base font-medium text-white whitespace-nowrap " +
          "transition-[background-color,filter,opacity] duration-150 ease-out " +
          "hover:brightness-105 " +
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        }
        href={withQuery(`/solve/${taskId}`, query)}
      >
        <CameraIcon aria-hidden="true" width={18} height={18} />
        Rozwiąż i sprawdź z AI
      </Link>
      <p className="text-center text-xs text-ink-subtle">
        Zrób zdjęcie swojego rozwiązania — ocena w ok. 30–40 sekund
      </p>
    </div>
  );
}

export function SolvePageActions({ taskId }: { taskId: string }) {
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link
        className="inline-flex items-center justify-center rounded-sm border border-border bg-surface px-5 py-3 text-sm font-medium text-ink transition hover:bg-chip"
        href={withQuery(`/task/${taskId}`, query)}
      >
        Wróć do treści zadania
      </Link>
      <Link
        className="inline-flex items-center justify-center rounded-sm border border-border bg-surface px-5 py-3 text-sm font-medium text-ink transition hover:bg-chip"
        href={withQuery("/", query)}
      >
        Wróć do listy zadań
      </Link>
    </div>
  );
}
