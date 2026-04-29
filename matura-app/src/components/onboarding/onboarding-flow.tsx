"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FeedCard } from "@/components/feed/feed-card";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { markOnboarded } from "@/lib/onboarding-state";
import { OnboardingIntroCard } from "./onboarding-intro-card";
import { OnboardingRegisterCard } from "./onboarding-register-card";

const ACTIVE_THRESHOLD = 0.6;

export interface OnboardingFlowProps {
  /** First task — easy ABCD, instant grade. */
  abcdTask: FeedTaskItem;
  /** Second task — easy open, anon may submit one AI photo grade. */
  openTask: FeedTaskItem;
  /** Logged-in user id from SSO cookie, or null for anon. */
  userId: string | null;
}

export function OnboardingFlow({
  abcdTask,
  openTask,
  userId,
}: OnboardingFlowProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const cards: Array<"intro" | "abcd" | "open" | "register"> = [
    "intro",
    "abcd",
    "open",
    "register",
  ];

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

  const skipToBaza = useCallback(() => {
    markOnboarded();
    router.push("/zadania");
  }, [router]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.intersectionRatio < ACTIVE_THRESHOLD) continue;
          const idxStr = (entry.target as HTMLElement).dataset.onbIndex;
          if (!idxStr) continue;
          const idx = Number(idxStr);
          if (Number.isNaN(idx)) continue;
          setActiveIndex(idx);
        }
      },
      { root: container, threshold: [0, ACTIVE_THRESHOLD, 1] },
    );
    container
      .querySelectorAll<HTMLElement>("[data-onb-index]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Mark onboarded once the visitor reaches the register card so a
  // refresh on /onboarding doesn't loop them through the intro flow
  // again. They still land on /onboarding if they hit the URL directly,
  // but at least the modal-style "first-time" gate elsewhere honours it.
  useEffect(() => {
    if (activeIndex === cards.length - 1) {
      markOnboarded();
    }
  }, [activeIndex, cards.length]);

  // Keyboard nav for desktop testing — feed parity, not the primary path.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        scrollToIndex(Math.min(activeIndex + 1, cards.length - 1));
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        scrollToIndex(Math.max(activeIndex - 1, 0));
      } else if (e.key === "Escape") {
        e.preventDefault();
        skipToBaza();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, cards.length, scrollToIndex, skipToBaza]);

  // Hide global feedback widget while onboarding is mounted (matches
  // feed-active body class trick).
  useEffect(() => {
    document.body.classList.add("feed-active");
    return () => {
      document.body.classList.remove("feed-active");
    };
  }, []);

  const advance = useCallback(() => {
    scrollToIndex(Math.min(activeIndex + 1, cards.length - 1));
  }, [activeIndex, cards.length, scrollToIndex]);

  return (
    <div data-feed-overlay="true" className="fixed inset-0 z-50 bg-ground">
      <div
        ref={containerRef}
        className="h-dvh snap-y snap-mandatory overflow-y-scroll overscroll-none"
      >
        <div
          data-onb-index={0}
          className="relative h-dvh w-full snap-start snap-always"
        >
          <div className="mx-auto flex h-full w-full max-w-md flex-col">
            <OnboardingIntroCard onAdvance={advance} />
          </div>
          <ProgressDots total={cards.length} active={activeIndex} />
        </div>

        <div
          data-onb-index={1}
          className="relative h-dvh w-full snap-start snap-always"
        >
          <div className="mx-auto flex h-full w-full max-w-md flex-col">
            <FeedCard
              task={abcdTask}
              userId={userId}
              position={null}
              allowRestore
              onAdvance={advance}
              onClose={skipToBaza}
              closeLabel="Pomiń"
            />
          </div>
          <ProgressDots total={cards.length} active={activeIndex} />
        </div>

        <div
          data-onb-index={2}
          className="relative h-dvh w-full snap-start snap-always"
        >
          <div className="mx-auto flex h-full w-full max-w-md flex-col">
            <FeedCard
              task={openTask}
              userId={userId}
              position={null}
              allowRestore
              onAdvance={advance}
              onClose={skipToBaza}
              closeLabel="Pomiń"
            />
          </div>
          <ProgressDots total={cards.length} active={activeIndex} />
        </div>

        <div
          data-onb-index={3}
          className="relative h-dvh w-full snap-start snap-always"
        >
          <div className="mx-auto flex h-full w-full max-w-md flex-col">
            <OnboardingRegisterCard alreadyLoggedIn={userId !== null} />
          </div>
          <ProgressDots total={cards.length} active={activeIndex} />
        </div>
      </div>
    </div>
  );
}

function ProgressDots({ total, active }: { total: number; active: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={[
            "h-1 rounded-pill transition-all",
            i === active
              ? "w-6 bg-accent"
              : i < active
                ? "w-3 bg-ink-muted/60"
                : "w-3 bg-border",
          ].join(" ")}
        />
      ))}
    </div>
  );
}

export default OnboardingFlow;
