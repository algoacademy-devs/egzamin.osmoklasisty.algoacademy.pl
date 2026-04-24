import Link from "next/link";
import { getTaskListItems } from "@/lib/tasks";
import { computeStats, getTrends } from "@/lib/stats";
import {
  MegaTagChart,
  DifficultyHistogram,
  SubTagStatList,
  TrendWidget,
} from "@/components/stats/stats-charts";

export default function StatsPage() {
  const tasks = getTaskListItems();
  const stats = computeStats(tasks);
  const trends = getTrends(stats);

  return (
    <main className="min-h-screen bg-ground px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              href="/zadania"
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              ← Wróć do bazy zadań
            </Link>
            <h1 className="font-serif text-3xl leading-tight tracking-tight text-ink text-pretty sm:text-4xl">
              Statystyki i Trendy
            </h1>
            <p className="text-pretty text-sm text-ink-muted sm:text-base">
              Głęboka analiza 541 zadań z lat 2015-2025. Dowiedz się, co pojawia się najczęściej.
            </p>
          </div>
          <div className="rounded-md border border-border bg-surface px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
              Łącznie zadań
            </div>
            <div className="mt-1 font-serif tabular-nums text-2xl leading-none text-ink">
              {stats.totalTasks}
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-md border border-border bg-surface p-6 sm:p-8">
            <MegaTagChart stats={stats} />
          </section>

          <section className="rounded-md border border-border bg-surface p-6 sm:p-8">
            <TrendWidget trends={trends} />
          </section>
        </div>

        <section className="rounded-md border border-border bg-surface p-6 sm:p-8">
          <DifficultyHistogram stats={stats} />
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-md bg-chip p-4">
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
                Najłatwiejsze
              </div>
              <div className="mt-1 font-serif tabular-nums text-xl text-ok">
                {stats.difficultyDistribution.min}
              </div>
            </div>
            <div className="rounded-md bg-chip p-4">
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
                Najtrudniejsze
              </div>
              <div className="mt-1 font-serif tabular-nums text-xl text-bad">
                {stats.difficultyDistribution.max}
              </div>
            </div>
            <div className="rounded-md bg-chip p-4">
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
                Średnia
              </div>
              <div className="mt-1 font-serif tabular-nums text-xl text-ink">
                {stats.difficultyDistribution.avg}
              </div>
            </div>
            <div className="rounded-md bg-chip p-4">
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
                Mediana (ok.)
              </div>
              <div className="mt-1 font-serif tabular-nums text-xl text-ink">
                ~1500
              </div>
            </div>
          </div>
        </section>

        <section>
          <SubTagStatList stats={stats} />
        </section>

        <footer className="pt-8 text-center text-xs text-ink-subtle space-y-1">
          <p>Dane wygenerowane na podstawie oficjalnych raportów CKE (sprawozdania).</p>
          <p>
            Kontakt:{" "}
            <a
              href="mailto:kontakt@algoacademy.pl"
              className="text-ink-muted transition hover:text-ink"
            >
              kontakt@algoacademy.pl
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
