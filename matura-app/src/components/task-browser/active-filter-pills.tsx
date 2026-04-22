"use client";

/**
 * ActiveFilterPills — horizontal row of removable pill badges showing every
 * currently-active filter. Tap the × on any pill to remove just that filter.
 *
 * Renders nothing when no filters are active, so the layout collapses cleanly.
 *
 * Each pill uses `<Chip variant="neutral" size="sm">` + a trailing X button.
 * The X is semantically a button with a Polish `aria-label="Usuń filtr: X"`.
 */

import Chip from "@/components/ui/chip";
import { CloseIcon } from "@/components/ui/icons";

export interface ActivePill {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface ActiveFilterPillsProps {
  pills: ActivePill[];
  onClearAll?: () => void;
}

export function ActiveFilterPills({
  pills,
  onClearAll,
}: ActiveFilterPillsProps) {
  if (pills.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {pills.map((pill) => (
        <span
          key={pill.key}
          className="inline-flex items-center"
        >
          <Chip variant="neutral" size="sm" className="pr-1">
            <span className="mr-1">{pill.label}</span>
            <button
              type="button"
              onClick={pill.onRemove}
              aria-label={`Usuń filtr: ${pill.label}`}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-ink-muted transition hover:bg-border hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CloseIcon width={12} height={12} />
            </button>
          </Chip>
        </span>
      ))}
      {onClearAll && pills.length >= 2 ? (
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs text-ink-muted underline-offset-2 transition hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Wyczyść wszystkie
        </button>
      ) : null}
    </div>
  );
}
