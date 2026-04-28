"use client";

import { AnimatePresence, motion } from "framer-motion";

export interface FeedBgToastProps {
  visible: boolean;
  message: string;
}

export function FeedBgToast({ visible, message }: FeedBgToastProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="feed-bg-toast"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-none fixed inset-x-0 bottom-16 z-[55] flex justify-center px-4"
        >
          <div className="rounded-pill border border-border bg-surface px-4 py-2 text-sm text-ink">
            {message}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default FeedBgToast;
