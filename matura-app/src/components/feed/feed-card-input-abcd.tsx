"use client";

import { useState } from "react";

const LETTERS = ["A", "B", "C", "D"] as const;

export interface FeedInputAbcdProps {
  onSelect: (letter: string) => void;
}

export function FeedInputAbcd({ onSelect }: FeedInputAbcdProps) {
  const [picked, setPicked] = useState<string | null>(null);

  // Right padding (`pr-16` / `sm:pr-20`) reserves a column for the
  // bottom-right rail (Save / Skip / Share / Szczegóły) so chips never
  // sit under tappable rail icons. CTA below is a centered compact
  // pill — premium look + rail clearance comes free.
  return (
    <div className="flex flex-col gap-3 px-5 pr-16 pb-5 sm:px-8 sm:pr-20">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LETTERS.map((letter) => {
          const isPicked = picked === letter;
          return (
            <button
              key={letter}
              type="button"
              onClick={() => setPicked(letter)}
              className={`rounded-sm border px-4 py-3 text-base font-semibold tabular-nums transition-colors ${
                isPicked
                  ? "border-accent-dark bg-accent-soft text-ink"
                  : "border-border bg-surface text-ink hover:border-border-strong"
              }`}
              aria-pressed={isPicked}
            >
              {letter}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => picked && onSelect(picked)}
        disabled={!picked}
        className="mx-auto w-full max-w-[220px] rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark disabled:opacity-50"
      >
        Sprawdź
      </button>
    </div>
  );
}

export default FeedInputAbcd;
