"use client";

import { useRouter, useSearchParams } from "next/navigation";

export type ProgressView = "tematy" | "matury";

export function ProgressViewToggle({ active }: { active: ProgressView }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function setView(next: ProgressView) {
    if (next === active) return;
    const params = new URLSearchParams(searchParams.toString());
    if (next === "tematy") {
      params.delete("view");
    } else {
      params.set("view", next);
    }
    const query = params.toString();
    router.replace(query ? `/progress?${query}` : "/progress", { scroll: false });
  }

  return (
    <div
      role="tablist"
      aria-label="Widok postępu"
      className="inline-flex rounded-pill border border-border bg-surface p-0.5 text-sm font-medium"
    >
      <button
        type="button"
        role="tab"
        aria-selected={active === "tematy"}
        onClick={() => setView("tematy")}
        className={
          "min-h-9 rounded-pill px-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "tematy"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Tematy
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "matury"}
        onClick={() => setView("matury")}
        className={
          "min-h-9 rounded-pill px-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (active === "matury"
            ? "bg-ink text-surface"
            : "text-ink-muted hover:text-ink")
        }
      >
        Matury
      </button>
    </div>
  );
}
