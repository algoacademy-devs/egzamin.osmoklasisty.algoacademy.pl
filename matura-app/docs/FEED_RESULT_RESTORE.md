# Feed result restoration — origin-aware policy

This document records *why* the feed shell only rehydrates a stored grade
result for some cards and not others. It is the reference for anyone
considering "let's just always restore from localStorage" in
`FeedCardGrader` — that path was deliberately removed for Elo-picked
re-entries.

## 2026-04-29 — Elo re-picks render fresh, scroll-back / URL-base preserve

**What happened / what we're solving:**
On `/trening`, when Elo brought a previously-graded task back into the
feed (via `extend()` during a session, or via the Elo lookahead after
the user navigated `/trening` → `/zadania` → `/trening`), the card
mounted with the old grade rehydrated from localStorage `RESULTS_KEY`.
Student saw "Błąd — prawidłowa odpowiedź to D" instead of being able
to retry the task as fresh. Reported by [HUMAN] 2026-04-29
(„Mam suche info w ćwicz mode że zrobiłam źle.").

**Why it matters:**
`/trening` is the spaced-review loop. Elo's whole job is to bring a
task back at the right moment so the student re-attempts it. If the
card opens already showing the previous grade, the loop is broken —
the student doesn't get the retry, just a stale verdict. Trust hit
on the headline retention surface; user explicitly flagged it.

**Solution applied:**
Origin-aware restoration. `FeedListState` carries
`restorationAllowed: Set<string>` populated only with cards the user
intentionally arrived at:

- **Endless mode (`/trening`):** URL-base (the `?t=` / `/trening/[id]`
  pin) + HISTORY_PREFILL items (the 2 most-recently-shown, so
  scroll-up still shows what you just did). Elo lookahead, Elo
  `pickInitial`-without-URL, and `extend()` picks are *excluded* —
  they represent "Elo decided to bring this back", which surfaces as
  fresh `intro`.
- **Finite mode (`/zadania/[id]`, Baza zadań):** all items, since
  every entry there is an explicit user filter+sort pick. Status
  quo for that flow.

`FeedShell` derives `allowRestore = list.restorationAllowed.has(task.id)`
and threads it through `FeedCard` → `FeedCardGrader`. The grader's
post-hydration restore `useEffect` only reads `getResult()` when
`allowRestore` is true; the BG-pending check (in-flight ai-photo
reattach) stays unconditional because in-flight grades are
current-session by definition.

Code:
- [matura-app/src/lib/feed/use-feed-list.ts](../src/lib/feed/use-feed-list.ts) — `FeedListState.restorationAllowed`, populated in `useFeedListEndless` seed effect (URL-base + prefill) and in `useFeedListFinite` via `useMemo` over all items.
- [matura-app/src/components/feed/feed-shell.tsx](../src/components/feed/feed-shell.tsx) — derives per-card `allowRestore` flag.
- [matura-app/src/components/feed/feed-card.tsx](../src/components/feed/feed-card.tsx) and [matura-app/src/components/feed/feed-card-grader.tsx](../src/components/feed/feed-card-grader.tsx) — accept `allowRestore?: boolean` prop, default `true` (so any non-feed call site keeps current behaviour).

**Why this solution (and not another):**

1. *Drop localStorage restore entirely* — would have broken reload of
   `/trening/[id]=X` after grading X, which user explicitly wants
   preserved (rejected first plan revision because of this). Also
   would have lost cross-mount preservation for cards via
   HISTORY_PREFILL even within a session.

2. *Wipe RESULTS_KEY on every FeedShell mount* — same downside as (1)
   for reload, plus regresses Baza zadań's "see your past attempt
   when you revisit a graded task" affordance.

3. *Filter Elo's `selectNextForFeed` to skip RESULTS_KEY-holding
   tasks* — bigger blast radius (changes who Elo proposes, not just
   how the card renders), and conflates "show in feed" with "show
   stored result". Restoration policy is a presentation concern.

4. *Tag origin on `FeedTaskItem` itself* — would touch the type used
   in `/zadania` and other call sites unnecessarily. Side-channel
   `Set<taskId>` keeps the change local.

The chosen solution is the smallest change that lets reload + same-mount
scroll-back keep the result visible while making Elo re-picks fresh.

**Remaining risk / open questions:**

- `extend()` is not the only path that adds Elo-picked items mid-session;
  if a future change introduces another mid-feed insertion (e.g., a
  "more like this" dynamic strip), it must remember to *not* add to
  `restorationAllowed`. The default of "fresh on Elo pick" is opt-in
  to preservation, which is the safer direction.
- `clearHistoryIfFreshEntry` still wipes `RESULTS_KEY` on truly fresh
  tab sessions, so day-to-day this dovetails with the policy. If that
  function is ever changed to be more aggressive (e.g., clear on every
  mount), the `restorationAllowed` mechanism becomes redundant for
  endless mode but remains useful for finite mode.
- Partial-credit re-attempts: Elo currently still proposes them. If a
  future eval shows partial-credit tasks should be sticky (don't
  re-loop until full max), that's a `selectNextForFeed` change, not
  a restoration-policy one.
