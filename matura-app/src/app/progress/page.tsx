import { Suspense } from "react";
import Link from "next/link";
import { getTaskListItems, getYears, getUniqueMegaTags, getSubTagsForMega } from "@/lib/tasks";
import { ProgressTracker } from "@/components/progress/progress-tracker";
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
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.08),transparent_25%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.08),transparent_25%),linear-gradient(180deg,#fafafa_0%,#ffffff_100%)] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              href="/"
              className="text-sm font-medium text-sky-700 hover:text-sky-800"
            >
              ← Wróć do bazy zadań
            </Link>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              Mapa postępu
            </h1>
            <p className="text-sm text-zinc-600 sm:text-base">
              Wizualny przegląd wszystkich 541 zadań. Kliknij komórkę, aby przejść do zadania.
            </p>
          </div>
        </header>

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
