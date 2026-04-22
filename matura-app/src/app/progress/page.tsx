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
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <Link
            href="/zadania"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Wróć do bazy zadań
          </Link>
          <h1 className="font-serif text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
            Postęp
          </h1>
          <p className="text-sm text-ink-muted">
            Opanowanie tematów · zgodnie z wymaganiami CKE
          </p>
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
