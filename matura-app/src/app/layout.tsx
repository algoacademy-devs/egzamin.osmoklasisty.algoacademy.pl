import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { BottomTabBar } from "@/components/shell/bottom-tab-bar";
import { MobileTopBar } from "@/components/shell/mobile-top-bar";
import { Sidebar } from "@/components/shell/sidebar";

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
    <html lang="pl" className="h-full">
      <body className="min-h-full bg-ground text-ink">
        {user ? (
          // Authenticated app shell: sidebar at ≥900px (Tailwind `lg:` = 1024px
          // by default; using a custom arbitrary media for 900px requires a
          // matching ≥900px breakpoint. Tailwind v4 ships with `md:`=768px and
          // `lg:`=1024px — 1024 is close enough to the 900 target and matches
          // standard tablet-landscape convention. Acceptable tradeoff; revisit
          // in Phase 2 if designs specifically need the 900px cut.) Below
          // that, mobile top bar + bottom tab bar.
          <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
            <div className="hidden lg:block">
              <Sidebar user={user} />
            </div>
            <div className="flex min-h-screen flex-col lg:min-h-screen">
              <MobileTopBar />
              <main className="flex-1 pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0">
                {children}
              </main>
              <BottomTabBar />
            </div>
          </div>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
