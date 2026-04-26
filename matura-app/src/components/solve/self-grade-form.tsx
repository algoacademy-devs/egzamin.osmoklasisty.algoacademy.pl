"use client";

import { useMemo, useState } from "react";
import type { Task } from "@/lib/types";
import type { SelfGradeResult } from "@/lib/attempts";
import cleanedRubrics from "@/data/cleaned-rubrics.json";

const CLEANED: Record<string, string> = cleanedRubrics as Record<string, string>;

export interface SelfGradeFormProps {
  task: Task;
  onSubmit: (result: SelfGradeResult) => void;
  onCancel: () => void;
}

export function SelfGradeForm({ task, onSubmit, onCancel }: SelfGradeFormProps) {
  if (task.max_points < 2) return null;
  return <SelfGradeFormInner task={task} onSubmit={onSubmit} onCancel={onCancel} />;
}

function SelfGradeFormInner({ task, onSubmit, onCancel }: SelfGradeFormProps) {
  const [selectedPoints, setSelectedPoints] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const chipValues = useMemo(
    () => Array.from({ length: task.max_points + 1 }, (_, i) => i),
    [task.max_points],
  );

  // Cleaned rubric (only "Zasady oceniania" section, math unicode → ASCII,
  // dehyphenated). Falls back to raw `task.grading_rubric` when no override.
  const rubricText = CLEANED[task.id] ?? task.grading_rubric;

  function handleSubmit() {
    if (selectedPoints === null) return;
    onSubmit({
      points_awarded: selectedPoints,
      max_points: task.max_points,
      note,
      rubric_tier_index: null,
      graded_at: new Date().toISOString(),
    });
  }

  return (
    <div className="flex flex-col gap-3 px-1">
      {/* Chips — primary input */}
      <div className="flex flex-wrap gap-1.5">
        {chipValues.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setSelectedPoints(n)}
            className={[
              "flex-1 min-w-[56px] rounded-md py-3 text-[14px] font-bold transition-colors",
              selectedPoints === n
                ? "bg-[#16a34a] text-white"
                : "bg-white border border-[#d1d1d6] text-ink dark:bg-surface dark:border-border dark:text-ink",
            ].join(" ")}
          >
            {n} pkt
          </button>
        ))}
      </div>

      {/* Rubric — only Zasady oceniania, formatted like in CKE PDF */}
      <div className="text-[12.5px] leading-relaxed font-sans">
        <div className="font-bold text-ink mb-2">Zasady oceniania</div>
        {rubricText.split("\n").map((line, i) => {
          const tierMatch = line.match(/^(\d+)\s*pkt\s*[–\-]\s*(.+)$/);
          if (tierMatch?.[1] && tierMatch?.[2]) {
            const pts = parseInt(tierMatch[1], 10);
            const isSelected = selectedPoints === pts;
            return (
              <div
                key={i}
                className={
                  "mt-2 " +
                  (isSelected ? "bg-emerald-50 dark:bg-[rgba(22,163,74,0.15)] -mx-1 px-1 rounded-sm" : "")
                }
              >
                <span className="font-bold text-ink">{pts} pkt</span>
                <span className="text-ink-muted"> – {tierMatch[2]}</span>
              </div>
            );
          }
          if (/^\s*ALBO\s*$/i.test(line)) {
            return (
              <div key={i} className="italic text-ink-subtle text-[11px] tracking-wide pl-3 pt-0.5">
                ALBO
              </div>
            );
          }
          const isAlt = /^\s*[–\-]\s/.test(line);
          return (
            <div
              key={i}
              className={"text-ink-muted " + (isAlt ? "pl-3 -indent-2" : "pl-3")}
            >
              {line || " "}
            </div>
          );
        })}
      </div>

      {/* Fallback link to original PDF — for math-heavy tasks where text extraction
          mangles fractions / column layout (no KaTeX yet). */}
      {task.pdf_urls.zasady && (
        <a
          href={task.pdf_urls.zasady}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-ink-subtle hover:text-ink-muted underline decoration-dotted self-start"
        >
          📄 Otwórz oryginalne zasady oceniania (PDF CKE)
        </a>
      )}

      {/* Note (optional) */}
      <textarea
        rows={2}
        maxLength={2000}
        placeholder="Notatka (opcjonalnie)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="w-full rounded-md border border-[#d1d1d6] dark:border-border bg-white dark:bg-surface dark:text-ink p-2 text-[12px] resize-vertical placeholder:text-ink-subtle focus:outline-none focus:ring-1 focus:ring-[#16a34a] focus:border-[#16a34a]"
      />

      {/* Actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-md text-[12.5px] text-ink-subtle bg-transparent border border-[#d1d1d6] hover:bg-[#f7f7f4] dark:hover:bg-surface"
        >
          Anuluj
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={selectedPoints === null}
          className="flex-[1.5] py-2.5 rounded-md text-[12.5px] font-semibold text-white bg-[#16a34a] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Zapisz ocenę {selectedPoints ?? "—"}/{task.max_points}
        </button>
      </div>
    </div>
  );
}
