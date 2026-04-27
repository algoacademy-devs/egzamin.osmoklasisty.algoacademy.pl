"use client";

import { useSyncExternalStore } from "react";

// Matura matematyka 2026 — same date constants as src/app/page.tsx.
// Duplicated intentionally: the landing page owns them as a freestanding copy,
// this card needs a single-number display. Keeping the source-of-truth here
// co-located avoids a cross-imports coupling between shell and landing.
const MATURA_PP_DATE = new Date("2026-05-05T09:00:00+02:00");
const MATURA_PR_DATE = new Date("2026-05-11T09:00:00+02:00");

function subscribe(listener: () => void) {
  // Re-ticks every hour — day number changes at most once per day, hourly is
  // plenty and avoids a setInterval(1000) for a static-looking card.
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

export function SidebarCountdown() {
  const tick = useSyncExternalStore(subscribe, getCurrentTick, getServerTick);
  const now = tick * 1000 * 60 * 60;
  const dayspp = tick === 0 ? null : daysUntil(MATURA_PP_DATE, now);
  const dayspr = tick === 0 ? null : daysUntil(MATURA_PR_DATE, now);

  return (
    <div className="rounded-md bg-accent-soft px-3.5 py-3 text-accent-ink">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent-ink">
        Do matury zostało
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-serif text-2xl leading-none tabular-nums">
          {dayspp === null ? "—" : dayspp}
        </span>
        <span className="text-xs text-accent-ink">dni</span>
      </div>
      <div className="mt-1 text-[11px] text-accent-ink">Matura podstawowa · 5 V</div>
      <div className="mt-2 border-t border-accent-ink/20 pt-2">
        <div className="flex items-baseline gap-1.5">
          <span className="font-serif text-2xl leading-none tabular-nums">
            {dayspr === null ? "—" : dayspr}
          </span>
          <span className="text-xs text-accent-ink">dni</span>
        </div>
        <div className="mt-1 text-[11px] text-accent-ink">Matura rozszerzona · 11 V</div>
      </div>
    </div>
  );
}
