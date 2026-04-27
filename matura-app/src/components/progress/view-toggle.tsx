"use client";

import { useRouter, useSearchParams } from "next/navigation";

export type ProgressView = "tematy" | "matury";

export function ProgressViewToggle({ active }: { active: ProgressView }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function setView(next: ProgressView) {
    if (next === active) return;
    const params = new URLSearchParams(searchParams.toString());
    if (next === "matury") {
      params.delete("view");
    } else {
      params.set("view", next);
    }
    params.delete("page");
    const query = params.toString();
    router.replace(query ? `/progress?${query}` : "/progress", {
      scroll: false,
    });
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
    </div>
  );
}
