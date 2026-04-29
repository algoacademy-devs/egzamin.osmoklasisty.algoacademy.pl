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
      <h1 className="font-serif text-2xl leading-[1.15] tracking-tight text-ink sm:text-3xl">
        Zaraz pokażemy Ci dwa zadania z arkuszy CKE.
      </h1>
      <p className="max-w-md text-sm leading-relaxed text-ink-muted">
        Pierwsze zamknięte, które ocenia się natychmiast. Drugie otwarte, które
        możesz ocenić samodzielnie lub przesłać zdjęcie rozwiązania do AI,
        które oceni rozwiązanie według oficjalnych zasad CKE.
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
