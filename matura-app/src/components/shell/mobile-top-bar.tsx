"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

// Section titles for the main nav destinations. Order matters: the trening
// entry must come before the catch-all /zadania entry so the more-specific
// match wins first.
const SECTION_TITLES: Array<{
  match: (pathname: string, search: string) => boolean;
  label: string;
}> = [
  {
    match: (p, s) =>
      p === "/zadania" && new URLSearchParams(s).get("view") === "trening",
    label: "Ćwicz",
  },
  { match: (p) => p === "/zadania", label: "Baza zadań" },
  { match: (p) => p === "/progress", label: "Postępy" },
  { match: (p) => p === "/rozwiazania", label: "Twoje rozwiązania" },
  { match: (p) => p === "/profil", label: "Profil" },
];

// Mobile header (~52px) shown only at <lg.
// Shows the active section name (font-serif) for the 5 main nav destinations;
// falls back to the "Matura" wordmark on inner pages (task, solve, etc.).
export function MobileTopBar({
  title,
  leftSlot,
  rightSlot,
}: {
  title?: ReactNode;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  const sectionLabel =
    SECTION_TITLES.find(({ match }) => match(pathname, search))?.label ?? null;

  return (
    <header className="sticky top-0 z-30 flex h-[52px] items-center gap-2 border-b border-border bg-ground px-4 lg:hidden">
      <div className="flex min-w-10 items-center">{leftSlot}</div>
      <div className="flex flex-1 items-center justify-center">
        {title ? (
          <div className="truncate text-sm font-medium text-ink">{title}</div>
        ) : sectionLabel ? (
          <span className="font-serif text-[22px] leading-none tracking-tight text-ink">
            {sectionLabel}
          </span>
        ) : (
          <span className="font-serif text-lg leading-none tracking-tight text-ink">
            Matura
          </span>
        )}
      </div>
      <div className="flex min-w-10 items-center justify-end">{rightSlot}</div>
    </header>
  );
}
