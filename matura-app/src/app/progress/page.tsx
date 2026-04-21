import { Suspense } from "react";
import Link from "next/link";
import { getTaskListItems, getYears, getUniqueMegaTags, getSubTagsForMega } from "@/lib/tasks";
import { ProgressTracker } from "@/components/progress/progress-tracker";
import { ProgressSummary } from "@/components/progress/progress-summary";
import type { MegaTag, SubTag } from "@/lib/types";

export default function ProgressPage() {
  const tasks = getTaskListItems();
  const years = getYears();
  const megaTags = getUniqueMegaTags();
  const subTagsByMega = megaTags.reduce<Record<MegaTag, SubTag[]>>(
    (acc, megaTag) => {
      acc[megaTag] = getSubTagsForMega(megaTag);
      return acc;
    },
    {} as Record<MegaTag, SubTag[]>,
  );

  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Link href="/zadania" className="text-sm font-medium text-ink-muted hover:text-ink">
              ← Wróć do bazy zadań
            </Link>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Postęp nauki
            </h1>
          </div>
        </header>

        <Suspense>
          <ProgressSummary tasks={tasks} />
        </Suspense>

        <Suspense>
          <ProgressTracker
            tasks={tasks}
            years={years}
            megaTags={megaTags}
            subTagsByMega={subTagsByMega}
          />
        </Suspense>
      </div>
    </main>
  );
}
