import { Countdown } from "@/components/landing/countdown";

const CONTACT_EMAIL = "kontakt@algoacademy.pl";

// Matura matematyka 2026 — confirm with official CKE schedule (published Sept 2025).
// CKE typically schedules PP in the first week of May and PR about a week later.
// Update these constants when the official 2026 dates are confirmed.
const MATURA_PP_DATE = new Date("2026-05-07T09:00:00+02:00");
const MATURA_PR_DATE = new Date("2026-05-13T14:00:00+02:00");

// Footer attribution: simple Algo Academy link + minimal trust anchors.
// TODO (post-launch): consider adding social links (X, Insta), privacy/ToS
// links, "Co nowego" / changelog micro-nav once the app is live.

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-ground flex items-center justify-center px-6 py-16 sm:py-24">
      <div className="max-w-2xl w-full mx-auto text-center space-y-12 sm:space-y-16">
        <p className="text-[11px] sm:text-xs uppercase tracking-[0.3em] text-ink-subtle">
          Matura Matematyka · 2026
        </p>

        <h1 className="font-serif text-5xl sm:text-6xl md:text-7xl text-ink leading-[1.05] tracking-tight">
          Oceniamy tak,
          <br />
          jak oceni Cię <span className="italic">CKE</span>.
        </h1>

        <div className="space-y-6 sm:space-y-8 text-base sm:text-lg leading-relaxed">
          <div className="space-y-2 sm:space-y-3">
            <p className="text-ink-muted">
              Twój prywatny korepetytor w kieszeni, nawet o{" "}
              <span className="tabular-nums">3</span> w nocy.
            </p>
            <p className="text-ink-muted">
              Pamięta, w czym już jesteś dobry i dobiera zadania, które Cię
              rozwiną.
            </p>
            <p className="text-ink-muted">
              Pokazuje, ile punktów na maturze dostałoby Twoje rozwiązanie —
              zgodnie z oficjalną rubryką CKE, w{" "}
              <span className="tabular-nums">30</span> sekund.
            </p>
          </div>
          <p className="text-ink">
            Wyższy procent. Mniej stresu. Wymarzone studia.
          </p>
        </div>

        <section className="space-y-10 sm:space-y-12">
          <div className="space-y-3">
            <p className="text-[10px] sm:text-xs uppercase tracking-[0.3em] text-ink-subtle">
              Poziom podstawowy
            </p>
            <Countdown target={MATURA_PP_DATE} size="large" />
          </div>

          <div aria-hidden="true" className="mx-auto h-px w-16 bg-border" />

          <div className="space-y-3">
            <p className="text-[10px] sm:text-xs uppercase tracking-[0.3em] text-ink-subtle">
              Poziom rozszerzony
            </p>
            <Countdown target={MATURA_PR_DATE} size="medium" />
          </div>
        </section>

        <p className="text-base sm:text-lg text-ink-muted">
          Wkrótce startujemy.
        </p>

        <footer className="pt-16 border-t border-border space-y-2">
          <p className="pt-6 text-xs text-ink-subtle leading-relaxed">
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
