"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AttemptToast } from "./attempt-toast";
import { BottomTabBar } from "./bottom-tab-bar";
import { DesktopTopBar } from "./desktop-top-bar";
import { GradingNavCapture } from "./grading-nav-capture";
import { MobileTopBar } from "./mobile-top-bar";
import { Sidebar } from "./sidebar";

// Client-side shell wrapper. The shell decision MUST live on the client because
// the Next.js root layout is rendered once per request and reused across
// client-side navigations — a server-only `headers().get("x-pathname")` check
// stays stale until a hard reload. Concretely: starting on /cwicz/feed
// (showShell=false) and client-navigating into /rozwiazania → /solve/[id] used
// to leave the bottom nav hidden until reload. usePathname() re-evaluates on
// every navigation so the shell now flips correctly.
//
// Shell is hidden on:
//   - "/" (landing) — single-viewport design, no sticky chrome
//   - "/cwicz/feed*" — legacy redirect target, still hide while the redirect
//     resolves to `/trening`
//   - "/trening" + "/trening/<id>" — feed-overlay (h-dvh fixed inset-0 z-50)
//   - "/zadania/<id>" — feed-overlay list mode (the bare /zadania browser
//     STILL shows the shell, only the per-task feed view hides it)
export interface AppShellProps {
  displayName: string | null;
  logoutUrl: string | null;
  loginUrl: string | null;
  children: ReactNode;
}

export function AppShell({
  displayName,
  logoutUrl,
  loginUrl,
  children,
}: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const isFeedOverlayRoute =
    pathname.startsWith("/cwicz/feed") ||
    pathname === "/trening" ||
    pathname.startsWith("/trening/") ||
    /^\/zadania\/[^/]+/.test(pathname);
  const showShell = pathname !== "/" && !isFeedOverlayRoute;

  if (!showShell) return <>{children}</>;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <div className="hidden lg:block">
        <Sidebar
          displayName={displayName}
          logoutUrl={logoutUrl ?? undefined}
          loginUrl={loginUrl ?? undefined}
        />
      </div>
      <div className="flex min-h-screen flex-col bg-white lg:min-h-screen">
        <MobileTopBar />
        <DesktopTopBar />
        <main className="flex-1 pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
          {children}
        </main>
        <BottomTabBar />
      </div>
      <GradingNavCapture />
      <AttemptToast />
    </div>
  );
}
