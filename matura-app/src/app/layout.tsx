import type { Metadata } from "next";
import { Nunito, Fraunces } from "next/font/google";
import "./globals.css";
import { AttemptToast } from "@/components/shell/attempt-toast";
import { GradingNavCapture } from "@/components/shell/grading-nav-capture";
import { BottomTabBar } from "@/components/shell/bottom-tab-bar";
import { DesktopTopBar } from "@/components/shell/desktop-top-bar";
import { MobileTopBar } from "@/components/shell/mobile-top-bar";
import { Sidebar } from "@/components/shell/sidebar";
import { BreadcrumbTracker } from "@/components/feedback/breadcrumb-tracker";
import { FeedbackWidget } from "@/components/feedback/feedback-widget";
import { getUser } from "@/lib/auth/get-user";
import { buildLogoutUrl, buildLoginUrl } from "@/lib/auth/auth-urls";
import { headers } from "next/headers";
import { SessionProvider } from "@/lib/auth/session-context";
import { AttemptsHydrator } from "@/components/shell/attempts-hydrator";
import { PaymentCelebration } from "@/components/shell/payment-celebration";
import { isUserPremium, getUserTargetLevel } from "@/db/queries";
import { TargetLevelSync } from "@/components/shell/target-level-sync";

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
  icons: {
    icon: [
      { url: "/favicons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicons/favicon.ico" },
    ],
    apple: "/favicons/apple-touch-icon.png",
    other: [
      {
        rel: "android-chrome-192x192",
        url: "/favicons/android-chrome-192x192.png",
      },
    ],
  },
  manifest: "/favicons/site.webmanifest",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // SSO-based auth (see docs/adr/0006-sso-via-algoacademy-better-auth.md).
  // The session cookie lives on `.algoacademy.pl` and is owned by
  // algoacademy.pl's better-auth.
  //
  // Shell visibility: anon users see the nav shell on every page EXCEPT "/"
  // (landing) and "/cwicz/feed" (TikTok-style full-bleed feed). Both keep
  // a single-viewport design where the shell's <main min-h-screen> would
  // produce visible page-scroll under a fixed-dvh overlay on iOS Safari
  // (100vh = largest viewport with toolbar collapsed > visible viewport).
  // Middleware sets "x-pathname" on every page request so we can check
  // here without a client-side usePathname() call.
  const headersList = await headers();
  const currentPathname = headersList.get("x-pathname") ?? "/";
  const showShell =
    currentPathname !== "/" && !currentPathname.startsWith("/cwicz/feed");

  const user = await getUser();
  const displayName = user?.name?.trim() || user?.email || null;
  const logoutUrl = buildLogoutUrl();
  const loginUrl = user ? null : buildLoginUrl();
  // isPremium + initialTargetLevel are independent DB lookups — fetch in
  // parallel to avoid serialised round-trips on every authed render.
  // Non-blocking — failures default to free-tier UX / unset level.
  // initialTargetLevel comes from `user_settings.target_level` and is passed
  // to TargetLevelSync so the LS-based UI hydrates with server-truth on
  // first paint after login on a new device. NULL = user hasn't picked yet.
  const [isPremium, initialTargetLevel] = user
    ? await Promise.all([
        isUserPremium(user.id).catch(() => false),
        getUserTargetLevel(user.id).catch(() => null),
      ])
    : [false, null];

  return (
    <html
      lang="pl"
      className={`h-full ${nunito.variable} ${fraunces.variable}`}
    >
      <body className="min-h-ful bg-ground text-ink">
        <SessionProvider user={user} isPremium={isPremium}>
        {showShell ? (
          // App shell — shown on all pages except "/" (landing).
          // Anon users get the same shell as logged-in; sidebar differs:
          // logged-in → display name + "Wyloguj", anon → "Zaloguj się" CTA.
          //   Mobile (<1024px): single flex column — MobileTopBar + main +
          //     BottomTabBar. Sidebar + DesktopTopBar hidden.
          //   Desktop (≥1024px): 2-col grid [248px sidebar | 1fr right col].
          //     Sidebar spans full height. Right col is a flex column:
          //     DesktopTopBar (sticky, h-10) above main content.
          <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
            <div className="hidden lg:block">
              <Sidebar
                displayName={displayName}
                logoutUrl={user ? logoutUrl : undefined}
                loginUrl={loginUrl ?? undefined}
              />
            </div>
            <div className="flex min-h-screen bg-white flex-col lg:min-h-screen">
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
        ) : (
          children
        )}
        <BreadcrumbTracker />
        <FeedbackWidget />
        <AttemptsHydrator />
        <PaymentCelebration />
        <TargetLevelSync
          initialServerLevel={initialTargetLevel}
          userIsAuthed={!!user}
        />
        </SessionProvider>
      </body>
    </html>
  );
}
