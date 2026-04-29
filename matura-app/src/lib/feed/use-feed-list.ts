"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { loadAttempts } from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import {
  DEFAULT_TARGET_LEVEL,
  loadTargetLevel,
  type TargetLevel,
} from "@/lib/target-level";
import type { SubTag } from "@/lib/types";
import type { FeedTaskItem } from "./feed-task";
import { findFeedTask } from "./feed-task";
import { loadHistory, pushHistory } from "./feed-storage";
import { selectNextForFeed } from "./select-next-for-feed";

// Endless feed selection state machine. Used by /trening and /trening/[id].
// The companion `useFeedListFinite` hook handles the bounded list-mode used
// by /zadania/[id] (filtered Baza zadań queue — no Elo, no auto-extend).

export interface FeedListState {
  items: FeedTaskItem[];
  currentIndex: number;
  setCurrentIndex(idx: number): void;
  /** Append next selected task to the list. No-op in finite mode after exhaust. */
  extend(): void;
  canGoBack: boolean;
  /**
   * Task IDs whose stored grade result should be restored on card mount.
   * Endless mode includes only HISTORY_PREFILL items + URL-base — these
   * are scroll-back territory the user expects to "continue from". Elo
   * picks (lookahead, extend, pickInitial-without-URL) are excluded so
   * that "Elo wrzuca po raz drugi" surfaces as a fresh attempt instead
   * of stale "Błąd…" suche info ([HUMAN] 2026-04-29). Finite mode
   * (Baza zadań) includes every item — those are explicit user picks.
   */
  restorationAllowed: Set<string>;
}

const SHOWN_LIMIT = 60;
const LOOKAHEAD = 3;
const HISTORY_PREFILL = 2;
const MAX_LIST_LENGTH = 50;

/** Bias rarely surfacing `closed_tf` tasks (~1% of corpus) so Elo + weakest-subtag selection does not starve them indefinitely. */
const CLOSED_TF_FEED_FAIRNESS_EVERY_ADVANCES = 25;

const TARGET_LEVEL_KEY = "matura:target-level";

function buildLookup(tasks: FeedTaskItem[]) {
  return buildTaskLookup(
    tasks.map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    })),
  );
}

function applyTargetLevel(
  tasks: FeedTaskItem[],
  level: TargetLevel,
): FeedTaskItem[] {
  if (level === "all") return tasks;
  return tasks.filter((t) => t.source_level === level);
}

function pickInitial(
  tasks: FeedTaskItem[],
  initialTaskId: string | null,
): string | null {
  if (initialTaskId) return initialTaskId;
  if (tasks.length === 0) return null;
  const attempts = loadAttempts();
  const elo = computeEloRatings(attempts, buildLookup(tasks));
  const selection = selectNextForFeed(tasks, elo, attempts, {
    recentSubTags: [],
    blockedIds: new Set(),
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
  const selection = selectNextForFeed(tasks, elo, attempts, {
    recentSubTags,
    blockedIds: new Set(),
    excludeIds,
  });
  if (!selection) return null;
  return findFeedTask(tasks, selection.taskId);
}

// useSyncExternalStore subscriber for the localStorage-backed target-level
// preference. The cross-tab "storage" event fires automatically; same-tab
// updates are dispatched as synthetic StorageEvents by `writeTargetLevel`.
function subscribeTargetLevel(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: StorageEvent) => {
    if (event.key !== null && event.key !== TARGET_LEVEL_KEY) return;
    callback();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

function getServerTargetLevel(): TargetLevel {
  return DEFAULT_TARGET_LEVEL;
}

export function useFeedListEndless(
  tasks: FeedTaskItem[],
  initialTaskId: string | null,
): FeedListState {
  const targetLevel = useSyncExternalStore<TargetLevel>(
    subscribeTargetLevel,
    loadTargetLevel,
    getServerTargetLevel,
  );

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
  const [hydrated, setHydrated] = useState(false);
  // Pre-seeded with the URL-base id so the first paint of FeedCardGrader
  // (before the post-hydration seed effect runs) already reads the
  // correct allowRestore=true for /trening/[id]. Other entries are
  // appended after seed build.
  const [restorationAllowed, setRestorationAllowed] = useState<Set<string>>(
    () => (initialTaskId ? new Set([initialTaskId]) : new Set()),
  );

  // Post-mount: build the real initial list (history prefill + lookahead).
  // Runs once. After this, currentIndex points to the original initialTaskId
  // (now potentially shifted by history prefill).
  useEffect(() => {
    if (hydrated) return;
    const filtered = applyTargetLevel(tasks, targetLevel);
    const baseId = items[0]?.id ?? pickInitial(filtered, initialTaskId);
    if (!baseId) {
      setHydrated(true);
      return;
    }
    // Initial card respects URL even if it doesn't match level filter
    // (sharing a PR card with someone whose target=PP should still open).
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

    // Lookahead — pick LOOKAHEAD next tasks via Elo selector, filtered by
    // target-level so the queue only proposes matching cards.
    const exclude = new Set<string>(seedItems.map((t) => t.id));
    let lastSubTag: SubTag = baseTask.sub_tag;
    for (let i = 0; i < LOOKAHEAD; i += 1) {
      const next = pickNext(filtered, exclude, [lastSubTag], 0);
      if (!next) break;
      seedItems.push(next);
      exclude.add(next.id);
      lastSubTag = next.sub_tag;
    }

    // restorationAllowed: URL-base + HISTORY_PREFILL items only.
    // Lookahead is Elo-picked → fresh on mount.
    const allowed = new Set<string>();
    if (initialTaskId) allowed.add(initialTaskId);
    prefill.forEach((t) => allowed.add(t.id));

    setItems(seedItems);
    setCurrentIndexState(prefill.length);
    setShownIds(seedItems.map((t) => t.id));
    setRestorationAllowed(allowed);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When target_level toggles after hydration, prune any not-yet-seen cards
  // ahead of the cursor that don't match. History before cursor stays
  // (already-attempted cards aren't retroactively removed).
  useEffect(() => {
    if (!hydrated) return;
    setItems((prev) => {
      if (prev.length === 0) return prev;
      const before = prev.slice(0, currentIndex + 1);
      const after = prev
        .slice(currentIndex + 1)
        .filter(
          (t) => targetLevel === "all" || t.source_level === targetLevel,
        );
      if (after.length === prev.length - currentIndex - 1) return prev;
      return [...before, ...after];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetLevel]);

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
        return idx;
      });
    },
    [items],
  );

  const extend = useCallback(() => {
    setItems((prev) => {
      if (prev.length >= MAX_LIST_LENGTH) return prev;
      const filtered = applyTargetLevel(tasks, targetLevel);
      const exclude = new Set<string>([...prev.map((t) => t.id), ...shownIds]);
      const lastTask = prev[prev.length - 1];
      const nextRecent = lastTask
        ? [lastTask.sub_tag, ...recentSubTags]
        : recentSubTags;
      const next = pickNext(filtered, exclude, nextRecent, advanceCount);
      if (!next) return prev;
      return [...prev, next];
    });
  }, [advanceCount, recentSubTags, shownIds, tasks, targetLevel]);

  const canGoBack = currentIndex > 0;

  return {
    items,
    currentIndex,
    setCurrentIndex,
    extend,
    canGoBack,
    restorationAllowed,
  };
}

/**
 * Bounded-list variant for /zadania/[id] (Baza zadań feed). Items are fixed
 * up-front by the caller (filter+sort applied client-side), no Elo selection,
 * no auto-extend. The shell appends a sentinel "end of list" card after the
 * last real item — see FeedShell for the rendering decision.
 */
export function useFeedListFinite(
  items: FeedTaskItem[],
  initialIndex: number,
): FeedListState {
  const safeInitial =
    items.length === 0
      ? 0
      : Math.max(0, Math.min(initialIndex, items.length - 1));
  const [currentIndex, setCurrentIndexState] = useState(safeInitial);

  const setCurrentIndex = useCallback((idx: number) => {
    setCurrentIndexState((prev) => (idx === prev ? prev : idx));
  }, []);

  // No-op extend — finite list never grows. Shell still calls it but the
  // identity is stable so it's cheap.
  const extend = useCallback(() => {}, []);

  const canGoBack = currentIndex > 0;

  // Baza zadań queue — every card is an explicit user pick, so all are
  // eligible for stored-result restoration (preserves /zadania flow's
  // "see your previous attempt when you revisit a task").
  const restorationAllowed = useMemo(
    () => new Set(items.map((t) => t.id)),
    [items],
  );

  return {
    items,
    currentIndex,
    setCurrentIndex,
    extend,
    canGoBack,
    restorationAllowed,
  };
}
