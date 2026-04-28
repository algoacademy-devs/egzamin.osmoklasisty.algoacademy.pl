"use client";

import { useCallback, useSyncExternalStore } from "react";

type MaturaLevel = "PP" | "PR";
const LEVEL_KEY = "matura:target-level";

// Default "PR" per [HUMAN] 2026-04-28 — matura rozszerzona is the new default
// for unset users; matches DEFAULT_TARGET_LEVEL in src/lib/target-level.ts.
function loadLevel(): MaturaLevel {
  if (typeof window === "undefined") return "PR";
  const stored = window.localStorage.getItem(LEVEL_KEY);
  if (stored === "PP") return "PP";
  return "PR";
}

function getServerSnapshot(): MaturaLevel {
  return "PR";
}

function subscribeToLevel(cb: () => void): () => void {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

const OPTIONS: Array<{ id: MaturaLevel; label: string }> = [
  { id: "PP", label: "Matura podstawowa" },
  { id: "PR", label: "Matura rozszerzona" },
];

export function MaturaGoalToggle() {
  const level = useSyncExternalStore(
    useCallback((cb: () => void) => subscribeToLevel(cb), []),
    loadLevel,
    getServerSnapshot,
  );

  function setLevel(next: MaturaLevel) {
    if (next === level) return;
    window.localStorage.setItem(LEVEL_KEY, next);
    window.dispatchEvent(new StorageEvent("storage", { key: LEVEL_KEY }));
  }

  return (
    <div className="mt-6 rounded-md border border-border bg-surface px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
        Przygotuj się do
      </p>
      <div
        role="tablist"
        aria-label="Wybierz poziom matury"
        className="mt-3 flex rounded-pill border border-border bg-ground p-0.5"
      >
        {OPTIONS.map((opt) => {
          const active = level === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLevel(opt.id)}
              className={
                "flex-1 rounded-pill py-2 text-center text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                (active ? "bg-ink text-surface" : "text-ink-muted hover:text-ink")
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
