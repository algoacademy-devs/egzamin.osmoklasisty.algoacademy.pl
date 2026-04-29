"use client";

import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import { CloseIcon } from "@/components/ui/icons";
import { MathText } from "@/components/math-text";

export interface FeedCardResultDetailsProps {
  result: NormalizedGradeResult;
  onClose: () => void;
}

// Bottom-sheet-style detail view that swaps into the same card-bottom region
// as the self-grade rubric. Mirrors `FeedCardInputSelfGrade` layout: header
// row with eyebrow label + visible X (CloseIcon) returning to the result
// view, then a single bounded scroll region containing per-criterion AI
// reasoning, key mistake, listed errors / strengths, and overall rationale.
//
// Triggered only on AI-graded results (`source === "ai-photo"`) — instant
// and self-grade results don't carry AI commentary worth surfacing here.
export function FeedCardResultDetails({
  result,
  onClose,
}: FeedCardResultDetailsProps) {
  const {
    summary,
    keyMistake,
    criteria,
    mistakesFound,
    strengths,
    scoreRationale,
    matchedRubricClause,
    extractedSolution,
  } = result;

  const hasAnything =
    Boolean(summary) ||
    Boolean(keyMistake) ||
    criteria.length > 0 ||
    mistakesFound.length > 0 ||
    strengths.length > 0 ||
    Boolean(scoreRationale) ||
    Boolean(matchedRubricClause) ||
    Boolean(extractedSolution);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 pb-4 sm:px-8">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold uppercase tracking-wide text-ink-subtle">
          Komentarz AI
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij szczegóły oceny"
          className="-mr-1 -my-1 p-1.5 text-ink-muted transition-colors hover:text-ink"
        >
          <CloseIcon width={22} height={22} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-sm border border-border bg-surface px-3 py-3 text-[13px] leading-relaxed">
        {hasAnything ? (
          <div className="space-y-4">
            {summary ? (
              <Section label="Podsumowanie">
                <MathText text={summary} />
              </Section>
            ) : null}

            {keyMistake ? (
              <Section label="Kluczowy błąd">
                <MathText text={keyMistake} />
              </Section>
            ) : null}

            {criteria.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-ink-muted">
                  Kryteria oceny
                </p>
                <ul className="space-y-1.5">
                  {criteria.map((c, i) => (
                    <li
                      key={i}
                      className="rounded-sm border border-border bg-chip/40 px-3 py-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-ink">
                          {c.criterion ? (
                            <MathText text={c.criterion} />
                          ) : (
                            "—"
                          )}
                        </span>
                        {typeof c.points === "number" ? (
                          <span className="shrink-0 tabular-nums font-medium text-ink">
                            {c.points} pkt
                          </span>
                        ) : null}
                      </div>
                      {c.explanation ? (
                        <p className="mt-1 text-[12px] text-ink-muted">
                          <MathText text={c.explanation} />
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {mistakesFound.length > 0 ? (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-ink-muted">Błędy</p>
                <ul className="list-disc list-inside space-y-0.5">
                  {mistakesFound.map((m, i) => (
                    <li key={i} className="text-ink">
                      <MathText text={m} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {strengths.length > 0 ? (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-ink-muted">
                  Co było dobrze
                </p>
                <ul className="list-disc list-inside space-y-0.5">
                  {strengths.map((s, i) => (
                    <li key={i} className="text-ink">
                      <MathText text={s} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {scoreRationale ? (
              <Section label="Uzasadnienie punktacji">
                <MathText text={scoreRationale} />
              </Section>
            ) : null}

            {matchedRubricClause ? (
              <Section label="Dopasowany punkt rubryki">
                <MathText text={matchedRubricClause} />
              </Section>
            ) : null}

            {extractedSolution ? (
              <Section label="Odczytane przez AI">
                <span className="whitespace-pre-wrap">{extractedSolution}</span>
              </Section>
            ) : null}
          </div>
        ) : (
          <p className="text-ink-muted">
            Brak dodatkowego komentarza dla tej oceny.
          </p>
        )}
      </div>
    </div>
  );
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-medium text-ink-muted">{label}</p>
      <p className="text-ink">{children}</p>
    </div>
  );
}

export default FeedCardResultDetails;
