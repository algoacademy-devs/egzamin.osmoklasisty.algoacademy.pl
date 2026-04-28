"use client";

import { useRef, useState } from "react";

export interface FeedInputThreeDigitProps {
  onSubmit: (digits: string) => void;
}

export function FeedInputThreeDigit({ onSubmit }: FeedInputThreeDigitProps) {
  const [digits, setDigits] = useState<[string, string, string]>(["", "", ""]);
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const handleChange = (idx: 0 | 1 | 2, value: string) => {
    const cleaned = value.replace(/\D/g, "").slice(0, 1);
    setDigits((prev) => {
      const next: [string, string, string] = [...prev] as [
        string,
        string,
        string,
      ];
      next[idx] = cleaned;
      return next;
    });
    if (cleaned && idx < 2) {
      refs[idx + 1]!.current?.focus();
    }
  };

  const allFilled = digits.every((d) => d.length === 1);

  // Right padding reserves rail column (see feed-card-input-abcd.tsx for
  // rationale). Inputs already self-center inside whatever width remains.
  return (
    <div className="flex flex-col gap-3 px-5 pr-16 pb-5 sm:px-8 sm:pr-20">
      <div className="flex justify-center gap-2">
        {digits.map((d, idx) => (
          <input
            key={idx}
            ref={refs[idx]}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={d}
            onChange={(e) => handleChange(idx as 0 | 1 | 2, e.target.value)}
            aria-label={`Cyfra ${idx + 1}`}
            className="h-14 w-12 rounded-sm border border-border bg-surface text-center text-2xl font-semibold tabular-nums focus:border-accent-dark focus:outline-none"
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => allFilled && onSubmit(digits.join(""))}
        disabled={!allFilled}
        className="mx-auto w-full max-w-[220px] rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark disabled:opacity-50"
      >
        Sprawdź
      </button>
    </div>
  );
}

export default FeedInputThreeDigit;
