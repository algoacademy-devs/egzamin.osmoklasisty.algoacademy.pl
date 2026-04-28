"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { findFeedTask } from "@/lib/feed/feed-task";
import {
  clearHistoryIfFreshEntry,
  isBgSeen,
  markBgSeen,
} from "@/lib/feed/feed-storage";
import {
  useFeedListEndless,
  useFeedListFinite,
  type FeedListState,
} from "@/lib/feed/use-feed-list";
import { useKeyboardNavigation } from "@/lib/feed/use-swipe-navigation";
import { useBackgroundGrading } from "@/lib/feed/use-background-grading";
import { FeedCard } from "@/components/feed/feed-card";
import { FeedEndCard } from "@/components/feed/feed-end-card";
import { loadAutoAdvance } from "@/components/feed/feed-hud";
import { FeedRailActions } from "@/components/feed/feed-rail-actions";
import { FeedOnboardingOverlay } from "@/components/feed/feed-onboarding-overlay";
import { FeedbackPopover } from "@/components/feedback/feedback-widget";

// Module-level guard: clearHistoryIfFreshEntry runs once per JS module
// load. The sessionStorage flag inside it makes remounts (HMR / route
// nav) no-ops within a tab session.
let _sessionInitialized = false;
function ensureSessionInit(): void {
  if (_sessionInitialized) return;
  _sessionInitialized = true;
  clearHistoryIfFreshEntry();
}

// Auto-advance dwell after a max-points result. 4s gives the student a
// beat to register the score before the card sweeps off ([HUMAN]
// dev-feedback 2026-04-29).
const AUTO_ADVANCE_MS = 4000;

// IntersectionObserver threshold for "this is the active card". snap-y
// mandatory + snap-always guarantees only one card meets ≥0.6 at a time.
const ACTIVE_THRESHOLD = 0.6;

export type FeedShellSource =
  | {
      mode: "endless";
      /** Full task corpus — selector picks from this each step. */
      tasks: FeedTaskItem[];
      /** Optional URL-pinned starting card (`/trening/[id]` or `?t=`). */
      initialTaskId: string | null;
    }
  | {
      mode: "list";
      /** Pre-ordered finite list (filter+sort applied by caller). */
      items: FeedTaskItem[];
      /** Index of the card the user clicked on in Baza zadań. */
      initialIndex: number;
      /** Where the "Zmień filtr" CTA on the end-card sends them back to. */
      bazaHref: string;
      /** Pathname for URL sync (rewrites `${pathname}/{taskId}` on snap). */
      basePath: string;
    };

export interface FeedShellProps {
  source: FeedShellSource;
  /**
   * Logged-in user id from the SSO cookie, or null for anon. Anon users
   * hitting the AI photo flow get a RegistrationPromptModal instead of
   * a file picker (Q5 [HUMAN] 2026-04-28).
   */
  userId: string | null;
}

export function FeedShell({ source, userId }: FeedShellProps) {
  ensureSessionInit();

  const router = useRouter();
  const searchParams = useSearchParams();

  // Endless mode honours `?t=` (deep-link / share-link). List mode ignores
  // it because the caller already passed an explicit `initialIndex` from
  // the route param.
  const endlessInitial =
    source.mode === "endless"
      ? source.initialTaskId ??
        (searchParams.get("t") &&
        findFeedTask(source.tasks, searchParams.get("t") as string)
          ? searchParams.get("t")
          : null)
      : null;

  // Hooks must run unconditionally on every render — call both, use one.
  const endlessList = useFeedListEndless(
    source.mode === "endless" ? source.tasks : [],
    endlessInitial,
  );
  const finiteList = useFeedListFinite(
    source.mode === "list" ? source.items : [],
    source.mode === "list" ? source.initialIndex : 0,
  );
  const list: FeedListState = source.mode === "endless" ? endlessList : finiteList;

  const containerRef = useRef<HTMLDivElement>(null);
  const autoTimerRef = useRef<number | null>(null);
  // Guards initial scroll: we want to jump to the URL-pointed card without
  // animation, but only on first paint after hydration.
  const initialScrollDoneRef = useRef(false);

  // Onboarding hint pill — show on the very first card only, hide as soon
  // as the user navigates ([HUMAN] 2026-04-29).
  const [hintConsumed, setHintConsumed] = useState(false);
  // Grader's current phase — used to hide right-rail Save/Skip/Share
  // during interactive grading ([HUMAN] 2026-04-29).
  const [graderPhase, setGraderPhase] = useState<
    "intro" | "capture" | "grading-bg" | "self-grade" | "result"
  >("intro");

  const bg = useBackgroundGrading();
  const [unseenBg, setUnseenBg] = useState(false);

  // "Daj znać" popover state — owned here because the trigger lives in the
  // right-rail (FeedRailActions) but the popover should sit above the feed
  // overlay and persist across card scrolls. The triggerRef is passed down
  // so the popover's click-outside handler can exclude trigger clicks.
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const feedbackTriggerRef = useRef<HTMLButtonElement>(null);

  const currentTask = list.items[list.currentIndex] ?? null;
  // List mode appends a synthetic end-card at index === items.length.
  const isOnEndCard =
    source.mode === "list" && list.currentIndex >= list.items.length;
  const totalSnapCells =
    source.mode === "list" ? list.items.length + 1 : list.items.length;

  // Programmatic scroll helper — used by keyboard nav, auto-advance, and
  // the "Następne zadanie" button bubbled up from FeedCardGrader.
  const scrollToIndex = useCallback((idx: number, smooth = true) => {
    const container = containerRef.current;
    if (!container) return;
    const target = container.children[idx] as HTMLElement | undefined;
    if (!target) return;
    target.scrollIntoView({
      behavior: smooth ? "smooth" : "instant",
      block: "start",
    });
  }, []);

  // Initial scroll: if URL ?t= maps to a non-zero index after hydration
  // (history prefill prepended cards before the URL target), jump there
  // without animation so the user lands on the requested card.
  useEffect(() => {
    if (initialScrollDoneRef.current) return;
    if (totalSnapCells === 0) return;
    initialScrollDoneRef.current = true;
    if (list.currentIndex !== 0) {
      requestAnimationFrame(() => scrollToIndex(list.currentIndex, false));
    }
  }, [list.currentIndex, totalSnapCells, scrollToIndex]);

  // IntersectionObserver — detect active card based on viewport ratio.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.intersectionRatio < ACTIVE_THRESHOLD) continue;
          const idxStr = (entry.target as HTMLElement).dataset.feedIndex;
          if (!idxStr) continue;
          const idx = Number(idxStr);
          if (Number.isNaN(idx)) continue;
          list.setCurrentIndex(idx);
        }
      },
      { root: container, threshold: [0, ACTIVE_THRESHOLD, 1] },
    );
    container
      .querySelectorAll<HTMLElement>("[data-feed-index]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // setCurrentIndex identity is stable enough; we re-observe whenever
    // the items array length changes (new card mounted via extend).
  }, [list, totalSnapCells]);

  // Toggle body.feed-active so globals.css can hide the global
  // AttemptToast while the feed is mounted. Inline <style> in layout.tsx
  // didn't ship reliably; this guarantees the rule is in the bundled
  // stylesheet via PostCSS.
  useEffect(() => {
    document.body.classList.add("feed-active");
    return () => {
      document.body.classList.remove("feed-active");
    };
  }, []);

  // BG grading dot — flip unseen indicator when an off-screen task
  // completes so the bottom hint pill grows its accent marker.
  useEffect(() => {
    if (!bg.lastEvent) return;
    const { taskId, state } = bg.lastEvent;
    if (state.status !== "done" && state.status !== "error") return;
    if (taskId === currentTask?.id) return;
    if (!list.items.some((t) => t.id === taskId)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnseenBg(true);
  }, [bg.lastEvent, currentTask?.id, list.items]);

  // Per-card state reset + BG-seen marker on currentIndex change.
  useEffect(() => {
    if (!currentTask) return;
    if (!isBgSeen(currentTask.id)) markBgSeen(currentTask.id);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnseenBg(false);
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, [currentTask]);

  // Cleanup pending auto-advance on unmount.
  useEffect(() => {
    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
      }
    };
  }, []);

  // URL sync — back/refresh resumes the same card.
  // Endless: rewrites `?t=<id>` on the same pathname (`/trening` or
  // `/trening/<id>`). List mode: replaces the path itself to
  // `${basePath}/<id>` so refresh keeps the user on the active card.
  useEffect(() => {
    if (!currentTask) return;
    if (typeof window === "undefined") return;
    if (source.mode === "endless") {
      const url = new URL(window.location.href);
      if (url.searchParams.get("t") === currentTask.id) return;
      url.searchParams.set("t", currentTask.id);
      window.history.replaceState({}, "", url.toString());
      return;
    }
    // list mode
    const expected = `${source.basePath}/${currentTask.id}`;
    if (window.location.pathname === expected) return;
    const search = window.location.search;
    window.history.replaceState({}, "", `${expected}${search}`);
  }, [currentTask, source]);

  // Auto-extend lookahead when within 2 cards of the end (endless only —
  // finite list's extend is a no-op).
  useEffect(() => {
    if (source.mode !== "endless") return;
    if (list.items.length === 0) return;
    if (list.currentIndex >= list.items.length - 2) {
      list.extend();
    }
  }, [list, list.currentIndex, list.items.length, source.mode]);

  const handleAdvance = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setHintConsumed(true);
    scrollToIndex(list.currentIndex + 1);
  }, [list.currentIndex, scrollToIndex]);

  const handleBack = useCallback(() => {
    if (!list.canGoBack) return;
    setHintConsumed(true);
    scrollToIndex(list.currentIndex - 1);
  }, [list.canGoBack, list.currentIndex, scrollToIndex]);

  // Auto-advance policy [HUMAN] 2026-04-28: only advance when student
  // hits max points. Anything below max = stay on the card.
  const handleSolved = useCallback(
    ({ isMax }: { isMax: boolean }) => {
      if (!isMax) return;
      if (!loadAutoAdvance()) return;
      autoTimerRef.current = window.setTimeout(() => {
        handleAdvance();
      }, AUTO_ADVANCE_MS);
    },
    [handleAdvance],
  );

  useKeyboardNavigation({
    onUp: handleAdvance,
    onDown: list.canGoBack ? handleBack : undefined,
    onEscape: () =>
      router.push(source.mode === "list" ? source.bazaHref : "/zadania"),
  });

  const handleClose = useCallback(() => {
    router.push(source.mode === "list" ? source.bazaHref : "/zadania");
  }, [router, source]);

  const handleShare = async () => {
    if (!currentTask) return;
    const shareTarget =
      source.mode === "list"
        ? `${window.location.origin}${source.basePath}/${encodeURIComponent(currentTask.id)}`
        : `${window.location.origin}/trening?t=${encodeURIComponent(currentTask.id)}`;
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `Projekt Matura: zadanie ${currentTask.number}`,
          url: shareTarget,
        });
        return;
      } catch {
        // User cancelled or unsupported — fall through to clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(shareTarget);
    } catch {
      // ignore
    }
  };

  const handleOpenFeedback = useCallback(() => {
    setFeedbackOpen((prev) => !prev);
  }, []);

  const handleCloseFeedback = useCallback(() => {
    setFeedbackOpen(false);
  }, []);

  return (
    <div data-feed-overlay="true" className="fixed inset-0 z-50 bg-ground">
      {/* Native scroll-snap container. iOS Safari handles vertical pans
          natively here — no JS gesture handler claims pointer events,
          so inner stem / rubric scrollers can also work without
          conflict (browser-native scroll all the way down).
          h-dvh tracks the visible viewport so the bottom card never
          gets pushed under iOS Safari's collapsing toolbar. */}
      <div
        ref={containerRef}
        className="h-dvh snap-y snap-mandatory overflow-y-scroll overscroll-none"
      >
        {list.items.map((task, idx) => {
          const isActive = idx === list.currentIndex;
          // Rail + pill render on EVERY card (not gated by isActive) so
          // each instance physically scrolls with its parent snap-card
          // during a swipe transition. If we only mounted the active
          // card's rail, the IntersectionObserver 0.6 crossover would
          // unmount/remount it mid-swipe — a visible "appear/disappear"
          // flicker instead of smooth co-scroll. On the active card, we
          // additionally hide the rail while the grader is in
          // capture/grading-bg/self-grade phases (matching the prior
          // behaviour). Non-active cards show the rail unconditionally —
          // they don't have an interactive grader open by definition.
          const railHiddenForGrader =
            isActive && graderPhase !== "intro" && graderPhase !== "result";
          const showHintPill = !hintConsumed || unseenBg;
          return (
            <div
              key={`${task.id}-${idx}`}
              data-feed-index={idx}
              className="relative h-dvh w-full snap-start snap-always"
            >
              <div className="mx-auto flex h-full w-full max-w-md flex-col">
                <FeedCard
                  task={task}
                  userId={userId}
                  position={
                    source.mode === "list"
                      ? { index: idx + 1, total: list.items.length }
                      : null
                  }
                  onSolved={isActive ? handleSolved : undefined}
                  onAdvance={isActive ? handleAdvance : undefined}
                  onPhaseChange={isActive ? setGraderPhase : undefined}
                  onClose={handleClose}
                />
              </div>
              {!railHiddenForGrader && (
                <FeedRailActions
                  // Trigger ref attaches only to the active card's rail
                  // so the popover's click-outside check resolves to a
                  // single, on-screen button.
                  feedbackTriggerRef={
                    isActive ? feedbackTriggerRef : undefined
                  }
                  onOpenFeedback={handleOpenFeedback}
                  onShare={handleShare}
                />
              )}
              {showHintPill && (
                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                  <span className="relative rounded-pill bg-ground/80 px-2 text-[11px] text-ink-subtle backdrop-blur-sm">
                    {hintConsumed
                      ? ""
                      : list.canGoBack
                        ? "↑ wstecz · ↓ następne"
                        : "↓ następne"}
                    {unseenBg && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-accent"
                      />
                    )}
                  </span>
                </div>
              )}
            </div>
          );
        })}
        {source.mode === "list" && (
          <div
            data-feed-index={list.items.length}
            className="relative h-dvh w-full snap-start snap-always"
          >
            <div className="mx-auto flex h-full w-full max-w-md flex-col">
              <FeedEndCard
                total={list.items.length}
                bazaHref={source.bazaHref}
              />
            </div>
          </div>
        )}
      </div>

      {/* Feedback popover stays at overlay level (above the scroll
          container) so it floats over whichever card is active and
          doesn't get clipped by snap-card overflow. */}
      <FeedbackPopover
        open={feedbackOpen}
        onClose={handleCloseFeedback}
        triggerRef={feedbackTriggerRef}
      />

      <FeedOnboardingOverlay />
    </div>
  );
}

export default FeedShell;
