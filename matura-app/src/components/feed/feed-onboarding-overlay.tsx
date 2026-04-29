"use client";

import { useEffect, useState } from "react";
import { isOnboardingSeen, markOnboardingSeen } from "@/lib/feed/feed-storage";

export function FeedOnboardingOverlay() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // localStorage hydration — needs setState after mount.
    if (!isOnboardingSeen()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  const dismiss = () => {
    markOnboardingSeen();
    setOpen(false);
  };

  return (
    <button
      type="button"
      onClick={dismiss}
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-ground/95 px-6 text-center"
      aria-label="Zacznij ćwiczyć"
    >
      <div className="flex h-12 w-12 animate-bounce items-center justify-center rounded-pill border border-border bg-surface">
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
      </div>
      <p className="font-serif text-xl text-ink">Przesuń w górę, gdy skończysz</p>
      <p className="max-w-xs text-sm text-ink-muted">
        Algorytm dobiera zadania, które najszybciej podniosą Twój wynik na maturze.
      </p>
      <span className="mt-2 text-xs text-ink-subtle">Dotknij, aby zacząć</span>
    </button>
  );
}

export default FeedOnboardingOverlay;
