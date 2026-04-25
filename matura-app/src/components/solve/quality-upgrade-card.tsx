"use client";

import { useCallback, useState } from "react";
import { useIsPremium } from "@/lib/auth/session-context";

/**
 * Extracts a user-visible message from `/api/payment` error JSON
 * (`{ message }` or nested `{ error: { message } }`); otherwise returns
 * `fallback`. Mirrors the same helper in `speed-upgrade-card.tsx` —
 * kept duplicated because the two cards have distinct lifecycles and
 * copying ~10 lines is cheaper than threading a shared util through.
 */
function paymentErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload !== "object" || payload === null) return fallback;
  const rec = payload as Record<string, unknown>;
  if (typeof rec.message === "string" && rec.message.trim()) return rec.message;
  const err = rec.error;
  if (typeof err === "object" && err !== null) {
    const e = err as Record<string, unknown>;
    if (typeof e.message === "string" && e.message.trim()) return e.message;
  }
  return fallback;
}

/**
 * Quality-upgrade CTA shown after the user submits a thumbs-down on a
 * graded attempt. Inline, non-modal — appears beneath the feedback
 * "thank you" state so it doesn't interrupt the form-submit flow.
 *
 * Per ADR 0010 / `[HUMAN]` 2026-04-25: free-tier users are routed to
 * gpt-5-mini (less accurate vs. premium's gpt-5.4). When a user signals
 * dissatisfaction with the grade, that's the moment to surface the
 * stronger model: "premium ocenia trafniej."
 *
 * Hidden entirely for premium users (already on gpt-5.4) — visibility
 * for non-premium is controlled by the parent (mounted only after a
 * thumbs-down submit succeeds). CTA hits `/api/payment` and redirects
 * to Stripe Checkout on success.
 *
 * Visual: Pass D — bg-chip surface, no shadow, rounded-sm card, accent
 * (terracotta) only on the CTA button.
 */
export function QualityUpgradeCard() {
  const isPremium = useIsPremium();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goToCheckout = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: "default",
          return_url: `${window.location.pathname}${window.location.search}${window.location.hash}`,
        }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          paymentErrorMessage(
            data,
            "Nie udało się otworzyć płatności. Spróbuj za chwilę.",
          ),
        );
        setBusy(false);
        return;
      }
      const url =
        typeof data === "object" &&
        data !== null &&
        typeof (data as Record<string, unknown>).url === "string"
          ? (data as { url: string }).url
          : null;
      if (!url) {
        setError("Brak adresu płatności. Spróbuj ponownie.");
        setBusy(false);
        return;
      }
      window.location.href = url;
    } catch {
      setError("Problem z połączeniem. Sprawdź internet i spróbuj ponownie.");
      setBusy(false);
    }
  }, []);

  // Premium already grades on gpt-5.4 — no upgrade nag for them.
  // Early-return AFTER hooks to satisfy rules-of-hooks.
  if (isPremium) return null;

  return (
    <div className="mt-3 rounded-sm border border-border bg-chip px-4 py-3">
      <p className="text-sm leading-snug text-ink">
        <span className="font-medium">Złe oceniło?</span>{" "}
        <span className="text-ink-muted">
          Premium ocenia mocniejszym modelem — większa trafność na trudnych
          zadaniach.
        </span>
      </p>
      <button
        type="button"
        onClick={() => void goToCheckout()}
        disabled={busy}
        className="mt-2.5 inline-flex h-8 items-center rounded-pill bg-accent px-4 text-sm font-medium text-surface transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Przekierowanie…" : "Sprawdź premium"}
      </button>
      {error ? (
        <p className="mt-2 text-xs text-bad" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
