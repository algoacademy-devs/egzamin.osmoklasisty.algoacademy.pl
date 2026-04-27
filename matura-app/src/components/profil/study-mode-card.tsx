"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import {
  loadStudyMode,
  getServerStudyMode,
  writeStudyMode,
  loadTopicFilter,
  writeTopicFilter,
  loadYearFilter,
  writeYearFilter,
  type StudyMode,
} from "@/lib/study-mode";
import { formatSubTag } from "@/lib/task-presentation";
import type { SubTag } from "@/lib/types";

const MODES: Array<{ id: StudyMode; label: string }> = [
  { id: "adaptive", label: "Wybrane dla Ciebie" },
  { id: "by_topic", label: "Wg. tematu" },
  { id: "by_year", label: "Wg. lat" },
];

export function StudyModeCard({
  availableSubTags,
  years,
}: {
  availableSubTags: SubTag[];
  years: number[];
}) {
  const mode = useSyncExternalStore(
    useCallback((cb: () => void) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    }, []),
    loadStudyMode,
    getServerStudyMode,
  );

  const [topicFilter, setTopicFilter] = useState<string>(() =>
    loadTopicFilter(),
  );
  const [yearFilter, setYearFilter] = useState<string>(() => loadYearFilter());

  function handleModeChange(next: StudyMode) {
    writeStudyMode(next);
  }

  function handleTopicChange(next: string) {
    setTopicFilter(next);
    writeTopicFilter(next);
  }

  function handleYearChange(next: string) {
    setYearFilter(next);
    writeYearFilter(next);
  }

  return (
    <div className="mt-4 rounded-md border border-border bg-surface px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
        Tryb nauki
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {MODES.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleModeChange(opt.id)}
            className={`min-w-[80px] rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
              mode === opt.id
                ? "bg-ink text-surface"
                : "text-ink-muted hover:bg-ink/5"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {mode === "by_topic" && (
        <div className="relative mt-3">
          <select
            value={topicFilter}
            onChange={(e) => handleTopicChange(e.target.value)}
            className="appearance-none min-h-8 border border-border rounded-full px-3 pr-8 py-1.5 text-xs bg-surface"
          >
            <option value="all">Wszystkie tematy</option>
            {availableSubTags.map((sub) => (
              <option key={sub} value={sub}>
                {formatSubTag(sub)}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            width={14}
            height={14}
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
          />
        </div>
      )}

      {mode === "by_year" && (
        <div className="relative mt-3">
          <select
            value={yearFilter}
            onChange={(e) => handleYearChange(e.target.value)}
            className="appearance-none min-h-8 border border-border rounded-full px-3 pr-8 py-1.5 text-xs bg-surface"
          >
            <option value="all">Wszystkie lata</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            width={14}
            height={14}
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
          />
        </div>
      )}
    </div>
  );
}
