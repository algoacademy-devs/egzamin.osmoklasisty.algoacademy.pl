"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { NAV_ITEMS } from "./nav-items";

// Mobile fixed-bottom navigation (<900px). 4 evenly-spaced tab buttons.
// Active state mirrors the sidebar nav — see NAV_ITEMS.matcher for the rules.

export function BottomTabBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  return (
    <nav
      aria-label="Główna nawigacja"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {NAV_ITEMS.map((item) => {
          const active = item.matcher(pathname ?? "", search);
          const Icon = item.icon;
          return (
            <li key={item.id} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[10px] font-medium transition",
                  active ? "text-accent" : "text-ink-subtle hover:text-ink",
                ].join(" ")}
              >
                {/* 2px accent bar above active tab */}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-0 h-0.5 w-8 -translate-x-1/2 rounded-pill bg-accent"
                  />
                )}
                <Icon />
                <span className="text-center">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
