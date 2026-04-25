"use client";

import { useRouter, useSearchParams } from "next/navigation";

export type ProgressView = "tematy" | "matury" | "ostatnie";

export function ProgressViewToggle({ active }: { active: ProgressView }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function setView(next: ProgressView) {
    if (next === active) return;
    const params = new URLSearchParams(searchParams.toString());
    // Default view is now "matury" (flipped 2026-04-23 per founder Q-B).
    // Previously "tematy" was default and the param was deleted on that
    // click — which after the flip meant clicking Tematy did nothing
    // visible (URL went back to "/progress" = matury again). Now the
    // param IS omitted for the default ("matury") and explicitly set for
    // non-default ("tematy", "ostatnie"), so all buttons navigate predictably.
    if (next === "matury") {
      params.delete("view");
    } else {
      params.set("view", next);
    }
    // "Ostatnie rozwiązania" list filter is irrelevant on other views — keep URLs tidy.
    if (next !== "ostatnie") {
      params.delete("filter");
    }
    const query = params.toString();
    router.replace(query ? `/progress?${query}` : "/progress", { scroll: false });
  }

  return (
    <div
      role="tablist"
      aria-label="Widok postępu"
      className="inline-flex max-w-full flex-wrap rounded-pill border border-border bg-surface p-0.5 text-sm font-medium"
    >
      <button
        type="button"
        role="tab"
        aria-selected={active === "tematy"}
        onClick={() => setView("tematy")}
        className={
          "min-h-9 rounded-pill px-3 transition-colors sm:px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "tematy"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Wg tematu
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "matury"}
        onClick={() => setView("matury")}
        className={
          "min-h-9 rounded-pill px-3 transition-colors sm:px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "matury"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Wg arkusza
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "ostatnie"}
        onClick={() => setView("ostatnie")}
        className={
          "min-h-9 rounded-pill px-3 transition-colors sm:px-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "ostatnie"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Ostatnie rozwiązania
      </button>
    </div>
  );
}
