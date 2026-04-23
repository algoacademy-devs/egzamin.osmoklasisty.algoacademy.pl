import { Suspense } from "react";
import Link from "next/link";
import {
  getTaskListItems,
  getYears,
  getUniqueMegaTags,
  getSubTagsForMega,
} from "@/lib/tasks";
import { ProgressTracker } from "@/components/progress/progress-tracker";
import { ProgressSidebar } from "@/components/progress/progress-sidebar";
import { MaturaProgressGrid } from "@/components/progress/matura-progress-grid";
import {
  ProgressViewToggle,
  type ProgressView,
} from "@/components/progress/view-toggle";
import type { MegaTag, SubTag } from "@/lib/types";

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  const view: ProgressView = params.view === "matury" ? "matury" : "tematy";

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
            {/* "Szacowana gotowość" hero removed 2026-04-23 per audit
                #28 — the metric was ungrounded (no goal input, no
                transparent formula); founder's words: "AI slop". Hero
                vacuum fills with stats strip in a later commit. */}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                {view === "matury"
                  ? "Twoje matury · PP + PR · 2015–2025"
                  : "Opanowanie działów i tematów CKE"}
              </div>
              <ProgressViewToggle active={view} />
            </div>

            {view === "matury" ? (
              <Suspense>
                <MaturaProgressGrid tasks={tasks} />
              </Suspense>
            ) : (
              <Suspense>
                <ProgressTracker
                  tasks={tasks}
                  years={years}
                  megaTags={megaTags}
                  subTagsByMega={subTagsByMega}
                />
              </Suspense>
            )}
          </div>

          <Suspense>
            <ProgressSidebar tasks={tasks} megaTags={megaTags} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
