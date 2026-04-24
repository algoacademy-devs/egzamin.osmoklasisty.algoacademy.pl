"use client";

// PP/PR level toggle for /progress. Reads + writes the same
// `matura:target-level` localStorage key that the rest of the progress +
// home surfaces already consume via `useTargetLevel`, so toggling here
// propagates to `MaturaProgressGrid`, `ProgressTracker`, `ProgressHero`,
// and the Ćwicz recommender without any extra plumbing.
//
// Styling matches `ProgressViewToggle` (Pass D tokens: rounded-pill +
// bg-ink active state) — the two toggles sit side-by-side on /progress
// and need to feel like peers.

import { useTargetLevel } from "@/components/progress/progress-tracker";

type LevelFilter = "PP" | "PR" | "all";
const LEVEL_KEY = "matura:target-level";

export function LevelFilterToggle() {
  const level = useTargetLevel();

  function setLevel(next: LevelFilter) {
    if (next === level) return;
    window.localStorage.setItem(LEVEL_KEY, next);
    // Same-tab listeners (`useTargetLevel` uses the "storage" event) fire
    // only on cross-tab writes by default — synthesize one so same-tab
    // consumers react immediately.
    window.dispatchEvent(new StorageEvent("storage", { key: LEVEL_KEY }));
  }

  const options: Array<{ id: LevelFilter; label: string }> = [
    { id: "all", label: "Wszystkie" },
    { id: "PP", label: "Podstawa" },
    { id: "PR", label: "Rozszerzenie" },
  ];

  return (
    <div
      role="tablist"
      aria-label="Poziom matury"
      className="inline-flex rounded-pill border border-border bg-surface p-0.5 text-sm font-medium"
    >
      {options.map((opt) => {
        const active = level === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setLevel(opt.id)}
            className={
              "min-h-9 rounded-pill px-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
              (active ? "bg-ink text-surface" : "text-ink-muted hover:text-ink")
            }
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
