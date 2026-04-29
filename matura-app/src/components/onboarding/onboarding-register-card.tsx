"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buildLoginUrl, buildRegisterUrl } from "@/lib/auth/auth-urls";

interface OnboardingRegisterCardProps {
  /**
   * If the visitor is already logged in (rare on /onboarding but possible
   * via direct link), swap the primary CTA from "Załóż konto" → "Otwórz
   * bazę zadań" so we don't try to re-register an existing user.
   */
  alreadyLoggedIn: boolean;
}

const FEATURES: Array<{ title: string; body: string }> = [
  {
    title: "541 zadań z lat 2015–2025",
    body: "Cała baza CKE — podstawa i rozszerzenie, oryginalne klucze i rubryki.",
  },
  {
    title: "AI ocenia jak CKE",
    body: "Robisz zdjęcie rozwiązania, dostajesz punkty z komentarzem do każdego kryterium.",
  },
  {
    title: "Algorytm dobiera kolejne zadania",
    body: "Po każdej próbie wraca do tego, w czym jesteś słabszy — żeby najszybciej podbić wynik.",
  },
  {
    title: "Postęp zapisany na zawsze",
    body: "Historia rozwiązań i statystyki po tematach, dostępne z każdego urządzenia.",
  },
];

export function OnboardingRegisterCard({
  alreadyLoggedIn,
}: OnboardingRegisterCardProps) {
  // window.location.origin on the client builds a redirectTo that points
  // back at the same matura instance the user is on (handles dev port
  // 3001 / prod). On SSR we pass undefined so the helper falls back to
  // MATURA_ORIGIN — fine for the initial paint. The setState-in-effect
  // lint rule false-positives here — this IS the legitimate "subscribe
  // to external state on mount" pattern (window.location is the external
  // state), matching the same disable in feed-card-grader.tsx.
  const [redirectTo, setRedirectTo] = useState<string | undefined>(undefined);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (typeof window === "undefined") return;
    setRedirectTo(`${window.location.origin}/zadania`);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <article className="flex h-full flex-1 flex-col gap-5 overflow-y-auto px-6 pt-10 pb-8">
      <header className="flex flex-col items-center gap-2 text-center">
        <p className="text-[11px] uppercase tracking-[0.3em] text-ink-subtle">
          To wszystko jest za darmo
        </p>
        <h2 className="font-serif text-3xl leading-[1.1] tracking-tight text-ink sm:text-4xl">
          Załóż konto, żeby <span className="italic">nie zaczynać</span> od zera.
        </h2>
        <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
          Bez konta widzisz tylko fragment. Z kontem dostajesz pełną bazę,
          AI bez limitu zadań i historię, która jedzie z Tobą między
          urządzeniami.
        </p>
      </header>

      <ul className="flex flex-col gap-3">
        {FEATURES.map((f) => (
          <li
            key={f.title}
            className="flex items-start gap-3 rounded-sm border border-border bg-surface px-3 py-3"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-accent/15 text-accent"
            >
              <svg viewBox="0 0 16 16" width="12" height="12">
                <path
                  d="M3 8.5 6.5 12 13 4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-ink">{f.title}</p>
              <p className="text-xs leading-relaxed text-ink-muted">{f.body}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {alreadyLoggedIn ? (
          <Link
            href="/zadania"
            className="inline-flex h-12 w-full items-center justify-center rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95"
          >
            Otwórz bazę zadań
          </Link>
        ) : (
          <>
            <a
              href={buildRegisterUrl(redirectTo)}
              className="inline-flex h-12 w-full items-center justify-center rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95"
            >
              Załóż konto za darmo
            </a>
            <Link
              href="/zadania"
              className="inline-flex h-11 w-full items-center justify-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink-muted transition hover:bg-chip"
            >
              Zaczynam przeglądać
            </Link>
            <p className="mt-1 text-center text-xs text-ink-subtle">
              Masz już konto?{" "}
              <a
                href={buildLoginUrl(redirectTo)}
                className="font-semibold text-ink hover:underline"
              >
                Zaloguj się
              </a>
            </p>
          </>
        )}
      </div>
    </article>
  );
}

export default OnboardingRegisterCard;
