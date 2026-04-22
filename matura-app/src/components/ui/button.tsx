import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

/**
 * Button primitive — Phase 2-A (handoff UI redesign).
 *
 * Variants:
 *   - primary: solid terracotta accent, white text, for the one dominant CTA per screen
 *   - secondary: surface bg + border, for neutral actions
 *   - ghost: no bg, hover bg-chip, for inline actions
 *   - accent-soft: accent-soft bg + accent-ink text, for secondary accent CTAs
 *
 * Sizes:
 *   - sm: h-8  px-3 text-sm
 *   - md: h-10 px-4 text-sm (default)
 *   - lg: h-12 px-5 text-base
 *
 * Focus ring: outline outline-2 outline-offset-2 outline-accent (visible, token-driven).
 * Disabled: opacity-50 + cursor-not-allowed.
 */

type ButtonVariant = "primary" | "secondary" | "ghost" | "accent-soft";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  children?: ReactNode;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-white hover:brightness-105",
  secondary:
    "bg-surface text-ink border border-border hover:bg-chip",
  ghost: "bg-transparent text-ink hover:bg-chip",
  "accent-soft": "bg-accent-soft text-accent-ink hover:brightness-[0.98]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

const BASE_CLASSES =
  "inline-flex items-center justify-center gap-2 rounded-sm font-medium whitespace-nowrap " +
  "transition-[background-color,color,filter,opacity] duration-150 ease-out " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none";

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    fullWidth = false,
    leadingIcon,
    trailingIcon,
    className,
    type = "button",
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        BASE_CLASSES,
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className,
      )}
      {...rest}
    >
      {leadingIcon != null && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      {children}
      {trailingIcon != null && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {trailingIcon}
        </span>
      )}
    </button>
  );
});

export default Button;
