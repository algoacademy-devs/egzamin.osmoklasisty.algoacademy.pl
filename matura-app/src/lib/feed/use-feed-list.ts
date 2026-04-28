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
  pushHistory,
  recordSkip,
} from "./feed-storage";
import { selectNextForFeed } from "./select-next-for-feed";

// Indexed-list variant of the feed queue, suitable for a CSS scroll-snap
// container that mounts multiple cards at once. Replaces useFeedQueue
// (single-card model). Selection logic (Elo + recent-subtag streak +
// shown-set + skip cooldown) preserved 1:1.

export interface FeedListState {
  items: FeedTaskItem[];
  currentIndex: number;
  setCurrentIndex(idx: number): void;
  /** Append next selected task to the list. No-op if already extended. */
  extend(): void;
  skipCurrent(): void;
  canGoBack: boolean;
  canSkip: boolean;
  msUntilSkipAllowed: number;
  recentSubTagRun: number;
}

const SKIP_COOLDOWN_MS = 15_000;
const SHOWN_LIMIT = 60;
const LOOKAHEAD = 3;
const HISTORY_PREFILL = 2;
const MAX_LIST_LENGTH = 50;

/** Bias rarely surfacing `closed_tf` tasks (~1% of corpus) so Elo + weakest-subtag selection does not starve them indefinitely. */
const CLOSED_TF_FEED_FAIRNESS_EVERY_ADVANCES = 25;

function buildLookup(tasks: FeedTaskItem[]) {
  return buildTaskLookup(
    tasks.map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    })),
  );
}

function pickInitial(
  tasks: FeedTaskItem[],
  initialTaskId: string | null,
): string | null {
  if (initialTaskId) return initialTaskId;
  if (tasks.length === 0) return null;
  const attempts = loadAttempts();
  const elo = computeEloRatings(attempts, buildLookup(tasks));
  const blocked = getBlockedSkipIds(0);
  const selection = selectNextForFeed(tasks, elo, attempts, {
    recentSubTags: [],
    blockedIds: blocked,
    excludeIds: new Set(),
  });
  return selection?.taskId ?? tasks[0]?.id ?? null;
}

function pickNext(
  tasks: FeedTaskItem[],
  excludeIds: Set<string>,
  recentSubTags: SubTag[],
  advanceCount: number,
): FeedTaskItem | null {
  const attempts = loadAttempts();
  const attemptedIds = new Set(attempts.map((a) => a.taskId));

  if (
    advanceCount > 0 &&
    advanceCount % CLOSED_TF_FEED_FAIRNESS_EVERY_ADVANCES === 0
  ) {
    const tfPool = tasks
      .filter(
        (t) =>
          t.task_type === "closed_tf" &&
          !excludeIds.has(t.id) &&
          !attemptedIds.has(t.id),
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    if (tfPool.length > 0) {
      return tfPool[0] ?? null;
    }
  }

  const elo = computeEloRatings(attempts, buildLookup(tasks));
  const blocked = getBlockedSkipIds(advanceCount);
  const selection = selectNextForFeed(tasks, elo, attempts, {
    recentSubTags,
    blockedIds: blocked,
    excludeIds,
  });
  if (!selection) return null;
  return findFeedTask(tasks, selection.taskId);
}

export function useFeedList(
  tasks: FeedTaskItem[],
  initialTaskId: string | null,
): FeedListState {
  // SSR/hydration safety: first render must be deterministic. Start with
  // [initialTaskId] only (URL is the same on both passes); a post-mount
  // effect prepends LS history and appends lookahead.
  const [items, setItems] = useState<FeedTaskItem[]>(() => {
    if (!initialTaskId) return [];
    const t = findFeedTask(tasks, initialTaskId);
    return t ? [t] : [];
  });
  const [currentIndex, setCurrentIndexState] = useState(0);
  const [advanceCount, setAdvanceCount] = useState(0);
  const [recentSubTags, setRecentSubTags] = useState<SubTag[]>([]);
  const [shownIds, setShownIds] = useState<string[]>([]);
  const [cardEnteredAt, setCardEnteredAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [hydrated, setHydrated] = useState(false);

  // Post-mount: build the real initial list (history prefill + lookahead).
  // Runs once. After this, currentIndex points to the original initialTaskId
  // (now potentially shifted by history prefill).
  useEffect(() => {
    if (hydrated) return;
    const baseId = items[0]?.id ?? pickInitial(tasks, initialTaskId);
    if (!baseId) {
      setHydrated(true);
      return;
    }
    const baseTask = findFeedTask(tasks, baseId);
    if (!baseTask) {
      setHydrated(true);
      return;
    }

    // History prefill — most-recent first in LS, oldest first in display
    // order (so back-scroll surfaces them in time order).
    const history = loadHistory()
      .filter((id) => id !== baseId)
      .slice(0, HISTORY_PREFILL);
    const prefill = history
      .map((id) => findFeedTask(tasks, id))
      .filter((t): t is FeedTaskItem => Boolean(t))
      .reverse();

    const seedItems: FeedTaskItem[] = [...prefill, baseTask];

    // Lookahead — pick LOOKAHEAD next tasks via Elo selector.
    const exclude = new Set<string>(seedItems.map((t) => t.id));
    let lastSubTag: SubTag = baseTask.sub_tag;
    for (let i = 0; i < LOOKAHEAD; i += 1) {
      const next = pickNext(tasks, exclude, [lastSubTag], 0);
      if (!next) break;
      seedItems.push(next);
      exclude.add(next.id);
      lastSubTag = next.sub_tag;
    }

    setItems(seedItems);
    setCurrentIndexState(prefill.length);
    setShownIds(seedItems.map((t) => t.id));
    setHydrated(true);
    setCardEnteredAt(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // `now` ticker for canSkip / msUntilSkipAllowed derivation.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const setCurrentIndex = useCallback(
    (idx: number) => {
      setCurrentIndexState((prev) => {
        if (idx === prev) return prev;
        const movedForward = idx > prev;
        if (movedForward) {
          const prevTaskId = items[prev]?.id;
          if (prevTaskId) pushHistory(prevTaskId);
          setAdvanceCount((c) => c + 1);
          const prevTask = items[prev];
          if (prevTask) {
            setRecentSubTags((rs) => [prevTask.sub_tag, ...rs].slice(0, 5));
          }
          const newId = items[idx]?.id;
          if (newId) {
            setShownIds((s) =>
              [newId, ...s.filter((id) => id !== newId)].slice(0, SHOWN_LIMIT),
            );
          }
        }
        setCardEnteredAt(Date.now());
        return idx;
      });
    },
    [items],
  );

  const extend = useCallback(() => {
    setItems((prev) => {
      if (prev.length >= MAX_LIST_LENGTH) return prev;
      const exclude = new Set<string>([...prev.map((t) => t.id), ...shownIds]);
      const lastTask = prev[prev.length - 1];
      const nextRecent = lastTask
        ? [lastTask.sub_tag, ...recentSubTags]
        : recentSubTags;
      const next = pickNext(tasks, exclude, nextRecent, advanceCount);
      if (!next) return prev;
      return [...prev, next];
    });
  }, [advanceCount, recentSubTags, shownIds, tasks]);

  const skipCurrent = useCallback(() => {
    if (cardEnteredAt === null) return;
    if (now - cardEnteredAt < SKIP_COOLDOWN_MS) return;
    const currentTask = items[currentIndex];
    if (!currentTask) return;
    recordSkip(currentTask.id, advanceCount);
    // Replace the NEXT item (or append if at end) with a fresh selection
    // so that snap-scrolling forward lands on something other than what
    // the user just skipped past.
    setItems((prev) => {
      const exclude = new Set<string>([
        ...prev.map((t) => t.id),
        ...shownIds,
        currentTask.id,
      ]);
      const replacement = pickNext(
        tasks,
        exclude,
        [currentTask.sub_tag, ...recentSubTags],
        advanceCount + 1,
      );
      if (!replacement) return prev;
      const nextItems = [...prev];
      const replaceIdx = currentIndex + 1;
      if (replaceIdx < nextItems.length) {
        nextItems[replaceIdx] = replacement;
      } else {
        nextItems.push(replacement);
      }
      return nextItems;
    });
  }, [
    advanceCount,
    cardEnteredAt,
    currentIndex,
    items,
    now,
    recentSubTags,
    shownIds,
    tasks,
  ]);

  const canGoBack = currentIndex > 0;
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
    items,
    currentIndex,
    setCurrentIndex,
    extend,
    skipCurrent,
    canGoBack,
    canSkip,
    msUntilSkipAllowed,
    recentSubTagRun,
  };
}
