"use client";

import { useState } from "react";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import { getSolveArkuszImagePublicUrl } from "@/lib/arkusz-task-image";
import { FeedCardGrader } from "./feed-card-grader";

// Image-with-fallback. Stem PNG comes from DB (some tasks may not have a
// row yet); on 404 / network error we fall back to the truncated text
// title so the card never renders empty. Default = image only (per
// [HUMAN] 2026-04-29: "jak juz jest tresc zadania jako zdjecie to mozna
// wyjebac ta tresc zadania jako tekst").
function ImageOrTitleFallback({
  src,
  alt,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p className="font-serif text-base leading-relaxed text-ink whitespace-pre-wrap">
        {fallbackTitle}
      </p>
    );
  }
  return (
    <div className="overflow-hidden rounded-sm border border-border bg-surface">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="block w-full"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

// Header-row labels. Type + max_points were dropped on purpose ([HUMAN]
// 2026-04-28) — the metadata noise ("otwarte · 2 pkt") fights with the
// stem image directly underneath. The grader area below already
// communicates max points via the score chip after submit.
const LEVEL_NAME: Record<string, string> = {
  PP: "Podstawowa",
  PR: "Rozszerzona",
};

export interface FeedCardProps {
  task: FeedTaskItem;
  userId: string | null;
  /**
   * 1-based position in the parent feed list, when the parent is a finite
   * list (Baza zadań). `null` in endless mode (trening) — the count is
   * meaningless when the queue is open-ended.
   */
  position: { index: number; total: number } | null;
  /**
   * Whether this card is allowed to restore a previously-saved grade
   * result from localStorage on mount. Endless mode passes `false` for
   * Elo-picked re-entries so suche info doesn't reappear after the
   * algorithm decides to bring a task back. Defaults to `true` to keep
   * existing /zadania (finite) behaviour intact.
   */
  allowRestore?: boolean;
  onAdvance?: () => void;
  onSolved?: (opts: { isMax: boolean }) => void;
  onPhaseChange?: (
    phase: "intro" | "capture" | "grading-bg" | "self-grade" | "result",
  ) => void;
  /**
   * Explicit return-to-baza-zadań affordance. Rendered as a chevron + text
   * link in the top-left of the card header so the exit path is obvious
   * (replaces the earlier X icon in the top-right, which read as "dismiss
   * card", not "leave feed mode").
   */
  onClose: () => void;
  /**
   * Label for the top-left close affordance. Defaults to "Baza zadań" for
   * the trening + zadania feed contexts. Onboarding overrides to "Pomiń"
   * since "back to baza" makes no sense before the user has been there.
   */
  closeLabel?: string;
}

export function FeedCard({
  task,
  userId,
  position,
  allowRestore = true,
  onAdvance,
  onSolved,
  onPhaseChange,
  onClose,
  closeLabel = "Baza zadań",
}: FeedCardProps) {
  const cke = Math.round(task.cke_percent);
  // DB-backed stem render (matches /solve/[id] image source). Endpoint
  // expects year/level/problemNr/page; the earlier `?id=...` form was a
  // stale param shape and silently 404'd in dev.
  const cropImg =
    task.arkusz_pdf_page > 0
      ? getSolveArkuszImagePublicUrl({
          source_year: task.source_year,
          source_level: task.source_level,
          number: task.number,
          arkusz_pdf_page: task.arkusz_pdf_page,
        })
      : null;

  const levelName = LEVEL_NAME[task.source_level] ?? task.source_level;

  return (
    <article className="flex h-full flex-1 flex-col overflow-hidden">
      <header className="flex flex-col gap-2 px-5 pt-4 pb-3 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="-ml-1 inline-flex items-center gap-1 rounded-pill px-1.5 py-1 text-xs text-ink-muted hover:text-ink"
          >
            <ChevronLeftIcon />
            <span>{closeLabel}</span>
          </button>
          <span className="rounded-pill border border-border bg-chip px-2 py-0.5 text-xs text-ink-muted">
            <span className="font-medium tabular-nums text-ink">{cke}%</span>{" "}
            maturzystów rozwiązało
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-serif text-lg leading-tight text-ink">
            Matura {levelName} {task.source_year}
          </h1>
          {position && (
            <span className="shrink-0 rounded-pill border border-border bg-chip px-2 py-0.5 text-[11px] tabular-nums text-ink-muted">
              {position.index} / {position.total}
            </span>
          )}
        </div>
      </header>

      {/* Top — image+title. Grows to fill remaining space when the
          grader is short (intro / closed-form). For self-grade it
          shrinks down to make room for the rubric+chips below.
          Plain overflow-y-auto: the parent is a CSS scroll-snap
          container (no JS gesture handler), so the browser native
          scroll engine works inside without conflict. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 sm:px-8">
        {cropImg ? (
          // When the DB-rendered stem image is present, we drop the
          // text title — the image already carries the full task content
          // (the JSON `title` field is a truncated extract). On image
          // load failure we fall back to the title text via onError.
          <ImageOrTitleFallback
            src={cropImg}
            alt={`Treść zadania ${task.number}`}
            fallbackTitle={task.title}
          />
        ) : (
          <p className="font-serif text-base leading-relaxed text-ink whitespace-pre-wrap">
            {task.title}
          </p>
        )}
      </div>

      {/* Bottom — grader area. Capped at ~58vh so on self-grade the
          rubric scrolls inside instead of pushing the chips off-screen.
          For other phases the grader is short and the cap is a no-op. */}
      <div className="flex max-h-[58dvh] min-h-0 flex-col">
        <FeedCardGrader
          task={task}
          userId={userId}
          allowRestore={allowRestore}
          onAdvance={onAdvance}
          onSolved={onSolved}
          onPhaseChange={onPhaseChange}
        />
      </div>
    </article>
  );
}

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M10 3 5 8l5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default FeedCard;
