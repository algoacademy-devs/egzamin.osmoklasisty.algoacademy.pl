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

const LEVEL_LABEL: Record<string, string> = {
  PP: "poziom podstawowy",
  PR: "poziom rozszerzony",
};

const TYPE_LABEL: Record<string, string> = {
  closed_abcd: "ABCD",
  closed_tf: "Prawda / Fałsz",
  open: "otwarte",
};

export interface FeedCardProps {
  task: FeedTaskItem;
  userId: string | null;
  onAdvance?: () => void;
  onSolved?: (opts: { isMax: boolean }) => void;
  onPhaseChange?: (
    phase: "intro" | "capture" | "grading-bg" | "self-grade" | "result",
  ) => void;
  /**
   * Close affordance — replaces the [HUMAN] swipe-down dismiss gesture
   * that lived on the framer-motion drag handler. Always rendered as an
   * X button in the card header so users have an explicit, accessible
   * exit path.
   */
  onClose: () => void;
}

export function FeedCard({
  task,
  userId,
  onAdvance,
  onSolved,
  onPhaseChange,
  onClose,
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

  return (
    <article className="flex h-full flex-1 flex-col overflow-hidden">
      <header className="flex items-baseline justify-between gap-3 px-5 pt-6 pb-3 sm:px-8">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs uppercase tracking-wide text-ink-subtle">
            Zadanie {task.number} · {task.source_year} ·{" "}
            {LEVEL_LABEL[task.source_level] ?? task.source_level}
          </span>
          <span className="text-xs text-ink-muted">
            {TYPE_LABEL[task.task_type] ?? task.task_type} · {task.max_points} pkt
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-pill border border-border bg-chip px-2 py-0.5 text-xs tabular-nums text-ink-muted">
            {cke}% maturzystów
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij feed"
            className="rounded-pill border border-border bg-chip px-2 py-0.5 text-sm leading-none text-ink-subtle hover:text-ink-muted"
          >
            ✕
          </button>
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
          onAdvance={onAdvance}
          onSolved={onSolved}
          onPhaseChange={onPhaseChange}
        />
      </div>
    </article>
  );
}

export default FeedCard;
