"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

function withQuery(pathname: string, query: string): string {
  return query.length > 0 ? `${pathname}?${query}` : pathname;
}

export function TaskDetailActions({ taskId }: { taskId: string }) {
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <Link
        className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-5 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-white"
        href={withQuery("/", query)}
      >
        Wróć do listy zadań
      </Link>
      <Link
        className="inline-flex items-center justify-center rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-800"
        href={withQuery(`/solve/${taskId}`, query)}
      >
        Rozwiąż to zadanie
      </Link>
    </div>
  );
}

export function SolvePageActions({ taskId }: { taskId: string }) {
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link
        className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-5 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-white"
        href={withQuery(`/task/${taskId}`, query)}
      >
        Wróć do treści zadania
      </Link>
      <Link
        className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-5 py-3 text-sm font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-white"
        href={withQuery("/", query)}
      >
        Wróć do listy zadań
      </Link>
    </div>
  );
}
