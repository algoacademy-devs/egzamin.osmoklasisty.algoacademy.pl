"use client";

import { AnimatePresence, motion } from "framer-motion";
import { SparkleIcon } from "@/components/ui/icons";

export type FeedBgToastVariant = "done" | "error";

export interface FeedBgToastProps {
  visible: boolean;
  /** Task number to surface — appears as "✦ Zadanie X ocenione · pokaż". */
  taskNumber: string;
  variant?: FeedBgToastVariant;
  /** When provided, the toast becomes a tappable button. */
  onClick?: () => void;
}

export function FeedBgToast({
  visible,
  taskNumber,
  variant = "done",
  onClick,
}: FeedBgToastProps) {
  const isError = variant === "error";
  const label = isError
    ? `Zadanie ${taskNumber} — błąd`
    : `Zadanie ${taskNumber} ocenione`;
  const hint = isError ? "ponów" : "pokaż";
  // Both variants use a neutral dark snackbar look (bg-ink / cream text)
  // — typical mobile snackbar pattern, attention-grabbing without
  // celebration. Accent (#58cc02 neon green) was too loud for an idle
  // notification ([HUMAN] 2026-04-28: "zielony jest za ostry"). Variant
  // distinction comes from icon + wording, not color.
  const buttonCls =
    "group inline-flex items-center gap-2.5 rounded-pill bg-ink px-5 py-3 text-sm font-medium text-ground transition-transform hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  const idleCls =
    "inline-flex items-center gap-2 rounded-pill bg-ink px-4 py-2 text-sm text-ground";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="feed-bg-toast"
          initial={{ opacity: 0, y: 28, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{
            type: "spring",
            stiffness: 360,
            damping: 22,
            mass: 0.8,
          }}
          className={`fixed inset-x-0 bottom-20 z-[55] flex justify-center px-4 ${
            onClick ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {onClick ? (
            <button type="button" onClick={onClick} className={buttonCls}>
              <SparkleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {label}
                <span className="ml-1.5 opacity-80">· {hint}</span>
              </span>
            </button>
          ) : (
            <div className={idleCls}>
              <SparkleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default FeedBgToast;
