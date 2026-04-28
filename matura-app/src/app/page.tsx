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

// Footer attribution: simple Algo Academy link + minimal trust anchors.
// TODO (post-launch): consider adding social links (X, Insta), privacy/ToS
// links, "Co nowego" / changelog micro-nav once the app is live.

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-ground px-6 pb-16 pt-10 sm:pt-16">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-2xl flex-col items-center justify-center text-center">
        <p className="text-[11px] uppercase tracking-[0.3em] text-ink sm:text-xs">
          Matura Matematyka · 2026
        </p>

        <h1 className="mt-6 font-serif text-4xl leading-[1.05] tracking-tight text-ink sm:text-6xl md:text-7xl">
          Oceniamy tak,
          <br />
          jak oceni Cię <span className="italic">CKE</span>.
        </h1>

        <p className="mt-6 max-w-md text-base leading-relaxed text-ink-muted sm:text-lg">
          Twój prywatny korepetytor w kieszeni. Pokazuje, ile punktów na
          maturze dostałoby Twoje rozwiązanie — zgodnie z rubryką CKE,
          w ok. <span className="tabular-nums">30–40</span> sekund.
        </p>

        <Link
            href="/zadania?view=trening&onboarding=1"
            className="mt-8 inline-flex h-14 items-center justify-center rounded-md bg-accent px-8 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-lg"
            >
            Zobacz jak to działa
            </Link>

            <div className="mt-6 flex flex-col items-center gap-3">
            <p className="text-xs text-ink-subtle text-center max-w-xs">
                Bez konta, bez instalacji. Trwa 30 sekund.
            </p>

            <div className="flex items-center gap-2 text-xs">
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
            </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-12 pt-16 sm:space-y-16 sm:pt-24">
        <section className="space-y-10 text-center sm:space-y-12">
          <p className="text-[10px] text-ink font-serif tracking-tight sm:text-2xl">
            Do matury zostało:
          </p>
          <div className="space-y-10 sm:space-y-12">
            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-[0.3em] text-ink-subtle sm:text-xs">
                Matura podstawowa
              </p>
              <Countdown target={MATURA_PP_DATE} size="large" />
            </div>

            <div aria-hidden="true" className="mx-auto h-px w-16 bg-border" />

            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-[0.3em] text-ink-subtle sm:text-xs">
                Matura rozszerzona
              </p>
              <Countdown target={MATURA_PR_DATE} size="medium" />
            </div>
          </div>
        </section>

        <footer className="space-y-2 border-t border-border pt-16 text-center">
          <p className="pt-6 text-xs leading-relaxed text-ink-subtle">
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
          </p>
          <p className="text-xs text-ink-subtle">
            Kontakt:{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-ink-muted transition hover:text-ink"
            >
              {CONTACT_EMAIL}
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
