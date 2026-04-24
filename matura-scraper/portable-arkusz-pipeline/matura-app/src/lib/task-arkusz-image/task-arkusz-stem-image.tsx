"use client";

import { useState } from "react";
import type { Level } from "@/lib/types";
import { getArkuszTaskPageImageSrc } from "./paths";

export type TaskArkuszStemImageProps = {
  level: Level;
  year: number;
  number: string;
  arkuszPdfPage: number;
  className?: string;
  /** Defaults to a Polish description with task and page. */
  alt?: string;
};

/**
 * Renders the per-task *arkusz* stem PNG when the file is present under
 * `public/matura-arkusz/…` (see {@link getArkuszTaskPageImageSrc}). Hides itself if
 * the asset is missing (404) so the text-only view still works.
 */
export function TaskArkuszStemImage({
  level,
  year,
  number: taskNumber,
  arkuszPdfPage,
  className,
  alt,
}: TaskArkuszStemImageProps) {
  const [hidden, setHidden] = useState(false);
  if (hidden) {
    return null;
  }
  const src = getArkuszTaskPageImageSrc(level, year, taskNumber, arkuszPdfPage);
  return (
    <div
      className={
        className
          ? `w-full max-w-full overflow-hidden rounded-sm border border-border bg-ground ${className}`
          : "w-full max-w-full overflow-hidden rounded-sm border border-border bg-ground"
      }
    >
      <img
        src={src}
        alt={alt ?? `Zadanie ${taskNumber} — treść w arkuszu (str. ${arkuszPdfPage})`}
        className="h-auto w-full min-w-0"
        loading="lazy"
        decoding="async"
        onError={() => setHidden(true)}
      />
    </div>
  );
}
