"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChartIcon } from "@/components/ui/icons";
import { NAV_ITEMS } from "./nav-items";
import { SidebarCountdown } from "./sidebar-countdown";

// Desktop sidebar, 248px fixed width. Rendered only at ≥900px.
// - Logout is a plain anchor to algoacademy.pl's /auth/logout handler (SSO);
//   see docs/adr/0006-sso-via-algoacademy-better-auth.md.
// - Avatar initial is derived from the SSO display name when present,
//   falling back to "M" for the generic "Maturzysta" slot.

export function Sidebar({
  displayName,
  logoutUrl,
  loginUrl,
}: {
  displayName?: string | null;
  logoutUrl?: string;
  loginUrl?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const initial = (displayName?.trim()?.[0] ?? "M").toUpperCase();
  const statsActive = pathname === "/stats";

  return (
    <aside className="sticky top-0 flex h-screen w-[248px] flex-col gap-5 border-r border-border bg-ground px-4 py-5">
      {/* Logo / wordmark */}
      <Link
        href="/zadania"
        className="flex flex-col gap-1 px-1 pb-1 text-ink transition hover:text-accent"
      >
        <span className="font-serif text-[20px] leading-tight tracking-tight">
          Egzamin ósmoklasisty
        </span>
        <span className="flex items-center gap-2">
          <span className="font-serif text-[16px] leading-tight tracking-tight text-ink-muted">
            z matematyki
          </span>
          <span className="rounded-pill bg-chip px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ink/60">
            2026
          </span>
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
              <Icon className={active ? "text-accent" : "text-current"} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <Link
          href="/stats"
          aria-current={statsActive ? "page" : undefined}
          className={[
            "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition",
            statsActive
              ? "bg-chip font-medium text-ink"
              : "text-ink-muted hover:bg-chip hover:text-ink",
          ].join(" ")}
        >
          <ChartIcon className={statsActive ? "text-accent" : "text-ink-subtle"} />
          <span>Statystyki</span>
        </Link>
      </nav>

      {/* Countdown card */}
      <SidebarCountdown />

      {/* User slot — pushed to bottom */}
      <div className="mt-auto border-t border-border pt-4">
        {logoutUrl ? (
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-chip text-[12px] font-semibold text-ink"
            >
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-medium text-ink">
                {displayName ?? "Maturzysta"}
              </div>
              <a
                href={logoutUrl}
                className="text-[11px] text-ink-subtle underline-offset-2 transition hover:text-ink hover:underline"
              >
                Wyloguj
              </a>
            </div>
          </div>
        ) : loginUrl ? (
          <a
            href={loginUrl}
            className="flex w-full items-center justify-center rounded-md bg-accent px-3 py-2.5 text-sm font-semibold text-surface transition hover:brightness-95"
          >
            Zaloguj się
          </a>
        ) : null}
      </div>
    </aside>
  );
}
