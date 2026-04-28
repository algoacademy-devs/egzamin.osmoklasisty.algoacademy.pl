"use client";

export interface FeedCardGradingBgProps {
  onCancel: () => void;
}

// Bottom-sheet shown while AI grading runs in the background. User can
// freely swipe away (Q1 [HUMAN]) — the singleton store keeps the fetch
// alive and the toast / dot indicator pings them when it's done.
export function FeedCardGradingBg({ onCancel }: FeedCardGradingBgProps) {
  return (
    <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
      <div className="flex items-center gap-3 rounded-sm border border-border bg-surface px-3 py-3">
        <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <p className="text-sm leading-snug text-ink-muted">
          Ocenianie rozwiązania… możesz przewijać dalej, wynik wróci za
          chwilę.
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="self-start text-xs text-ink-subtle hover:text-ink-muted"
      >
        Anuluj ocenianie
      </button>
    </div>
  );
}

export default FeedCardGradingBg;
