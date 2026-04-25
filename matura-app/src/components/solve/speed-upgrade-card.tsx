"use client";

import { useCallback, useState } from "react";
import { useIsPremium } from "@/lib/auth/session-context";

/**
 * Extracts a user-visible message from `/api/payment` error JSON
 * (`{ message }` or nested `{ error: { message } }`); otherwise returns `fallback`.
 * Mirrors `paymentErrorMessage` in `better-model-support-card.tsx` — kept duplicated
 * because the two cards have distinct lifecycles and copying ~10 lines is cheaper
 * than threading a shared util through.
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

type Props = {
  /** Parent (SolveTaskShell) controls visibility — card mounts only after the
   *  8-second elapsed-grading threshold so the timer is owned where the
   *  grading state lives. */
  visible: boolean;
};

/**
 * Speed-upgrade CTA shown when AI grading takes longer than expected
 * (>8s elapsed). Inline, non-modal — the user is mid-flow and we don't
 * want to break the loader's perceived progress.
 *
 * Per ADR 0010 / `[HUMAN]` 2026-04-25: free-tier users are routed to
 * gpt-5-mini (slower + less accurate vs. premium's gpt-5.4). The
 * conversion message is "premium grades faster on the better model."
 *
 * Hidden entirely for premium users (they're already on gpt-5.4) and
 * for users below the time threshold. CTA hits `/api/payment` and
 * redirects to Stripe Checkout on success.
 *
 * Visual: Pass D — bg-chip surface, no shadow, rounded-sm card,
 * accent (terracotta) only on the CTA button.
 */
export function SpeedUpgradeCard({ visible }: Props) {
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
  // Threshold-gated visibility lives in the parent (see SolveTaskShell).
  // Early-return AFTER hooks to satisfy rules-of-hooks.
  if (isPremium || !visible) return null;

  return (
    <div className="mt-4 rounded-sm border border-border bg-chip px-4 py-3">
      <p className="text-sm leading-snug text-ink">
        <span className="font-medium">Czeka się długo?</span>{" "}
        <span className="text-ink-muted">
          Premium ocenia z mocniejszym modelem — średnio 3× szybciej i trafniej.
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
