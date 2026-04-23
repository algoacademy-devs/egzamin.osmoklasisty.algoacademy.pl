import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

/**
 * Button primitive — Phase 4a (Playful re-palette).
 *
 * Variants:
 *   - primary: solid Duolingo-green accent + chunky bottom shadow (compresses on
 *     press). The shadow/press behaviour is driven by the `.btn-primary` class
 *     defined in `globals.css` @layer components — keeps pseudo-state logic out
 *     of Tailwind arbitrary values where it's painful to read.
 *   - secondary: white surface + 2px border + lighter chunky shadow.
 *   - ghost: flat, no bg, hover bg-chip. Stays flat (no chunky shadow).
 *   - accent-soft: accent-soft bg + accent-ink text. Stays flat.
 *
 * Sizes:
 *   - sm: h-8  px-3 text-sm
 *   - md: h-10 px-4 text-sm (default)
 *   - lg: h-12 px-5 text-base
 *
 * Focus ring: outline outline-2 outline-offset-2 outline-accent (visible, token-driven).
 * Disabled: opacity-50 + cursor-not-allowed + no shadow (handled in globals.css).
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

// Primary + secondary get Playful's chunky shadow from `.btn-primary` /
// `.btn-secondary` classes defined in globals.css. Ghost + accent-soft stay
// flat (Tailwind-only).
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "btn-chunky btn-primary",
  secondary: "btn-chunky btn-secondary",
  ghost: "bg-transparent text-ink hover:bg-chip",
  "accent-soft": "bg-accent-soft text-accent-ink hover:brightness-[0.98]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

const BASE_CLASSES =
  "inline-flex items-center justify-center gap-2 rounded-sm font-bold whitespace-nowrap " +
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
