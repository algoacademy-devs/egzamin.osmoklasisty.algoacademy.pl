import { Suspense } from "react";
import { TaskBrowser } from "@/components/task-browser/task-browser";
import { PageTabs } from "@/components/task-browser/page-tabs";
import { DashboardHero } from "@/components/task-browser/dashboard-hero";
import { DashboardStats } from "@/components/task-browser/dashboard-stats";
import { RecommendedTaskCard } from "@/components/task-browser/recommended-task-card";
import { WelcomeHint } from "@/components/task-browser/welcome-hint";
import { WorstTopicsWidget } from "@/components/task-browser/worst-topics-widget";
import { getSubTagsForMega, getTaskListItems, getUniqueMegaTags, getYears } from "@/lib/tasks";
import type { MegaTag, SubTag } from "@/lib/types";

/**
 * `/zadania` — combined Home (Dashboard) + Baza (Browser) surface.
 *
 * Per MISMATCH-001 (user-approved in-page tab resolution): a single route with
 * a `?view=` search param switches between the two sub-views. `view=browser`
 * renders the task browser; anything else (including missing) renders the
 * dashboard. All other filter params (mega_tag, sub_tag, level, year,
 * task_type, attempt_status, rating_min, rating_max, sort, dir, page, q)
 * are untouched and continue to drive the browser — see Invariant E.
 */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ZadaniaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const rawView = params.view;
  const view = (Array.isArray(rawView) ? rawView[0] : rawView) === "browser"
    ? "browser"
    : "home";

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
      <div className="space-y-5">
        <Suspense fallback={<div className="h-10 rounded-md bg-chip" />}>
          <PageTabs current={view} />
        </Suspense>

        {view === "home" ? (
          <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-chip" />}>
            <HomeView tasks={tasks} />
          </Suspense>
        ) : (
          <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-chip" />}>
            <TaskBrowser
              megaTags={megaTags}
              subTagsByMega={subTagsByMega}
              tasks={tasks}
              years={years}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}

function HomeView({
  tasks,
}: {
  tasks: ReturnType<typeof getTaskListItems>;
}) {
  return (
    <div className="space-y-5">
      <DashboardHero />
      <WelcomeHint />
      <DashboardStats />
      <WorstTopicsWidget tasks={tasks} />
      <RecommendedTaskCard tasks={tasks} />
    </div>
  );
}
