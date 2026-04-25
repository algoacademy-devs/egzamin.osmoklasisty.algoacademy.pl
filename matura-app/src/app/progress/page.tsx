import { Suspense } from "react";
import Link from "next/link";
import {
  getTaskListItems,
  getYears,
  getUniqueMegaTags,
  getSubTagsForMega,
} from "@/lib/tasks";
import { ProgressTracker } from "@/components/progress/progress-tracker";
import { ProgressHero } from "@/components/progress/progress-hero";
import { MaturaProgressGrid } from "@/components/progress/matura-progress-grid";
import {
  ProgressViewToggle,
  type ProgressView,
} from "@/components/progress/view-toggle";
import { LevelFilterToggle } from "@/components/progress/level-toggle";
import { MasteryLegend } from "@/components/progress/task-tile";
import { ProgressRecentAttempts } from "@/components/progress/progress-recent-attempts";
import { ProgressRecentFilterToggle } from "@/components/progress/progress-recent-filter-toggle";
import type { MegaTag, SubTag } from "@/lib/types";

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; filter?: string }>;
}) {
  const params = await searchParams;
  const view: ProgressView =
    params.view === "tematy"
      ? "tematy"
      : params.view === "ostatnie"
        ? "ostatnie"
        : "matury";
  const recentListFilter =
    view === "ostatnie" && params.filter === "wszystkie"
      ? ("wszystkie" as const)
      : ("otwarte" as const);
  const showOpenOnly = recentListFilter === "otwarte";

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
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="space-y-2">
          <Link
            href="/zadania"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Wróć do bazy zadań
          </Link>
          <h1 className="font-serif text-3xl leading-tight tracking-tight text-ink text-pretty sm:text-4xl">
            Postępy
          </h1>
        </header>

        <MasteryLegend />

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <ProgressViewToggle active={view} />
            <LevelFilterToggle />
          </div>
          {view === "ostatnie" ? (
            <div className="flex flex-wrap items-center">
              <ProgressRecentFilterToggle active={recentListFilter} />
            </div>
          ) : null}
        </div>

        {view === "matury" ? (
          <Suspense>
            <MaturaProgressGrid tasks={tasks} />
          </Suspense>
        ) : view === "tematy" ? (
          <Suspense>
            <ProgressTracker
              tasks={tasks}
              years={years}
              megaTags={megaTags}
              subTagsByMega={subTagsByMega}
            />
          </Suspense>
        ) : (
          <Suspense>
            <ProgressRecentAttempts
              tasks={tasks}
              showOpenOnly={showOpenOnly}
            />
          </Suspense>
        )}

        {/* Summary pushed below the view: founder feedback 2026-04-23 —
            the tile strips are what students come for; the "ile wbitych
            zadań" counters are context, not headline. */}
        <Suspense>
          <ProgressHero tasks={tasks} />
        </Suspense>
      </div>
    </main>
  );
}
