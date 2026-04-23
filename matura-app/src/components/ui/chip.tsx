import { forwardRef, type HTMLAttributes, type ReactNode } from "react";

/**
 * Chip primitive — Phase 2-A (handoff UI redesign).
 *
 * Variants mirror handoff styles.css:
 *   - neutral: bg-chip + text-ink-muted (default chip style, Zadanie 12 metadata, "2 pkt")
 *   - solid:   bg-ink + text-surface (task numbers, "Zadanie 12" when highlighted)
 *   - ok:      bg-ok-soft + text-ok (criterion passed)
 *   - warn:    bg-warn-soft + text-warn (partial credit)
 *   - bad:     bg-bad-soft + text-bad (criterion failed)
 *   - accent:  bg-accent-soft + text-accent-ink ("Polecane", "Podobny temat")
 *   - outline: bg-transparent + border-border + text-ink-muted
 *
 * Sizes:
 *   - sm: h-6 px-2.5 text-xs
 *   - md: h-7 px-3 text-xs
 *
 * Shape is always rounded-pill. `leadingIcon` renders a small icon; `dot` renders a
 * 6px circle (color: currentColor, so the variant's text color drives the dot).
 * `mono` swaps in JetBrains/ui-monospace for CKE codes like "XII.4.1".
 */

type ChipVariant =
  | "neutral"
  | "solid"
  | "ok"
  | "warn"
  | "bad"
  | "accent"
  | "outline";
type ChipSize = "sm" | "md";

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: ChipVariant;
  size?: ChipSize;
  leadingIcon?: ReactNode;
  dot?: boolean;
  mono?: boolean;
  children?: ReactNode;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const VARIANT_CLASSES: Record<ChipVariant, string> = {
  neutral: "bg-chip text-ink-muted",
  solid: "bg-ink text-surface",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  accent: "bg-accent-soft text-accent-ink",
  outline: "bg-transparent border border-border text-ink-muted",
};

const SIZE_CLASSES: Record<ChipSize, string> = {
  sm: "h-6 px-2.5 text-xs",
  md: "h-7 px-3 text-xs",
};

const BASE_CLASSES =
  "inline-flex items-center gap-1.5 rounded-pill font-medium whitespace-nowrap leading-none";

const Chip = forwardRef<HTMLSpanElement, ChipProps>(function Chip(
  {
    variant = "neutral",
    size = "md",
    leadingIcon,
    dot = false,
    mono = false,
    className,
    children,
    ...rest
  },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cx(
        BASE_CLASSES,
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        mono && "font-mono",
        className,
      )}
      {...rest}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-current"
        />
      )}
      {leadingIcon != null && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      {children}
    </span>
  );
});

export default Chip;
