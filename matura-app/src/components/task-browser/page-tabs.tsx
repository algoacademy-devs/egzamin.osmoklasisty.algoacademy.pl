"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Page-level tabs for `/zadania` — switches between the dashboard "Home" view
 * (default, no `view` param) and the "Baza zadań" browser view (`?view=browser`).
 *
 * All other URL search params are preserved across the tab switch so a student
 * who already set a filter on Baza keeps it when toggling back.
 */

export type ZadaniaView = "home" | "browser";

export function PageTabs({ current }: { current: ZadaniaView }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const homeParams = new URLSearchParams(searchParams.toString());
  homeParams.delete("view");
  const homeHref =
    homeParams.toString().length > 0
      ? `${pathname}?${homeParams.toString()}`
      : pathname;

  const browserParams = new URLSearchParams(searchParams.toString());
  browserParams.set("view", "browser");
  const browserHref = `${pathname}?${browserParams.toString()}`;

  return (
    <div
      role="tablist"
      aria-label="Widok strony zadań"
      className="grid grid-cols-2 gap-0 rounded-md border border-border bg-ground p-1"
    >
      <TabLink href={homeHref} active={current === "home"} label="Home" />
      <TabLink
        href={browserHref}
        active={current === "browser"}
        label="Baza zadań"
      />
    </div>
  );
}

function TabLink({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  const base =
    "rounded-sm px-3 py-2 text-center text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const activeClass = "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.06)]";
  const inactiveClass = "text-ink-muted hover:text-ink";
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      scroll={false}
      className={`${base} ${active ? activeClass : inactiveClass}`}
    >
      {label}
    </Link>
  );
}
