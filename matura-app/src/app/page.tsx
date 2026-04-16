import { Suspense } from "react";
import Link from "next/link";
import { ProgressSummary } from "@/components/progress/progress-summary";
import { TaskBrowser } from "@/components/task-browser/task-browser";
import { NextTaskButton } from "@/components/home/next-task-button";
import { getSubTagsForMega, getTaskListItems, getUniqueMegaTags, getYears } from "@/lib/tasks";
import type { MegaTag, SubTag } from "@/lib/types";

function TaskBrowserSkeleton() {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[1.75rem] border border-zinc-200 bg-white shadow-[0_24px_60px_-48px_rgba(15,23,42,0.35)]">
        <div className="px-5 py-6 sm:px-8">
          <div className="h-10 max-w-3xl rounded-3xl bg-zinc-100" />
          <div className="mt-3 h-5 max-w-2xl rounded-full bg-zinc-100" />
          <div className="mt-3 h-5 max-w-xl rounded-full bg-zinc-100" />
        </div>
        <div className="border-t border-zinc-200 px-5 py-5 sm:px-8">
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-10 w-28 rounded-full border border-zinc-100 bg-zinc-50"
              />
            ))}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-20 rounded-[1.25rem] border border-zinc-100 bg-zinc-50"
              />
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
            <div className="h-20 rounded-[1.25rem] border border-zinc-100 bg-zinc-50" />
            <div className="h-20 rounded-[1.25rem] border border-zinc-100 bg-zinc-50" />
            <div className="h-12 rounded-2xl border border-zinc-100 bg-zinc-50" />
          </div>
        </div>
      </section>

      <div className="space-y-3 lg:hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-64 rounded-[1.5rem] border border-zinc-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const tasks = getTaskListItems();
  const megaTags = getUniqueMegaTags();
  const years = getYears();
  const subTagsByMega = megaTags.reduce<Record<MegaTag, SubTag[]>>(
    (accumulator, megaTag) => {
      accumulator[megaTag] = getSubTagsForMega(megaTag);
      return accumulator;
    },
    {} as Record<MegaTag, SubTag[]>,
  );

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.12),transparent_22%),radial-gradient(circle_at_top_right,rgba(14,165,233,0.12),transparent_20%),linear-gradient(180deg,#f8fafc_0%,#f8fafc_42%,#ffffff_100%)] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap justify-end gap-2">
          <Link
            href="/progress"
            className="rounded-full bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-600"
          >
            Mapa postępu →
          </Link>
          <Link
            href="/stats"
            className="rounded-full bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
          >
            Statystyki i Trendy →
          </Link>
        </div>
        <Suspense>
          <NextTaskButton tasks={tasks} />
        </Suspense>
        <Suspense>
          <ProgressSummary tasks={tasks} />
        </Suspense>
        <Suspense fallback={<TaskBrowserSkeleton />}>
          <TaskBrowser
            megaTags={megaTags}
            subTagsByMega={subTagsByMega}
            tasks={tasks}
            years={years}
          />
        </Suspense>
      </div>
    </main>
  );
}
