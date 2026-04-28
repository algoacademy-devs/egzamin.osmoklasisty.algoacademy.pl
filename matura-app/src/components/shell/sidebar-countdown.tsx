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

function daysUntil(target: Date, nowMs: number): number | null {
  const nowDay = new Date(nowMs);
  const todayUtc = Date.UTC(
    nowDay.getUTCFullYear(),
    nowDay.getUTCMonth(),
    nowDay.getUTCDate(),
  );
  const targetUtc = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    target.getUTCDate(),
  );
  const diff = targetUtc - todayUtc;
  if (diff <= 0) return 0;
  return diff / (1000 * 60 * 60 * 24);
}

export function SidebarCountdown() {
  const tick = useSyncExternalStore(subscribe, getCurrentTick, getServerTick);
  const now = tick * 1000 * 60 * 60;
  const dayspp = tick === 0 ? null : daysUntil(MATURA_PP_DATE, now);
  const dayspr = tick === 0 ? null : daysUntil(MATURA_PR_DATE, now);

  return (
    <div className="rounded-sm bg-accent-soft p-4 text-accent-ink shadow-sm ring-1 ring-accent-ink/10">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-ink/80">
        Do matury zostało
      </div>
  
      <div className="mt-3 space-y-3">
        {/* PODSTAWOWA */}
        <div className="flex items-end justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl leading-none tabular-nums">
              {dayspp === null ? "—" : dayspp}
            </span>
            <span className="text-xs font-semibold text-accent-ink/80">
              dni
            </span>
          </div>
  
          <span className="text-[11px] text-accent-ink/70">
            Podstawowa · 5 V
          </span>
        </div>
  
        {/* separator */}
        <div className="h-px w-full bg-accent-ink/10" />
  
        {/* ROZSZERZONA */}
        <div className="flex items-end justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl leading-none tabular-nums">
              {dayspr === null ? "—" : dayspr}
            </span>
            <span className="text-xs font-semibold text-accent-ink/80">
              dni
            </span>
          </div>
  
          <span className="text-[11px] text-accent-ink/70">
            Rozszerzona · 11 V
          </span>
        </div>
      </div>
    </div>
  );
}
