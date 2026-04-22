"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { extractScore } from "@/lib/score";
import { formatMegaTag } from "@/lib/task-presentation";
import ProgressBar from "@/components/ui/progress-bar";
import { ArrowRightIcon } from "@/components/ui/icons";
import type { MegaTag, TaskListItem } from "@/lib/types";
import {
  readinessTone,
  readinessToneClasses,
} from "@/components/progress/progress-summary";
import { useTargetLevel } from "@/components/progress/progress-tracker";

/**
 * Progress right sidebar — closes DESKTOP_STRUCTURAL gap 5.
 *
 * Desktop-only (≥1024 px) sticky summary paired with the main progress
 * column. Three blocks:
 *   1. Readiness big (54 px serif %, label "Gotowość", goal-mark progress bar)
 *   2. 7-day activity mini-chart (re-derives from attempts — same logic as
 *      ProgressTracker's SevenDayChart but compact)
 *   3. Plan card — "Rozwiąż zadanie z działu X" pointing to /zadania for the
 *      WEAKEST mega-tag by current mastery.
 *
 * Respects the shared `matura:target-level` localStorage key (Agent 2) so
 * sidebar, readiness hero, and mastery list stay in sync.
 */

const READINESS_GOAL = 80;

const MEGA_COLOR: Record<MegaTag, string> = {
  Algebra: "oklch(0.70 0.14 55)",
  Funkcje_i_Ciągi: "oklch(0.62 0.13 230)",
  Geometria: "oklch(0.65 0.14 155)",
  Dyskretna: "oklch(0.60 0.15 310)",
};

export interface ProgressSidebarProps {
  tasks: TaskListItem[];
  megaTags: MegaTag[];
}

export function ProgressSidebar({ tasks, megaTags }: ProgressSidebarProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );
  const level = useTargetLevel();

  const {
    readiness,
    hasAttempts,
    weekly,
    weekTotalTasks,
    weekTotalPoints,
    weakest,
  } = useMemo(() => {
    const levelTasks =
      level === "all"
        ? tasks
        : tasks.filter((t) => t.source_level === level);
    const levelTaskIds = new Set(levelTasks.map((t) => t.id));
    const levelAttempts =
      level === "all"
        ? attempts
        : attempts.filter((a) => levelTaskIds.has(a.taskId));

    // Latest attempt per task.
    const latestByTask = new Map<string, StoredAttempt>();
    for (const a of levelAttempts) {
      const existing = latestByTask.get(a.taskId);
      if (!existing || a.createdAt > existing.createdAt) {
        latestByTask.set(a.taskId, a);
      }
    }

    // Readiness (same formula as ProgressSummary).
    let awarded = 0;
    let max = 0;
    for (const a of latestByTask.values()) {
      const s = extractScore(a);
      if (s) {
        awarded += s.awarded;
        max += s.max;
      }
    }
    const readiness = max > 0 ? Math.round((awarded / max) * 100) : 0;

    // Weakest mega-tag (lowest percent). Only mega-tags with ≥1 scored
    // attempt are eligible; if none exist, we default to the first mega-tag
    // in the list so the CTA still points somewhere useful.
    const megaAgg = new Map<
      MegaTag,
      { awarded: number; max: number; attempted: number }
    >();
    for (const mega of megaTags) {
      megaAgg.set(mega, { awarded: 0, max: 0, attempted: 0 });
    }
    for (const task of levelTasks) {
      const latest = latestByTask.get(task.id);
      if (!latest) continue;
      const bucket = megaAgg.get(task.mega_tag);
      if (!bucket) continue;
      bucket.attempted += 1;
      const s = extractScore(latest);
      if (s) {
        bucket.awarded += s.awarded;
        bucket.max += s.max;
      }
    }

    let weakest: { mega: MegaTag; percent: number | null } | null = null;
    for (const [mega, b] of megaAgg) {
      if (b.max === 0) continue;
      const p = Math.round((b.awarded / b.max) * 100);
      if (!weakest || p < (weakest.percent ?? 101)) {
        weakest = { mega, percent: p };
      }
    }
    if (!weakest && megaTags.length > 0) {
      weakest = { mega: megaTags[0]!, percent: null };
    }

    // 7-day bar chart.
    const today = new Date();
    const todayMid = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    const weekly = Array.from({ length: 7 }).map((_, i) => {
      const date = new Date(todayMid);
      date.setDate(date.getDate() - (6 - i));
      return { date, tasks: 0, points: 0 };
    });
    for (const a of levelAttempts) {
      const d = new Date(a.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const dayMid = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const delta = Math.round(
        (todayMid.getTime() - dayMid.getTime()) / (24 * 60 * 60 * 1000),
      );
      if (delta < 0 || delta > 6) continue;
      const bucket = weekly[6 - delta];
      if (!bucket) continue;
      bucket.tasks += 1;
      const s = extractScore(a);
      if (s) bucket.points += s.awarded;
    }
    const dayLabels = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];
    const bars = weekly.map((b) => ({
      day: dayLabels[b.date.getDay()] ?? "",
      tasks: b.tasks,
      points: b.points,
      isToday: b.date.getTime() === todayMid.getTime(),
    }));
    const weekTotalTasks = bars.reduce((s, b) => s + b.tasks, 0);
    const weekTotalPoints = bars.reduce((s, b) => s + b.points, 0);

    return {
      readiness,
      hasAttempts: levelAttempts.length > 0,
      weekly: bars,
      weekTotalTasks,
      weekTotalPoints,
      weakest,
    };
  }, [attempts, tasks, megaTags, level]);

  const tone = hasAttempts ? readinessTone(readiness) : null;
  const toneClasses =
    tone === null
      ? {
          bg: "bg-accent-soft",
          num: "text-ink",
          pct: "text-ink-muted",
          variant: "accent" as const,
        }
      : readinessToneClasses(tone);

  const max = Math.max(1, ...weekly.map((b) => b.tasks));

  // Build suggestion href — sub=… not available at mega level, use mega param
  // to filter, plus sort=worst to land on hardest-scored tasks.
  const suggestionHref = useMemo(() => {
    // task-browser reads `mega_tag`/`sort=worst_score` param names.
    if (!weakest) return "/zadania?sort=worst_score";
    const params = new URLSearchParams();
    params.set("mega_tag", weakest.mega);
    params.set("sort", "worst_score");
    if (level !== "all") params.set("level", level);
    return `/zadania?${params.toString()}`;
  }, [weakest, level]);

  return (
    <aside
      aria-label="Podsumowanie postępu"
      className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100vh-3rem)] lg:space-y-5 lg:overflow-y-auto"
    >
      {/* Block 1: Readiness big */}
      <section
        aria-label="Gotowość"
        className={`rounded-md p-5 ${toneClasses.bg}`}
      >
        <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          Gotowość
        </div>
        <div className="mt-1 flex items-baseline gap-1">
          <span
            className={`font-serif tabular-nums leading-none ${toneClasses.num}`}
            style={{ fontSize: "54px" }}
          >
            {readiness}
          </span>
          <span className={`font-serif text-2xl ${toneClasses.pct}`}>%</span>
        </div>
        <div className="mt-3">
          <ProgressBar
            value={readiness}
            variant={toneClasses.variant}
            height="md"
            goalMarker={READINESS_GOAL}
            aria-label={`Gotowość: ${readiness}% z celu ${READINESS_GOAL}%`}
          />
        </div>
        <div className="mt-2 text-[11px] tabular-nums text-ink-muted">
          Cel: <span className="font-medium text-ink">{READINESS_GOAL}%</span>
        </div>
      </section>

      {/* Block 2: 7-day mini chart */}
      <section
        aria-label="Aktywność w ostatnich 7 dniach"
        className="rounded-md border border-border bg-surface p-4"
      >
        <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
          Ostatnie 7 dni
        </div>
        <div className="mt-3 flex h-14 items-end gap-1">
          {weekly.map((bar, i) => {
            const h = bar.tasks === 0 ? 6 : (bar.tasks / max) * 100;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-sm ${
                      bar.tasks === 0
                        ? "bg-chip"
                        : bar.isToday
                          ? "bg-accent"
                          : "bg-ink-muted"
                    }`}
                    style={{ height: `${h}%`, minHeight: 3 }}
                    title={`${bar.day}: ${bar.tasks} zadań, ${bar.points} pkt`}
                  />
                </div>
                <div
                  className={`text-[9px] tabular-nums ${
                    bar.isToday
                      ? "font-semibold text-accent-ink"
                      : "text-ink-subtle"
                  }`}
                >
                  {bar.day}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex items-baseline gap-4 border-t border-border pt-2 text-[10px] text-ink-subtle">
          <span>
            <span className="font-serif tabular-nums text-sm text-ink">
              {weekTotalTasks}
            </span>{" "}
            zadań
          </span>
          <span>
            <span className="font-serif tabular-nums text-sm text-ink">
              {weekTotalPoints}
            </span>{" "}
            pkt
          </span>
        </div>
      </section>

      {/* Block 3: Suggested next action */}
      {weakest ? (
        <section
          aria-label="Sugerowane działanie"
          className="rounded-md border border-border bg-surface p-4"
        >
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: MEGA_COLOR[weakest.mega] }}
            />
            <span>Plan</span>
          </div>
          <div className="mt-2 text-sm font-medium text-ink">
            Rozwiąż zadanie z działu{" "}
            <span className="text-accent-ink">
              {formatMegaTag(weakest.mega)}
            </span>
          </div>
          {weakest.percent !== null ? (
            <div className="mt-1 text-xs text-ink-muted tabular-nums">
              Obecne opanowanie: {weakest.percent}% — najniższe z Twoich
              działów.
            </div>
          ) : (
            <div className="mt-1 text-xs text-ink-muted">
              Zacznij od dowolnego zadania, żeby wygenerować rekomendację.
            </div>
          )}
          <Link
            href={suggestionHref}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink hover:underline"
          >
            Zobacz zadania
            <ArrowRightIcon width={14} height={14} />
          </Link>
        </section>
      ) : null}
    </aside>
  );
}
