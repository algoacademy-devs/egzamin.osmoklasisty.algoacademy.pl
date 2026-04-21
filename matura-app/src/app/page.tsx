import { Countdown } from "@/components/landing/countdown";

const CONTACT_EMAIL = "kontakt@algoacademy.pl";

// Matura matematyka 2026 — confirm with official CKE schedule (published Sept 2025).
// CKE typically schedules PP in the first week of May and PR about a week later.
// Update these constants when the official 2026 dates are confirmed.
const MATURA_PP_DATE = new Date("2026-05-07T09:00:00+02:00");
const MATURA_PR_DATE = new Date("2026-05-13T14:00:00+02:00");

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-ground flex items-center justify-center px-6 py-16 sm:py-24">
      <div className="max-w-4xl w-full mx-auto text-center space-y-14 sm:space-y-20">
        <p className="text-xs uppercase tracking-[0.25em] text-ink-subtle">
          Algo Academy · Matura Matematyka · 2026
        </p>

        <h1 className="font-serif text-5xl sm:text-6xl md:text-7xl text-ink leading-[1.05] tracking-tight">
          Oceniamy tak,
          <br />
          jak oceni Cię <span className="italic">CKE</span>.
        </h1>

        <p className="text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed">
          Budujemy platformę do sprawdzania rozwiązań matematycznych zgodnie
          z oficjalnymi Zasadami Oceniania CKE.{" "}
          <span className="tabular-nums">541</span> zadań z lat 2015–2025,
          feedback punkt po punkcie, w <span className="tabular-nums">30</span> sekund.
          Już niedługo.
        </p>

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

        <section className="space-y-4 pt-2">
          <p className="text-sm text-ink-muted">
            Chcesz wiedzieć kiedy startujemy?
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-block rounded-pill border border-border bg-surface px-6 py-3 text-sm sm:text-base text-ink transition hover:border-border-strong"
          >
            {CONTACT_EMAIL}
          </a>
        </section>

        <footer className="pt-16 border-t border-border max-w-lg mx-auto">
          <p className="pt-6 text-xs text-ink-subtle leading-relaxed">
            Podstawowy i rozszerzony &middot;{" "}
            <span className="tabular-nums">22</span> oficjalne arkusze CKE &middot;{" "}
            rubryki oceniania verbatim &middot; adaptive learning z Elo
          </p>
        </footer>
      </div>
    </main>
  );
}
