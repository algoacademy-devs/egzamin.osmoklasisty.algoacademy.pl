"use client";

import { useMemo, useState } from "react";
import type { Task } from "@/lib/types";
import type { SelfGradeResult } from "@/lib/attempts";
import cleanedRubrics from "@/data/cleaned-rubrics-v2.json";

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
      {/* Chips — neutral idle, single green when selected (no per-value coloring per founder). */}
      <div className="flex flex-wrap gap-1.5">
        {chipValues.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setSelectedPoints(n)}
            className={[
              "flex-1 min-w-[56px] rounded-md py-3 text-[14px] font-bold transition-colors border",
              selectedPoints === n
                ? "bg-[#16a34a] text-white border-[#16a34a]"
                : "bg-white border-[#d1d1d6] text-ink dark:bg-surface dark:border-border dark:text-ink",
            ].join(" ")}
          >
            {n} pkt
          </button>
        ))}
      </div>

      {/* Rubric — group continuation lines into paragraph blocks per tier/alternative.
          Each block ends at a tier marker (`N pkt`), ALBO, or alternative bullet (`– `). */}
      <div className="text-[12.5px] leading-relaxed font-sans">
        <div className="font-bold text-ink mb-2">Zasady oceniania</div>
        {(() => {
          type Block =
            | { kind: "tier"; pts: number; text: string }
            | { kind: "albo" }
            | { kind: "alt"; text: string }
            | { kind: "para"; text: string };
          const blocks: Block[] = [];
          let buf: string[] = [];
          let bufKind: Block["kind"] | null = null;
          const flushBuf = () => {
            if (!buf.length || !bufKind) return;
            const text = buf.join(" ").trim();
            if (bufKind === "tier") {
              const m = text.match(/^(\d+)\s*pkt\s*[–\-]\s*(.+)$/);
              if (m?.[1] && m?.[2]) {
                blocks.push({ kind: "tier", pts: parseInt(m[1], 10), text: m[2] });
              }
            } else if (bufKind === "alt") {
              blocks.push({ kind: "alt", text: text.replace(/^[–\-]\s*/, "") });
            } else if (bufKind === "para") {
              blocks.push({ kind: "para", text });
            }
            buf = [];
            bufKind = null;
          };
          rubricText.split("\n").forEach((rawLine) => {
            const line = rawLine.trim();
            if (!line) {
              flushBuf();
              return;
            }
            if (/^ALBO$/i.test(line)) {
              flushBuf();
              blocks.push({ kind: "albo" });
              return;
            }
            const isTier = /^\d+\s*pkt\s*[–\-]/.test(line);
            const isAlt = /^[–\-]\s/.test(line);
            if (isTier) {
              flushBuf();
              bufKind = "tier";
              buf.push(line);
            } else if (isAlt) {
              flushBuf();
              bufKind = "alt";
              buf.push(line);
            } else {
              if (!bufKind) bufKind = "para";
              buf.push(line);
            }
          });
          flushBuf();

          return blocks.map((b, i) => {
            if (b.kind === "tier") {
              const isSelected = selectedPoints === b.pts;
              return (
                <div
                  key={i}
                  className={
                    "mt-3 " +
                    (isSelected ? "bg-emerald-50 dark:bg-[rgba(22,163,74,0.15)] -mx-2 px-2 py-1 rounded-sm" : "")
                  }
                >
                  <span className="font-bold text-ink">{b.pts} pkt</span>
                  <span className="text-ink-muted"> – {b.text}</span>
                </div>
              );
            }
            if (b.kind === "albo") {
              return (
                <div key={i} className="italic text-ink-subtle text-[11px] tracking-wide pl-3 mt-1">
                  ALBO
                </div>
              );
            }
            if (b.kind === "alt") {
              return (
                <div key={i} className="text-ink-muted pl-3">
                  – {b.text}
                </div>
              );
            }
            return (
              <div key={i} className="text-ink-muted pl-3">
                {b.text}
              </div>
            );
          });
        })()}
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

      {/* Note (optional) — collapsed by default to reduce mobile friction. */}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] text-ink-subtle hover:text-ink-muted">
          <span aria-hidden="true" className="text-[10px] transition-transform group-open:rotate-90">▶</span>
          Dodaj notatkę (opcjonalnie)
        </summary>
        <textarea
          rows={2}
          maxLength={2000}
          placeholder="Co zapamiętać?"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="mt-2 w-full rounded-md border border-[#d1d1d6] dark:border-border bg-white dark:bg-surface dark:text-ink p-2 text-[12px] resize-vertical placeholder:text-ink-subtle focus:outline-none focus:ring-1 focus:ring-[#16a34a] focus:border-[#16a34a]"
        />
      </details>

      {/* Actions — sticky at viewport bottom on mobile (no scroll-to-find).
          Padding-bottom on parent (sm:pb-0) keeps content above fixed bar.
          Desktop: inline below content. */}
      <div className="h-16 sm:h-0" aria-hidden="true" />
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-ground/95 backdrop-blur px-4 py-3 sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <div className="mx-auto flex max-w-xl gap-2">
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
    </div>
  );
}
