"use client";

import { useRouter, useSearchParams } from "next/navigation";

export type ProgressRecentListFilter = "otwarte" | "wszystkie";

type Props = { active: ProgressRecentListFilter };

/**
 * Smaller pill toggle (Wg tematu / Wg arkusza family, compact) for
 * “Ostatnie rozwiązania”: otwarte vs wszystkie typy. State lives in
 * `?filter=otwarte|wszystkie` (default otwarte = param omitted with `view=ostatnie`).
 */
export function ProgressRecentFilterToggle({ active }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function setFilter(next: ProgressRecentListFilter) {
    if (next === active) return;
    const params = new URLSearchParams(searchParams.toString());
    if (next === "otwarte") {
      params.delete("filter");
    } else {
      params.set("filter", "wszystkie");
    }
    const query = params.toString();
    router.replace(query ? `/progress?${query}` : "/progress", { scroll: false });
  }

  return (
    <div
      role="tablist"
      aria-label="Filtrowanie ostatnich rozwiązań"
      className="inline-flex rounded-pill border border-border bg-surface p-0.5 text-xs font-medium"
    >
      <button
        type="button"
        role="tab"
        aria-selected={active === "otwarte"}
        onClick={() => setFilter("otwarte")}
        className={
          "min-h-7 rounded-pill px-2.5 py-0.5 transition-colors sm:px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "otwarte"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Otwarte
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "wszystkie"}
        onClick={() => setFilter("wszystkie")}
        className={
          "min-h-7 rounded-pill px-2.5 py-0.5 transition-colors sm:px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "wszystkie"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Wszystkie
      </button>
    </div>
  );
}
