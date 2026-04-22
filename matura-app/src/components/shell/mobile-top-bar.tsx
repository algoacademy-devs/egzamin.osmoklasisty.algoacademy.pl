import type { ReactNode } from "react";

// Mobile header (~52px) shown only at <900px.
// 3 slots (left / title / right) — per-page titles are *not* injected from the
// root layout in this chunk (Phase 3 page owners will compose their own title).
// Default render is the Matura wordmark centered, matching the sidebar logo.

export function MobileTopBar({
  title,
  leftSlot,
  rightSlot,
}: {
  title?: ReactNode;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-[52px] items-center gap-2 border-b border-border bg-ground px-4 lg:hidden">
      <div className="flex min-w-10 items-center">{leftSlot}</div>
      <div className="flex flex-1 items-center justify-center">
        {title ? (
          <div className="truncate text-sm font-medium text-ink">{title}</div>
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
