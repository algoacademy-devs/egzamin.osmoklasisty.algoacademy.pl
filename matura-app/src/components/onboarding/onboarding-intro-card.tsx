"use client";

interface OnboardingIntroCardProps {
  onAdvance: () => void;
}

export function OnboardingIntroCard({ onAdvance }: OnboardingIntroCardProps) {
  return (
    <article className="flex h-full flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-ink-subtle">
        Matura matematyka · 2026
      </p>
      <h1 className="font-serif text-3xl leading-[1.1] tracking-tight text-ink sm:text-4xl">
        Spróbuj <span className="italic">jednego</span> zadania.
        <br />
        Bez logowania.
      </h1>
      <p className="max-w-xs text-sm leading-relaxed text-ink-muted">
        Zaraz pokażemy Ci dwa zadania z arkuszy CKE. Pierwsze ocenisz w sekundę.
        Drugie — z pomocą AI, jak na maturze.
      </p>

      <button
        type="button"
        onClick={onAdvance}
        aria-label="Przejdź do pierwszego zadania"
        className="mt-2 flex h-12 w-12 animate-bounce items-center justify-center rounded-pill border border-border bg-surface text-ink-muted transition hover:text-ink"
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path
            d="M12 4v14m0-14-5 5m5-5 5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <p className="text-xs text-ink-subtle">Przesuń w górę</p>
    </article>
  );
}

export default OnboardingIntroCard;
