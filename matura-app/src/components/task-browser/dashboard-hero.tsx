"use client";

import { useSyncExternalStore } from "react";

/**
 * Dashboard hero — greeting + "X dni do matury" headline.
 *
 * Restored to handoff gradient per Phase 4b (MOBILE_FIDELITY issue #2): the
 * original `linear-gradient(180deg, var(--accent-soft), var(--bg) 70%)` was
 * flattened to `bg-accent-soft` under the old Pass D "no gradients" rule.
 * Direction is now Playful-first, gradient allowed; the soft fade matches the
 * design reference and visually anchors the hero without the stark edge flat
 * accent-soft produced at mobile widths.
 *
 * Days count is computed client-side against the official PP matura date
 * (2026-05-05 09:00) — same constant used by `src/components/shell/sidebar-countdown.tsx`
 * and the landing countdown. Ticks once an hour (day number changes at most
 * once per day). The `useSyncExternalStore` pattern matches sidebar-countdown
 * so SSR renders a stable "—" placeholder without hydration mismatches.
 */

const MATURA_PP_TARGET = new Date("2026-05-05T09:00:00+02:00");

function subscribe(listener: () => void) {
  const interval = setInterval(listener, 60 * 60 * 1000);
  return () => clearInterval(interval);
}

function getCurrentTick(): number {
  return Math.floor(Date.now() / (1000 * 60 * 60));
}

function getServerTick(): number {
  return 0;
}

function daysUntil(target: Date, now: number): number | null {
  const diff = target.getTime() - now;
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function DashboardHero() {
  const tick = useSyncExternalStore(subscribe, getCurrentTick, getServerTick);
  const days =
    tick === 0 ? null : daysUntil(MATURA_PP_TARGET, tick * 1000 * 60 * 60);

  return (
    <div
      className="rounded-md px-5 py-5 sm:px-6 sm:py-6"
      style={{
        background:
          "linear-gradient(180deg, var(--color-accent-soft), var(--color-ground) 70%)",
      }}
    >
      <div className="text-[13px] text-ink-muted">Cześć, Maturzysto</div>
      <h1 className="mt-1 font-serif text-[24px] leading-tight text-ink text-pretty sm:text-[32px]">
        {days === null ? (
          <>Zostało kilka dni do matury.</>
        ) : (
          <>
            {/* Polish: 1 → dzień; 2-4 (excl. 12-14) → dni; else → dni
                (only "1 dzień" breaks the plural rhythm — the others all
                take "dni" so a single branch is enough). */}
            Zostało{" "}
            <em className="italic">
              {days} {days === 1 ? "dzień" : "dni"}
            </em>{" "}
            do matury.
          </>
        )}
      </h1>
      <div className="mt-2 text-[13px] text-ink-muted">
        Matura podstawowa · 5 maja 2026
      </div>
    </div>
  );
}
