"use client";

import { useCallback, useState } from "react";
import Button from "@/components/ui/button";
import { FireIcon, SparkIcon, TargetIcon } from "@/components/ui/icons";
import { useIsPremium } from "@/lib/auth/session-context";

/**
 * Extracts a user-visible message from `/api/payment` error JSON
 * (`{ message }` or nested `{ error: { message } }`); otherwise returns `fallback`.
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
 * Shown after AI photo grading: explains premium-tier benefits and offers
 * voluntary Stripe support (see `/api/payment`).
 */
export function BetterModelSupportCard() {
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

  // Premium users already have the stronger model — don't nag them.
  // Early-return AFTER all hooks (rules-of-hooks).
  if (isPremium) return null;

  return (
    <div className="rounded-md border border-accent/25 bg-accent-soft/40 px-4 py-4">
      <div className="space-y-2">
        {/* Ikona w tym samym rzędzie co nagłówek; siatka kart na pełnej szerokości
            — bez dodatkowej kolumny, która wcinała całość w prawo vs. lewa krawędź kart. */}
        <div className="flex items-start gap-2.5">
          <span
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-accent-soft text-accent-ink"
            aria-hidden="true"
          >
            <SparkIcon width={20} height={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-serif text-base font-semibold leading-snug text-ink">
              Chcesz dokładniejszą ocenę?
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              Wykup konto premium i uzyskaj:
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          role="list"
          aria-label="Porównanie korzyści premium"
        >
            <div
              className="rounded-md border border-border bg-surface px-3 py-3 shadow-sm"
              role="listitem"
            >
              <div className="flex items-start gap-2.5">
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-ok-soft text-ok"
                  aria-hidden="true"
                >
                  <TargetIcon width={22} height={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-serif text-3xl font-semibold tabular-nums leading-none tracking-tight text-ink">
                      50%
                    </span>
                    <span className="text-sm font-bold leading-snug text-ink">
                      wyższa trafność
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-ink-muted">
                    Wskażemy,{" "}
                    <span className="font-medium text-ink">
                      gdzie tkwi błąd
                    </span>{" "}
                    i{" "}
                    <span className="font-medium text-ink">
                      na czym dokładnie polega
                    </span>
                  </p>

                  {/* 2/3 vs 1 toru = premium ma 1,5× długość = +50% względem dziś */}
                  <div
                    className="mt-2.5 grid grid-cols-[max-content_1fr] items-center gap-x-2 gap-y-1.5"
                    aria-hidden="true"
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wide text-ink-subtle whitespace-nowrap">
                      Dziś
                    </span>
                    <div className="h-2 min-w-0 overflow-hidden rounded-full bg-chip">
                      <div className="h-full w-2/3 rounded-full bg-ink-subtle/45" />
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-ok whitespace-nowrap">
                      Premium
                    </span>
                    <div className="h-2 min-w-0 overflow-hidden rounded-full bg-chip">
                      <div className="h-full w-full rounded-full bg-ok" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="rounded-md border border-border bg-surface px-3 py-3 shadow-sm"
              role="listitem"
            >
              <div className="flex items-start gap-2.5">
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-warn-soft text-warn"
                  aria-hidden="true"
                >
                  <FireIcon width={22} height={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-serif text-3xl font-semibold tabular-nums leading-none tracking-tight text-ink">
                      3×
                    </span>
                    <span className="text-sm font-bold leading-snug text-ink">
                      szybszą odpowiedź
                    </span>
                  </div>

                  {/* Pasek: pełna szerokość śladu = ten sam „tor”; wypełnienie 1/3 vs 1 = ~3× szybciej */}
                  <div
                    className="mt-2.5 grid grid-cols-[max-content_1fr] items-center gap-x-2 gap-y-1.5"
                    aria-hidden="true"
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wide text-ink-subtle whitespace-nowrap">
                      Dziś
                    </span>
                    <div className="h-2 min-w-0 overflow-hidden rounded-full bg-chip">
                      <div className="h-full w-1/3 rounded-full bg-ink-subtle/50" />
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-warn whitespace-nowrap">
                      Premium
                    </span>
                    <div className="h-2 min-w-0 overflow-hidden rounded-full bg-chip">
                      <div className="h-full w-full rounded-full bg-warn" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
        </div>

        <p className="text-xs leading-relaxed text-ink-subtle">
          Jesteśmy małą grupą pasjonatów edukacji — każda analiza działa dzięki
          modelom AI, które finansujemy z własnej kieszeni. Jeśli podoba Ci się
          nasz pomysł i chcesz nas wesprzeć, będziemy niezmiernie wdzięczni — to
          dla nas również jasny sygnał, że warto dalej rozwijać ten projekt.
        </p>
        <Button
          type="button"
          variant="primary"
          size="md"
          fullWidth
          disabled={busy}
          leadingIcon={<SparkIcon width={18} height={18} />}
          onClick={() => void goToCheckout()}
        >
          {busy ? "Przekierowanie…" : "Wesprzyj rozwój — Stripe"}
        </Button>
        <p className="text-center text-[11px] text-ink-subtle">
          Bezpieczna płatność Stripe
        </p>
        {error ? (
          <p className="text-center text-xs text-bad" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
