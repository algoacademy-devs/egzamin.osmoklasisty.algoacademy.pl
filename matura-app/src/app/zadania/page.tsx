import { Suspense } from "react";
import { TaskBrowser } from "@/components/task-browser/task-browser";
import { TreningSingleTask } from "@/components/task-browser/trening-single-task";
import { OnboardingOverlay } from "@/components/onboarding/onboarding-overlay";
import {
  getSubTagsForMega,
  getTaskListItems,
  getUniqueMegaTags,
  getYears,
} from "@/lib/tasks";
import type { MegaTag, SubTag } from "@/lib/types";

/**
 * `/zadania` — combined Home (Dashboard) + Baza (Browser) surface.
 *
 * Single route with a `?view=` search param: `view=browser` renders the task
 * browser, default renders the dashboard. Navigation comes from the sidebar +
 * bottom tab bar (2026-04-23: in-page `PageTabs` removed because they
 * duplicated the sidebar labels "Home" / "Baza"; hero countdown, welcome hint
 * and SERIA/WBITE/PUNKTY stats removed because they pushed the primary action
 * below the fold — see docs/ux-audit-2026-04-22.md Pains #1-#3, #6).
 */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ZadaniaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const rawView = params.view;
  const viewParam = Array.isArray(rawView) ? rawView[0] : rawView;
  // Baza (browser) is now the default; adaptive-picks view is `?view=trening`.
  const view = viewParam === "trening" ? "trening" : "browser";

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
      {view === "trening" ? (
        <Suspense
          fallback={<div className="h-96 animate-pulse rounded-md bg-chip" />}
        >
          <TreningView tasks={tasks} />
        </Suspense>
      ) : (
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
      )}
    </div>
  );
}

function TreningView({
  tasks,
}: {
  tasks: ReturnType<typeof getTaskListItems>;
}) {
  return (
    <div className="space-y-6">
      <h1 className="hidden lg:block font-serif text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
        Ćwicz
      </h1>
      <TreningSingleTask tasks={tasks} />
    </div>
  );
}
