import Link from "next/link";
import { getUser } from "@/lib/auth/get-user";
import { buildLogoutUrl } from "@/lib/auth/auth-urls";
import { isUserPremium } from "@/db/queries";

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
  const logoutUrl = buildLogoutUrl();
  const isPremium = user
    ? await isUserPremium(user.id).catch(() => false)
    : false;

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
            <p className="text-sm text-ink-muted">
              Maturzysta · matura podstawowa
            </p>
          </div>
        </div>

        {isPremium ? (
          <div className="mt-5 rounded-md border border-accent/25 bg-accent-soft/40 px-4 py-3 text-sm leading-relaxed text-ink">
            <p className="text-pretty">
              <span className="font-semibold text-accent-ink">Dziękujemy!</span>{" "}
              Twoje wsparcie pozwala nam rozwijać matura.algoacademy.pl. Twoje
              rozwiązania są teraz oceniane silniejszym modelem AI.
            </p>
          </div>
        ) : null}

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
          <a
            href={logoutUrl}
            className="block w-full rounded-md border border-border bg-surface px-4 py-3 text-left text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink"
          >
            Wyloguj
          </a>
        </div>
      </div>
    </main>
  );
}
