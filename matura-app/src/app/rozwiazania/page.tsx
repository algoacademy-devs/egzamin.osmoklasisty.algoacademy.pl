import { Suspense } from "react";
import Link from "next/link";
import { ProgressRecentAttempts } from "@/components/progress/progress-recent-attempts";
import { LevelFilterToggle } from "@/components/progress/level-toggle";

export default function RozwiazaniaPage() {
  return (
    <main className="min-h-screen bg-ground px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="space-y-2">
          <Link
            href="/zadania"
            className="hidden sm:block text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Wróć do bazy zadań
          </Link>
          <h1 className="hidden lg:block font-serif text-3xl leading-tight tracking-tight text-ink text-pretty sm:text-4xl">
            Twoje rozwiązania
          </h1>
        </header>

        <div className="flex flex-wrap items-center gap-3">
          <LevelFilterToggle />
        </div>

        <Suspense>
          <ProgressRecentAttempts />
        </Suspense>
      </div>
    </main>
  );
}
