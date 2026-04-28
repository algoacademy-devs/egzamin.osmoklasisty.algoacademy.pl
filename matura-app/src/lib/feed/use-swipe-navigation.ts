"use client";

import { useEffect, type RefObject } from "react";

const SWIPE_THRESHOLD_PX = 60;

export interface UseSwipeNavigationOptions {
  ref: RefObject<HTMLElement | null>;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  enabled?: boolean;
}

export function useSwipeNavigation({
  ref,
  onSwipeUp,
  onSwipeDown,
  enabled = true,
}: UseSwipeNavigationOptions): void {
  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;

    let startY: number | null = null;
    let startX: number | null = null;
    let pointerId: number | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      // Only react to primary pointer; ignore mouse-right etc.
      if (e.button !== 0 && e.pointerType === "mouse") return;
      // Skip when target is interactive — buttons / inputs handle their own
      // gestures. Keeps "tap to pick A" from accidentally swiping.
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          "button, input, textarea, select, a, [role='button']",
        )
      ) {
        return;
      }
      startY = e.clientY;
      startX = e.clientX;
      pointerId = e.pointerId;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      if (startY === null || startX === null) return;

      const dy = e.clientY - startY;
      const dx = e.clientX - startX;

      startY = null;
      startX = null;
      pointerId = null;

      // Only treat as swipe if vertical motion dominates and crosses threshold.
      if (Math.abs(dy) < SWIPE_THRESHOLD_PX) return;
      if (Math.abs(dx) > Math.abs(dy)) return;

      if (dy < 0) onSwipeUp?.();
      else onSwipeDown?.();
    };

    const handlePointerCancel = () => {
      startY = null;
      startX = null;
      pointerId = null;
    };

    el.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      el.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [enabled, onSwipeDown, onSwipeUp, ref]);
}

export interface UseKeyboardNavigationOptions {
  onUp?: () => void;
  onDown?: () => void;
  /**
   * Escape closes / exits the feed. Wired here because we removed the
   * visible HUD with the X button per [HUMAN] 2026-04-29 — Esc is the
   * only desktop exit hatch (mobile users get browser back swipe).
   */
  onEscape?: () => void;
  enabled?: boolean;
}

export function useKeyboardNavigation({
  onUp,
  onDown,
  onEscape,
  enabled = true,
}: UseKeyboardNavigationOptions): void {
  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        onDown?.();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        onUp?.();
      } else if (e.key === "Escape") {
        onEscape?.();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled, onDown, onEscape, onUp]);
}
