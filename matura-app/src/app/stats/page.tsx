import Link from "next/link";
import { getTaskListItems } from "@/lib/tasks";
import { computeStats, getTrends } from "@/lib/stats";
import { 
  MegaTagChart, 
  DifficultyHistogram, 
  SubTagStatList, 
  TrendWidget 
} from "@/components/stats/stats-charts";

export default function StatsPage() {
  const tasks = getTaskListItems();
  const stats = computeStats(tasks);
  const trends = getTrends(stats);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.08),transparent_25%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.08),transparent_25%),linear-gradient(180deg,#fafafa_0%,#ffffff_100%)] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              href="/zadania"
              className="text-sm font-medium text-sky-700 hover:text-sky-800"
            >
              ← Wróć do bazy zadań
            </Link>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
              Statystyki i Trendy
            </h1>
            <p className="text-sm text-zinc-600 sm:text-base">
              Głęboka analiza 541 zadań z lat 2015-2025. Dowiedz się, co pojawia się najczęściej.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Łącznie zadań</div>
            <div className="text-2xl font-bold text-zinc-950">{stats.totalTasks}</div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <MegaTagChart stats={stats} />
          </section>

          <section className="rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <TrendWidget trends={trends} />
          </section>
        </div>

        <section className="rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <DifficultyHistogram stats={stats} />
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl bg-zinc-50 p-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Najłatwiejsze</div>
              <div className="mt-1 text-xl font-bold text-emerald-600">{stats.difficultyDistribution.min}</div>
            </div>
            <div className="rounded-2xl bg-zinc-50 p-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Najtrudniejsze</div>
              <div className="mt-1 text-xl font-bold text-rose-600">{stats.difficultyDistribution.max}</div>
            </div>
            <div className="rounded-2xl bg-zinc-50 p-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Średnia</div>
              <div className="mt-1 text-xl font-bold text-zinc-950">{stats.difficultyDistribution.avg}</div>
            </div>
            <div className="rounded-2xl bg-zinc-50 p-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Mediana (ok.)</div>
              <div className="mt-1 text-xl font-bold text-zinc-950">~1500</div>
            </div>
          </div>
        </section>

        <section>
          <SubTagStatList stats={stats} />
        </section>

        <footer className="pt-8 text-center text-sm text-zinc-400">
          Dane wygenerowane na podstawie oficjalnych raportów CKE (sprawozdania).
        </footer>
      </div>
    </main>
  );
}
