"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "framer-motion";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { findFeedTask } from "@/lib/feed/feed-task";
import {
  clearHistoryIfFreshEntry,
  isBgSeen,
  markBgSeen,
} from "@/lib/feed/feed-storage";
import { useFeedQueue } from "@/lib/feed/use-feed-queue";
import { useKeyboardNavigation } from "@/lib/feed/use-swipe-navigation";
import { useBackgroundGrading } from "@/lib/feed/use-background-grading";
import { FeedCard } from "@/components/feed/feed-card";
import { loadAutoAdvance } from "@/components/feed/feed-hud";
import { FeedRailActions } from "@/components/feed/feed-rail-actions";
import { FeedOnboardingOverlay } from "@/components/feed/feed-onboarding-overlay";

// Module-level guard: clearHistoryIfFreshEntry runs once per JS module load.
// Within a tab session, sessionStorage flag also gates the actual clear so
// remounts (HMR / route navigation) are no-ops.
let _sessionInitialized = false;
function ensureSessionInit(): void {
  if (_sessionInitialized) return;
  _sessionInitialized = true;
  clearHistoryIfFreshEntry();
}

export interface FeedShellProps {
  tasks: FeedTaskItem[];
  /**
   * Logged-in user id from the SSO cookie, or null for anon. Anon users
   * hitting the AI photo flow get a RegistrationPromptModal instead of
   * a file picker (Q5 [HUMAN] 2026-04-28).
   */
  userId: string | null;
}

// Swipe commit: requires a minimum drag distance (anti-accidental) AND
// either a longer distance OR a velocity past the floor. Single OR over
// distance/velocity (the previous shape) felt inconsistent — a fast
// 30px flick advanced, a slow 60px drag did not. Combining keeps the
// floor predictable while still letting flicks land. [HUMAN] 2026-04-29
// across five rounds: "sam dobierz, troche za czuly troche za malo".
//
// Round 6 (2026-04-29 iOS pass): real iOS finger flicks land 15-40px at
// 200-300 px/s — desktop-tuned 40/90/300 made flicks feel dead. Lowered
// to 20/60/200. Desktop wheel/trackpad has its own accumulator (100px
// trigger + 600ms lock — see WHEEL_TRIGGER_PX/WHEEL_LOCK_MS), so this
// only changes touch-drag behaviour.
const SWIPE_MIN_PX = 20;
const SWIPE_DISTANCE_PX = 60;
const SWIPE_VELOCITY = 200;
// Tinder-style "intensity escape" gesture: a fast strong pull DOWN
// dismisses the whole feed and surfaces the host page's bottom nav
// ([HUMAN] 2026-04-29: "scrollnac w dol szybciutko co powoduje
// otworzenie dolnego navbaru"). Threshold deliberately well above
// SWIPE_VELOCITY so casual back-nav flicks don't trigger exit.
const DISMISS_VELOCITY = 900;
const DISMISS_DISTANCE_PX = 180;
// Auto-advance dwell — 2s felt rushed, students didn't have time to read
// the result chip before the card swept off ([HUMAN] dev-feedback
// 2026-04-29). 4s gives a beat to register the score.
const AUTO_ADVANCE_MS = 4000;

type ExitDirection = "up" | "down" | null;

export function FeedShell({ tasks, userId }: FeedShellProps) {
  ensureSessionInit();

  const router = useRouter();
  const searchParams = useSearchParams();
  const initialFromUrl = searchParams.get("t");
  const initialTaskId =
    initialFromUrl && findFeedTask(tasks, initialFromUrl)
      ? initialFromUrl
      : null;

  const queue = useFeedQueue(tasks, initialTaskId);
  const [exit, setExit] = useState<ExitDirection>(null);
  const [hasResultForCurrent, setHasResultForCurrent] = useState(false);
  // Bottom pill is an onboarding hint — show on the very first card
  // only, hide as soon as the user does a swipe ([HUMAN] 2026-04-29:
  // "co najwyzej na samym poczatku, nie pozniej").
  const [hintConsumed, setHintConsumed] = useState(false);
  // Grader's current phase — used to hide right-rail Save/Skip/Share
  // during interactive grading ([HUMAN] 2026-04-29: "ikonka po prawej
  // stronie nie powinna sie tam pojawiac przy ocenianiu samodzielnie").
  const [graderPhase, setGraderPhase] = useState<
    "intro" | "capture" | "grading-bg" | "self-grade" | "result"
  >("intro");
  const autoTimerRef = useRef<number | null>(null);

  // Q1 [HUMAN]: AI grading runs in background. The bottom-pill grows
  // a dot when an off-screen task finishes so the user knows there's
  // a result to swipe back to. Toast was removed per dev-feedback
  // ("w trybie feed uczenia sie") — kept the dot, dropped the modal.
  const bg = useBackgroundGrading();
  const [unseenBg, setUnseenBg] = useState<boolean>(false);

  const dragY = useMotionValue(0);
  const dragOpacity = useTransform(dragY, [-200, 0, 200], [0.4, 1, 0.4]);

  // Reset per-card state when card changes — legitimate state-from-prop
  // reset; alternative (key on a child wrapper) would need restructuring.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasResultForCurrent(false);
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, [queue.currentTaskId]);

  // Cleanup pending auto-advance on unmount.
  useEffect(() => {
    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
      }
    };
  }, []);

  // Toggle body.feed-active so globals.css can hide the global
  // AttemptToast (shell, forbidden path) while the feed is mounted.
  // Inline <style> in layout.tsx didn't ship reliably; this guarantees
  // the rule is in the bundled stylesheet via PostCSS.
  useEffect(() => {
    document.body.classList.add("feed-active");
    return () => {
      document.body.classList.remove("feed-active");
    };
  }, []);

  // BG grading event handler — fires whenever any task transitions in the
  // module-singleton store. Off-screen task done/error → flip the unseen
  // dot so the bottom hint pill grows its accent marker until the user
  // swipes back. Current task is irrelevant here; its grader handles
  // its own state via subscribe.
  useEffect(() => {
    if (!bg.lastEvent) return;
    const { taskId, state } = bg.lastEvent;
    if (state.status !== "done" && state.status !== "error") return;
    if (taskId === queue.currentTaskId) return;
    const task = findFeedTask(tasks, taskId);
    if (!task) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnseenBg(true);
  }, [bg.lastEvent, queue.currentTaskId, tasks]);

  // Mark current card as seen — clears the unseen-dot when user lands on
  // a previously-graded BG task.
  useEffect(() => {
    if (!queue.currentTaskId) return;
    if (!isBgSeen(queue.currentTaskId)) {
      // mark only if it was actually completed in BG; cheap idempotent op
      markBgSeen(queue.currentTaskId);
    }
    // recompute dot — if any unseen BG result remains across history,
    // keep the dot. We approximate by clearing on every navigation; the
    // toast already alerted the user, the dot is just a quiet reminder.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnseenBg(false);
  }, [queue.currentTaskId]);

  const handleAdvance = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setHintConsumed(true);
    queue.advance();
  }, [queue]);

  const handleBack = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setHintConsumed(true);
    queue.back();
  }, [queue]);

  // Auto-advance policy [HUMAN] 2026-04-28: only advance when student hits
  // max points. Anything below max = stay on the card, let them dwell on the
  // mistake / partial. Unifies closed (ABCD/3-digit) + self-grade + AI.
  const handleSolved = useCallback(
    ({ isMax }: { isMax: boolean }) => {
      setHasResultForCurrent(true);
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
    onDown: queue.canGoBack ? handleBack : undefined,
    onEscape: () => router.push("/"),
  });

  // Desktop wheel/trackpad navigation. Wheel events fire inside whatever
  // scrollable the cursor is over; we only treat one as an advance/back
  // signal when the inner scrollable has actually hit its edge in that
  // direction (so the rubric / image stem still scrolls normally first).
  // Accumulates deltaY past WHEEL_TRIGGER_PX before firing once, then
  // locks for WHEEL_LOCK_MS to prevent a single big trackpad gesture
  // from auto-scrolling through 3 cards.
  const wheelAccumRef = useRef(0);
  const wheelLockedRef = useRef(false);
  const wheelResetTimerRef = useRef<number | null>(null);
  const WHEEL_TRIGGER_PX = 100;
  const WHEEL_LOCK_MS = 600;

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (wheelLockedRef.current) return;

      const dy = e.deltaY;
      if (dy === 0) return;

      // Find the nearest ancestor with overflow-y-auto/scroll. If it can
      // still scroll in the direction of the wheel, defer — the browser
      // will scroll it normally and we don't accumulate.
      let node: HTMLElement | null = e.target as HTMLElement;
      while (node && node !== e.currentTarget) {
        const style = window.getComputedStyle(node);
        const overflowY = style.overflowY;
        if (overflowY === "auto" || overflowY === "scroll") {
          const atTop = node.scrollTop <= 0;
          const atBottom =
            node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
          if (dy > 0 && !atBottom) return;
          if (dy < 0 && !atTop) return;
          break;
        }
        node = node.parentElement;
      }

      wheelAccumRef.current += dy;
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
      }, 250);

      const accum = wheelAccumRef.current;
      if (accum >= WHEEL_TRIGGER_PX) {
        wheelAccumRef.current = 0;
        wheelLockedRef.current = true;
        handleAdvance();
        window.setTimeout(() => {
          wheelLockedRef.current = false;
        }, WHEEL_LOCK_MS);
      } else if (accum <= -WHEEL_TRIGGER_PX && queue.canGoBack) {
        wheelAccumRef.current = 0;
        wheelLockedRef.current = true;
        handleBack();
        window.setTimeout(() => {
          wheelLockedRef.current = false;
        }, WHEEL_LOCK_MS);
      }
    },
    [handleAdvance, handleBack, queue.canGoBack],
  );

  // Sync URL with current task — back/refresh resumes the same card.
  useEffect(() => {
    if (!queue.currentTaskId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("t") === queue.currentTaskId) return;
    url.searchParams.set("t", queue.currentTaskId);
    window.history.replaceState({}, "", url.toString());
  }, [queue.currentTaskId]);

  const handleDragEnd = (
    _event: PointerEvent | MouseEvent | TouchEvent,
    info: PanInfo,
  ) => {
    const dy = info.offset.y;
    const vy = info.velocity.y;

    // dy negative = drag upward = "advance to next". Two conditions:
    //   1. moved at least SWIPE_MIN_PX (anti-accidental graze), AND
    //   2. either past SWIPE_DISTANCE_PX or fast (vy past floor)
    const swipedUp =
      dy < -SWIPE_MIN_PX && (dy < -SWIPE_DISTANCE_PX || vy < -SWIPE_VELOCITY);
    const swipedDown =
      dy > SWIPE_MIN_PX && (dy > SWIPE_DISTANCE_PX || vy > SWIPE_VELOCITY);
    // Strong fast pull-down → dismiss feed entirely, regardless of
    // canGoBack. Checked BEFORE swipedDown so it pre-empts back-nav.
    const dismissed = dy > DISMISS_DISTANCE_PX && vy > DISMISS_VELOCITY;

    if (dismissed) {
      router.push("/");
      return;
    }

    if (swipedUp) {
      setExit("up");
      window.setTimeout(() => {
        handleAdvance();
        setExit(null);
        dragY.set(0);
      }, 180);
      return;
    }

    if (swipedDown && queue.canGoBack) {
      setExit("down");
      window.setTimeout(() => {
        handleBack();
        setExit(null);
        dragY.set(0);
      }, 180);
      return;
    }

    dragY.set(0);
  };

  const exitY =
    exit === null
      ? 0
      : exit === "up"
        ? -(typeof window === "undefined" ? 800 : window.innerHeight)
        : typeof window === "undefined"
          ? 800
          : window.innerHeight;

  const handleShare = async () => {
    if (!queue.currentTask) return;
    // Deep-link to the feed UX with the current card pre-selected.
    // FeedShell reads `?t=<id>` on mount and starts the queue from
    // that task — recipient lands on the same card the sharer saw,
    // but inside the feed (not on /task/[id]).
    const url = `${window.location.origin}/cwicz/feed?t=${encodeURIComponent(queue.currentTask.id)}`;
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `Projekt Matura: zadanie ${queue.currentTask.number}`,
          url,
        });
        return;
      } catch {
        // User cancelled or unsupported — fall through to clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore — share simply unavailable on this device.
    }
  };

  return (
    <div
      data-feed-overlay="true"
      // h-dvh + explicit inset for iOS Safari — `fixed inset-0` alone uses
      // 100vh, which on mobile Safari includes the dynamically-collapsing
      // toolbar so the bottom of the feed gets pushed under it. dvh tracks
      // the actual visible viewport height and stays correct as the bar
      // shows/hides ([HUMAN] 2026-04-29: scroll widoczny na iOS).
      className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col overflow-hidden bg-ground"
      onWheel={handleWheel}
    >
      {/* HUD removed per [HUMAN] 2026-04-29 ("by default nie powinno
          byc tego timera, przycisku auto oraz x"). Escape via keyboard
          (Esc), browser back, or the bottom nav on host pages. Auto-
          advance still defaults true via loadAutoAdvance(). */}

      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/* Phone-width column on desktop ([HUMAN] 2026-04-29: "na
            desktopie buttony nie powinny byc szerokie na sama strone").
            mx-auto centers; max-w-md (~28rem) caps. Mobile viewports
            are narrower so the cap is a no-op. Centering wrapper is
            non-motion so it never fights framer's transform. */}
        <div className="absolute inset-0 mx-auto w-full max-w-md">
          <AnimatePresence mode="wait" initial={false}>
            {queue.currentTask ? (
              <motion.div
                key={queue.currentTask.id}
                className="absolute inset-0 flex flex-col touch-none"
              style={{ y: dragY, opacity: dragOpacity }}
              drag="y"
              dragElastic={0.1}
              dragMomentum={false}
              onDragEnd={handleDragEnd}
              initial={{ y: 60, opacity: 0 }}
              animate={
                exit === null
                  ? { y: 0, opacity: 1 }
                  : { y: exitY, opacity: 0, transition: { duration: 0.18 } }
              }
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
            >
              <FeedCard
                task={queue.currentTask}
                userId={userId}
                onSolved={handleSolved}
                onAdvance={handleAdvance}
                onPhaseChange={setGraderPhase}
              />
            </motion.div>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-ink-muted">
              Ładowanie feed&hellip;
            </div>
          )}
        </AnimatePresence>

          {queue.currentTask &&
            (graderPhase === "intro" || graderPhase === "result") && (
              <FeedRailActions
                taskId={queue.currentTask.id}
                showAfterSubmit={hasResultForCurrent}
                canSkip={queue.canSkip}
                onSkip={queue.skipCurrent}
                onShare={handleShare}
              />
            )}
        </div>
      </div>

      {(!hintConsumed || unseenBg) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <span className="relative rounded-pill bg-ground/80 px-2 text-[11px] text-ink-subtle backdrop-blur-sm">
            {hintConsumed
              ? ""
              : queue.canGoBack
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

      {/* FeedBgToast was here ("Zadanie X: N/M pkt" after BG grade
          completes for an off-screen card). Removed per [HUMAN]
          2026-04-29: w trybie feed nauki nie chcemy modali ze stanem
          oceniania. Dot indicator on the bottom hint pill stays as
          the subtle "wróć po wynik" signal. */}

      <FeedOnboardingOverlay />
    </div>
  );
}

export default FeedShell;
