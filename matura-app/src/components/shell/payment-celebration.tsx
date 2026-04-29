"use client";

import { useEffect, useState } from "react";
import Confetti from "react-confetti";

// Fireworks-level celebration when a user returns from a successful Stripe
// Checkout. We detect the `?payment=success` marker that /api/payment appends
// only to the success_url (cancel_url stays clean), fire confetti, then scrub
// the marker from the URL so a reload doesn't re-trigger. Confetti hides via
// react-confetti's onConfettiComplete (pieces fall off-screen ~2-3s later) —
// no hard setTimeout cut. A 5s safety upper bound covers the case where the
// callback never fires (tab backgrounded mid-flight, library bug).
export function PaymentCelebration() {
  const [show, setShow] = useState(false);
  const [size, setSize] = useState({ w: 1024, h: 768 });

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
    // pattern. No resize handler because resize mid-celebration isn't a
    // real user scenario.
    /* eslint-disable react-hooks/set-state-in-effect */
    setSize({ w: window.innerWidth, h: window.innerHeight });
    setShow(true);
    // Safety net only — primary teardown is onConfettiComplete (~2-3s).
    const safety = window.setTimeout(() => setShow(false), 5000);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => window.clearTimeout(safety);
  }, []);

  if (!show) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[9999]"
      aria-hidden="true"
    >
      <Confetti
        width={size.w}
        height={size.h}
        numberOfPieces={320}
        gravity={0.65}
        initialVelocityY={{ min: 14, max: 32 }}
        wind={0.01}
        recycle={false}
        tweenDuration={400}
        onConfettiComplete={() => setShow(false)}
      />
      <div className="absolute left-1/2 top-10 -translate-x-1/2 transform">
        <div className="rounded-pill bg-ink px-5 py-2.5 text-sm font-bold text-surface shadow-lg">
          Witaj w Premium — dziękujemy za wsparcie!
        </div>
      </div>
    </div>
  );
}
