"use client";

import {
  useCallback,
  useId,
  useState,
  type ReactNode,
} from "react";
import { ChevronDownIcon } from "./icons";

/**
 * Collapsible primitive — Phase 2-A (handoff UI redesign).
 *
 * Supports both controlled (`open` + `onOpenChange`) and uncontrolled (`defaultOpen`)
 * usage. The header is a full-width button showing `title` on the left and a rotating
 * chevron on the right. Content fades/slides via max-height transition capped at 350ms
 * to respect the plan's motion budget.
 *
 * `variant`:
 *   - card:  surface bg, border-border, rounded-md, padded container (default)
 *   - plain: no chrome — caller provides any wrapper styling
 *
 * Uses the shared `ChevronDownIcon` from `ui/icons.tsx` (Chunk 3-C follow-up from
 * Chunk 2-A — both chunks have since merged so the local inlined copy is gone).
 */

type CollapsibleVariant = "card" | "plain";

export interface CollapsibleProps {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  variant?: CollapsibleVariant;
  id?: string;
  className?: string;
  /**
   * Optional description rendered in the header, between the title and chevron
   * (e.g. a small meta label "3 kryteria"). Kept simple — pages that need more
   * elaborate headers can use `variant="plain"` and compose their own.
   */
  headerMeta?: ReactNode;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export default function Collapsible({
  title,
  children,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  variant = "card",
  id,
  className,
  headerMeta,
}: CollapsibleProps) {
  const reactId = useId();
  const contentId = id ?? `collapsible-${reactId}`;

  const isControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const toggle = useCallback(() => {
    const next = !open;
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }, [open, isControlled, onOpenChange]);

  const containerClass =
    variant === "card"
      ? "bg-surface border border-border rounded-md"
      : "";

  const headerPadding = variant === "card" ? "px-4 py-3" : "py-2";
  const contentPadding = variant === "card" ? "px-4 pb-4" : "";

  return (
    <div className={cx(containerClass, className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={toggle}
        className={cx(
          "flex w-full items-center justify-between gap-3 text-left",
          "text-sm font-medium text-ink",
          "transition-colors duration-150 ease-out",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          variant === "card" && "rounded-md hover:bg-chip/50",
          headerPadding,
        )}
      >
        <span className="min-w-0 flex-1">{title}</span>
        {headerMeta != null && (
          <span className="shrink-0 text-xs text-ink-muted">{headerMeta}</span>
        )}
        <ChevronDownIcon
          className={cx(
            "shrink-0 text-ink-subtle transition-transform duration-200 ease-out",
            open && "rotate-180",
          )}
        />
      </button>

      <div
        id={contentId}
        role="region"
        hidden={!open}
        className={cx(
          "overflow-hidden transition-[max-height,opacity] duration-300 ease-out",
          open ? "max-h-[1200px] opacity-100" : "max-h-0 opacity-0",
          open && contentPadding,
        )}
      >
        {children}
      </div>
    </div>
  );
}
