"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { NAV_ITEMS } from "./nav-items";

// Mobile header (~52px) shown only at <1024px.
// 3 slots (left / title / right). Title resolves to the active nav item label
// (Baza zadań / Ćwicz / Postępy / Rozwiązania / Profil) via NAV_ITEMS matchers.
// Explicit `title` prop overrides the auto-resolved label for sub-pages.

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

  const activeItem = NAV_ITEMS.find((item) => item.matcher(pathname, search));
  const resolvedTitle = title ?? activeItem?.label ?? "Matura";

  return (
    <header className="sticky top-0 z-30 flex h-[52px] items-center gap-2 border-b border-border bg-ground px-4 lg:hidden">
      <div className="flex min-w-10 items-center">{leftSlot}</div>
      <div className="flex flex-1 items-center justify-center">
        <span className="truncate text-sm font-medium text-ink">
          {resolvedTitle}
        </span>
      </div>
      <div className="flex min-w-10 items-center justify-end">{rightSlot}</div>
    </header>
  );
}
