import { forwardRef, type HTMLAttributes, type ReactNode } from "react";

/**
 * ProgressBar primitive — Phase 2-A (handoff UI redesign).
 *
 * Track: bg-chip rounded-pill. Fill: bg-{variant} rounded-pill, width via inline style
 * (Tailwind can't generate arbitrary percentages ahead of time for data-driven values).
 *
 * `goalMarker` draws a 2px dashed vertical line at the given % — used by the readiness
 * card ("cel 80%"). `label` + `rightLabel` compose the tabular-num legend row above.
 */

type ProgressVariant = "accent" | "ok" | "warn" | "bad";
type ProgressHeight = "sm" | "md";

export interface ProgressBarProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "role"> {
  value: number;
  max?: number;
  variant?: ProgressVariant;
  height?: ProgressHeight;
  goalMarker?: number;
  label?: ReactNode;
  rightLabel?: ReactNode;
  "aria-label"?: string;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const FILL_CLASSES: Record<ProgressVariant, string> = {
  accent: "bg-accent",
  ok: "bg-ok",
  warn: "bg-warn",
  bad: "bg-bad",
};

const HEIGHT_CLASSES: Record<ProgressHeight, string> = {
  sm: "h-1.5",
  md: "h-2.5",
};

function clampPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  const pct = (value / max) * 100;
  if (pct < 0) return 0;
  if (pct > 100) return 100;
  return pct;
}

const ProgressBar = forwardRef<HTMLDivElement, ProgressBarProps>(
  function ProgressBar(
    {
      value,
      max = 100,
      variant = "accent",
      height = "sm",
      goalMarker,
      label,
      rightLabel,
      className,
      ...rest
    },
    ref,
  ) {
    const pct = clampPercent(value, max);
    const goalPct =
      goalMarker !== undefined ? clampPercent(goalMarker, max) : undefined;

    const hasLabelRow = label != null || rightLabel != null;

    return (
      <div ref={ref} className={cx("w-full", className)} {...rest}>
        {hasLabelRow && (
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-ink-muted tabular-nums">
            <span className="min-w-0 truncate">{label}</span>
            {rightLabel != null && (
              <span className="shrink-0 text-ink">{rightLabel}</span>
            )}
          </div>
        )}

        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={Math.round(value)}
          className={cx(
            "relative w-full overflow-hidden rounded-pill bg-chip",
            HEIGHT_CLASSES[height],
          )}
        >
          <div
            className={cx(
              "h-full rounded-pill transition-[width] duration-200 ease-out",
              FILL_CLASSES[variant],
            )}
            style={{ width: `${pct}%` }}
          />
          {goalPct !== undefined && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 border-l-2 border-dashed border-ink-subtle"
              style={{ left: `${goalPct}%` }}
            />
          )}
        </div>
      </div>
    );
  },
);

export default ProgressBar;
