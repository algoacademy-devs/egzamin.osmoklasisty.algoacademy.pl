import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Nunito, Fraunces } from "next/font/google";
import "./globals.css";
import { AttemptToast } from "@/components/shell/attempt-toast";
import { BottomTabBar } from "@/components/shell/bottom-tab-bar";
import { DesktopTopBar } from "@/components/shell/desktop-top-bar";
import { MobileTopBar } from "@/components/shell/mobile-top-bar";
import { Sidebar } from "@/components/shell/sidebar";
import { BreadcrumbTracker } from "@/components/feedback/breadcrumb-tracker";
import { FeedbackWidget } from "@/components/feedback/feedback-widget";

// Playful palette (Phase 4a) — Duolingo-inspired display + sans.
// `latin-ext` is MANDATORY — it supplies Polish diacritics (ą, ć, ę, ł, ń, ó,
// ś, ź, ż). Without it headings fall back to Times/system for Polish text.
// Next.js self-hosts both families (no runtime fetch to fonts.googleapis.com).
const nunito = Nunito({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
  preload: true,
  variable: "--font-nunito",
});

// Fraunces kept as secondary (math task content, page headings) — the Playful
// HTML leans on Nunito for most surfaces but Fraunces still reads better for
// math-heavy body copy. Narrower weight set to keep the font payload small.
const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  display: "swap",
  preload: true,
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "Matura Matematyka",
  description: "Przeglądaj i ćwicz zadania maturalne z matematyki",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Cookie-based auth stub (WIP login — see src/app/login/actions.ts).
  // Middleware in src/middleware.ts redirects unauthenticated users away from
  // protected routes, so when `user` is present we are on an authenticated
  // app route and render the full shell. When `user` is absent we are on a
  // public route (`/` landing or `/login`) and render children full-bleed.
  const user = (await cookies()).get("user")?.value;

  return (
    <html
      lang="pl"
      className={`h-full ${nunito.variable} ${fraunces.variable}`}
    >
      <body className="min-h-full bg-ground text-ink">
        {user ? (
          // Authenticated app shell:
          //   Mobile (<1024px): single flex column — MobileTopBar + main +
          //     BottomTabBar. Sidebar + DesktopTopBar hidden.
          //   Desktop (≥1024px): 2-col grid [248px sidebar | 1fr right col].
          //     Sidebar spans full height. Right col is a flex column:
          //     DesktopTopBar (sticky, h-14) above main content.
          //   Breakpoint: Tailwind lg = 1024px (acceptable tradeoff vs the
          //   design's 900px reference — standard tablet-landscape convention).
          <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
            <div className="hidden lg:block">
              <Sidebar user={user} />
            </div>
            <div className="flex min-h-screen flex-col lg:min-h-screen">
              <MobileTopBar />
              <DesktopTopBar />
              <main className="flex-1 pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
                {children}
              </main>
              <BottomTabBar />
            </div>
            <AttemptToast />
          </div>
        ) : (
          children
        )}
        <BreadcrumbTracker />
        <FeedbackWidget />
      </body>
    </html>
  );
}
