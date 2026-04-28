import Link from "next/link";
import { Countdown } from "@/components/landing/countdown";
import { buildLoginUrl } from "@/lib/auth/auth-urls";

const CONTACT_EMAIL = "kontakt@algoacademy.pl";

// Matura matematyka 2026 — confirmed 2026-04-21 against the official CKE harmonogram
// (dwa źródła: otouczelnie.pl, harmonogram.dlamaturzysty.info).
// PP: 5 maja 2026 (wtorek), 9:00.
// PR: 11 maja 2026 (poniedziałek), 9:00.
const MATURA_PP_DATE = new Date("2026-05-05T09:00:00+02:00");
const MATURA_PR_DATE = new Date("2026-05-11T09:00:00+02:00");

export default function LandingPage() {
  return (
    <main className="min-h-svh bg-ground px-6 flex flex-col">
      {/* Hero — centered in remaining viewport space */}
      <div className="flex-1 flex flex-col items-center justify-center text-center mx-auto w-full max-w-2xl py-4">
        <p className="text-[11px] uppercase tracking-[0.3em] text-ink sm:text-xs">
          Matura Matematyka · 2026
        </p>

        <h1 className="mt-3 font-serif text-4xl leading-[1.05] tracking-tight text-ink sm:mt-4 sm:text-6xl md:text-7xl">
          Oceniamy tak,
          <br />
          jak oceni Cię <span className="italic">CKE</span>.
        </h1>

        <p className="mt-3 max-w-md text-base leading-relaxed text-ink-muted sm:mt-4 sm:text-lg">
          Twój prywatny korepetytor w kieszeni. Pokazuje, ile punktów na
          maturze dostałoby Twoje rozwiązanie — zgodnie z rubryką CKE,
          w ok. <span className="tabular-nums">30–40</span> sekund.
        </p>

        <Link
          href="/trening?onboarding=1"
          className="mt-5 inline-flex h-14 items-center justify-center rounded-md bg-accent px-8 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:mt-6 sm:text-lg"
        >
          Zobacz jak to działa
        </Link>

        <div className="mt-3 flex items-center gap-2 text-xs sm:mt-4">
          <span className="text-ink/80">Masz już konto?</span>
          <Link
            href={buildLoginUrl(
              typeof window !== "undefined" ? window.location.href : undefined,
            )}
            className="text-ink font-semibold hover:underline"
          >
            Zaloguj się
          </Link>
        </div>

        {/* Compact countdown — both exams */}
        <div className="mt-5 w-full border-t border-border pt-3 sm:mt-7 sm:pt-5">
          <div className="flex flex-col items-center gap-3 sm:gap-4">
            <div className="flex flex-col items-center gap-1 sm:gap-2">
              <p className="text-[9px] uppercase tracking-[0.25em] text-ink-subtle">
                Do matury podstawowej pozostało
              </p>
              <Countdown target={MATURA_PP_DATE} size="compact" />
            </div>

            <div aria-hidden="true" className="h-px w-10 bg-border" />

            <div className="flex flex-col items-center gap-1 sm:gap-2">
              <p className="text-[9px] uppercase tracking-[0.25em] text-ink-subtle">
                Do matury rozszerzonej pozostało
              </p>
              <Countdown target={MATURA_PR_DATE} size="compact" />
            </div>
          </div>
        </div>
      </div>

      {/* Footer — pinned to bottom of viewport */}
      <footer className="mx-auto w-full max-w-2xl border-t border-border py-4 text-center">
        <p className="text-[10px] leading-relaxed text-ink-subtle">
          Projekt{" "}
          <a
            href="https://algoacademy.pl"
            className="text-ink-muted transition hover:text-ink"
          >
            algoacademy.pl
          </a>
          {" · "}
          <span className="tabular-nums">541</span> zadań
          {" · "}
          <span className="tabular-nums">2015–2025</span>
          {" · "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-ink-muted transition hover:text-ink"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </footer>
    </main>
  );
}
