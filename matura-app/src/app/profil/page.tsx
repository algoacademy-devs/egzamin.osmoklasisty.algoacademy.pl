import Link from "next/link";
import { getUser } from "@/lib/auth/get-user";
import { buildLoginUrl, buildLogoutUrl } from "@/lib/auth/auth-urls";
import { isUserPremium } from "@/db/queries";
import { MaturaGoalToggle } from "@/components/profil/matura-goal-toggle";
import { BetterModelSupportCard } from "@/components/solve/better-model-support-card";

/**
 * Profile page — minimal placeholder per MISMATCH-003.
 *
 * Full profile (school, exam goal, achievements, settings, reminders,
 * PDF export, CKE handbook link) still requires a per-matura data model —
 * not landed yet. SSO via algoacademy.pl means identity + logout are
 * handled externally; only display/role data ships with the app.
 */
export default async function ProfilePage() {
  const user = await getUser();
  const displayName = user?.name?.trim() || user?.email || "Maturzysta";
  const initial = displayName.charAt(0).toUpperCase() || "M";
  const isPremium = user
    ? await isUserPremium(user.id).catch(() => false)
    : false;

  return (
    <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-xl">
        <Link
          href="/zadania"
          className="hidden sm:block text-xs font-medium text-ink-muted hover:text-ink"
        >
          ← Wróć do bazy zadań
        </Link>

        <div className="sm:mt-6 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-2xl font-bold text-surface">
            {initial}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-serif text-2xl leading-tight text-ink text-pretty">
                {displayName}
              </h1>
              {isPremium ? (
                <span
                  className="inline-flex items-center gap-1 rounded-pill bg-accent-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent-ink"
                  title="Konto premium — dziękujemy za wsparcie"
                >
                  <span aria-hidden="true">✦</span>
                  Premium
                </span>
              ) : null}
            </div>
            <p className="text-sm text-ink-muted">{user?.email ?? ""}</p>
          </div>
        </div>

        {isPremium ? (
          <div className="mt-5 rounded-md border border-accent/25 bg-accent-soft/40 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-ink">
              ✦ Konto premium
            </p>
          </div>
        ) : null}

        <MaturaGoalToggle />

        {user && !isPremium ? (
          <div className="mt-4">
            <BetterModelSupportCard />
          </div>
        ) : null}

        <div className="mt-6 space-y-2 text-sm">
          <Link
            href="/progress"
            className="hidden items-center justify-between rounded-md border border-border bg-surface px-4 py-3 transition hover:border-border-strong sm:flex"
          >
            <span className="font-medium text-ink">Twoje postępy</span>
            <span aria-hidden="true" className="text-ink-subtle">
              →
            </span>
          </Link>
          <a
            href={user ? buildLogoutUrl() : buildLoginUrl()}
            className="flex w-full items-center gap-3 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="shrink-0 opacity-60"
            >
              {user ? (
                <>
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </>
              ) : (
                <>
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </>
              )}
            </svg>
            {user ? "Wyloguj się" : "Zaloguj się"}
          </a>
        </div>
      </div>
    </main>
  );
}
