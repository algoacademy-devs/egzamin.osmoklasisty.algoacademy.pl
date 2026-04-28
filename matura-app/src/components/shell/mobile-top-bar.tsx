"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { NAV_ITEMS } from "./nav-items";

// Mobile header (~52px) shown only at <1024px.
// 3 slots (left / title / right). Title resolves to the active nav item label
// via NAV_ITEMS matchers, rendered in font-serif. Explicit `title` prop
// overrides the auto-resolved label (e.g. for sub-pages with custom headers).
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
  const sectionLabel = activeItem?.label ?? null;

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
