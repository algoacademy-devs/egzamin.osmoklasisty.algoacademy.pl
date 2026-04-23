// Tiny decorative dot indicator used inline in task rows and chips.
//
// All variants map to tokens already defined in `globals.css`:
// - `ok`       → `bg-ok`          (emerald-ish green)
// - `warn`     → `bg-warn`         (amber)
// - `bad`      → `bg-bad`          (red)
// - `accent`   → `bg-accent`       (terracotta)
// - `neutral`  → `bg-ink-subtle`   (subtle grey for "not attempted" states)
//
// `size="sm"` (6px) is the default, matching the handoff row-level dot. `size="md"`
// (8px) is available for chip-level use where a 6px dot reads as noise.
//
// The dot is ALWAYS `aria-hidden="true"` — it's a pure visual marker; the adjacent
// text label carries the semantic information for screen readers.

type StatusDotVariant = "ok" | "warn" | "bad" | "neutral" | "accent";
type StatusDotSize = "sm" | "md";

const SIZE_PX: Record<StatusDotSize, number> = {
  sm: 6,
  md: 8,
};

const VARIANT_CLASS: Record<StatusDotVariant, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  bad: "bg-bad",
  neutral: "bg-ink-subtle",
  accent: "bg-accent",
};

export type StatusDotProps = {
  variant: StatusDotVariant;
  size?: StatusDotSize;
  className?: string;
};

export function StatusDot({ variant, size = "sm", className }: StatusDotProps) {
  const px = SIZE_PX[size];
  const classes = [
    "inline-block shrink-0 rounded-pill",
    VARIANT_CLASS[variant],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      aria-hidden="true"
      data-variant={variant}
      className={classes}
      style={{ width: px, height: px }}
    />
  );
}
