"use client";

import { useSyncExternalStore } from "react";

// Egzamin ósmoklasisty matematyka 2026.
const EGZAMIN_DATE = new Date("2026-05-12T09:00:00+02:00");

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
  const days = tick === 0 ? null : daysUntil(EGZAMIN_DATE, now);

  return (
    <div className="rounded-sm bg-accent-soft p-4 text-accent-ink shadow-sm ring-1 ring-accent-ink/10">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-ink/80">
        Do egzaminu
      </div>

      <div className="mt-3 flex items-end justify-between">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-3xl leading-none tabular-nums">
            {days === null ? "—" : days}
          </span>
          <span className="text-xs font-semibold text-accent-ink/80">
            dni
          </span>
        </div>

        <span className="text-[11px] text-accent-ink/70">
          Matematyka · 12 V
        </span>
      </div>
    </div>
  );
}
