import { Suspense } from "react";
import { TaskBrowser } from "@/components/task-browser/task-browser";
import { OnboardingOverlay } from "@/components/onboarding/onboarding-overlay";
import {
  getSubTagsForMega,
  getTaskListItems,
  getUniqueMegaTags,
  getYears,
} from "@/lib/tasks";
import type { MegaTag, SubTag } from "@/lib/types";

/**
 * `/zadania` — Baza zadań (task browser).
 *
 * Single view: the task browser. The previous `?view=trening` adaptive-picks
 * surface was removed 2026-04-28 — endless trening now lives at its own
 * `/trening` route. See docs/tasks/active/2026-04-28-cwicz-endless-trening.md.
 */

export default async function ZadaniaPage() {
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
    <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6 sm:py-8 lg:max-w-6xl">
      <Suspense fallback={null}>
        <OnboardingOverlay />
      </Suspense>
      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-md bg-chip" />}
      >
        <TaskBrowser
          megaTags={megaTags}
          subTagsByMega={subTagsByMega}
          tasks={tasks}
          years={years}
        />
      </Suspense>
    </div>
  );
}
