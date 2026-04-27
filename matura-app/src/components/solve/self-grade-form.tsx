"use client";

import { useMemo, useState } from "react";
import type { Task } from "@/lib/types";
import type { SelfGradeResult } from "@/lib/attempts";
import { MathText } from "@/components/math-text";
import cleanedRubrics from "@/data/cleaned-rubrics-v2.json";

const CLEANED: Record<string, string> = cleanedRubrics as Record<string, string>;

export interface SelfGradeFormProps {
  task: Task;
  onSubmit: (result: SelfGradeResult) => void;
  onCancel: () => void;
}

export function SelfGradeForm({ task, onSubmit, onCancel }: SelfGradeFormProps) {
  if (task.max_points < 1) return null;
  return <SelfGradeFormInner task={task} onSubmit={onSubmit} onCancel={onCancel} />;
}

function SelfGradeFormInner({ task, onSubmit, onCancel }: SelfGradeFormProps) {
  const [selectedPoints, setSelectedPoints] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const chipValues = useMemo(
    () => Array.from({ length: task.max_points + 1 }, (_, i) => i),
    [task.max_points],
  );

  const rubricText = CLEANED[task.id] ?? task.grading_rubric;

  // Multi-etap tasks (29 z 222) — punkty sumują się niezależnie per etap.
  // Rubryka 20+ linii w UI = overwhelm. Default collapsed + amber notice.
  // Tight: only LINE-START etap headers count. Inline mentions like
  // „zrealizuje pierwszy etap rozwiązania" inside body text DON'T qualify.
  const isMultiEtap = useMemo(
    () => /^(Pierwszy|Drugi|Trzeci|Czwarty|Piąty|Szósty)\s+etap/im.test(rubricText),
    [rubricText],
  );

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
      {/* Chips — primary input. */}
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

      {/* Action row immediately after chips — no scroll-to-find on mobile. */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-md text-[12.5px] text-ink-subtle bg-transparent border border-[#d1d1d6] hover:bg-[#f7f7f4] dark:hover:bg-surface dark:border-border"
        >
          Anuluj
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={selectedPoints === null}
          className="flex-[1.5] py-2.5 rounded-md text-[12.5px] font-semibold text-white bg-[#16a34a] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {selectedPoints === null
            ? "Wybierz liczbę punktów"
            : `Zapisz ocenę ${selectedPoints}/${task.max_points}`}
        </button>
      </div>

      {/* Multi-etap notice — chip 0..max sums across all etaps. */}
      {isMultiEtap && (
        <div className="rounded-md border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-3 py-2 text-[11.5px] text-amber-900 dark:text-amber-200">
          <strong>Zadanie wieloetapowe</strong> — punkty sumują się z kilku etapów.
          Zaznacz <em>łączną</em> liczbę punktów. Pełny podział w PDF lub rozwiń rubrykę poniżej.
        </div>
      )}

      {/* Rubric — for single-tier shows by default, multi-etap collapsed (long). */}
      <div className="text-[12.5px] leading-relaxed font-sans">
        {isMultiEtap ? (
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 font-bold text-ink">
              <span aria-hidden="true" className="text-[10px] transition-transform group-open:rotate-90">▶</span>
              Zasady oceniania (wieloetapowe — rozwiń)
            </summary>
            <div className="mt-2">
              <RubricBody rubricText={rubricText} selectedPoints={selectedPoints} />
            </div>
          </details>
        ) : (
          <>
            <div className="font-bold text-ink mb-2">Zasady oceniania</div>
            <RubricBody rubricText={rubricText} selectedPoints={selectedPoints} />
          </>
        )}
      </div>

      {/* PDF link — escape hatch for math-heavy or multi-etap tasks. */}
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

      {/* Note (optional) — collapsed default. */}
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
    </div>
  );
}

// Rubric body — groups continuation lines into paragraph blocks per
// tier/ALBO/alternative. Selected chip's matching tier highlighted emerald.
function RubricBody({
  rubricText,
  selectedPoints,
}: {
  rubricText: string;
  selectedPoints: number | null;
}) {
  type Block =
    | { kind: "tier"; pts: number; text: string }
    | { kind: "albo" }
    | { kind: "alt"; text: string }
    | { kind: "etap"; text: string }
    | { kind: "para"; text: string };

  const blocks: Block[] = [];
  let buf: string[] = [];
  let bufKind: Block["kind"] | null = null;

  const flushBuf = () => {
    if (!buf.length || !bufKind) return;
    const text = buf.join(" ").trim();
    if (bufKind === "tier") {
      // Allow empty description — `4 pkt –` (no inline desc) renders as header,
      // followed body paragraphs render as separate continuation elements.
      const m = text.match(/^(\d+)\s*pkt\s*[–\-]\s*(.*)$/);
      if (m?.[1]) {
        blocks.push({ kind: "tier", pts: parseInt(m[1], 10), text: (m[2] ?? "").trim() });
      }
    } else if (bufKind === "alt") {
      blocks.push({ kind: "alt", text: text.replace(/^[–\-]\s*/, "") });
    } else if (bufKind === "etap") {
      blocks.push({ kind: "etap", text });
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
    const isEtap = /^(Pierwszy|Drugi|Trzeci|Czwarty|Piąty|Szósty)\s+etap/i.test(line);
    if (isEtap) {
      flushBuf();
      bufKind = "etap";
      buf.push(line);
    } else if (isTier) {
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

  return (
    <>
      {blocks.map((b, i) => {
        if (b.kind === "tier") {
          const isSelected = selectedPoints === b.pts;
          return (
            <div
              key={i}
              className={
                "mt-3 " +
                (isSelected
                  ? "bg-emerald-50 dark:bg-[rgba(22,163,74,0.15)] -mx-2 px-2 py-1 rounded-sm"
                  : "")
              }
            >
              <span className="font-bold text-ink">{b.pts} pkt</span>
              {b.text && (
                <span className="text-ink-muted">
                  {" – "}
                  <MathText text={b.text} />
                </span>
              )}
            </div>
          );
        }
        if (b.kind === "etap") {
          return (
            <div
              key={i}
              className="font-bold text-ink mt-5 first:mt-0 mb-1 text-[13px]"
            >
              <MathText text={b.text} />
            </div>
          );
        }
        if (b.kind === "albo") {
          return (
            <div
              key={i}
              className="italic text-ink-subtle text-[11px] tracking-wide pl-3 mt-1"
            >
              ALBO
            </div>
          );
        }
        if (b.kind === "alt") {
          return (
            <div key={i} className="text-ink-muted pl-3">
              {"– "}
              <MathText text={b.text} />
            </div>
          );
        }
        return (
          <div key={i} className="text-ink-muted pl-3">
            <MathText text={b.text} />
          </div>
        );
      })}
    </>
  );
}
