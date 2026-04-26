"use client";

import { useMemo, useState } from "react";
import type { Task } from "@/lib/types";
import type { SelfGradeResult } from "@/lib/attempts";
import { parseTieredRubric } from "@/lib/grading-rubric-parser";

export interface SelfGradeFormProps {
  task: Task;
  onSubmit: (result: SelfGradeResult) => void;
  onCancel: () => void;
}

export function SelfGradeForm({ task, onSubmit, onCancel }: SelfGradeFormProps) {
  // Guard: caller should gate on !isInstantGrade, but be defensive here too.
  if (task.max_points < 2) {
    console.warn(
      "[SelfGradeForm] called with max_points < 2 — this should be gated by the parent. Rendering nothing.",
    );
    return null;
  }

  return <SelfGradeFormInner task={task} onSubmit={onSubmit} onCancel={onCancel} />;
}

// Split inner component so hooks are always called unconditionally (the early
// return above is at the outer shell level, not inside a hook-using function).
function SelfGradeFormInner({ task, onSubmit, onCancel }: SelfGradeFormProps) {
  const [selectedPoints, setSelectedPoints] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const tiers = useMemo(
    () => parseTieredRubric(task.grading_rubric, task.max_points),
    [task.grading_rubric, task.max_points],
  );

  // Build tier lookup: points → description (for chip subtitles).
  const tierByPoints = useMemo(() => {
    if (!tiers) return null;
    const map = new Map<number, string>();
    for (const tier of tiers) {
      map.set(tier.points, tier.description);
    }
    return map;
  }, [tiers]);

  // Answer hint: solution_short → answer_key → top parsed tier (max pkt).
  // Returns null when none of the fallbacks yield a non-empty string.
  const answerHint = useMemo(() => {
    const sol = task.solution_short?.trim();
    if (sol) return { label: "POPRAWNA ODPOWIEDŹ", body: sol };
    const ans = task.answer_key?.trim();
    if (ans) return { label: "POPRAWNA ODPOWIEDŹ", body: ans };
    const topTier = tiers?.[0];
    if (topTier && topTier.points === task.max_points) {
      return { label: "PEŁNE ROZWIĄZANIE (MAX PKT)", body: topTier.description };
    }
    return null;
  }, [task.solution_short, task.answer_key, tiers, task.max_points]);

  // Chip values: 0 .. max_points inclusive.
  const chipValues = useMemo(
    () => Array.from({ length: task.max_points + 1 }, (_, i) => i),
    [task.max_points],
  );

  const noteLength = note.length;
  const noteValid = noteLength >= 20;
  const canSubmit = selectedPoints !== null && noteValid;

  function handleSubmit() {
    if (selectedPoints === null) return;
    if (!noteValid) return;

    const tierIdx = tiers ? tiers.findIndex((t) => t.points === selectedPoints) : -1;

    onSubmit({
      points_awarded: selectedPoints,
      max_points: task.max_points,
      note,
      rubric_tier_index: tierIdx >= 0 ? tierIdx : null,
      graded_at: new Date().toISOString(),
    });
  }

  function handleNoteChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    setNote(event.target.value);
  }

  return (
    <div className="flex flex-col gap-3 px-1">
      {/* Header */}
      <div className="text-[11px] font-semibold tracking-wide text-[#c2410c] uppercase">
        Ocena samodzielna
      </div>

      {/* Answer hint box: solution_short → answer_key → top parsed tier */}
      {answerHint !== null && (
        <div
          className={[
            "rounded-md border px-3 py-2",
            "bg-emerald-50 border-emerald-200 text-emerald-900",
            "dark:bg-[rgba(52,199,89,0.15)] dark:border-[rgba(52,199,89,0.3)] dark:text-[#6ee08e]",
          ].join(" ")}
        >
          <div className="text-[9.5px] font-semibold uppercase tracking-wide opacity-60 mb-0.5">
            {answerHint.label}
          </div>
          <div className="text-[13px]">{answerHint.body}</div>
        </div>
      )}

      {/* Chip section label */}
      <div className="text-[11px] font-semibold tracking-[0.04em] text-ink-subtle uppercase mt-1">
        Ile punktów sobie dajesz?
      </div>

      {/* Point chips */}
      <div className="flex flex-wrap gap-1.5">
        {chipValues.map((n) => {
          const isSelected = selectedPoints === n;
          const tierDesc = tierByPoints?.get(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => setSelectedPoints(n)}
              className={[
                "flex-1 min-w-[56px] rounded-md py-3 flex flex-col items-center justify-center",
                "text-[14px] font-bold transition-colors",
                isSelected
                  ? "bg-[#16a34a] text-white border border-[#16a34a] shadow-[0_1px_3px_rgba(22,163,74,0.3)]"
                  : "bg-white border border-[#d1d1d6] text-ink dark:bg-surface dark:border-border dark:text-ink",
              ].join(" ")}
            >
              <span>{n} pkt</span>
              {tierDesc && (
                <span
                  className={[
                    "text-[10px] font-medium opacity-85 max-w-full overflow-hidden",
                    "text-ellipsis whitespace-nowrap px-1 mt-0.5",
                  ].join(" ")}
                  title={tierDesc}
                >
                  {tierDesc}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Rubric section */}
      {tiers !== null ? (
        <>
          {/* Clean tier list when parser succeeded */}
          <div className="text-[11px] font-semibold tracking-[0.04em] text-ink-subtle uppercase">
            Punktacja CKE
          </div>
          <div className="flex flex-col gap-1">
            {[...tiers].reverse().map((tier) => {
              const isSelected = selectedPoints === tier.points;
              return (
                <div
                  key={tier.points}
                  className={[
                    "flex items-baseline gap-2 rounded-sm px-2 py-1 text-[12px] leading-relaxed transition-colors",
                    isSelected
                      ? "bg-emerald-50 text-emerald-900 dark:bg-[rgba(52,199,89,0.15)] dark:text-[#6ee08e]"
                      : "text-ink",
                  ].join(" ")}
                >
                  <span className="w-14 shrink-0 font-bold tabular-nums text-right">
                    {tier.points} pkt
                  </span>
                  <span className="text-ink-muted">{tier.description}</span>
                </div>
              );
            })}
          </div>
          {/* Collapsed full rubric for curious users */}
          <details className="group rounded-sm border border-border">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[11px] text-ink-subtle hover:text-ink">
              <span
                aria-hidden="true"
                className="text-[10px] transition-transform group-open:rotate-90"
              >
                ▶
              </span>
              Pełna rubryka CKE
            </summary>
            <div className="border-t border-border px-3 py-2">
              <pre className="whitespace-pre-wrap font-sans text-[11px] leading-snug text-ink-muted">
                {task.grading_rubric}
              </pre>
            </div>
          </details>
        </>
      ) : (
        /* Parser failed — single collapsed details, no section label */
        <details className="group rounded-sm border border-border">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[11px] text-ink-subtle hover:text-ink">
            <span
              aria-hidden="true"
              className="text-[10px] transition-transform group-open:rotate-90"
            >
              ▶
            </span>
            Pokaż rubrykę CKE (długi tekst)
          </summary>
          <div className="border-t border-border px-3 py-2 max-h-[200px] overflow-y-auto">
            <pre className="whitespace-pre-wrap font-sans text-[11px] leading-snug text-ink-muted">
              {task.grading_rubric}
            </pre>
          </div>
        </details>
      )}

      {/* Note section label */}
      <div className="flex items-baseline gap-1.5">
        <span className="text-[11px] font-semibold tracking-[0.04em] text-ink-subtle uppercase">
          Krótka notatka
        </span>
        <span className="text-[10px] text-ink-subtle opacity-70">(min 20 znaków)</span>
      </div>

      {/* Textarea */}
      <textarea
        rows={3}
        maxLength={2000}
        placeholder="Co poszło dobrze / co zapamiętać?"
        value={note}
        onChange={handleNoteChange}
        className={[
          "w-full rounded-md border p-2 text-[12px] resize-vertical",
          "bg-white border-[#d1d1d6]",
          "dark:bg-surface dark:border-border dark:text-ink",
          "placeholder:text-ink-subtle placeholder:opacity-50",
          "focus:outline-none focus:ring-1 focus:ring-[#16a34a] focus:border-[#16a34a]",
        ].join(" ")}
      />

      {/* Character counter */}
      <div className="flex justify-end">
        {noteValid ? (
          <span className="text-[10.5px] tabular-nums text-emerald-600">
            {noteLength}/20 ✓
          </span>
        ) : (
          <span className="text-[10.5px] tabular-nums text-amber-500">
            {noteLength}/20
          </span>
        )}
      </div>

      {/* Action row */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={[
            "flex-1 py-2.5 rounded-md text-[12.5px] text-ink-subtle",
            "bg-transparent border border-[#d1d1d6]",
            "hover:bg-[#f7f7f4] dark:hover:bg-surface transition-colors",
          ].join(" ")}
        >
          Anuluj
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className={[
            "flex-[1.5] py-2.5 rounded-md text-[12.5px] font-semibold text-white",
            "bg-[#16a34a] border-none",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "transition-opacity",
          ].join(" ")}
        >
          Zapisz ocenę {selectedPoints !== null ? selectedPoints : "—"}/{task.max_points}
        </button>
      </div>
    </div>
  );
}
