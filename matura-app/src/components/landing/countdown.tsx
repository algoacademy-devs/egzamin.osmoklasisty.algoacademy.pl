"use client";

import { useSyncExternalStore } from "react";

type TimeLeft = { days: number; hours: number; minutes: number; seconds: number };

function calculateTimeLeft(target: Date, now: number): TimeLeft {
  const diff = target.getTime() - now;
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

// useSyncExternalStore subscribe — ticks the listener once per second.
function subscribe(listener: () => void) {
  const interval = setInterval(listener, 1000);
  return () => clearInterval(interval);
}

// Whole-second tick so re-renders happen once per second regardless of clock drift.
function getCurrentTick(): number {
  return Math.floor(Date.now() / 1000);
}

// Deterministic SSR snapshot — client repaints real values on first client render.
function getServerTick(): number {
  return 0;
}

export function Countdown({ target, size = "large" }: { target: Date; size?: "large" | "medium" }) {
  const tick = useSyncExternalStore(subscribe, getCurrentTick, getServerTick);
  const time: TimeLeft | null = tick === 0 ? null : calculateTimeLeft(target, tick * 1000);

  return (
    <div className="flex items-start justify-center gap-3 sm:gap-6 font-serif tabular-nums">
      <TimeUnit value={time?.days} label="dni" size={size} />
      <Separator size={size} />
      <TimeUnit value={time?.hours} label="godz" pad={2} size={size} />
      <Separator size={size} />
      <TimeUnit value={time?.minutes} label="min" pad={2} size={size} />
      <Separator size={size} />
      <TimeUnit value={time?.seconds} label="sek" pad={2} size={size} />
    </div>
  );
}

const NUMBER_SIZES = {
  large: "text-4xl sm:text-6xl md:text-7xl",
  medium: "text-3xl sm:text-4xl md:text-5xl",
} as const;

const SEPARATOR_SIZES = {
  large: "text-3xl sm:text-5xl md:text-6xl",
  medium: "text-2xl sm:text-3xl md:text-4xl",
} as const;

function TimeUnit({
  value,
  label,
  pad = 0,
  size,
}: {
  value: number | undefined;
  label: string;
  pad?: number;
  size: "large" | "medium";
}) {
  const display =
    value === undefined
      ? "—"
      : pad
        ? String(value).padStart(pad, "0")
        : String(value);

  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
      <span className={`${NUMBER_SIZES[size]} text-ink leading-none`}>{display}</span>
      <span className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-ink-subtle">
        {label}
      </span>
    </div>
  );
}

function Separator({ size }: { size: "large" | "medium" }) {
  return (
    <span
      aria-hidden="true"
      className={`${SEPARATOR_SIZES[size]} font-serif text-ink-subtle leading-none select-none pt-1`}
    >
      :
    </span>
  );
}
