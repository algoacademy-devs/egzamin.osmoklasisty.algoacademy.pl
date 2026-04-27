import { getTaskListItems } from "@/lib/tasks";
import { computeStats } from "@/lib/stats";
import {
  EasyPointsList,
  EverPresentCards,
  PointsPerArkuszChart,
  PulapkiList,
  SubTagStatList,
} from "@/components/stats/stats-charts";

export default function StatsPage() {
  const tasks = getTaskListItems();
  const stats = computeStats(tasks);

  return (
    <main className="min-h-screen bg-ground px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <PointsPerArkuszChart stats={stats} />
        <EasyPointsList stats={stats} />
        <EverPresentCards stats={stats} />
        <PulapkiList stats={stats} />
        <SubTagStatList stats={stats} />

        <footer className="pt-4 text-center text-xs text-ink-subtle">
          Dane CKE 2015-2025 ·{" "}
          <a
            href="mailto:kontakt@algoacademy.pl"
            className="hover:text-ink"
          >
            kontakt
          </a>
        </footer>
      </div>
    </main>
  );
}
