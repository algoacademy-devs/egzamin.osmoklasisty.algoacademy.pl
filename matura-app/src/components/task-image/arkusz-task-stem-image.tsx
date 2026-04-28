"use client";

import { useState } from "react";
import type { Task } from "@/lib/types";
import { stripTaskPrefix } from "@/lib/task-presentation";
import { getSolveArkuszImagePublicUrl } from "@/lib/arkusz-task-image";

export function ArkuszTaskStemImage({
  task,
  topSpaced = true,
}: {
  task: Task;
  /** When false, no top margin (parent handles spacing, e.g. in result card). */
  topSpaced?: boolean;
}) {
  const src = getSolveArkuszImagePublicUrl(task);
  const [showImage, setShowImage] = useState(true);
  if (!showImage) {
    const excerpt = stripTaskPrefix(task.title);
    if (!excerpt.trim()) return null;
    return (
      <p
        className={
          (topSpaced ? "mt-2 " : "") +
          "text-sm leading-snug text-ink-muted line-clamp-4 text-pretty"
        }
      >
        {excerpt}
      </p>
    );
  }
  return (
    <div className={(topSpaced ? "mt-2 " : "") + "w-full overflow-hidden"}>
      {/* next/image + fill needs a fixed box; here height must follow PNG dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- intrinsic height from file at w-full */}
      <img
        src={src}
        alt={`Treść zadania ${task.number} z arkusza`}
        className="block h-auto w-full max-w-full object-contain object-top align-top"
        onError={() => setShowImage(false)}
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
