import { Suspense } from "react";
import Link from "next/link";
import { ProgressRecentAttempts } from "@/components/progress/progress-recent-attempts";
export default function RozwiazaniaPage() {
  return (
    <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-6xl flex flex-col gap-6">
        <header className="hidden sm:block space-y-2">
          <Link
            href="/zadania"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Wróć do bazy zadań
          </Link>
          <h1 className="hidden lg:block font-serif text-3xl leading-tight tracking-tight text-ink text-pretty sm:text-4xl">
            Twoje rozwiązania
          </h1>
        </header>

        <Suspense>
          <ProgressRecentAttempts />
        </Suspense>
      </div>
    </main>
  );
}
