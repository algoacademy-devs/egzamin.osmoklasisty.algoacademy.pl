import type { HTMLAttributes } from "react";

/**
 * AttemptSourceBadge — compact signaling chip for the origin of a graded attempt.
 *
 * Three variants:
 *   - "ai"      → AI (OpenAI grading call)
 *   - "self"    → Własna (student manual self-grade)
 *   - "instant" → Automatyczna (deterministic ABCD/TF instant grade)
 *
 * Colors are spec-defined (§ 3.7 / § 5.3) — intentional deviation from design-system
 * tokens (bg-ground / bg-surface) because this is a signaling element, not chrome.
 *
 * Usage: drop into attempts list rows or task detail expandable rows.
 */

export type AttemptSource = "ai" | "self" | "instant";

interface AttemptSourceBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  source: AttemptSource;
}

type SourceVariant = {
  icon: string;
  label: string;
  classes: string;
};

const VARIANTS = {
  ai: {
    icon: "🤖",
    label: "AI",
    classes:
      "bg-[#e8f4fd] text-[#0071e3] dark:bg-[rgba(10,132,255,0.18)] dark:text-[#5eb1ff]",
  },
  self: {
    icon: "✏️",
    label: "Własna ocena",
    classes:
      "bg-[#fff4e6] text-[#c2410c] dark:bg-[rgba(255,159,10,0.18)] dark:text-[#ffb547]",
  },
  instant: {
    icon: "⚙️",
    label: "Automatyczna",
    classes:
      "bg-[#f0f0ed] text-[#6b7280] dark:bg-[rgba(255,255,255,0.08)] dark:text-[#aeaeb2]",
  },
} as const satisfies Record<AttemptSource, SourceVariant>;

export function AttemptSourceBadge({
  source,
  className,
  ...rest
}: AttemptSourceBadgeProps) {
  const { icon, label, classes } = VARIANTS[source];

  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5",
        "text-[10px] font-medium uppercase leading-none tracking-[0.04em] whitespace-nowrap",
        classes,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      <span aria-hidden="true">{icon}</span>
      {label}
    </span>
  );
}
