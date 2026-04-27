"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
} from "@/lib/attempts";
import { buildTaskLookup, computeEloRatings } from "@/lib/ratings";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import {
  formatSubTag,
  formatTaskIdentity,
  stripTaskPrefix,
} from "@/lib/task-presentation";
import {
  loadTargetLevel,
  getServerTargetLevel,
  writeTargetLevel,
  type TargetLevel,
} from "@/lib/target-level";
import type { TaskListItem } from "@/lib/types";
import { ArrowRightIcon, ChevronDownIcon } from "@/components/ui/icons";

type StudyMode = "adaptive" | "by_topic" | "by_year";

/**
 * Trening single-task view — replaces the 3-card RecommendedTaskCard +
 * WorstTopicsWidget surface. Per [HUMAN] 2026-04-27: one task at a time,
 * one primary action ("Prześlij rozwiązanie" → `/solve/[id]`), one escape
 * hatch ("Pomiń" — session-local skip set; refresh restores the full pool).
 *
 * Pick is computed via `selectNextTask` (Elo-driven, weakest-subtag-first,
 * least-recently-practiced tiebreak) on the filtered candidate pool.
 * Skips are in-memory only (Set<string>), not persisted — the student can
 * always start fresh by reloading.
 */

export interface TreningSingleTaskProps {
  tasks: TaskListItem[];
}

export function TreningSingleTask({ tasks }: TreningSingleTaskProps) {
  const attempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const targetLevel = useSyncExternalStore<TargetLevel>(
    useCallback((cb: () => void) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    }, []),
    loadTargetLevel,
    getServerTargetLevel,
  );

  const [skipped, setSkipped] = useState<Set<string>>(() => new Set());
  const [mode, setMode] = useState<StudyMode>("adaptive");
  const [topicFilter, setTopicFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const availableSubTags = useMemo(
    () => [...new Set(tasks.map((t) => t.sub_tag))].sort(),
    [tasks],
  );

  const years = useMemo(
    () => [...new Set(tasks.map((t) => t.source_year))].sort((a, b) => b - a),
    [tasks],
  );

  const pick = useMemo(() => {
    const taskLookup = buildTaskLookup(tasks);
    const eloRatings = computeEloRatings(attempts, taskLookup);
    const pool = tasks.filter((t) => {
      if (skipped.has(t.id)) return false;
      if (targetLevel !== "all" && t.source_level !== targetLevel) return false;
      if (mode === "by_topic" && topicFilter !== "all" && t.sub_tag !== topicFilter)
        return false;
      if (mode === "by_year" && yearFilter !== "all" && String(t.source_year) !== yearFilter)
        return false;
      return true;
    });
    const selectable: SelectableTask[] = pool.map((t) => ({
      id: t.id,
      sub_tag: t.sub_tag,
      difficulty_rating: t.difficulty_rating,
    }));
    const selection = selectNextTask(selectable, eloRatings, attempts);
    if (selection === null) return null;
    return pool.find((t) => t.id === selection.taskId) ?? null;
  }, [tasks, attempts, targetLevel, skipped, mode, topicFilter, yearFilter]);

  function onSkip() {
    if (!pick) return;
    setSkipped((prev) => {
      const next = new Set(prev);
      next.add(pick.id);
      return next;
    });
  }

  function onResetSkips() {
    setSkipped(new Set());
  }


  return (
    <section aria-labelledby="trening-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="trening-heading" className="sr-only">
          Trening
        </h2>
        <p className="text-sm text-ink-muted">
          {pick
            ? null
            : skipped.size > 0
              ? "Pomijasz wszystkie pasujące zadania."
              : "Brak zadań w tym poziomie."}
        </p>
        {skipped.size > 0 ? (
          <button
            type="button"
            onClick={onResetSkips}
            className="text-xs text-ink-subtle transition hover:text-ink-muted"
          >
            Pokaż pominięte ({skipped.size})
          </button>
        ) : null}
      </div>

      {/* Filter card */}
      <div className="outline outline-border rounded-md bg-surface p-4 flex flex-col gap-3">
        {/* Level */}
        <div className="flex gap-2">
          {(
            [
              { id: "PP", label: "Podstawa" },
              { id: "PR", label: "Rozszerzenie" },
            ] as { id: TargetLevel; label: string }[]
          ).map((opt) => (
            <FilterTab
              key={opt.id}
              active={targetLevel === opt.id}
              onClick={() => writeTargetLevel(opt.id)}
            >
              {opt.label}
            </FilterTab>
          ))}
        </div>

        {/* Study mode */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] uppercase text-ink-subtle">
            Tryb nauki
          </span>
          <div className="inline-flex flex-wrap gap-2">
            {(
              [
                { id: "adaptive", label: "Wybrane dla Ciebie" },
                { id: "by_topic", label: "Wg. tematu" },
                { id: "by_year", label: "Wg. lat" },
              ] as { id: StudyMode; label: string }[]
            ).map((opt) => (
              <FilterTab
                key={opt.id}
                active={mode === opt.id}
                onClick={() => setMode(opt.id)}
              >
                {opt.label}
              </FilterTab>
            ))}
          </div>
          {mode === "by_topic" && (
            <FilterSelect
              id="trening-subtag"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
            >
              <option value="all">Wszystkie tematy</option>
              {availableSubTags.map((sub) => (
                <option key={sub} value={sub}>
                  {formatSubTag(sub)}
                </option>
              ))}
            </FilterSelect>
          )}
          {mode === "by_year" && (
            <FilterSelect
              id="trening-year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="all">Wszystkie lata</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </FilterSelect>
          )}
        </div>
      </div>

      {pick ? <SingleTaskCard task={pick} onSkip={onSkip} /> : null}
    </section>
  );
}

function SingleTaskCard({
  task,
  onSkip,
}: {
  task: TaskListItem;
  onSkip: () => void;
}) {
  return (
    <div className="rounded-md border border-(--color-accent-soft) bg-surface p-5">
      <h3 className="font-serif text-xl font-semibold leading-tight text-ink sm:text-2xl">
        {formatTaskIdentity(task)}
      </h3>

      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-muted text-pretty">
        {stripTaskPrefix(task.title)}
      </p>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Link
          href={`/solve/${task.id}`}
          className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Prześlij rozwiązanie
          <ArrowRightIcon width={16} height={16} />
        </Link>
        <button
          type="button"
          onClick={onSkip}
          className="inline-flex h-12 items-center justify-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink-muted transition hover:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-6"
        >
          Pomiń
        </button>
      </div>
    </div>
  );
}

function FilterTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-w-[80px] rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
        active ? "bg-ink text-surface" : "text-ink-muted hover:bg-ink/5"
      }`}
    >
      {children}
    </button>
  );
}

function FilterSelect({
  id,
  value,
  onChange,
  children,
}: {
  id: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={onChange}
        className="appearance-none min-h-8 border border-border rounded-full px-2 pr-8 py-1.5 text-xs"
      >
        {children}
      </select>
      <ChevronDownIcon
        width={14}
        height={14}
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
      />
    </div>
  );
}

export default TreningSingleTask;
