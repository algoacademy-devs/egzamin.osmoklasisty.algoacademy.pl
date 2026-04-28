"use client";

import { useSyncExternalStore } from "react";

type TimeLeft = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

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

function subscribe(listener: () => void) {
  const interval = setInterval(listener, 1000);
  return () => clearInterval(interval);
}

function getCurrentTick(): number {
  return Math.floor(Date.now() / 1000);
}

function getServerTick(): number {
  return 0;
}

export function CountdownLine({ target }: { target: Date }) {
  const tick = useSyncExternalStore(subscribe, getCurrentTick, getServerTick);
  const time = tick === 0 ? null : calculateTimeLeft(target, tick * 1000);

  if (!time) {
    return <span className="tabular-nums text-ink-subtle">— · — · —</span>;
  }

  return (
    <span className="tabular-nums">
      {time.days} dni · {String(time.hours).padStart(2, "0")} godz ·{" "}
      {String(time.minutes).padStart(2, "0")} min
    </span>
  );
}

export function Countdown({
  target,
  size = "large",
}: {
  target: Date;
  size?: "large" | "medium";
}) {
  const tick = useSyncExternalStore(subscribe, getCurrentTick, getServerTick);
  const time = tick === 0 ? null : calculateTimeLeft(target, tick * 1000);

  return (
    <div className="w-full flex items-baseline justify-center gap-3 sm:gap-6 font-serif tabular-nums">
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
  large: "text-5xl sm:text-6xl md:text-7xl",
  medium: "text-3xl sm:text-4xl md:text-5xl",
} as const;

const SEPARATOR_SIZES = {
  large: "text-5xl sm:text-6xl md:text-7xl",
  medium: "text-3xl sm:text-4xl md:text-5xl",
} as const;

function TimeUnit({
  value,
  label,
  pad = 2,
  size,
}: {
  value: number | undefined;
  label: string;
  pad?: number;
  size: "large" | "medium";
}) {
  const display =
    value === undefined ? "—".repeat(pad) : String(value).padStart(pad, "0");

  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2 leading-none">
      <div
        className={`${NUMBER_SIZES[size]} text-ink leading-none flex justify-center`}
        style={{ width: `${pad}ch` }}
      >
        {display.split("").map((char, i) => (
          <span key={i} className="inline-flex w-[1ch] justify-center">
            {char}
          </span>
        ))}
      </div>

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
      className={`${SEPARATOR_SIZES[size]} font-serif text-ink/70 select-none leading-none`}
    >
      :
    </span>
  );
}
