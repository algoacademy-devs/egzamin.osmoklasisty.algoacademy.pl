import {
  difficultyClass,
  difficultyColor,
  difficultyLabel,
  type DifficultyInput,
} from "@/lib/task-presentation";
import type { DifficultyClass } from "@/lib/types";

const DIFF_FILLED: Record<DifficultyClass, number> = {
  very_easy: 1,
  easy: 2,
  medium: 3,
  hard: 4,
  very_hard: 5,
};

export function DifficultyStars({
  task,
  size = 16,
  gap = 0.5,
}: {
  task: DifficultyInput;
  size?: number;
  gap?: number;
}) {
  const filled = DIFF_FILLED[difficultyClass(task)];
  const color = difficultyColor(task);
  const label = difficultyLabel(task);

  return (
    <span
      className="inline-flex items-center"
      style={{ gap: `${gap * 0.25}rem` }}
      aria-label={`Trudność: ${label}`}
      role="img"
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className="leading-none"
          style={{
            fontSize: `${size}px`,
            color: i < filled ? color : "var(--color-border-strong, #ccc)",
          }}
          aria-hidden="true"
        >
          ★
        </span>
      ))}
    </span>
  );
}
