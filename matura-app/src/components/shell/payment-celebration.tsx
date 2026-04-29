"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";

// Two-cannon premium burst — same shape as the feed max-score celebration
// but heavier (double particle count, higher start velocity) since this
// fires once on Stripe success_url return. ~2-3s on screen.
function firePremiumConfetti() {
  const base = {
    spread: 80,
    startVelocity: 60,
    ticks: 220,
    gravity: 1,
    scalar: 1.1,
    disableForReducedMotion: true,
    zIndex: 9999,
  } as const;
  confetti({
    ...base,
    particleCount: 140,
    angle: 60,
    origin: { x: 0, y: 0.85 },
  });
  confetti({
    ...base,
    particleCount: 140,
    angle: 120,
    origin: { x: 1, y: 0.85 },
  });
}

// Detects the `?payment=success` marker that /api/payment appends only to
// the success_url (cancel_url stays clean), fires the canvas-confetti burst,
// shows the "Witaj w Premium" pill for ~3s, and scrubs the URL marker so a
// reload doesn't retrigger. canvas-confetti owns its own canvas + RAF
// teardown — the React component only manages the banner pill visibility.
export function PaymentCelebration() {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("payment") !== "success") return;

    // Clean the URL so a reload doesn't retrigger and the marker doesn't leak
    // into share links or analytics.
    url.searchParams.delete("payment");
    window.history.replaceState(
      {},
      "",
      url.pathname + (url.search ? url.search : "") + url.hash,
    );

    // Legitimate one-shot mount setState (Stripe-return celebration); the
    // new react-hooks/set-state-in-effect rule is over-strict for this
    // pattern.
    /* eslint-disable react-hooks/set-state-in-effect */
    setShowBanner(true);
    firePremiumConfetti();
    const hideBanner = window.setTimeout(() => setShowBanner(false), 3000);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => window.clearTimeout(hideBanner);
  }, []);

  if (!showBanner) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-9999"
      aria-hidden="true"
    >
      <div className="absolute left-1/2 top-10 -translate-x-1/2 transform">
        <div className="rounded-pill bg-ink px-5 py-2.5 text-sm font-bold text-surface shadow-lg">
          Witaj w Premium — dziękujemy za wsparcie!
        </div>
      </div>
    </div>
  );
}
