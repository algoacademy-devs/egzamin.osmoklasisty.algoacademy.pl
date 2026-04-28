"use client";

import Link from "next/link";

export interface FeedEndCardProps {
  /** Total tasks in the finite list the user just finished. */
  total: number;
  /** Where to go to pick a different filter (the source baza-zadan view). */
  bazaHref: string;
}

/**
 * Sentinel "end of finite feed list" card. Shown as the (n+1)-th snap card
 * on /zadania/[id] after the user swipes past the last real task. Two CTAs:
 *  - secondary "Zmień filtr" → return to Baza zadań with current querystring
 *  - primary "Ćwicz dalej" → drop into the endless trening feed
 *
 * Copy: `[HUMAN] 2026-04-29` — "przerobiłeś wszystkie wybrane zadania,
 * wybierz inne / wróć do bazy".
 */
export function FeedEndCard({ total, bazaHref }: FeedEndCardProps) {
  return (
    <article className="flex h-full flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center sm:px-10">
      <div className="flex h-16 w-16 items-center justify-center rounded-pill border border-border bg-chip text-2xl text-ink">
        ✓
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="font-serif text-2xl leading-tight text-ink">
          Przerobiłeś wszystkie wybrane zadania.
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          {total === 1
            ? "Tylko jedno zadanie pasowało do tych filtrów."
            : `Łącznie: ${total} ${total < 5 ? "zadania" : "zadań"}. Wybierz inny filtr lub przejdź do nieskończonego treningu.`}
        </p>
      </div>
      <div className="flex w-full max-w-xs flex-col gap-2.5">
        <Link
          href="/trening"
          className="inline-flex items-center justify-center rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
        >
          Ćwicz dalej (trening)
        </Link>
        <Link
          href={bazaHref}
          className="inline-flex items-center justify-center rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-chip"
        >
          Zmień filtr
        </Link>
      </div>
    </article>
  );
}

export default FeedEndCard;
