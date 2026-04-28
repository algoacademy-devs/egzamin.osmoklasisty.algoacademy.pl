import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ćwicz · Feed",
  description: "Pionowy feed zadań — przesuń, żeby przejść dalej",
};

export default function FeedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Suppress the global "Zapisano próbę" snackbar (shell/AttemptToast,
          forbidden path — can't gate it from inside) while the feed is
          mounted. The TikTok-style flow shows results inline on the card,
          so the toast is redundant noise here. Body-level :has() picks
          up FeedShell's outermost overlay and hides only when the feed
          is on screen — every other route keeps the toast unchanged. */}
      <style>{`
        body:has([data-feed-overlay="true"]) [role="status"][aria-live="polite"] {
          display: none !important;
        }
      `}</style>
      {children}
    </>
  );
}
