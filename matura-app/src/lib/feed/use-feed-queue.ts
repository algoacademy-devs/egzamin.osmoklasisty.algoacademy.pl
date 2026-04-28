"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { loadAttempts } from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import type { SubTag } from "@/lib/types";
import type { FeedTaskItem } from "./feed-task";
import { findFeedTask } from "./feed-task";
import {
  getBlockedSkipIds,
  loadHistory,
  popHistoryAfter,
  pushHistory,
  recordSkip,
} from "./feed-storage";
import { selectNextForFeed } from "./select-next-for-feed";

export interface FeedQueueState {
  currentTaskId: string | null;
  currentTask: FeedTaskItem | null;
  recentSubTagRun: number;
  canGoBack: boolean;
  canSkip: boolean;
  msUntilSkipAllowed: number;
  advance: () => void;
  back: () => void;
  skipCurrent: () => void;
  resetCardEnter: () => void;
}

const SKIP_COOLDOWN_MS = 15_000;

function pickInitial(
  tasks: FeedTaskItem[],
  initialTaskId: string | null,
): string | null {
  if (initialTaskId) return initialTaskId;
  if (tasks.length === 0) return null;

  // Client-only — caller must guard with typeof window check; localStorage
  // reads here would otherwise diverge between SSR pass and hydration.
  const attempts = loadAttempts();
  const lookup = buildTaskLookup(
    tasks.map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    })),
  );
  const elo = computeEloRatings(attempts, lookup);
  const blocked = getBlockedSkipIds(0);
  const selection = selectNextForFeed(tasks, elo, attempts, {
    recentSubTags: [],
    blockedIds: blocked,
    excludeIds: new Set(),
  });
  return selection?.taskId ?? tasks[0]?.id ?? null;
}

export function useFeedQueue(
  tasks: FeedTaskItem[],
  initialTaskId: string | null,
): FeedQueueState {
  // Hydration safety: server render and the very first client render must
  // produce identical HTML. localStorage reads in pickInitial diverge across
  // those two passes (server returns [] for attempts, client returns real
  // history). So we start with whatever the URL gave us (deterministic on
  // both sides) and let a post-mount effect run pickInitial when it's null.
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(
    initialTaskId,
  );

  useEffect(() => {
    if (currentTaskId !== null) return;
    const next = pickInitial(tasks, initialTaskId);
    if (next === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentTaskId(next);
  }, [currentTaskId, initialTaskId, tasks]);

  const [advanceCount, setAdvanceCount] = useState(0);
  const [recentSubTags, setRecentSubTags] = useState<SubTag[]>([]);
  const [now, setNow] = useState<number>(() => Date.now());

  // State (not ref) so derived `elapsed` can be read during render without
  // tripping "no ref reads in render". Hydration setState in effect is
  // intentional — disable on the line.
  const [cardEnteredAt, setCardEnteredAt] = useState<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCardEnteredAt(Date.now());
  }, [currentTaskId]);

  // Tick `now` so derived values (canSkip, msUntilSkipAllowed) re-compute.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  // Tracks tasks shown in this session so the forward-direction selector
  // doesn't keep returning the same handful — without this the Elo
  // selector picks the closest-to-rating unattempted task in the weakest
  // sub_tag every advance, and that loops a small set ([HUMAN] 2026-04-29:
  // "sa 10 zadan przy scrollowaniu, a chcemy zeby w dol caly czas lecialy
  // coraz nowe"). Capped at SHOWN_LIMIT so when the actual task pool
  // runs out we let retries through (long sessions still keep going).
  const [shownIds, setShownIds] = useState<string[]>([]);
  const SHOWN_LIMIT = 60;

  const advance = useCallback(() => {
    if (!currentTaskId) return;
    pushHistory(currentTaskId);

    const current = findFeedTask(tasks, currentTaskId);
    const newRecent: SubTag[] = current
      ? [current.sub_tag, ...recentSubTags].slice(0, 5)
      : recentSubTags;
    setRecentSubTags(newRecent);

    const nextAdvanceCount = advanceCount + 1;
    setAdvanceCount(nextAdvanceCount);

    const nextShown = [currentTaskId, ...shownIds.filter((id) => id !== currentTaskId)].slice(
      0,
      SHOWN_LIMIT,
    );
    setShownIds(nextShown);

    const attempts = loadAttempts();
    const lookup = buildTaskLookup(
      tasks.map((t) => ({
        id: t.id,
        sub_tag: t.sub_tag,
        difficulty_rating: t.difficulty_rating,
      })),
    );
    const elo = computeEloRatings(attempts, lookup);
    const blocked = getBlockedSkipIds(nextAdvanceCount);
    const exclude = new Set<string>([currentTaskId, ...nextShown]);

    const selection = selectNextForFeed(tasks, elo, attempts, {
      recentSubTags: newRecent,
      blockedIds: blocked,
      excludeIds: exclude,
    });
    if (selection) {
      setCurrentTaskId(selection.taskId);
    }
  }, [advanceCount, currentTaskId, recentSubTags, shownIds, tasks]);

  const back = useCallback(() => {
    if (!currentTaskId) return;
    const prev = popHistoryAfter(currentTaskId) ?? loadHistory()[0] ?? null;
    if (!prev || prev === currentTaskId) return;
    setCurrentTaskId(prev);
  }, [currentTaskId]);

  const skipCurrent = useCallback(() => {
    if (!currentTaskId) return;
    if (cardEnteredAt === null) return;
    if (now - cardEnteredAt < SKIP_COOLDOWN_MS) return;
    recordSkip(currentTaskId, advanceCount);
    advance();
  }, [advance, advanceCount, cardEnteredAt, currentTaskId, now]);

  const resetCardEnter = useCallback(() => {
    setCardEnteredAt(Date.now());
  }, []);

  const currentTask = currentTaskId
    ? findFeedTask(tasks, currentTaskId)
    : null;

  const canGoBack = useMemo(() => {
    if (!currentTaskId) return false;
    const history = loadHistory();
    if (history.length === 0) return false;
    const idx = history.indexOf(currentTaskId);
    if (idx < 0) return true;
    return idx < history.length - 1;
  }, [currentTaskId]);

  const elapsed = cardEnteredAt === null ? 0 : now - cardEnteredAt;
  const canSkip = elapsed >= SKIP_COOLDOWN_MS;
  const msUntilSkipAllowed = Math.max(0, SKIP_COOLDOWN_MS - elapsed);

  const recentSubTagRun = useMemo(() => {
    if (recentSubTags.length === 0) return 0;
    const head = recentSubTags[0];
    let n = 0;
    for (const s of recentSubTags) {
      if (s === head) n += 1;
      else break;
    }
    return n;
  }, [recentSubTags]);

  return {
    currentTaskId,
    currentTask,
    recentSubTagRun,
    canGoBack,
    canSkip,
    msUntilSkipAllowed,
    advance,
    back,
    skipCurrent,
    resetCardEnter,
  };
}
