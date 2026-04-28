import Link from "next/link";
import { CountdownLine } from "@/components/landing/countdown";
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
    <main className="min-h-screen bg-ground px-6 pb-8 pt-10 sm:pb-16 sm:pt-16">
      <div className="mx-auto flex sm:min-h-[calc(100vh-5rem)] max-w-2xl flex-col items-center justify-center text-center">
        <p className="text-[11px] uppercase tracking-[0.3em] text-ink sm:text-xs">
          Matura Matematyka · 2026
        </p>

        <div className="mt-4 flex flex-col items-center gap-2 text-ink-subtle">
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[10px] uppercase tracking-[0.18em]">Do matury podstawowej pozostało</span>
            <span className="text-xs tabular-nums"><CountdownLine target={MATURA_PP_DATE} /></span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[10px] uppercase tracking-[0.18em]">Do matury rozszerzonej pozostało</span>
            <span className="text-xs tabular-nums"><CountdownLine target={MATURA_PR_DATE} /></span>
          </div>
        </div>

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

      <div className="mx-auto max-w-2xl">
        <footer className="space-y-1 border-t border-border pt-3 text-center">
          <p className="text-xs leading-relaxed text-ink-subtle">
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
