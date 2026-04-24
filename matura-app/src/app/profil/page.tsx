import Link from "next/link";
import { cookies } from "next/headers";

/**
 * Profile page — minimal placeholder per MISMATCH-003.
 *
 * Full profile (school, exam goal, achievements, settings, reminders,
 * PDF export, CKE handbook link) requires auth + a user model — both
 * deferred to Phase 2. This page establishes the route so the "Profil"
 * bottom-tab / sidebar item has somewhere to land, without promising
 * features we don't own.
 */
export default async function ProfilePage() {
  const cookieStore = await cookies();
  const username = cookieStore.get("user")?.value ?? "Maturzysta";
  const initial = username.charAt(0).toUpperCase() || "M";

  return (
    <main className="min-h-screen bg-ground px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-xl">
        <Link
          href="/zadania"
          className="text-xs font-medium text-ink-muted hover:text-ink"
        >
          ← Wróć do bazy zadań
        </Link>

        <div className="mt-6 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-2xl font-bold text-surface">
            {initial}
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-serif text-2xl leading-tight text-ink text-pretty">
              {username}
            </h1>
            <p className="text-sm text-ink-muted">
              Maturzysta · matura podstawowa
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-md border border-dashed border-border bg-surface p-5 text-sm text-ink-muted">
          <p className="text-pretty">
            Pełny profil (szkoła, cel maturalny, osiągnięcia, ustawienia
            przypomnień, eksport postępu) pojawi się razem z kontem i
            synchronizacją między urządzeniami. Na razie wszystkie dane są
            zapisane lokalnie w tej przeglądarce.
          </p>
        </div>

        <div className="mt-6 space-y-2 text-sm">
          <Link
            href="/progress"
            className="flex items-center justify-between rounded-md border border-border bg-surface px-4 py-3 transition hover:border-border-strong"
          >
            <span className="font-medium text-ink">Postęp i tematy</span>
            <span aria-hidden="true" className="text-ink-subtle">
              →
            </span>
          </Link>
          <Link
            href="/stats"
            className="flex items-center justify-between rounded-md border border-border bg-surface px-4 py-3 transition hover:border-border-strong"
          >
            <span className="font-medium text-ink">Statystyki bazy CKE</span>
            <span aria-hidden="true" className="text-ink-subtle">
              →
            </span>
          </Link>
          <form action="/api/logout" method="post">
            <button
              type="submit"
              className="w-full rounded-md border border-border bg-surface px-4 py-3 text-left text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink"
            >
              Wyloguj
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
