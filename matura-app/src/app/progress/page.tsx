import { Suspense } from "react";
import Link from "next/link";
import {
  getTaskListItems,
  getYears,
  getUniqueMegaTags,
  getSubTagsForMega,
} from "@/lib/tasks";
import { ProgressTracker } from "@/components/progress/progress-tracker";
import { ProgressSummary } from "@/components/progress/progress-summary";
import { ProgressSidebar } from "@/components/progress/progress-sidebar";
import { MaturaProgressGrid } from "@/components/progress/matura-progress-grid";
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
    <main className="min-h-screen bg-ground px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="space-y-2">
          <Link
            href="/zadania"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Wróć do bazy zadań
          </Link>
          <h1 className="font-serif text-3xl leading-tight tracking-tight text-ink text-pretty sm:text-4xl">
            Postęp
          </h1>
          <p className="text-balance text-sm text-ink-muted">
            Opanowanie tematów · zgodnie z wymaganiami CKE
          </p>
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
          <div className="min-w-0 space-y-6">
            <Suspense>
              <ProgressSummary tasks={tasks} />
            </Suspense>

            <Suspense>
              <MaturaProgressGrid tasks={tasks} />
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

          <Suspense>
            <ProgressSidebar tasks={tasks} megaTags={megaTags} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
