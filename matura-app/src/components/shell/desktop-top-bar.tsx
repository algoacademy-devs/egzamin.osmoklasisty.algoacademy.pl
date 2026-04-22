/**
 * Desktop top bar (≥1024px).
 *
 * Sticky slim header above the main content column on desktop. Hidden <lg.
 *
 * Search input + brand wordmark were intentionally commented out —
 * the search wiring isn't shipped yet (global search would need a
 * Cmd-K palette or a redirect-to-/zadania?q=) and we don't own the
 * "matura.ai" domain so we can't put that string anywhere user-visible.
 * Keeping the top bar mounted (but visually minimal) preserves the
 * grid layout so page content lines up with the sidebar.
 */

export interface DesktopTopBarProps {
  onSearch?: (q: string) => void;
}

// `onSearch` prop kept for backwards-compat — the wiring will go in a
// follow-up commit once we have a search implementation.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function DesktopTopBar(_: DesktopTopBarProps) {
  return (
    <header
      aria-hidden="true"
      className="sticky top-0 z-30 hidden h-10 border-b border-border bg-ground lg:block"
    />
  );
}
