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
  // Default view flipped to "matury" 2026-04-23 per progress-page redesign
  // Gap 8 / founder decision Q-B — the matura tile row is the strongest
  // retention-moment payoff (pain #30) and deserves top-of-fold.
  const view: ProgressView = params.view === "tematy" ? "tematy" : "matury";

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
          {/* H1 + sub-label trimmed 2026-04-23 per progress redesign Gap 1
              (pain #27). Previous "Postęp" + "Opanowanie tematów · zgodnie
              z wymaganiami CKE" repeated CKE framing and restated what the
              URL + nav already said. Toggle labels (Tematy / Matury) now
              carry the view context below. */}
          <h1 className="font-serif text-3xl leading-tight tracking-tight text-ink text-pretty sm:text-4xl">
            Twój postęp
          </h1>
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
          <div className="min-w-0 space-y-6">
            {/* "Szacowana gotowość" hero removed 2026-04-23 per audit
                #28 — the metric was ungrounded (no goal input, no
                transparent formula); founder's words: "AI slop". Hero
                vacuum fills with stats strip in a later commit. */}

            {/* Eyebrow removed 2026-04-23 per progress redesign Gap 1 —
                "Opanowanie działów i tematów CKE" / "Twoje matury · PP + PR
                · 2015–2025" were restating what the toggle below already
                says. Toggle stays, now unaccompanied. */}
            <div className="flex">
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
