"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import { CloseIcon } from "@/components/ui/icons";
import { MathText } from "@/components/math-text";

export interface FeedCardResultDetailsProps {
  open: boolean;
  result: NormalizedGradeResult;
  onClose: () => void;
}

// Slide-up bottom sheet overlay. Renders via portal to body so it escapes
// the feed card's overflow / scroll-snap container. Stays inside the feed
// view conceptually — never navigates away. Dismiss paths: X button,
// backdrop click, Esc, swipe-down past threshold.
export function FeedCardResultDetails({
  open,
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

  // Esc to close + lock body scroll while open.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handler);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  // SSR-safe portal target. The first render on the server is gated by
  // `open` being false (parent never opens until user clicks), and on the
  // client we know `document` exists from useEffect-time onwards.
  if (typeof document === "undefined") return null;

  const hasAnything =
    Boolean(summary) ||
    Boolean(keyMistake) ||
    criteria.length > 0 ||
    mistakesFound.length > 0 ||
    strengths.length > 0 ||
    Boolean(scoreRationale) ||
    Boolean(matchedRubricClause) ||
    Boolean(extractedSolution);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="details-sheet"
          className="fixed inset-0 z-80 flex flex-col justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {/* Backdrop — click closes. Lower opacity than a modal so the
              feed card behind stays visible (preserves the "still inside
              the feed" feel). */}
          <button
            type="button"
            aria-label="Zamknij szczegóły oceny"
            onClick={onClose}
            className="absolute inset-0 bg-ink/40"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Szczegóły oceny AI"
            className="relative max-h-[85dvh] overflow-hidden rounded-t-2xl border-t border-x border-border bg-ground shadow-xl"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            {/* Drag handle (visual cue + a touch target users actually
                see). The whole sheet is draggable on touch, but the
                handle is the discoverable affordance. */}
            <div className="flex justify-center pt-2 pb-1">
              <span className="block h-1 w-10 rounded-full bg-border" />
            </div>

            <div className="flex items-center justify-between px-5 pb-2 sm:px-8">
              <h2 className="font-serif text-lg text-ink">Komentarz AI</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij szczegóły oceny"
                className="-mr-1 -my-1 p-1.5 text-ink-muted transition-colors hover:text-ink"
              >
                <CloseIcon width={22} height={22} />
              </button>
            </div>

            <div
              className="overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:px-8"
              style={{ maxHeight: "calc(85dvh - 60px)" }}
            >
              {hasAnything ? (
                <div className="space-y-4 pb-2 text-[14px] leading-relaxed">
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
                      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                        Kryteria oceny
                      </p>
                      <ul className="space-y-1.5">
                        {criteria.map((c, i) => (
                          <li
                            key={i}
                            className="rounded-sm border border-border bg-surface px-3 py-2"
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
                              <p className="mt-1 text-[13px] text-ink-muted">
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
                      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                        Błędy
                      </p>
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
                      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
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
                      <span className="whitespace-pre-wrap text-ink">
                        {extractedSolution}
                      </span>
                    </Section>
                  ) : null}
                </div>
              ) : (
                <p className="py-4 text-sm text-ink-muted">
                  Brak dodatkowego komentarza dla tej oceny.
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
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
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
        {label}
      </p>
      <p className="text-ink">{children}</p>
    </div>
  );
}

export default FeedCardResultDetails;
