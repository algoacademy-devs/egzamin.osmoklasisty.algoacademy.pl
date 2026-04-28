"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { Task } from "@/lib/types";
import { CloseIcon } from "@/components/ui/icons";
import {
  difficultyTo100,
  formatMegaTag,
  formatSubTag,
} from "@/lib/task-presentation";

export function TaskDetailsModal({
  task,
  open,
  onClose,
}: {
  task: Task;
  open: boolean;
  onClose: () => void;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-details-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 px-4 py-4 sm:items-center sm:py-12"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-md border border-border bg-surface shadow-xl max-h-[80vh]">
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-6 pb-4">
          <h2
            id="task-details-title"
            className="font-serif text-xl leading-tight text-ink"
          >
            Statystyki zadania
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="-mr-2 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill text-ink-muted transition hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-6 space-y-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
              Dział
            </div>
            <p className="mt-1.5 text-sm text-ink">
              {formatMegaTag(task.mega_tag)}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {formatSubTag(task.sub_tag)}
            </p>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
              Trudność
            </div>
            <p className="mt-1.5 text-sm text-ink">
              <span className="font-serif tabular-nums">
                {difficultyTo100(task.difficulty_rating)}
              </span>
              <span className="ml-1 text-xs text-ink-subtle">/ 100</span>
            </p>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
              Ile % uczniów rozwiązało
            </div>
            <p className="mt-1.5 text-sm text-ink">
              {typeof task.cke_percent === "number" && task.cke_percent > 0 ? (
                <>
                  <span className="font-serif tabular-nums">
                    {Math.round(task.cke_percent)}%
                  </span>
                  <span className="ml-1.5 text-xs text-ink-subtle">uczniów CKE</span>
                </>
              ) : (
                <span className="text-ink-subtle">brak danych</span>
              )}
            </p>
          </div>

          <Link
            href={`/task/${task.id}`}
            onClick={onClose}
            className="inline-block text-xs text-ink-subtle hover:text-ink-muted underline underline-offset-2"
          >
            Otwórz pełną stronę zadania →
          </Link>
        </div>
      </div>
    </div>
  );
}
