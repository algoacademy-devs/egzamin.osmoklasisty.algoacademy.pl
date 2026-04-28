"use client";

import { useState } from "react";

export interface FeedInputTfProps {
  /** Parsed answer versions (same length each); only index 0 is used in feed ([HUMAN]: first arkusz default). */
  answerVersions: string[];
  /** Fires with joined P/F letters and effective key from the first arkusz variant. */
  onSubmit: (chosen: string, effectiveKeyUpper: string) => void;
}

export function FeedInputTf({ answerVersions, onSubmit }: FeedInputTfProps) {
  const effective = (answerVersions[0] ?? "").toUpperCase();
  const n = effective.length;
  const [choices, setChoices] = useState<("P" | "F" | null)[]>(() =>
    Array.from({ length: n }, () => null),
  );

  const handlePick = (row: number, opt: "P" | "F") => {
    setChoices((prev) => {
      const base =
        prev.length === n ? [...prev] : Array.from({ length: n }, () => null);
      base[row] = opt;
      return base;
    });
  };

  const ready =
    n > 0 && choices.length === n && choices.every((c) => c !== null);
  const joined = ready ? (choices as ("P" | "F")[]).join("") : "";

  return (
    <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
      <div className="space-y-3">
        {Array.from({ length: n }, (_, row) => {
          const picked = choices[row] ?? null;
          return (
            <div
              key={row}
              className="grid grid-cols-2 gap-2.5"
              role="group"
              aria-label={`Wiersz ${row + 1}: P albo F`}
            >
              {(["P", "F"] as const).map((opt) => {
                const isPicked = picked === opt;
                const otherChosen = picked !== null && picked !== opt;
                let cls =
                  "min-h-[52px] rounded-sm text-lg font-semibold tabular-nums transition-[color,background-color,border-color,opacity] duration-150 ";
                if (isPicked) {
                  cls +=
                    "z-[1] border-2 border-ink/45 bg-ground-2 text-ink font-bold ring-1 ring-ink/15 ring-inset";
                } else if (otherChosen) {
                  cls +=
                    "border border-border bg-ground-2 text-ink-subtle opacity-55";
                } else {
                  cls +=
                    "border border-border bg-chip text-ink hover:border-border-strong hover:bg-ground-2";
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    className={cls}
                    onClick={() => handlePick(row, opt)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => ready && onSubmit(joined, effective)}
        disabled={!ready}
        className="rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark disabled:opacity-50"
      >
        Sprawdź
      </button>
    </div>
  );
}

export default FeedInputTf;
