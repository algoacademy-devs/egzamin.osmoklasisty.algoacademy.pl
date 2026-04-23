"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { logout } from "@/app/login/actions";
import { NAV_ITEMS } from "./nav-items";
import { SidebarCountdown } from "./sidebar-countdown";

// Desktop sidebar, 248px fixed width. Rendered only at ≥900px.
// Invariants preserved:
// - Logout reuses the existing `logout` server action from src/app/login/actions.ts;
//   we don't touch cookie handling.
// - User avatar uses the first letter of the cookie `user` value passed in as a
//   prop; falls back to "M" (MISMATCH-007: generic "Maturzysta" slot).

export function Sidebar({ user }: { user?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const initial = (user?.trim()?.[0] ?? "M").toUpperCase();

  return (
    <aside className="sticky top-0 flex h-screen w-[248px] flex-col gap-5 border-r border-border bg-ground px-4 py-5">
      {/* Logo / wordmark */}
      <Link
        href="/zadania"
        className="flex items-center gap-2 px-1 pb-1 text-ink transition hover:text-accent"
      >
        <span className="font-serif text-[22px] leading-none tracking-tight">Matura</span>
        <span className="rounded-pill bg-chip px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-subtle">
          2026
        </span>
      </Link>

      {/* Primary nav */}
      <nav className="flex flex-col gap-0.5">
        {NAV_ITEMS.map((item) => {
          const active = item.matcher(pathname ?? "", search);
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={[
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition",
                active
                  ? "bg-chip font-medium text-ink"
                  : "text-ink-muted hover:bg-chip hover:text-ink",
              ].join(" ")}
            >
              <Icon className={active ? "text-accent" : "text-ink-subtle"} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Countdown card */}
      <SidebarCountdown />

      {/* User slot — pushed to bottom */}
      <div className="mt-auto flex items-center gap-2.5 border-t border-border pt-4">
        <div
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-chip text-[12px] font-semibold text-ink"
        >
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium text-ink">Maturzysta</div>
          <form action={logout}>
            <button
              type="submit"
              className="text-[11px] text-ink-subtle underline-offset-2 transition hover:text-ink hover:underline"
            >
              Wyloguj
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
