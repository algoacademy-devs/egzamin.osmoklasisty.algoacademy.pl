"use client";

import { useSyncExternalStore } from "react";
import {
  getServerSnapshot,
  loadAttempts,
  subscribeToAttempts,
} from "@/lib/attempts";
import { SparkleIcon } from "@/components/ui/icons";

/**
 * WelcomeHint — zero-attempts onboarding nudge on `/zadania?view=home`.
 *
 * Rendered above the stats triptych. Reads attempts from localStorage via
 * `useSyncExternalStore` so the hint disappears live (in this tab and others)
 * once the student's first attempt lands. SSR renders the empty snapshot so
 * the hint shows on the first paint for new users.
 *
 * Copy sourced from the handoff: a single line framing the 15s grading
 * loop as the primary thing to try. Styled with `bg-accent-soft` (Playful
 * token) + a small SparkleIcon on the left, matching the Playful aesthetic
 * without introducing a new surface.
 */
export function WelcomeHint() {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  if (attempts.length > 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-md border border-[var(--color-accent-soft)] bg-accent-soft px-4 py-3 text-sm text-accent-ink"
    >
      <SparkleIcon
        width={16}
        height={16}
        className="mt-0.5 shrink-0 text-accent"
        aria-hidden="true"
      />
      <p className="leading-snug">
        <strong className="font-semibold">Zacznij od jednego zadania.</strong>{" "}
        <span className="text-ink-muted">↓ AI oceni je w ~15 sekund.</span>
      </p>
    </div>
  );
}
