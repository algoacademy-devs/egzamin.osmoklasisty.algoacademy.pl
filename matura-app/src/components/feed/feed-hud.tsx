"use client";

import { useEffect, useState } from "react";

const AUTO_KEY = "matura:feed:auto-advance:v1";

export function loadAutoAdvance(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(AUTO_KEY);
  if (raw === null) return true;
  return raw === "1";
}

function saveAutoAdvance(value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTO_KEY, value ? "1" : "0");
  } catch {
    // ignore
  }
}

function formatElapsed(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export interface FeedHudProps {
  onClose: () => void;
}

export function FeedHud({ onClose }: FeedHudProps) {
  const [startedAt] = useState<number>(() => Date.now());
  const [now, setNow] = useState<number>(() => Date.now());
  const [auto, setAuto] = useState<boolean>(() => loadAutoAdvance());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const toggleAuto = () => {
    setAuto((prev) => {
      const next = !prev;
      saveAutoAdvance(next);
      return next;
    });
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 px-3 pt-3">
      <div className="pointer-events-auto rounded-pill border border-border bg-surface px-2.5 py-1 text-[11px] tabular-nums text-ink-muted">
        {formatElapsed(now - startedAt)}
      </div>
      <div className="pointer-events-auto flex gap-2">
        <button
          type="button"
          onClick={toggleAuto}
          aria-pressed={auto}
          className={`rounded-pill border px-2.5 py-1 text-[11px] ${
            auto
              ? "border-accent-dark bg-accent-soft text-accent-ink"
              : "border-border bg-surface text-ink-muted"
          }`}
        >
          Auto: {auto ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij feed"
          className="rounded-pill border border-border bg-surface px-2.5 py-1 text-[11px] text-ink-muted hover:text-ink"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export default FeedHud;
