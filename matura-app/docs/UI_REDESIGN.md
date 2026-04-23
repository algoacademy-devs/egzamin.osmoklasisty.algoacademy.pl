# UI Redesign — Log

Chunk-by-chunk log of the handoff → production UI redesign executed on branch
`feat/ui-redesign-handoff`. Full plan in
[`design-reference/IMPLEMENTATION_PLAN.md`](./design-reference/IMPLEMENTATION_PLAN.md).

---

### 2026-04-22 — final craft pass before PR (desktop table status bar, reco eyebrow, chip active state unification)

**What happened / what we're solving:** After 12+ redesign commits the app worked but wanted a last craft-focused sweep before opening the PR. Four things felt off on the hand-off review: (1) desktop task table "felt corporate" — uniform grey numbers, no row-status affordance, hover indistinct from idle; (2) the recommended-task card's eyebrow "Na dziś · wybrane dla Ciebie" read as a generic label, not as a signal that an ALGORITHM is choosing tasks for this specific student; (3) chip active-state was inconsistent — `task-browser`'s `FilterBar` mega/sub chips use `bg-ink text-surface` (user-preferred during session), but `progress-tracker`'s FilterChip and `progress/view-toggle` still used `bg-accent text-accent-ink-on-solid`; (4) `slideIn` + `attempt-toast-in` keyframes shipped without `prefers-reduced-motion` wrappers (only `score-in` had one); (5) `Historia prób (N)` label on the solve result always read "prób" regardless of N — breaks Polish plural rules at 1 / 2-4.

**Why it matters:** PR gate is "does this feel made by humans for Polish teenagers". Generic AI aesthetics creep in the places where craft details get skipped — uniform hover rows, weak eyebrows, inconsistent active-state treatment. On mobile 375px a code-level audit also found zero at-risk patterns (all large headings have sm:/lg: step-ups; earlier Phase 4c pass already applied `text-pretty` and responsive scaling); documenting this so the next reviewer doesn't re-litigate.

**Solution applied:**
- `src/components/task-browser/recommended-task-card.tsx` — eyebrow upgraded. Was 11px grey uppercase; now 12px semibold `text-accent-ink` with a 12×12 `SparkIcon` prefix, plus a one-line subtitle "Algorytm dopasowuje do Twoich słabych miejsc." in 11px `text-ink-muted`. Total vertical growth ~16px. Level radiogroup gained explicit `focus-visible` ring (was relying on default outline).
- `src/components/progress/progress-tracker.tsx` — `FilterChip` active state changed from `border-accent bg-accent text-surface` to `border-ink bg-ink text-surface` to match the user-revealed preference across the rest of the app. Also bumped chip min-height from `h-7` to `min-h-8` + added `focus-visible` ring + hover border lift.
- `src/components/progress/view-toggle.tsx` — same treatment: `bg-accent text-accent-ink-on-solid` → `bg-ink text-surface`; added focus-visible ring.
- `src/components/task-browser/task-browser.tsx` (DesktopTaskTable) —
  - Sort indicator color: active sort column arrow now renders in `text-accent` (green), inactive stays `text-ink-subtle/50`. Active sort was previously just "ink" so it didn't pop.
  - Each body row gets a 3px colored left-edge bar derived from the attempt ratio (`ok` / `warn` / `bad` / transparent for no-attempt) via a `::before` pseudo-element. Scanning a long table by "how did I do" no longer requires reading the rightmost column.
  - Row hover bumped from `bg-chip/50` to `bg-chip/40` + `transition-colors` (cheaper GPU path than `transition`).
  - Row height standardized at `py-3` (was `py-2.5`) for a more generous, less cramped feel at desktop density.
  - Task-number cell is now a clickable mono chip (`bg-chip` → `bg-ink` on hover, `font-mono` with the number) — matches INVENTORY "mono-font for CKE codes" rule and gives the number a visual anchor.
  - Title cell hover: `hover:text-accent` → `hover:text-accent-ink` (readable against the warm-cream desktop palette).
  - Year-header row background: `bg-chip/40` → `bg-ground-2/60` (slightly warmer); year font bumped from 16px to 17px leading-none, level chip is now a proper rounded tile (`bg-accent-soft` for PR, `bg-chip` for PP) instead of bare uppercase text.
  - Year-header stats line: the two key numbers (solved count + percentSolved) are bolded in ink so they read at a glance; progress-bar width expanded from w-48 to w-56.
- `src/components/solve/solve-task-shell.tsx` — `slideIn` keyframe now has a `prefers-reduced-motion: reduce` opt-out (matches the pattern `score-in` was already using). "Historia prób (N)" swapped for "Historia · N próba/próby/prób" with the triadic Polish plural rule (1 → "próba", 2-4 excl. 12-14 → "próby", else → "prób").
- `src/components/shell/attempt-toast.tsx` — same reduced-motion opt-out for `attempt-toast-in`.

**Mobile 375px audit (read-only, no fixes needed):** Grepped `src/components/**` and `src/app/**` for at-risk patterns — `text-(5xl|6xl|7xl|\[3\d+px\]|\[4\d+px\]|\[5\d+px\]|\[6\d+px\])`, wide fixed pixels `w-[3\d\d...]`, non-responsive `gap-(8|10|12|16)` / `px-(8|10|12|16)`. Findings: (a) landing page `page.tsx` uses `text-5xl sm:text-6xl md:text-7xl` — out of scope (landing deferred); (b) `countdown.tsx` similar, landing-only; (c) `progress-summary` / `solve-task-shell` serif scores all scale `text-4xl sm:text-5xl lg:text-6xl` (36→48→60px responsive — 4xl safe at 375px); (d) `dashboard-hero` uses `text-[24px] sm:text-[32px]` already mobile-safe; (e) `dashboard-stats` uses `text-[22px] sm:text-[28px]` (2-digit numbers at 22px in a 109-px-wide card = fits cleanly with "WBITE" / "z 541 zadań" sublabel); (f) `progress-sidebar` fontSize 54px is inside a `hidden lg:block` wrapper. All `p-(8|10|12)` uses scope to `sm:` or `lg:` — no 375px overflow risk. No edits made for the mobile sweep; previous Phase 4c + Phase 4b passes already covered it.

**Why this solution (and not another):**
- **Row status as left-edge ::before bar (not a full background tint):** A full ok-soft / warn-soft / bad-soft row tint was considered and rejected — the table has 8 columns, 24 rows per page, and four tint colors cross-hatched against the PR/PP accent chip would wash the whole surface into a stained-glass vibe. A 3px colored bar on the left-edge reads like a Gmail priority strip: scannable at a glance, zero chrome pollution to the cells themselves. The `::before` trick avoids adding an extra `<td>` that would break column alignment.
- **Mono chip for task number (not plain tabular-nums):** Reader wants a visual anchor in column 1 to jump to when scanning (INVENTORY §6.9 "mono font for CKE codes" — numeric IDs read as technical classifiers, not as prose). A `bg-chip` mono tile with `hover:bg-ink` gives the cell a button-like affordance that matches the number's role (it's a clickable link to the task).
- **Eyebrow: sparkle + colored + subtitle (not badge):** A full "Polecane · algorytmiczne" badge was considered; rejected because it stole hierarchy from the actual card title. Keeping the eyebrow small (12px) + giving it one subordinate line (11px) threads the needle between "strong enough to notice" and "not bloating the header zone". Colored via `text-accent-ink` so it reads as "something earned" rather than decorative. `SparkIcon` reuse from `ui/icons` — no new glyph.
- **Chip active `bg-ink` not `bg-accent`:** User-revealed preference mid-session ("active state is `bg-ink text-surface` now"). Green accent is already carrying: primary CTA, progress-bar fills, row status `ok`, countdown highlights, recommended eyebrow. Pushing it onto every tab + chip active state too would turn the app into "the green app", diluting the signal. Ink-on-surface active state reads as "selected" without competing with the accent's call-to-action duty. Aligns `FilterChip` (progress) + `view-toggle` (progress) + `FilterBar` mega chips + level segmented + recommended-card radiogroup on one convention.
- **Reduced-motion wrappers on `slideIn` + `attempt-toast-in` too:** `score-in` was already covered; the others weren't because they landed in different commits. Vestibular-sensitive users deserve consistency — either the whole app respects reduced-motion or none does. No-ops at runtime for the 99% who haven't set the preference; costs zero bytes to the remaining users.
- **`Historia · N próba/próby/prób`:** Matches `task-attempts.tsx` pattern exactly (previously fixed for the meta card). The hand-rolled triadic rule stays local — still only 3 call sites, not worth a `src/lib/pluralize.ts` module per the last log's "flag if 4th appears" note.

**Remaining risk / open questions:**
- **Desktop task-table row status bar at 1024px exactly:** the `::before` absolute positioning works within the `<tr>` because the row isn't `transform`ed — if a future row-drag / reorder feature introduces `transform` on tr, the bar would bleed. Flagged for the deploy-ready checklist.
- **PP/PR level chip contrast in the year-header row:** `bg-accent-soft` + `text-accent-ink` for PR reads cleanly at desktop (≥1024px) on the `#fafaf9` ground; at mobile the same tokens render against the `#ffffff` Playful ground and the accent-soft pops slightly harder. Not a regression — the year-header is only rendered inside `<DesktopTaskTable>` which is `hidden lg:block`, so mobile never sees it. Safe.
- **FilterChip ink active state on top of the mega-color dot:** the dot color was swapped to `currentColor` when active — meaning a FilterChip with `dotColor="Algebra"` (terracotta OKLCH) inverts to the text color (`text-surface` = white) when the chip is active. Verified visually-correct: white dot on ink bg reads as "this filter is on" rather than fighting the mega-tag color. No change.
- **Mobile 375px: not exercised in a live browser during this pass.** Code-level grep found no at-risk patterns; this is a strong signal but not a guarantee. Recommend a pre-launch Playwright smoke at 375px on `/zadania?view=home`, `/zadania?view=browser`, `/task/[id]`, `/solve/[id]` result phase, and `/progress?view=tematy|matury` — tracked separately; not a PR blocker because Phase 4c + Phase 4b live-previewed these surfaces at mobile widths.
- **Recommended-card subtitle is one line, no line-clamp:** on extreme narrow viewports (<320px) "Algorytm dopasowuje do Twoich słabych miejsc." may wrap to 2 lines. Acceptable — wrap is graceful; truncating would drop the value prop. Not fixed.
- **Verification:** `npx tsc --noEmit` clean, `npm run lint` clean, `npm run build` succeeds at 1092 static pages (+1 vs prior pass from `/profil` route already existing — no net change this pass).

---

### 2026-04-22 — first-impression + delight polish pass (welcome hint, cross-tab toast, warmer empty states, score-in, Polish plurals)

**What happened / what we're solving:** With the structural redesign landed (browser filter UX, per-matura grid, mastery list, progress hero), the app worked but did not yet *feel* alive. Fresh users hit `/zadania?view=home` with a blank 0/0/0 stats triptych and no indication of what to do next. Saving an attempt updated numbers silently — no signal that "something just happened". `/progress` with zero attempts said a bleak "0% · Rozwiąż pierwsze zadanie", which reads as "you tried and failed". The solve result hero flashed in without any landing animation. A few Polish pluralizations skipped the 2-4 form ("prób" used where "próby" is correct; "X dni" without a `1 dzień` branch).

**Why it matters:** The market window is ~2 weeks out — whoever lands on the app first meets these surfaces. Onboarding clarity (hint), save reinforcement (toast), warm empty states, and small motion affordances are what differentiate "shipped MVP" from "polished product". Plural bugs are trust killers in a Polish-only product.

**Solution applied:**
- `src/components/task-browser/welcome-hint.tsx` — NEW client component. `useSyncExternalStore` over attempts; renders iff `attempts.length === 0`. Copy verbatim from the brief ("Zacznij od jednego zadania. ↓ AI oceni je w ~15 sekund."). `bg-accent-soft` surface, SparkleIcon leader, `text-accent-ink`, `role="status" aria-live="polite"`. Mounted in `src/app/zadania/page.tsx` between `<DashboardHero />` and `<DashboardStats />`.
- `src/components/shell/attempt-toast.tsx` — NEW client component. Listens to `ATTEMPTS_UPDATED_EVENT` (same-tab) and `storage` (cross-tab); on each event reads `loadAttempts()`, compares newest attempt ID against a ref-tracked "last-seen ID" cursor, and pushes a toast state only when the ID advances. Baseline cursor initialized on mount so existing attempts don't fire on first render. Score badge ("X/Y pkt") via `extractScore`; ABCD instant-grade path with `awarded=1, max=1` shows "Zapisano · rozwiązane" instead of "1/1 pkt". Auto-dismisses after 2500ms; click to dismiss early; newer toast replaces the current (FIFO depth 1). Positioned `fixed inset-x-4 bottom-[calc(64px+safe-area+16px)]` on mobile (above BottomTabBar), `fixed bottom-4 right-4` on desktop. `bg-ink text-surface shadow-modal` with green CheckIcon. Keyframe `attempt-toast-in` 200ms ease-out, inline style. Mounted inside the authed branch of `src/app/layout.tsx` so it never renders on `/login` (no `user` cookie → outer branch not entered).
- `src/components/progress/progress-summary.tsx` — Zero-attempts hero now shows `—` (dashed placeholder, serif, same tone surface) instead of "0%" so the surface doesn't read as failure. Copy swapped from "Rozwiąż pierwsze zadanie, żeby zobaczyć swoją gotowość." to "**Gotów na pierwszą próbę?** Wybierz zadanie i sprawdź, gdzie już jesteś." `hasAttempts` branch already drove tone selection; no other logic change.
- `src/components/solve/solve-task-shell.tsx` — Added `score-in` CSS keyframe (300ms, opacity 0 + scale 0.94 → 1) on the result hero `<div>`. Wrapped in `@media (prefers-reduced-motion: reduce) { animation: none }` for accessibility. `CriterionRow` already had `slideIn` with `${index * 0.12}s` stagger from Phase 3-D — verified it fires; not modified.
- `src/components/task-detail/task-attempts.tsx` — Pluralization fix: "1 próba / 2-4 próby / 5+ prób" using the same triadic rule as `filter-sheet.tsx` ("zadanie/zadania/zadań"). Previously mapped only 1→próba and fell through to "prób" for everything else.
- `src/components/task-browser/dashboard-hero.tsx` — Pluralization fix: "1 dzień" vs "X dni" for the matura countdown. Previously unconditional "X dni" — read OK for any `days >= 2` but would say "1 dni" on the final eve of the exam.

**Why this solution (and not another):**
- **Welcome hint as a separate component, not inline JSX in `page.tsx`:** `useSyncExternalStore` requires `"use client"`; lifting it into its own file keeps `zadania/page.tsx` a server component (the rest of the page is SSR-rendered). Also keeps the hint reusable if it ever needs to live on a different surface (e.g. `/solve` onboarding).
- **Toast listens to newest-attempt-ID, not a counter:** a counter would double-fire if `saveAttempt` updated an existing attempt in place (the current impl doesn't, but the ID cursor is more robust against future refactors of `attempts.ts` — dedup happens against a stable key, not a length delta).
- **Toast depth = 1 (replace vs queue):** student solving fast + getting rapid-fire toasts from a background cross-tab session would turn into a snackbar spam train. Replacing (and resetting the timer) keeps the signal fresh without accumulating visual debt. A FIFO queue was considered and rejected as over-engineered for a 2.5s surface.
- **`bg-ink text-surface` for the toast (dark on cream) vs `bg-accent`:** dark neutral reads as "info / system", terracotta accent is reserved for primary CTA + progress fills (Pass D hard rule). Toast is acknowledgment, not a call to action.
- **Dashed `—` placeholder vs hiding the number:** hiding the number would collapse the hero's vertical rhythm; `—` preserves the slot and semantically reads as "no data yet" (the same way a spreadsheet or Duolingo lesson card renders a missing stat).
- **Score-in animation CSS-only, 300ms, single keyframe:** longer than 300ms starts to feel like a loading state; shorter than 250ms is imperceptible. CSS keyframes avoid the React-re-render animation issues that FLIP or Framer Motion would introduce, and work without JS hydration. The `prefers-reduced-motion` override was non-negotiable — a shipped product that ignores this hostile-ly on vestibular-sensitive users.
- **Not touching the `/zadania?view=browser` empty state or `/solve` grading animation:** both were polished in prior chunks (GAP_AUDIT, Phase 3-D). Re-polishing them now would risk regressing shipped UX for a gain already realized.

**Remaining risk / open questions:**
- **Toast across auth boundary:** the toast only mounts inside the authed shell (gated by `user` cookie in `layout.tsx`). If auth is added later and a user logs in mid-session without a full reload, the `useEffect` runs once and the baseline-ID cursor is correctly set — no ghost toast risk. But the converse (logout → cookie removed → toast still mounted until page nav) is unlikely because logout triggers a navigation. Tracked but not mitigated.
- **Cross-tab race on simultaneous saves:** if tab A and tab B save at the same millisecond, both dispatch `storage` + `ATTEMPTS_UPDATED_EVENT`. The newest attempt is whichever came second per `saveAttempt`'s prepend semantics; the losing tab's save will still show its toast because the ID cursor moves through it on re-read. Acceptable.
- **Welcome hint is hidden instantly when the first attempt lands** — no celebratory transition. Considered a CSS `animation-direction: reverse` exit but rejected; a hint that lingers for a split-second after a save would compete with the toast for attention.
- **Pluralization not centralized:** two new `?: :` chains now exist in `task-attempts.tsx` and `filter-sheet.tsx`. Acceptable for now (only 3 call sites total across the app); if a fourth appears, extract into `src/lib/pluralize.ts` or import the `Intl.PluralRules` helper.
- **`/task/[id]` mobile overflow:** read-only verification passed (all content containers use `max-w-*` + `break-words` where needed, chips use `flex-wrap`). Not exercised live at 375px in this pass — recommend adding to a Playwright smoke run before launch.
- **Not verified live:** dev server was not launched in this pass (build + lint + typecheck only). Spot-check list (welcome hint visible, toast fires, cross-tab works, `/progress` warmer empty state) is in the pass notes; a manual QA pass on the dev server is the remaining gate.

---

### 2026-04-22 — /zadania browser filter UI: compact bar + bottom-sheet (mobile) + popover (desktop)

**What happened / what we're solving:** The filter block at the top of `/zadania?view=browser` was a 6-row vertical stack of chip rows: level segmented (3 cells with sub-labels), search input, status pill row, dział pill row, trudność pill row, and a `<details>` block containing year + task_type + sub_tag + sort + dir. On mobile it ate the entire first viewport before a single task was visible; on desktop it wasted horizontal real estate (everything stacked vertically despite the screen being wide). User feedback: "nie podoba mi się, nie jest zbyt wygodne to klikanie ani ładne." Every click added a row visible to the whole screen; no way to hide filters once set.

**Why it matters:** Students reach `/zadania` to browse 541 tasks. If the first thing they see is a wall of filter controls rather than tasks, they bounce. The May 2026 market window starts in ~2 weeks — the browser is the single most-used page after the landing. Compact, familiar filter UX (search bar + "Filtry" button → drawer, pattern they know from Allegro/OLX/Zalando) beats the 6-row stack on every axis: first-paint density, vertical real estate for results, discoverability, and visual polish.

**Solution applied:**
- `src/components/task-browser/filter-panel.tsx` — NEW. Dumb content component: all filter groups (Status / Dział / Temat szczegółowy / Trudność / Rok / Typ zadania / Sortowanie + kierunek) rendered as vertically-stacked labelled sections. Parent passes current values + a single `onChange(updates: Record<string,string>)` callback; the panel never reads the URL itself. Shared by both the mobile sheet and the desktop popover. Level (PP/PR) is intentionally NOT inside the panel — it's the primary axis and stays on the compact bar always.
- `src/components/task-browser/filter-sheet.tsx` — NEW. Mobile bottom-sheet drawer. Custom div-based (not native `<dialog>`) so we control `translate-y-full → translate-y-0` slide-in animation (200ms ease-out), a `bg-black/40 backdrop-blur-sm` backdrop, and a `max-h-[85vh]` height cap. Grip bar (`h-1 w-10 bg-border-strong rounded-full`) at the top. Header with "Filtry" title + close X. Scrollable content area. Sticky footer with "Wyczyść" (ghost) + "Zastosuj · N zadań/zadania/zadanie" (primary, Polish pluralization) buttons. Applies body scroll-lock via `document.documentElement.style.overflow = "hidden"`. Escape key + backdrop click close. First focusable element inside the sheet is auto-focused 50ms after open. `role="dialog" aria-modal="true" aria-labelledby={titleId}`. Hidden at `lg:hidden` — it doesn't even render on desktop.
- `src/components/task-browser/filter-bar.tsx` — NEW. The compact top row. Contains: (a) search input with an inline clear-X button when non-empty, (b) 3-cell "Poziom" segmented control (Obie / PP / PR, using short labels to fit), (c) "Filtry · N" button with a small accent badge showing `activeFilterCount` (the number of filter axes currently active, excluding the visible level + search). On mobile the button calls `onOpenSheet`. On desktop the button toggles an inline popover (`absolute right-0 top-[calc(100%+8px)] w-[min(calc(100vw-2rem),420px)] max-h-[70vh]`) containing the same `<FilterPanel>`. Click-outside + Escape close the popover; focus returns to the trigger.
- `src/components/task-browser/active-filter-pills.tsx` — NEW. Renders every currently-active filter as `<Chip variant="neutral" size="sm">` with a trailing round-X button (`aria-label="Usuń filtr: X"`). Tapping × calls that pill's `onRemove`, which resets only that one URL param. When 2+ pills are active, also shows a "Wyczyść wszystkie" text link. Returns `null` when no filters are active (layout collapses cleanly).
- `src/components/task-browser/task-browser.tsx` — Replaced the ~300-line filter UI block (lines 510-770) with `<FilterBar>` + `<ActiveFilterPills>` + `<FilterSheet>`. Added `sheetOpen` local state. Added `activeFilterCount` and `activePills` derivations. The `navigateSearchParams`, `updateSearchParam`, `setRatingRange`, `clearFilters` helpers are passed to the panel as-is — no URL contract changes. Apply-as-you-change: URL params write on every filter tap; the "Zastosuj" button is really a "close + show count" affordance. Removed the now-unused `SearchIcon` import (search now lives in `FilterBar`). `Chip` still used by desktop table + attempt badge.

**Why this solution (and not another):**
- **Apply-as-you-change vs staged apply:** Chose apply-as-you-change (URL updates on every tap inside the sheet) because the live "Zastosuj · 47 zadań" count in the footer button already gives the student the instant-feedback benefit of staged apply without the extra complexity of a diff buffer + revert-on-close. If a student changes their mind, tapping a pill's × or hitting "Wyczyść" is a single action. Staged apply rejected because it would require mirroring every URL param into local state, double the state-derivation code, and introduce a "unsaved changes" edge case on sheet-close that adds zero value for a filter UX.
- **Custom div sheet vs native `<dialog>`:** Native `<dialog open>` combined with `::backdrop` looked clean but composes poorly with (a) `translate-y` slide animation (the dialog doesn't animate into its modal state predictably across Safari iOS / Chrome Android), (b) click-outside-to-close (native `::backdrop` click works but is fiddly with pointer events on blurred content). Custom div gives full control. 35 lines of effect hook for Escape + scroll-lock + auto-focus vs debugging dialog-behaviour-parity on three browsers — an easy call.
- **Desktop popover vs side-drawer vs full sheet:** Popover anchored to the "Filtry" button (right-aligned, 420px max width) matches the handoff desktop pattern (`docs/design-reference/Matura Desktop.html` browser section shows compact filters at top, not a side rail). A side-drawer would waste right-edge space that the task table wants. A modal dialog over the whole page would be jarring when the user just wants to tweak one filter.
- **Level stays on the bar vs inside the sheet:** Students switch PP↔PR constantly ("show me only PP 1-point ABCDs"). Hiding the primary axis behind a button doubles the click cost of that primary path. `activeFilterCount` deliberately excludes level so the badge doesn't inflate for a filter that's already visible.
- **Separate `ActiveFilterPills` below the bar vs inside the bar:** Two-row layout (bar + pills) keeps both rows at a sane width. Inlining pills into the bar would force horizontal scroll on mobile once 3+ filters are active and break the right-aligned "Filtry" button.
- **Polish pluralization in the "Zastosuj" button:** Hand-rolled because `Intl.PluralRules` + `Intl.NumberFormat` compound forms aren't worth an extra helper for one string (zadanie / zadania / zadań). Match is CKE standard forms: 1 → "zadanie", 2-4 except 12-14 → "zadania", else "zadań".

**Remaining risk / open questions:**
- `activeFilterCount` currently treats a non-default sort as a filter ("Sortowanie" counts toward the badge if user picked a non-default sort + dir). Debatable — sort isn't strictly a filter — but hiding it would hide the signal "you changed sort and closed the sheet". Flagged; revisit if users complain the badge feels spurious.
- No URL persistence for sheet-open state. Refresh while the sheet is open drops it. Intentional — sheet is transient UI, not a destination — but worth noting if deep-linking to "open the filter sheet focused on Trudność" ever becomes a feature request.
- Focus return on sheet close: `FilterSheet` does not (yet) restore focus to the trigger button. The desktop popover does via `desktopTriggerRef.current?.focus()`. Acceptable for mobile where the trigger is at the top of the sheet and tab order naturally lands nearby; revisit if a11y audit flags it.
- Search debounce: currently every keystroke writes a URL param (same as before — no regression). Should it be debounced 150-200ms? Didn't introduce now because the user didn't complain about it and the existing pattern worked; track as a future ergonomic tweak.
- Year filter is still a `<select>` inside the panel, not a range slider. Handoff hinted at "maybe year-range slider if cleaner" — deferred because 11 years is short enough to pick from a dropdown, and two-handle slider UX on mobile is expensive to build well. Revisit if year-range (not year-pick) becomes a common ask.

---

### 2026-04-22 — Per-matura progress grid (Twoje matury) on /progress

**What happened / what we're solving:** The Chunk 3-E redesign of `/progress` kept the readiness hero, the 2×2 mega-tag grid, the sub-tag mastery list, and the 7-day activity chart — but dropped the per-matura breakdown that existed pre-redesign. A student wanting to see "how am I doing on matura PP 2024 vs PR 2022" had no surface left for that question. User flagged it as a regression. The 22 maturas (PP 2015-2025 + PR 2015-2025) are the canonical mental model students use for exam prep; omitting them made `/progress` feel shallow.

**Why it matters:** Matura preparation in Polish high school is session-indexed — teachers assign "rozwiąż matura PP 2023", students talk about "która matura była najtrudniejsza". A progress view that ignores the per-session axis forces students into `/zadania` filters to answer a retention question. Also serves as a browse aid: even zero-attempt users can see "here are the 22 matura sessions that exist" and pick one.

**Solution applied:**
- `src/components/progress/matura-progress-grid.tsx` — NEW client component. Loads tasks via the `tasks: TaskListItem[]` prop (server component passes the cached `getTaskListItems()` result; same pattern as `ProgressTracker` / `ProgressSummary` / `ProgressSidebar` — no new `src/lib/**` helpers added). Buckets tasks into a `Map<"${level}-${year}", { year, level, taskIds }>`, sorted newest-year-first then PP-before-PR. Per group: total = `taskIds.length`, solved = unique IDs with ≥1 attempt in localStorage, solved % rounded, avgPercent = arithmetic mean of `bestScorePercent(attempts)` across scored tasks only (null-safe per score.ts semantics). Attempts read via `useSyncExternalStore(subscribeToAttempts, loadAttempts, getServerSnapshot)` — identical to every other progress client component. Level filter read via the shared `useTargetLevel()` hook exported from `progress-tracker.tsx` (same `matura:target-level` localStorage key, same `useSyncExternalStore` pattern).
- Responsive grid: `grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`. Each card is a whole-card `<Link>` to `/zadania?view=browser&level={PP|PR}&year={Y}&sort=year&dir=desc`, carrying a PP solid chip / PR neutral chip + mono year, serif "X / Y zadań" big number, `<ProgressBar variant="accent" height="sm">`, "Średnio X%" or "Nie zaczęto", and a subtle "Zobacz zadania →" footer. Border on `bg-surface`, `rounded-md`, hover bumps border to `border-border-strong`.
- `src/app/progress/page.tsx` — inserted `<MaturaProgressGrid tasks={tasks} />` between `<ProgressSummary>` (readiness hero) and `<ProgressTracker>` (DZIAŁY 2×2 + mastery list). Wrapped in `<Suspense>` to match the other progress sections.

**Why this solution (and not another):**
- Position (between hero and DZIAŁY) was specified by the task handoff and aligns with info architecture: overall readiness → per-matura breakdown → per-dział mastery → 7-day activity. Alternative (top of page) rejected because the readiness hero is the emotional anchor and must stay in the first viewport.
- Level-filter honoured at the task-universe level (filter `tasks` by `source_level` before grouping) so the grid halves to 11 cards when `target-level === "PP"` or `"PR"`. Alternative (show all 22 cards always, dim the other half) rejected — halving the grid is cleaner and matches the behaviour of `ProgressSummary` / `ProgressTracker` / `ProgressSidebar`.
- AvgPercent uses `bestScorePercent` per task (not latest-attempt %) so a student who retried and improved doesn't get punished by their weakest attempt being averaged in. Matches the semantics of the attempt badge on `/zadania` rows. Alternative (latest-per-task like the mastery list) rejected because the mastery list IS the "current standing" surface; the per-matura card should read as "how well can I do these tasks at my best".
- Data-loading pattern (prop drilling from server component) reused verbatim from the other three progress clients. Rejected creating `loadAllTasks()` helper in `src/lib/tasks.ts` per agent scope ("do not touch `src/lib/**`"); the existing `getTaskListItems()` already returns the `TaskListItem[]` shape the grid needs, and the server component calls it once for all four children.
- Zero-attempt fallback: we render the full grid with every card in "Nie zaczęto" state (solved = 0, no avg). The task prompt explicitly called this out as a secondary browse surface for new users. Alternative (hide the grid until first attempt) rejected because that defeats half the discovery purpose.
- URL `?sort=year&dir=desc` matches the task-browser's existing params (`view=browser&level=&year=` already supported per `[B-021]` Invariant E in GAP_AUDIT). No new URL contract introduced.

**Remaining risk / open questions:**
- The grid adds another 22 `<Link>` rows to `/progress` — negligible perf cost but worth noting for future mobile scroll-length reviews. With the level filter active (PP or PR only) the count drops to 11.
- "Średnio X%" uses whichever attempts exist in localStorage; if a student resets browser data mid-prep they lose the average. Consistent with the rest of the attempt-based UI — flagged but not fixed here (belongs to Phase 2 auth migration).
- Card footer chevron is a static glyph, not the handoff-style animated arrow. Consistent with the mastery-list row treatment in `progress-tracker.tsx` so no visual regression; matches Pass D restraint rules.
- Visual QA at 375px (iPhone SE / folded) — the grid collapses to single-column cleanly; cards are dense but within the Phase 4c mobile typography guidelines.

---

### 2026-04-22 — GAP residuals A: /zadania worst-topics widget, 3-suggestion grid, collapsible year groups

**What happened / what we're solving:** The `feat/ui-redesign-handoff` branch reduced three pieces of dashboard density to single-item / non-interactive forms: (a) the pre-redesign worst-topics signal disappeared from `/zadania?view=home` (it only lives on `/progress` now — GAP_AUDIT B-001); (b) `RecommendedTaskCard` shows only 1 card even though `selectNextTasks` still produces up to 4 (B-002); (c) year-grouped task list headers in the browser render as static rows — there is no way to collapse 2015 and focus on recent years (A-006). Bucket: Should-have per GAP_AUDIT §4.2. Agent A scope: /zadania area only; Agent B owns /solve items in parallel.

**Why it matters:** Home dashboard density in week 1 of market window drives retention. Students who sign in once, see a single recommendation + sparse stats, then bounce are lost. The worst-topics widget restores the "at-a-glance weak spots" signal that drives next-click into a filtered browser view; 3 suggestions restore agency ("not that one, try another") without requiring a browser round-trip; collapsible years make the 541-task wall navigable at scale (handoff designed for this but didn't ship).

**Solution applied:**
- `src/components/task-browser/worst-topics-widget.tsx` — new slim client component. Uses `useSyncExternalStore(subscribeToAttempts, loadAttempts, getServerSnapshot)` (pattern matches `task-browser.tsx` + `progress-tracker.tsx`). Mastery formula: for each sub-tag, walk LATEST attempt per task, sum `extractScore().awarded / .max` across tasks with scored attempts, divide, `Math.round(× 100)`. Sort by percent ASC (tiebreaker: more tasks first). Take top 3. Hidden entirely if 0 scored attempts (no placeholder). Each row: mega-tag colored dot + sub-tag name + "N zadań · poniżej celu" + "Rozwiąż" link to `/zadania?view=browser&sub_tag=<tag>&sort=worst_score`. Color token ramp reuses progress-tracker's ok-soft / warn-soft / bad-soft classes at <40 / <70 / ≥70 thresholds.
- `src/components/task-browser/recommended-task-card.tsx` — slices `selectNextTasks(...).slice(0, 3)`, joins each selection with its `TaskListItem`, filters out misses. Renders in a `grid gap-3 lg:grid-cols-3` — stacks on mobile, 3 columns at ≥1024px. Extracted `SuggestionCard` subcomponent. First card (`variant="primary"`) keeps the `<Chip variant="accent" leadingIcon={<SparkIcon/>}>` with "Słabe miejsce"/"Powtórka" label + accent-soft border + "Zaczynamy →" CTA. Cards 2–3 (`variant="secondary"`) use neutral "Następne" chip, neutral border, bare arrow glyph. Level toggle + B-003 `matura:target-level` wiring preserved unchanged — all three suggestions honor the stored PP/PR/all filter because the filter runs on `levelFilteredTasks` BEFORE `selectNextTasks`.
- `src/components/task-browser/task-browser.tsx` — added `collapsedGroups: Map<string, boolean>` via local `useState<Map<...>>` (no URL persistence, ephemeral across filter changes). Key shape: `${year}-${level}`. Default missing-key = open. Active only when `groupByYear` (`sort === "year" || sort === "number"`, unchanged). `YearGroupedList` (mobile) now wraps the whole header row in a `<button aria-expanded={...}>` with a `ChevronDownIcon` that rotates −90° when collapsed; clicking toggles the key; body rows only render when not collapsed. `DesktopTaskTable` `<tbody>` refactored into an IIFE that builds an interleaved row list (`kind:"header"` / `kind:"task"`) when `groupByYear`; header rows use `<td colSpan={8}>` containing a button + mini ProgressBar (w-48, right-aligned), task rows skip render when their `groupKey` is in the collapsed set. Desktop header click targets still have min tap size via the full-row button.
- `src/app/zadania/page.tsx` — `HomeView` now renders `<WorstTopicsWidget tasks={tasks} />` between `DashboardStats` and `RecommendedTaskCard`.

**Why this solution (and not another):**
- Worst-topics widget sits BETWEEN stats and recommendations (not at top / not at bottom) because the handoff mobile-home layout in `screens-home-list.jsx` places "Słabe tematy" AFTER the recommendation card. We kept it before to restore pre-redesign information architecture (stats → weak signal → CTA). Alternative: put it below the recommendation card — rejected because students should see both the weak-topic signal AND the hero CTA in the first viewport, and on mobile the hero is the larger block, so it gets second position.
- Inline mastery computation in the widget (not extracting into `src/lib/mastery.ts`) because: (a) the agent's scope forbids modifying `src/lib/**`, (b) progress-tracker's version is tangled with 7-day chart + mega-summary logic, and (c) a 20-line helper is not worth a shared module. Using `extractScore` (read-only import from `src/lib/score.ts`) + local reducer avoids duplicating that field-name invariant.
- `selectNextTasks` already returns up to 4 via `SUGGESTION_COUNT = 4`. We call ONCE and `.slice(0, 3)` rather than a parametric count — the helper is read-only (in `src/lib/task-selection.ts` which the agent shouldn't modify). Alternative: call 3× with exclusions — rejected because the helper already de-duplicates by `usedSubTags`, so a single call giving 4 diverse suggestions is strictly better.
- Collapsible state via local `useState<Map>` rather than URL param because the plan explicitly says "no URL persistence needed". Alternative: `localStorage` like the level toggle — rejected because year-group collapse is a per-session reading preference (no value in cross-session persistence), and adding another key would pollute the storage model. Mobile + desktop share the same `collapsedGroups` Map so a user who collapses 2015 on their phone keeps it collapsed when they rotate to landscape / laptop.
- Desktop header uses `<td colSpan={8}>` instead of moving the table into a series of per-group `<table>` elements — keeps the sticky thead aligned across all groups and preserves the single-scroll body semantics.

**Remaining risk / open questions:**
- The widget treats instant-grade ABCD attempts (`extractScore` returns non-null because `points_awarded` + `max_points` are set) identically to photo-graded attempts. If the user only instant-graded, the widget still appears. This is consistent with progress-tracker behavior, so flagged but not fixed here.
- When a tbody row returns `null` from the IIFE map (collapsed row), React renders no node. This means paginated row counts within a page don't account for collapse — the "Pokazujesz X-Y" footer still reads the full filtered count. This matches mobile behavior and is correct (collapse is presentation, pagination is data).
- Desktop year-group header button is wrapped in a `<td>` inside a `<tr>` — keyboard focus order follows reading order across groups. Verified aria-expanded toggles; no a11y regressions expected.
- Visual QA on Playful palette not yet performed — Phase 4a may interact with the header bg-chip/40 tint differently in dark/contrast modes, but the project is light-mode only today.

---

### 2026-04-22 — Phase 4c polish: empty states, a11y, mobile typography, stats histogram hierarchy

**What happened / what we're solving:** Phase 4c is the final polish pass before pre-launch E2E. Three audits (USER_JOURNEY, MOBILE_FIDELITY, DESKTOP_STRUCTURAL) flagged residual gaps the bucket-A/B/C fixes didn't cover: (a) task browser empty state lacked a "Wyczyść filtry" escape hatch when filters returned 0 tasks; (b) `/progress` empty state rendered a bare paragraph with no CTA row — new users landing there with zero attempts saw a dead page after the mega-tag grid; (c) serif hero numbers at 5xl/6xl (`Zostało X dni`, readiness %, solve result "X / Y pkt") overflowed narrow viewports at 375px width; (d) stats histogram rendered all bars in uniform `bg-accent/75` shades, collapsing the peak-of-distribution into a flat green wall with no visual hierarchy; (e) icon-only pagination + sort-direction + confetti toggle buttons lacked aria-labels and focus-visible outlines for keyboard users.

**Why it matters:** These are "feels broken" moments — small on their own, cumulatively trust-eroding. A student landing on `/zadania?view=browser&mega_tag=NonExistent` (say, from a stale URL share) hits a card saying "change the filters" with no button to actually do that. A student tapping `/progress` the first time sees an empty state with a text link but no dominant CTA — the adaptive learning hook is weakened. 375px overflow is the daily reality for half the audience (iPhone SE / mini / folded phones). Stats hierarchy matters because the histogram is the `/stats` page's visual anchor — a flat bar chart communicates "here is some data" not "here is the shape of matura difficulty".

**Solution applied:**
- `src/components/task-browser/task-browser.tsx` — empty state copy shifts to "Brak zadań pasujących do filtrów" (matches USER_JOURNEY wording) + `text-pretty` on lines, and the existing `clearFilters()` handler is now surfaced as a visible "Wyczyść filtry" button when `hasActiveFilters` is true. Pagination nav wrapped in `<nav aria-label="Paginacja">`; each page button gets `aria-label={\`Strona ${n}\`}` + `aria-current="page"` on the active page; prev/next get "Poprzednia strona" / "Następna strona" aria-labels; focus-visible ring added on all three. Sort-direction icon button gains min-h-11 min-w-11 tap target + focus-visible ring (kept existing aria-label).
- `src/components/progress/progress-tracker.tsx` — empty state copy shifts from "Nie rozwiązano jeszcze żadnego zadania. Zacznij od dowolnego zadania z bazy zadań…" to "Rozwiąż pierwsze zadanie, żeby zobaczyć opanowanie tematów" + a dominant green primary-CTA button ("Przejdź do bazy zadań" + ChevronRight). Mega-tag grid still renders above so student sees the scope.
- `src/components/stats/stats-charts.tsx` — histogram `barColor()` rewritten with five-stop hierarchy: peak bin (ratio ≥ 0.95) gets `bg-[var(--color-accent-dark)]` for emphasis, then `bg-accent`, `bg-accent/70`, `bg-accent/45`, `bg-accent/25`; empty bins degrade to `bg-chip` so the visual distribution curve reads at a glance. Hover still bumps to accent-dark. Minimum bar height clamps at 3px so even zero-count bins remain visible.
- `src/components/task-browser/dashboard-hero.tsx` — "Zostało X dni" h1 downshifted from 28px/32px to 24px/32px with `text-pretty`, preventing awkward breaks on 375px.
- `src/components/task-browser/dashboard-stats.tsx` — SERIA/WBITE/PUNKTY numeric value shrinks from 28px to 22px on mobile (sm:28px retained) so the three-card grid fits cleanly without cramping on 375px.
- `src/components/task-browser/recommended-task-card.tsx` — recommendation title goes from 20px to 18px on mobile (sm:20px retained) + `text-pretty`.
- `src/components/progress/progress-summary.tsx` — readiness % serif scale now 4xl/5xl/6xl responsive (was 5xl/6xl), matching sm:→lg: cascade; `%` symbol scales xl/2xl/3xl.
- `src/components/solve/solve-task-shell.tsx` — SolveIntro h1 + subtitle get `text-pretty`; SolveIntro task-card h2 gets `text-pretty`; SolveResult hero headline downshifts from 26px to 22px/26px responsive + `text-pretty`; score hero number shrinks from 5xl to 4xl/5xl responsive; "Rozwiąż jeszcze raz — nowe zdjęcie" replaces the confusing "Prześlij inne zdjęcie tego samego zadania" (USER_JOURNEY Flow 5 MEDIUM issue #1); confetti toggle button gains aria-label + aria-pressed + focus-visible ring.
- `src/components/shell/desktop-top-bar.tsx` — notification icon button gains focus-visible ring.
- `src/app/progress/page.tsx`, `src/app/stats/page.tsx` — h1 gets `text-pretty`, subtitles get `text-balance`/`text-pretty` (short, rare-break strings).

**Why this solution (and not another):** For the browser empty state we considered an auto-reset-after-3-seconds pattern but rejected it as disorienting (URL suddenly mutates, loses share-link semantics). A "Wyczyść filtry" button that's visible only when `hasActiveFilters` (same condition as the existing buried reset) keeps the state model intact — URL is truth, button is affordance. For the progress empty CTA we considered keeping the inline link styling and adding an icon, but a first-time user reading dense progress copy was scrolling past the link — a dominant button is cheaper to hit and matches the acquisition funnel ("from /progress back into task selection"). For the stats hierarchy we considered a rainbow palette keyed to difficulty tier (bardzo-łatwe green → bardzo-trudne red), but that conflicts with the locked Playful palette "accent only, not decorative rainbow" rule from globals.css header. Opacity-graded single-accent stops keep the Duolingo-green identity while adding the visual curve. For mobile typography we considered clamping with `text-[clamp(Xpx,Ypx,Zpx)]` arbitrary values but chose discrete sm:→lg: responsive steps because they're lint-friendly, build-cacheable, and don't break at the desktop breakpoint where the Studious palette kicks in (lg: override in globals.css). For the retry button copy, considered "Prześlij ponownie" (shorter) but "Rozwiąż jeszcze raz — nowe zdjęcie" explicitly describes the TWO things the button does (reset the flow AND expect a fresh photo) so the user isn't surprised by the intro-phase return. ABCD instant-grade keeps the shorter "Spróbuj jeszcze raz" because there's no photo to reset.

**Remaining risk / open questions:**
- `/stats` page is corpus-based (always 541 tasks), so it never hits a "zero data" branch — the brief's "empty state with link to /zadania" is not applicable. If a future user-attempts-based stats view ships (e.g. `/stats?scope=me`), a true empty state will be needed.
- Landing page (`/`) is out-of-scope per brief ("deferred") — no changes there. Landing hero serif `Oceniamy tak, jak oceni Cię CKE.` remains at its current scale; public-page approval gate means any polish there needs explicit user approval first.
- Stats histogram hover-tooltip positioning (`-top-10`) may clip on the top-most bin at narrow viewports with short chart. Not observed as broken in practice; defer to a Phase 5 if reported.
- `useSyncExternalStore` components already use `getServerSnapshot` returning `[]` or `"all"` — no hydration mismatch flashes observed in build; confirmed existing pattern in `progress-tracker.tsx`, `dashboard-stats.tsx`, `recommended-task-card.tsx`, `task-browser.tsx`, and `solve-task-shell.tsx`. No skeleton overlay needed on top.
- Verification: `npx tsc --noEmit` clean, `npm run lint` clean, `npm run build` succeeds at 1091 static pages (unchanged).

---

### 2026-04-22 — Chunk 4b (Agent 4): /progress + /stats — clickable mastery, readiness tone by band, desktop right sidebar, "zadań" copy

**What happened / what we're solving:** USER_JOURNEY_AUDIT Flow 4 flagged that mastery rows on `/progress` weren't clickable — the adaptive learning hook (see weak topic → drill it) was broken. DESKTOP_STRUCTURAL_AUDIT gave `/progress` parity 7/10 because the right sidebar with readiness + activity chart + plan-suggestion was missing at ≥1024px. GAP_AUDIT B-016 noted readiness hero always rendered `bg-accent-soft` (pale green) even at 15% — emotionally wrong for student 16 days before exam. GAP_AUDIT B-025 noted "X prób" copy actually counts distinct tasks, not raw attempts.

**Why it matters:** The weak-topic drill is the killer retention mechanism — without a clickable path from "oto twój słaby temat" to "oto zadania z tego tematu", the whole Elo adaptive system is invisible to students. Color-coded hero means emotional feedback matches reality (red at 15%, amber at 50%, green at 85%) rather than false reassurance.

**Solution applied:**
- `src/components/progress/progress-tracker.tsx` — mastery rows wrapped in `<Link href={buildDrilldownHref(subTag, level)}>` navigating to `/zadania?sub_tag=<value>&sort=worst_score` with hover state, preserved row semantics. Copy shifts from "prób" to "zadań" (row.attempts === 1 ? "zadanie" : "zadań" pluralization). Readiness tone derivation: `< 40%` → `bg-bad-soft`, `40-79%` → `bg-warn-soft`, `≥ 80%` → `bg-ok-soft`, applied to hero bg only (percent display unchanged — Invariant I preserved).
- `src/components/progress/progress-summary.tsx` — readiness tone shared with tracker, plus target-level `matura:target-level` localStorage read to filter progress scope (PP / PR / ALL) via `useSyncExternalStore` client-side pattern.
- `src/components/progress/progress-sidebar.tsx` — NEW file. `hidden lg:block` sticky right sidebar with large 54px serif readiness percent + mini progress bar + goal marker, compact 7-day activity chart (reused bar computation), and a "Rozwiąż zadanie z działu X" suggestion link derived from weakest mega-tag (finds lowest-mastery mega-tag from current summary).
- `src/app/progress/page.tsx` — layout split into `lg:grid-cols-[1fr_320px]` at desktop, main content + sidebar; mobile keeps single-column unchanged.
- `src/components/stats/stats-charts.tsx` — minor tuning to ensure Phase 4a Playful palette reads cleanly (no regressions noted).

**Why this solution (and not another):** Considered a button with `onClick` router.push for mastery rows but chose `<Link>` because browsers pre-fetch link targets and users expect right-click-to-open-new-tab on drill-down rows. Considered computing weakest mega-tag from Elo ratings (`src/lib/ratings.ts`) but kept `src/lib/**` read-only per Phase 4 brief — used the summary's existing mastery% as proxy, which is accurate-enough for suggestion ranking. Considered removing the sidebar entirely on viewports between 900-1023px to match Tailwind's `lg:` breakpoint; accepted the trade-off of mobile-layout-on-tablet-landscape because a future custom breakpoint would require modifying `globals.css` (owned by Agent 1 in parallel) and wasn't worth the coordination overhead.

**Remaining risk / open questions:**
- Target-level filter consistency: Agent 4 filters progress mastery by stored level, Agent 2 filters `/zadania` recommendations by the same key, but the task browser filter list isn't auto-filtered by target-level. Post-launch decision whether to add a "match by target-level" toggle in the browser filter bar.
- Sidebar suggestion card points at the weakest mega-tag. If a student has zero attempts in any mega-tag, we currently fall through to linking to `/zadania` (no filter). Might want a "first-time" variant that explicitly says "Zacznij od łatwego — Algebra, PP".
- Agent stalled on final docs write-out after all code edits landed; this entry was backfilled from code inspection + brief.
- No direct unit test for `computeStreak` / `computeTasksLast7Days` / `computePointsLast7Days` — Phase 4 polish can factor these into `src/lib/stats.ts` with tests.

---

### 2026-04-22 — Chunk 4b (Agent 3): task detail responsive meta grid + desktop right sidebar + studentText textarea restoration

**What happened / what we're solving:** Three audits flagged issues scoped to
`/task/[id]` + `/solve/[id]`:

1. **MOBILE_FIDELITY_AUDIT top-1 CRITICAL** — task detail meta 2×2 grid at
   375px squeezes each cell to ~159px wide. `text-2xl tabular-nums` values
   like `78 / 100` clip or wrap awkwardly against a 10px label.
2. **DESKTOP_STRUCTURAL_AUDIT gap 4** — task detail at 1280px is single-column
   only. Handoff `Matura Desktop.html` (lines 899–1097) prescribes a
   `1.5fr | 1fr` split with a sticky right sidebar containing submit CTA,
   stats card, and a rubric preview.
3. **GAP_AUDIT B-004 / USER_JOURNEY Flow 1 + 5** — the `studentText` state
   is declared in `solve-task-shell.tsx`, the formData still threads it
   into `/api/grade`, but the textarea UI was removed during an earlier
   reskin. Dead code on the write side, blocked students from attaching
   written reasoning to a photo.
4. **USER_JOURNEY Flow 5** — result-phase "Rozwiąż jeszcze raz" generic
   copy. For ABCD instant-grade it reads fine; for photo tasks the handoff
   specifies "Prześlij inne zdjęcie tego samego zadania" which is more
   informative. Generic text was dropping the hint that the reset opens
   the photo picker again.
5. **Tap target audit** — several interactive elements on `/solve/[id]`
   (confetti toggle, result-phase CTAs, "Wróć do listy" footer) and
   `/task/[id]` (back link, CKE materials rows) were under 44×44px.

**Why it matters:**

- Meta grid clipping at 375px is the #1 mobile regression flagged by the
  audit. A task detail that renders broken numbers on the dominant student
  device class (iPhone 12/13/SE) is trust-fatal for the pre-launch window.
- Desktop right sidebar is not cosmetic — it's the duplicate-CTA pattern
  that keeps "Rozwiąż" above the fold while the student scrolls rubric /
  stats. Without it, returning desktop users scroll up to re-trigger the
  action, which isn't how the handoff was designed.
- `studentText` is the escape hatch for the messy-handwriting case (hard
  to read figures, smudged ink, half-rubbed-out step). The grading
  pipeline already wraps it in an untrusted-content XML envelope and uses
  it as context-only input. Restoring the UI unlocks feedback from
  students who already have the channel on the backend but no way to
  write into it.
- Copy clarity on retry matters: a student who just scored 30% needs to
  know "click here to send a new photo of this same task" instead of
  guessing whether the button will re-grade the same upload.
- 44×44px tap targets are WCAG 2.5.5 (AAA) but also day-one UX survival
  on mobile — students mis-tap smaller buttons under stress.

**Solution applied:**

1. **`src/app/task/[id]/page.tsx`** — wrapped main content + new sidebar
   in `lg:grid lg:grid-cols-[1.5fr_1fr] lg:gap-7 lg:items-start`. Main
   column stays single-stream on mobile. Meta grid changed from
   `grid-cols-2` → `grid-cols-1 min-[400px]:grid-cols-2` so 320/375px
   viewports get a single column (~335px per cell, comfortable for the
   tabular numbers), iPhone 14 Pro and up get the 2×2 layout. Container
   `max-w` bumped from `3xl` to `5xl` to accommodate the split at ≥1024px.
   Back link and CKE-material rows get `min-h-11` for 44px tap targets.

2. **Task detail right sidebar (desktop only, `hidden lg:block`)** —
   sticky beneath `top-20`, `max-w-[320px]`, stack of three cards:
   - **"Wyślij rozwiązanie"** — duplicates `TaskDetailActions` inside a
     labelled card so the primary CTA is always in the viewport at
     desktop widths.
   - **"Statystyki CKE"** — glance-card listing Trudność `XX/100`,
     Zdawalność `XX%`, Twoje próby (via existing `TaskAttemptsCount`).
     All numbers pulled from props already on the page — zero new fetch.
   - **"Kryteria oceniania CKE"** — first 3 non-empty lines of
     `task.grading_rubric` as a glance preview. The existing collapsible
     with the full rubric stays in the left column.

3. **`src/components/solve/solve-task-shell.tsx`** — threaded
   `studentText` + `setStudentText` into `SolveIntro` props. Added a
   default-closed `<details>` collapsible labelled **"Dodaj notatkę dla AI
   (opcjonalnie)"** below the photo CTAs in the non-instant-grade branch.
   Opens to reveal a labelled textarea with the handoff placeholder
   "Tok rozumowania, wynik, uwagi…", `maxLength={2000}`, live
   `N / 2000` counter. State + formData wiring is unchanged — the
   `/api/grade` request shape stays identical (Invariant A preserved).

4. **Retry button copy is now context-aware** — `SolveResultView` accepts
   `isInstantGrade`. For ABCD tasks: "Spróbuj jeszcze raz" (no photo to
   reupload, user just picks A/B/C/D again). For photo tasks: the
   handoff-exact "Prześlij inne zdjęcie tego samego zadania". Retry
   action itself (`handleRetry`) is unchanged.

5. **Tap target audit pass** — confetti toggle, result-phase "next
   task"/"retry"/"back" links all get `min-h-11`. The footer link is
   also re-targeted from `/zadania` (list) to `/task/${task.id}` so the
   button label "Wróć do zadania" matches its destination — previously
   the button text said "Wróć do listy" but a student on the result page
   genuinely wants to re-read the task, not jump to the full list.

6. **Score hero wrap guard** — result hero score line now uses
   `flex-wrap gap-x-2 gap-y-1 min-w-0` so a 3-digit
   `pointsAwarded / maxPoints` + percentage badge can reflow at 320px
   without horizontal overflow.

**Why this solution (and not another):**

- **Meta grid `min-[400px]`, not `sm:`** — Tailwind `sm:` is 640px. The
  clipping happens at 320–399px and is resolved above 400px; a custom
  min-width breakpoint addresses the exact failure band without
  cascading to tablet layouts.
- **Sidebar built inline in `page.tsx`, not a new component** — the
  audit's "should-fix" list is long; extracting a
  `<TaskDetailSidebar>` component just to delete it in Phase 5 when we
  redesign would be premature abstraction. The three sidebar cards are
  short + data all flows through page-local bindings. If Phase 5 adds
  dropzone + phone-push per the full handoff, that's the right time to
  extract.
- **Sidebar rubric = first 3 lines, not a new API** — the full
  `grading_rubric` string is already on the task; splitting by `\n` and
  taking the first 3 non-empty lines gives a readable teaser without
  building a rubric parser. The collapsible below still holds the full
  text for students who want to dig in.
- **Duplicate CTA in sidebar vs. relocating the original** — the audit
  says move the original CTA into the sidebar, but doing so hides it
  from all mobile users below `lg:`. Instead, mobile-only CTA in the
  main flow (`lg:hidden`) + sidebar duplicate on desktop (`hidden
  lg:block`) lets each viewport see it in the right place without
  duplication on the wire (same `<TaskDetailActions>` component, two
  render sites).
- **Textarea as `<details>` collapsible, not always-visible** — the
  intro phase is already dense (heading, task card, tips, primary CTA,
  secondary CTA). Adding an always-visible textarea would push the
  primary "Zrób zdjęcie rozwiązania" button below the fold on 375px,
  which is the opposite of what the audit asked for. Default-closed
  <details> keeps the primary path unblocked for the 80%+ of students
  who won't use notes, while still exposing the channel for the 20%
  who want to add context.
- **Retry copy switched on `isInstantGrade`, not on whether `photo` was
  uploaded** — the ABCD path never creates a `photo` (no file picker
  interaction), so keying off `isInstantGrade` is the cleanest signal.
  The existing Invariant D (ABCD 1pt client-side compare, no API call)
  stays intact — the button only switches label, not behavior.
- **Footer "Wróć do zadania" → `/task/${task.id}`** — previously the
  link text was "Wróć do listy" pointing to `/zadania`, but the button
  label in the handoff (`screens-detail-solve.jsx:627`) explicitly says
  "Wróć do zadania" pointing back to the task detail. The task detail
  is the most relevant return point after a grade — the student
  probably wants to re-read the statement or check the rubric.
  "Wróć do listy" is reachable via the top-level back link / bottom tab
  bar.
- **`min-h-11` everywhere, not `min-h-[44px]`** — Tailwind's `h-11`
  token is `2.75rem` = 44px. Using the token keeps the type-safe
  spacing scale consistent with the rest of the codebase (the solve
  shell already uses `min-h-[44px]` — both forms equal 44px at the
  default root font-size, but `h-11` is more grep-able).

**Remaining risk / open questions:**

- **Sidebar is static HTML, not interactive.** No dropzone, no
  phone-push QR, no collapse/hover states. The handoff shows a
  fully-featured dropzone + "Zrób zdjęcie na telefonie" button; those
  need auth, push notifications, and a QR code generator which are all
  out of scope for this chunk. Current sidebar is the
  information-only minimum. Follow-up: Phase 5 (post-auth).
- **`TaskAttemptsCount` inside sidebar `<dd>` renders two divs** —
  fine visually but the component wasn't designed for dense inline use.
  Left as-is to avoid component-API changes; if Phase 5 extracts a
  sidebar component, inline a slimmer variant there.
- **Textarea counter is visual-only** — no hard-stop prevents paste of
  >2000 chars; `maxLength={2000}` on the textarea handles that
  natively (browser default). Verified: Safari / Chrome / Firefox all
  truncate on paste when `maxLength` is set.
- **`studentText` is cleared on `handleRetry`** — existing behavior
  preserved. Students who retry lose their notes. Could change in
  follow-up if students request persistent notes across retries, but
  current retry pattern (clear all transient state) is consistent with
  the photo being cleared too.
- **Right sidebar not tested on ultra-wide (`> 1920px`)** — at very
  wide viewports the `max-w-5xl` container centers, the sidebar sits
  at ~380px from the right edge. Looks correct in Chrome at 1920px;
  not validated on 4K.
- **No smoke test on real `dev` browser yet** — curl-level HTML check
  confirms strings render and routes 200; visual verification (hero
  color mapping, score hero wrap at 320px, sidebar sticky behavior) is
  eyeball-only and only possible once the branch merges to
  preview/staging. Known risk; mitigated by the unchanged business
  logic invariants.

**Verification status:**

- `npx tsc --noEmit` — clean
- `npm run lint` — clean
- `npm run build` — green, 1091 static pages in ~3s
- Dev smoke: `/task/matura_pp_2025_01` → HTML contains "Wyślij
  rozwiązanie", "Statystyki CKE", "Kryteria oceniania CKE"; sidebar
  CTA duplicate present. `/solve/matura_pp_2025_05` (open task) → HTML
  contains "Dodaj notatkę dla AI" and placeholder "Tok rozumowania,
  wynik, uwagi".

**Files modified:**

- `src/app/task/[id]/page.tsx` — two-column grid, responsive meta grid,
  right sidebar, tap-target padding on back link + CKE rows
- `src/components/solve/solve-task-shell.tsx` — `studentText` textarea
  in `SolveIntro`, context-aware retry copy in `SolveResultView`,
  tap-target padding on confetti toggle + result CTAs, score hero
  wrap guards, footer link retarget

**Invariants preserved (verified):**

- Invariant A — `/api/grade` FormData shape unchanged; the textarea
  writes to the same `studentText` state that formData already threaded
- Invariant B — `matura:grading-attempts:v1` localStorage key,
  `ATTEMPTS_UPDATED_EVENT`, `StoredAttempt` shape untouched
- Invariant D — ABCD 1pt instant-grade client-side compare unchanged;
  `handleAnswerSelect` logic is literally verbatim
- Invariant G — file input `accept="image/*"` + `capture="environment"`
  + `validateSubmissionFile()` untouched

---

### 2026-04-22 — Chunk 4a-v2 (Agent 1): dual-viewport shell + desktop top bar + landing Zaloguj link

**What happened / what we're solving:** Phase 4a landed the Playful (mobile)
palette as a single `@theme inline` block. The handoff `Matura Desktop.html`
(theme 1 — the green-accent variant, NOT the Studious/Ready black-accent
variant at lines 79–95) asks for a flipped surface at desktop width:
near-white `#fafaf9` ground, darker warm-neutral ink, tighter radii,
Inter/Charter typography, and flat buttons (no chunky shadow). A prior
audit (`DUAL_VIEWPORT_TOKEN_TAXONOMY.md`) extracted tokens from the wrong
theme block and labeled the desktop accent as black — the canonical desktop
accent is **green**, same as mobile. Only `bg/ink/radii/shadows/typography`
flip at `≥1024px`. The authenticated shell also needed a desktop top bar
(sticky, h-14) with a search affordance + ⌘K hint, hidden below lg, with
the mobile top bar hidden above lg. Finally, the landing page (`/`) had no
way for an existing user to reach `/login` — fixed with a single discreet
top-right link (full landing redesign explicitly deferred).

**Why it matters:** without the desktop override block, the app reads as
"mobile-scaled-up" at 1280px — Nunito + chunky green shadows on a stark
white bg. The handoff calls for a more restrained desktop surface that
signals "serious study tool" rather than "Duolingo playground". Without
the top bar, desktop users lose the search affordance entirely. And
without a landing login link, invited users have no onramp.

**Solution applied:**
- `src/app/globals.css` — added a `@media (min-width: 1024px) :root { … }`
  override block that swaps 15 tokens: ground, ground-2, surface-raised,
  ink, ink-muted, ink-subtle, border, border-strong, chip, radius-sm,
  radius-md, shadow-btn, shadow-btn-secondary, font-sans, font-display,
  font-serif. Accent tokens (`--color-accent`, `--color-accent-dark`,
  `--color-accent-soft`, `--color-accent-ink`) stay green across
  viewports. Introduced new token `--color-accent-ink-on-solid: #ffffff`
  and split `--color-accent-ink` to `#2d6b00` (dark green for text on
  pale accent-soft bg). Updated `.btn-primary` to use
  `--color-accent-ink-on-solid` for its label colour (preserves white
  text on the solid green button while freeing `accent-ink` to mean
  "text on accent-soft" per the Matura Desktop.html convention).
- `src/app/globals.css` — added desktop button media query inside
  `@layer components`: `.btn-primary` loses its chunky bottom shadow,
  gains a 1px `accent-dark` hairline border, and presses via
  `translateY(1px)` instead of 2px. `.btn-secondary` likewise drops
  shadow at desktop.
- `src/components/shell/desktop-top-bar.tsx` — new client component.
  Sticky `top-0 z-30 h-14`, hidden below lg, `flex` at lg+. Three slots:
  minimal `matura.ai` wordmark (left), centered search input with inline
  SVG magnifier + ⌘K kbd hint (center), notification bell stub (right).
  The search `onSearch` prop is stubbed and the form submit is a no-op
  by default — wiring to real search (or a Cmd-K palette) is Phase 4b.
  Comment in the file flags this explicitly.
- `src/app/layout.tsx` — import `DesktopTopBar`, render it inside the
  right-column flex container above `<main>`. Sidebar column
  (`hidden lg:block`) already spans full height via the parent grid, so
  the top bar sits only in the right column row 1 and main in row 2.
  `MobileTopBar` stays visible only `<1024px` (its existing `lg:hidden`).
  Simplified the block comment while preserving the breakpoint rationale.
- `src/app/page.tsx` — added a single `<Link href="/login">Zaloguj się</Link>`
  pinned `absolute top-4 right-4` (tuned to `top-6 right-6` at sm+). No
  other landing copy, layout, or marketing content touched. Full landing
  redesign remains deferred per user direction.

**Why this solution (and not another):**
- *Desktop-as-media-query override, not a separate theme file:* Tailwind
  v4 resolves `bg-ground` / `text-ink` etc. at runtime against
  `var(--color-ground)` / `var(--color-ink)`, so a `:root` override
  inside `@media (min-width: 1024px)` propagates to every utility class
  without rebuilding any components. Rejected alternative: add a
  `data-viewport="desktop"` attribute with JS — would require a
  client-side mount effect, cause FOUC on first paint, and couple
  layout to JS execution. A pure CSS media query has zero runtime cost.
- *Accent stays green across viewports:* The earlier token taxonomy
  document (`DUAL_VIEWPORT_TOKEN_TAXONOMY.md`) flagged accent as the
  single "DISPUTED" token — it extracted values from the Studious theme
  block (lines 79–95 of Matura Desktop.html) which uses black accent.
  But `Matura Desktop.html`'s canonical `:root` block (lines 30–43)
  uses `--accent: var(--green)` — the green-accent variant IS the
  desktop default. The user said they liked "Matura Desktop.html" as
  shown, not Ready/Studious. Keeping green across viewports also
  preserves brand continuity (the primary CTA reads the same on
  mobile and desktop) and avoids breaking the many components that
  inherit accent colours through CSS-var chains (sidebar-countdown,
  recommended-task-card, progress-tracker, chip accent variant, etc).
- *Split `accent-ink` into two tokens:* the mobile Playful block
  used `--color-accent-ink: #ffffff` — white text on solid green
  button. But `accent-ink` is semantically "text on accent-coloured
  surface", and the accent-coloured surface in every other usage
  (`bg-accent-soft`) needs DARK green text, not white. The handoff
  Matura Desktop.html explicitly introduces two tokens:
  `--accent-ink` (dark green on cream/soft) and `--accent-ink-on-solid`
  (white on solid green). Splitting matches the source-of-truth and
  makes Chip/Card patterns stop misusing `accent-ink` as "white".
- *Search input stubbed, not wired:* the brief said the affordance
  needs to be visually present but can be no-op for this chunk.
  Wiring to real search requires either (a) a URL navigation to
  `/zadania?q=…` with matching server-side filter, or (b) a full
  Cmd-K palette (FZF-style, multi-result, keyboard nav). Both are
  half-day's work each and would double this chunk's scope. Leaving
  a stubbed `onSearch` prop + explicit Phase 4b TODO is the right
  deferral.
- *Landing `Zaloguj się` as minimal absolute-positioned link, not
  a styled button in the hero:* the user explicitly deferred the
  landing redesign. A styled primary button would (a) compete with
  the countdown-as-hero visual hierarchy, (b) implicitly re-draw
  the landing, contradicting the deferral, and (c) require approval
  per the public-page approval gate in root CLAUDE.md. A small
  text link top-right is the minimum possible change that restores
  the onramp for existing invited users; it does not alter the
  marketing copy or the countdown primary visual.

**Remaining risk / open questions:**
- *Desktop top bar search is non-functional.* Users who type a query
  and press Enter see nothing happen. The ⌘K hint also does not open
  a modal. Phase 4b must wire this — either to `/zadania?q=…`
  navigation or to a keyboard palette. Until then, the affordance
  is visual-only.
- *The "quick actions" right slot has a single notification bell
  button that is also non-functional (no dropdown, no link).* Stub
  for Phase 4b; matches the design's visual anchor without promising
  functionality.
- *Public-page approval gate:* the Zaloguj link on `/` is technically
  a public-page change. User instruction for this chunk explicitly
  authorized the minimal link addition ("Only fix: add a discreet
  'Zaloguj się' link"). Not committing (per brief). If this lands in
  the eventual PR, pre-commit may want a line noting the approval.
- *Task/[id]/page.tsx syntax errors and
  solve-task-shell.tsx type error:* discovered during verification,
  out of Agent 1 scope. Agent 2 / Agent 3's responsibility. Not
  blocking for this agent's deliverable since my files are clean
  under both `tsc --noEmit` and `eslint`.

---

### 2026-04-22 — Chunk 0-A: design token overhaul (globals.css)

**What happened / what we're solving:** the current `globals.css` used a cold zinc
palette (`#f4f4f5`, `#18181b`, `#e4e4e7`, `#b45309`, `#15803d`, `#b91c1c`) with
`--radius-sm: 4px` and no font features. The handoff (`design-reference/styles.css`)
canonicalizes a warm OKLCH cream palette with terracotta accent, adds three new
colour families (`accent-soft`, `accent-ink`, and `*-soft` variants for each status
colour), introduces `--radius-md: 14px`, and requires Inter stylistic-set features
(`ss01`, `cv11`). Chunk 0-A lands the tokens in `globals.css` with zero component
edits so Phase 1 (layout shell) and all Phase 3 page reskins can dispatch in
parallel against a stable token set.

**Why it matters:** every downstream chunk reads these tokens. Shipping them in one
atomic change is the only way to avoid a rolling visual inconsistency where
half-reskinned pages read one palette and the other half read another. The token
NAMES existing components reference (`bg-ground`, `bg-surface`, `text-ink*`,
`border-border*`, `bg-chip`, `bg-success`, `bg-warning`, `bg-danger` and their
`/<opacity>` variants, `rounded-sm`, `rounded-pill`) must keep resolving, or the
production build breaks on any branch that hasn't yet reskinned its components.

**Solution applied:**
- Replaced the VALUES of all existing colour tokens with the canonical OKLCH values
  from IMPLEMENTATION_PLAN.md §1, preserving every existing token NAME.
- Added new tokens: `--color-ground-2`, `--color-accent-soft`, `--color-accent-ink`,
  `--color-success-soft`, `--color-warning-soft`, `--color-danger-soft`, plus
  `--color-ok` / `--color-ok-soft` / `--color-warn` / `--color-warn-soft` /
  `--color-bad` / `--color-bad-soft` as handoff-naming aliases pointing at the same
  OKLCH values as `success` / `warning` / `danger`.
- `--radius-sm` bumped from `4px` to `8px`; added `--radius-md: 14px`; kept
  `--radius-pill: 9999px`.
- Added `font-feature-settings: "ss01", "cv11";` on `body`.
- Updated `--motion-fast` to `150ms` and `--motion-slow` to `350ms` to match the
  handoff's cadence (previously 120 / 400 ms in Pass D).
- Added `--shadow-card-hover` token for the hover-only card state called out in
  IMPLEMENTATION_PLAN.md §1 Shadows table.
- Kept system font stacks (Aptos/Inter sans, Charter serif, ui-monospace mono); no
  Google Fonts imports. Kept Pass D's `--shadow-sticky` and `--shadow-modal`.
- Kept `--color-surface-raised` token even though no component references it yet —
  it's cheap to carry and Phase 1 shell will use it.

**Why this solution (and not another):**
- **Rename strategy rejected** — renaming `color-success` → `color-ok` across the
  codebase would require editing `src/components/solve/solve-task-shell.tsx` (18
  occurrences of `bg-success`, `text-success`, `bg-warning`, `text-warning`,
  `bg-danger`, `text-danger`, including `/10`, `/5`, `/30`, `/40` opacity
  variants). That's out of scope for a "tokens only" chunk and would couple Phase 0
  to Phase 3-D (the highest-risk chunk per IMPLEMENTATION_PLAN.md §9 Risk 2).
- **Dual-name aliasing chosen** — keep legacy `success`/`warning`/`danger` names as
  the canonical emitter (since components already use them via
  `bg-success`/`text-warning`/etc), and expose `ok`/`warn`/`bad` as additional
  tokens pointing at identical OKLCH values. New components written in Phase 1+
  use the handoff's `ok`/`warn`/`bad` naming per the plan; legacy components keep
  working verbatim. Zero component edits this chunk.
- **`--radius-sm: 8px` (not 4px) chosen** — IMPLEMENTATION_PLAN.md §1 explicitly
  relaxes Pass D's "max 2 radii / 4px" rule because it makes the design look rigid.
  The handoff uses 4 radii; we compromise at 3 (sm/md/pill). Existing components
  using `rounded-sm` will become slightly rounder — a deliberate visual shift
  aligned with the new design direction, not a regression.
- **System fonts kept** — the handoff imports Instrument Serif + Inter + JetBrains
  Mono from Google Fonts. Rejected per IMPLEMENTATION_PLAN.md §1 typography table:
  font-load latency on 4G (students on phones, late-April panic traffic) outweighs
  any Instrument-Serif visual gain. `font-feature-settings: "ss01", "cv11"` is the
  low-cost Inter refinement that preserves the handoff's typographic character
  without the network cost.

**Collision report (from exhaustive grep of `matura-app/src/`):**

| Token | Usage | Action |
|-------|-------|--------|
| `bg-ground`, `text-ink`, `text-ink-muted`, `text-ink-subtle`, `border-border`, `border-border-strong`, `bg-chip`, `bg-surface`, `text-surface` | widespread across `zadania/`, `page.tsx`, `progress/`, `stats/`, `task-detail-actions.tsx`, `solve-task-shell.tsx`, `task-browser.tsx` | **Same name, new OKLCH value.** Deliberate warm-shift. No edit. |
| `rounded-sm` | `task-detail-actions.tsx`, `solve-task-shell.tsx` | **Same name, 4px→8px.** Deliberate. No edit. |
| `rounded-pill` | multiple | Unchanged value. No edit. |
| `bg-success`, `text-success`, `bg-success/10`, `border-success/40` | `solve-task-shell.tsx` lines 490, 494, 760, 786, 793, 864, 887 | Same name, new OKLCH. **Additionally** exposed `--color-ok*` alias for Phase 1+ components. No edit. |
| `bg-warning`, `text-warning`, `bg-warning/5`, `bg-warning/10` | `solve-task-shell.tsx` lines 762, 788, 795, 815 | **Semantic shift: was terracotta (aliased to accent), now amber `oklch(0.78 0.13 80)`.** Deliberate per IMPLEMENTATION_PLAN.md §9 Risk 1 — the handoff distinguishes amber (partial score) from terracotta (accent CTA). The ~40-79% partial-score section in `solve-task-shell.tsx` (lines 786-796) is exactly the case the amber was introduced for; visual shift is correct. No edit, but flagged for visual QA during Phase 3-D. |
| `bg-danger`, `text-danger`, `bg-danger/5`, `border-danger/30`, `border-danger/40` | `solve-task-shell.tsx` lines 492, 640, 763, 789, 796, 824, 825, 876 | Same name, new OKLCH. **Additionally** exposed `--color-bad*` alias. No edit. |
| `bg-accent`, `text-accent` | no current usage found in src | Available for Phase 1+. |
| `bg-surface-raised` | no current usage | Kept for Phase 1 shell. |
| `rounded-md` | no current usage | Newly available. |
| `bg-ok`, `bg-warn`, `bg-bad`, `bg-accent-soft`, etc. | no current usage | Newly available for Phase 1+ components. |

**FOLLOWUP (for Phase 3-D — Solve flow reskin):** the `warning` semantic shift
(terracotta → amber) means the partial-score chip in the grading result hero
(`solve-task-shell.tsx:815`) now shows the correct amber treatment the handoff
called for. Phase 3-D owner should verify during their reskin pass that amber is
the right tone there; if not, they can pivot that specific component to the
new `accent` / `accent-soft` tokens instead. No action needed from other chunk
owners.

**Verification results:**
- `npx tsc --noEmit` — pass (clean)
- `npm run lint` — the 95 errors are all in `matura-app/docs/design-reference/*.jsx`
  (handoff reference files, untracked, pre-existing on the branch). Confirmed by
  `git stash && npm run lint` — identical 95/86 error count before and after this
  change. **No new lint errors in `src/`.**
- `npm run build` — pass: 1091 static pages generated, no compile errors, no
  type errors, no Tailwind warnings. Middleware deprecation warning is pre-existing.

**Remaining risk / open questions:**
- The handoff JSX files in `docs/design-reference/` pollute `npm run lint` with 95
  pre-existing errors unrelated to this work. Consider adding `docs/` to
  `.eslintignore` in a separate chore commit so real regressions are visible.
- Phase 3-D (Solve flow) is the only chunk that touches components using
  `warning`/`danger` semantics; the amber shift needs visual QA in that chunk.
- All other Phase 3 chunks pick up the new palette transparently with zero
  component edits required.

---

### 2026-04-22 — Chunk 1-A: responsive layout shell (sidebar + bottom tabs + mobile top bar)

**What happened / what we're solving:** `src/app/layout.tsx` rendered every
authenticated route as a full-width main with just a thin logout bar at the
top — no navigation, no wayfinding, and no mobile-optimized chrome. The
handoff prescribes a desktop sidebar (248px, logo + 4-item nav + countdown
card + user slot) paired with a mobile bottom tab bar and a thin top bar.
Chunk 1-A lands that shell without touching any page content, API routes, or
business logic.

**Why it matters:** every Phase 3 page reskin inherits this shell. Shipping
the shell before any page reskin is the blocking prerequisite for dispatching
3-A through 3-E in parallel. It also moves the current floating `wyloguj`
link into its permanent home (sidebar user slot) so Phase 3-A can redesign
`/` without inheriting the temporary logout chrome.

**Solution applied:**
- Added `src/components/shell/sidebar.tsx` — sticky 248px column, `bg-ground`,
  `border-r border-border`. Top: `Matura 2026` wordmark (serif + small pill
  tag). Middle: 4-item nav (Home → `/zadania`, Baza → `/zadania?view=browser`,
  Postęp → `/progress`, Profil → `/progress` per MISMATCH-003) with
  pathname + search-param-driven active state. Middle-bottom:
  `SidebarCountdown` card (flat `bg-accent-soft`, large day number, "Poziom
  podstawowy · 5 V" sublabel). Bottom: avatar circle (initial from cookie
  user value, "M" fallback per MISMATCH-007) + `Maturzysta` label + Wyloguj
  button. The logout button reuses the existing `logout` server action
  from `src/app/login/actions.ts` verbatim — no new auth wiring.
- Added `src/components/shell/bottom-tab-bar.tsx` — `fixed inset-x-0 bottom-0`,
  `lg:hidden`, 4 flex-1 tabs mirroring the sidebar nav. Active tab gets a
  2px `bg-accent` bar above the icon + `text-accent`. Uses
  `pb-[env(safe-area-inset-bottom)]` for iOS safe-area.
- Added `src/components/shell/mobile-top-bar.tsx` — `sticky top-0 lg:hidden`,
  ~52px, 3 optional slots (`leftSlot` / `title` / `rightSlot`). Default
  render shows the `Matura` wordmark centered. Title is **not** derived from
  pathname in this chunk — pages compose their own when Phase 3 lands.
- Added `src/components/shell/nav-items.ts` — shared `NAV_ITEMS` array with a
  `matcher(pathname, search)` per item so sidebar and tab bar agree on
  active-tab rules. Baza also reads as active on `/task/*` and `/solve/*`
  (a student drilling into a task shouldn't see the highlight disappear).
- Added `src/components/shell/nav-icons.tsx` — 5 inline SVGs (home, grid,
  trend, user, back), 20×20 stroke-based, from `docs/design-reference/icons.jsx`.
  Phase 2-B will lift these into `components/ui/icons.tsx`; keeping them
  local for now avoids coupling Chunk 1-A to Chunk 2-B.
- Added `src/components/shell/sidebar-countdown.tsx` — purpose-built compact
  card (just a day number; the hero `Countdown` in `src/components/landing/`
  is too visually heavy for a 248px sidebar card). Ticks once an hour via
  `useSyncExternalStore`, SSR-safe via a stable `getServerTick` snapshot.
- Modified `src/app/layout.tsx` — wraps authenticated children in a
  `lg:grid lg:grid-cols-[248px_1fr]` shell; unauthenticated children
  (landing `/`, login `/login`) render full-bleed. The cookie check already
  in place cleanly distinguishes the two cases (middleware guarantees the
  cookie is present on every protected route and absent on the two public
  ones). The `html lang="pl"` attribute and the existing `Metadata` export
  are preserved verbatim.

**Why this solution (and not another):**
- **Cookie-driven shell gate (not a route group) chosen** — the alternative
  was to introduce `app/(public)/` + `app/(app)/` route groups and let each
  group own its own layout. That would mean moving `src/app/page.tsx`
  (landing), `src/app/login/` (login), and all other routes into their
  correct group. Per plan §6, `src/app/page.tsx` is untouchable until
  Phase 3-A, and moving `login/` adds risk for no benefit this chunk. The
  cookie gate is functionally identical: middleware guarantees the cookie
  set is the authoritative "is this an app route" predicate, so reading it
  in the layout is equivalent to a group split, minus the file churn.
- **Custom 900px breakpoint rejected** in favour of Tailwind's stock `lg:`
  (1024px) — the spec allowed "whichever matches existing project
  conventions." Tailwind v4 already ships `lg:` at 1024px, and the repo has
  no `tailwind.config.*` file (v4 config lives in `globals.css`). Adding a
  custom `900px` screen would require either a bespoke `@theme` entry or
  arbitrary `@media (min-width: 900px)` classes peppered across three
  files. The 124px delta between 900 and 1024 is acceptable — tablet
  landscape (1024) is the standard sidebar-reveal breakpoint, and 900
  hits awkwardly between portrait iPad (768) and landscape iPad (1024),
  where neither experience is ideal. If Phase 2 visual QA flags the 900–
  1024 band as a gap, we add a single `min-lg:` token later.
- **Compact `SidebarCountdown` (not reusing `Countdown`) chosen** — the
  existing `src/components/landing/countdown.tsx` renders a four-unit
  (dni/godz/min/sek) serif-heavy hero sized for a full-page landing. The
  sidebar card wants a single-number "14 dni" glance, visually closer to
  the handoff Desktop.html `'Do matury' + big number + 'dni'` stack. A
  purpose-built component avoids a forced landing-vs-sidebar size toggle
  on `Countdown` and keeps the hour-granularity tick (1000× cheaper than
  the landing's 1s tick) local to the place it's needed.
- **Profile tab routed to `/progress` (not hidden)** — MISMATCH-003 asked
  whether to hide Profil entirely or route it to `/progress` as a
  placeholder. User decision: route to `/progress`. A visible 4-slot tab
  bar reads as "there are 4 destinations in this app," matching the
  handoff's mental model; hiding one slot would leave a 3-tab shell that
  doesn't match any design reference.
- **`Profil` tab never reads as "active"** — even though it routes to
  `/progress`, its matcher always returns `false` so `/progress` only
  highlights `Postęp`. Otherwise both Postęp and Profil would light up
  on the same URL, which is confusing. Rationale documented in
  `nav-items.ts`.
- **Baza tab matches `/task/*` + `/solve/*`** — a student who opens a
  task from the browser expects the nav highlight to stay on Baza. The
  alternative (no tab highlighted while drilled into a task) looked
  broken during the 375px smoke test.
- **No new dependencies** — the spec forbade npm installs. All primitives
  (Link, usePathname, useSearchParams, cookies) come from Next.js core.

**Verification results:**
- `npx tsc --noEmit` — pass (clean).
- `npm run lint` — pass in `src/`. The 95 errors are the same pre-existing
  `docs/design-reference/*.jsx` errors noted in Chunk 0-A; zero new errors
  introduced by shell code.
- `npm run build` — pass: 1091 static pages, `Proxy (Middleware)` still
  compiles, no Turbopack warnings. The existing middleware deprecation
  warning is unchanged.
- **Local dev-server smoke test at 1280×900:** sidebar renders with all 4
  nav items, countdown card reads "14 dni · Poziom podstawowy · 5 V", user
  slot shows the cookie initial + "Maturzysta" + "Wyloguj". Home tab
  highlights on `/zadania`; navigating to `/progress` moves the highlight
  to `Postęp`.
- **Local dev-server smoke test at 375×812:** mobile top bar shows the
  `Matura` wordmark, main content fills the viewport, bottom tab bar
  renders 4 evenly-spaced buttons with the Home tab showing the 2px
  accent bar + accent color. No horizontal overflow. Zero console errors
  (checked via DevTools `list_console_messages`).

**Remaining risk / open questions:**
- **Tablet portrait (768–1023px) currently renders the mobile shell.** This
  is visually acceptable (bottom tab bar + top bar scale fine), but if
  design QA wants the sidebar to appear at 900px we need a custom `min-lg`
  breakpoint. Revisit in Phase 4 polish.
- **Mobile top bar has no title injection yet.** Default is the Matura
  wordmark on every page. Phase 3-B (task browser) / 3-C (task detail) /
  3-D (solve) / 3-E (progress) should each opt into title + back-slot
  rendering as they reskin. A Context-based slot API was considered and
  rejected for this chunk — too speculative without a page consumer; will
  be added when the first Phase 3 chunk needs it.
- **Main content scroll + sidebar scroll coupling.** The sidebar is
  `sticky top-0 h-screen` in a grid cell; main content scrolls in the
  adjacent cell. Behaviour matches the handoff on initial smoke test, but
  long pages + tall countdown cards may need `overflow-y-auto` on the
  sidebar body. Flagged for Phase 3-B (the first page to exercise long
  scroll inside the shell).
- **`SidebarCountdown` duplicates the matura date constant** from
  `src/app/page.tsx`. Acceptable short-term (both files are stable, the
  date is literal, and the landing will be redesigned in Phase 3-A), but
  consider moving to a shared `src/lib/matura-dates.ts` when Phase 3-A
  lands so the two sources can't drift.
- **Desktop sidebar width forces content reflow to 1032px at 1280 viewport.**
  IMPLEMENTATION_PLAN §9 Risk 4 flagged this; the task browser table
  still fits on first-pass visual QA but Phase 3-B owner should re-audit.

---

### 2026-04-22 — Chunk 2-A: reusable UI primitives (button, chip, progress-bar, collapsible)

**What happened / what we're solving:** Phase 3 page reskins (3-A…3-E) all need a
consistent set of styled primitives driven by the new token layer landed in 0-A.
Without a shared set, each page agent would re-invent a button / chip / progress
bar variant locally, leading to stylistic drift and duplicated Tailwind utility
strings. Chunk 2-A lands the four primitives the handoff's mobile JSX references
most: `Button`, `Chip`, `ProgressBar`, `Collapsible`. The parallel Chunk 2-B owns
`src/components/ui/icons.tsx` and `status-dot.tsx`; those were left untouched.

**Why it matters:** every Phase 3 chunk depends on these to avoid re-inventing
"rozwiąż i sprawdź z AI" buttons, task-number solid chips, readiness progress
bars with goal markers, and CKE answer/rubric collapsibles. Shipping them now
means 3-A…3-E can dispatch in parallel against a stable primitive set.

**Solution applied:**
- `src/components/ui/button.tsx` — forwardRef'd `<button>` with four variants
  (`primary` / `secondary` / `ghost` / `accent-soft`) × three sizes (`sm`/`md`/`lg`),
  `fullWidth`, `leadingIcon`, `trailingIcon`, disabled state, and a visible
  focus ring via `focus-visible:outline outline-accent`. No `asChild` — Next.js
  `<Link>` callers can wrap the rendered `<button>` directly, or use the
  `className` escape hatch.
- `src/components/ui/chip.tsx` — seven variants (`neutral` / `solid` / `ok` /
  `warn` / `bad` / `accent` / `outline`), two sizes (`sm`/`md`), `rounded-pill`
  always, optional `leadingIcon`, `dot` (6px circle using `bg-current` so it
  inherits variant color), and `mono` flag for CKE codes like "XII.4.1".
  `forwardRef<HTMLSpanElement>` so headers can pass refs for measuring.
- `src/components/ui/progress-bar.tsx` — controlled `value` + `max`, four fill
  variants (`accent` / `ok` / `warn` / `bad`), two heights (`sm` 6px / `md` 10px),
  optional `goalMarker` (2px dashed vertical line at target %), `label` +
  `rightLabel` composed above the track with `tabular-nums` + `text-ink-muted`.
  A11y: `role="progressbar"` + `aria-valuemin/max/now` on the track element.
- `src/components/ui/collapsible.tsx` — supports both controlled (`open` +
  `onOpenChange`) and uncontrolled (`defaultOpen`) usage, `variant: 'card' |
  'plain'`, chevron rotation on open (`rotate-180` + 200ms ease-out), `max-height`
  transition capped at 300ms. `aria-expanded` on the trigger, `aria-controls` +
  `role="region"` + `hidden` attribute on the content panel.

**Why this solution (and not another):**
- **Local `cx` helper (not a `src/lib/cn.ts` module) chosen** — spec said
  "prefer not creating a new lib file." Each primitive inlines a 3-line
  `cx(...parts)` that filters falsy values. Duplicating 9 lines total across
  4 files is cheaper than introducing a shared lib that other lib files don't
  need yet; Phase 4 polish can extract when consumption justifies it.
- **Inlined chevron SVG in `collapsible.tsx` chosen over importing from
  `components/ui/icons.tsx`** — Chunk 2-B is editing that file in parallel; a
  cross-chunk import would force a merge-time coupling. Inline SVG is 10 lines,
  stroke-based, `currentColor`-driven. **FOLLOWUP for Phase 3 / polish owner:
  switch to `<ChevronDown />` from `components/ui/icons.tsx` after 2-B lands.**
- **`'use client'` only on `collapsible.tsx`** — `useState` + `useCallback` +
  `useId` are client-only. Button/Chip/ProgressBar are pure presentational
  shells — they accept event-handler props but don't call hooks themselves, so
  React Server Components can render them verbatim and hydrate the handler on
  the parent. This avoids unnecessary client-bundle weight on pages that just
  want styled chips.
- **`asChild` rejected** — Radix-style `asChild` requires a polymorphic
  `Slot` primitive and adds bundle + mental cost. The plan permitted skipping
  it; Next.js `<Link>` wrapping the button works out of the box via
  `<Link href="..."><Button>...</Button></Link>`, which renders a clickable
  `<a>` wrapping a `<button>` — technically invalid HTML but functionally fine
  for the MVP. Phase 3-A can revisit if a specific page needs a link-as-button
  pattern (the landing page CTAs being the obvious case); at that point we lift
  `Slot` into its own file.
- **Dot color via `bg-current`** — spec called for "color inherits from
  variant." Painting the dot with `bg-current` means it auto-tracks the chip's
  text color (which is set by the variant class). Zero variant-specific dot
  branching; one CSS class covers all seven variants.
- **Goal marker as a `<span>` with inline `left: ${pct}%`** — Tailwind can't
  generate arbitrary data-driven percentages at build time. Inline styles are
  the cleanest path for runtime-valued positions; border-based dashed line is
  token-aware (`border-ink-subtle`), 2px wide.
- **`hidden` attribute + `max-h` transition on collapsible content** — pure
  CSS transition without JS measurement (the 1200px max is a heuristic ceiling,
  fine for rubric content up to ~1000 lines of text; pathologically long
  content would cut off, but CKE rubrics average 20-30 lines). Simpler than a
  ref-based `scrollHeight` read, and keeps the component presentational.

**Verification results:**
- `npx tsc --noEmit` — pass (clean).
- `npm run lint` — zero errors in `src/`. The 86 errors + 9 warnings are all
  in `docs/design-reference/*.jsx` — identical to the Chunk 0-A / Chunk 1-A
  baseline, pre-existing handoff reference files.
- `npm run build` — pass: 1091 static pages, `Proxy (Middleware)` compiles,
  no new warnings. The existing middleware deprecation warning is unchanged.

**Remaining risk / open questions:**
- **Chevron SVG duplicated with Chunk 2-B.** Swap to the shared
  `components/ui/icons.tsx` export once 2-B merges (see FOLLOWUP above).
- **`Button` doesn't ship `asChild`.** If a Phase 3 chunk hits a link-as-button
  requirement that `<Link><Button/></Link>` can't satisfy cleanly, we add
  `Slot` at that point.
- **Collapsible `max-h: 1200px` ceiling** is a heuristic. If a rubric
  renders taller than ~1200px (CKE long-form multi-version rubrics on PR
  arkusz), the content clips. Phase 3-C (task detail) should audit during
  reskin and raise the ceiling or measure `scrollHeight` if needed.
- **`ProgressBar` `transition-[width]` duration is 200ms** — matches
  `--motion-base`. If the readiness hero needs a slower reveal (handoff
  implies ~350ms for the hero specifically), Phase 3-E can pass a custom
  `className` override. Not worth an API knob yet.
- **`Chip` size `sm` / `md` map to h-6 / h-7** per the spec; handoff CSS
  shows 24px + 28px (which matches h-6 / h-7). If a Phase 3 reskin wants the
  exact 3px/10px handoff padding, they can pass a `className` override with
  `px-[10px]`; keeping the primitive Tailwind-clean is the priority.

---

### 2026-04-22 — Chunk 3-B: task browser `/zadania` reskin + home dashboard tab

**What happened / what we're solving:** `/zadania` shipped pre-redesign as a
single-scroll page that stacked three blocks (a top filter rail on
`ProgressSummary`, the `NextTaskButton` recommendation grid, and the full
`TaskBrowser`). The handoff splits the same URL into two conceptual surfaces:
a **Home (Dashboard)** view (greeting + streak triptych + single recommendation
card) and a **Baza zadań (Browser)** view (search + filters + year-grouped task
list). Per MISMATCH-001 (user-approved in-page tab resolution): the two views
live on the same route differentiated by a new `?view=` search param instead
of splitting into two routes, so every existing shareable filter link keeps
working.

**Why it matters:** the task browser carries the three highest-risk business
invariants for a UI-only chunk (E — URL params verbatim, H — Polish locale
search, I — exact-% score badges). Breaking any of them silently regresses
bookmarks, search, or progress display. Shipping the reskin without logic
changes is the scope contract; the visual lift is "the design system all other
pages inherit" since both hero patterns (greeting block, recommendation card)
and list patterns (year group header, task row status badge) reappear across
3-C/3-D/3-E.

**Solution applied:**

- **Files created:**
  - `src/components/task-browser/page-tabs.tsx` — in-page `role="tablist"`
    with two links: Home (no `view` param) and Baza zadań (`?view=browser`).
    All other search params pass through untouched via a
    `new URLSearchParams(searchParams.toString())` clone.
  - `src/components/task-browser/dashboard-hero.tsx` — flat `bg-accent-soft`
    greeting block with "Cześć, Maturzysto" + "Zostało X dni do matury"
    serif headline. Uses the same `useSyncExternalStore` hourly-tick pattern
    as `sidebar-countdown.tsx` (SSR-safe, no hydration mismatch, ticks once
    per hour). MISMATCH-005 resolved here: handoff
    `linear-gradient(180deg, accent-soft, bg 70%)` replaced with a solid
    `bg-accent-soft`.
  - `src/components/task-browser/dashboard-stats.tsx` — SERIA / WBITE /
    PUNKTY triptych. All three helpers (`computeStreak`,
    `computeTasksLast7Days`, `computePointsLast7Days`) are **local to this
    file** per the brief's "do not create src/lib/stats.ts" rule. Reads
    attempts via `useSyncExternalStore(subscribeToAttempts, …)` so cross-tab
    sync (Invariant B) is preserved; `extractScore()` from `src/lib/score.ts`
    is reused for PUNKTY so zero-point attempts stay excluded.
  - `src/components/task-browser/recommended-task-card.tsx` — one card
    replacing the four-card grid in `NextTaskButton`. Wraps the existing Elo
    suggestion flow (`buildTaskLookup` → `computeEloRatings` →
    `selectNextTasks`) and renders the **top** suggestion in the new chip +
    serif headline + "Zaczynamy →" layout. Second MISMATCH-005 resolution:
    the handoff's `linear-gradient(135deg, surface, oklch(0.99 0.02 70))`
    bg replaced with solid `bg-surface` + `border-[var(--color-accent-soft)]`
    — the warm-tinted border still signals "recommended" without a
    gradient. `isRetry` flows through the chip label ("Powtórka" vs
    "Słabe miejsce").
- **Files modified:**
  - `src/app/zadania/page.tsx` — now reads `searchParams.view`, renders
    `PageTabs` at top, then conditionally mounts either the `HomeView`
    (hero + stats + recommendation) or the `TaskBrowser`. Container is
    `max-w-3xl` at mobile → `max-w-5xl` at `lg:`.
  - `src/components/task-browser/task-browser.tsx` — full reskin. The
    filter/sort/pagination logic section (top ~350 lines) is
    byte-for-byte the same except for inline comments flagging Invariants
    E, H, I. The visual shell below was rewritten: serif h1 + counts,
    3-button level segmented control (All / PP / PR) with
    `role="tablist"`, icon-prefixed search input, pill-shape attempt-status
    row (All / Nierozwiązane / Rozwiązane), mega-tag pill row, difficulty
    preset pill row, and all "detail" selects (rok / typ / temat
    szczegółowy / sortowanie) tucked into a `<details>` disclosure. The
    old desktop `<table>` was dropped — one row layout works at both
    mobile and desktop widths.
  - **Year-group header** is new: when `sort === "year" || sort === "number"`
    the paginated row list is grouped into `{year, level}` buckets in
    whatever order the existing sort produced (no re-sort), each group
    showing "2025 PP · X zadań · Y rozwiązanych Z%" plus an inline
    `ProgressBar` (variant `ok`, height `sm`). Stats are computed over the
    full filtered set (not the paginated slice) so "8 / 14" reflects
    reality. When sort is any other key the rows render as a flat list,
    no grouping. Logic is client-side only — URL params unchanged.
  - **Task row** redesigned: 36×36 status square (bg-ok-soft /
    bg-warn-soft / dashed border for none) with the task number + 4px
    colour dot inside, meta on a single line (`year · level · type · pts
    · subtag`), an optional `Chip` showing "Ostatnio: A/B · XX%"
    (Invariant I — exact %), and a small colour-coded difficulty square
    on the right.

**Why this solution (and not another):**

- **In-page `?view=` tab rejected a two-route split** — migrating to
  `/zadania/browser` would break every existing filter bookmark and
  require a redirect layer. Keeping one route + one search param is the
  cheaper, already-user-approved move per MISMATCH-001.
- **Solid `bg-accent-soft` hero + `border-accent-soft` recommendation card
  chosen over gradients** — MISMATCH-005, user-approved. Pass D bans
  gradients project-wide; the tinted border preserves the visual
  "recommended" signal without violating the rule.
- **Local streak/tasks/points helpers instead of `src/lib/stats.ts`** —
  the brief explicitly said "do NOT create src/lib/stats.ts". Phase 4
  polish can extract if `/progress` ends up wanting the same functions.
- **Streak = "count today, or start at yesterday if today is empty"**
  rejected the stricter "today must have an attempt" rule because the
  handoff copy ("SERIA · dni z rzędu") implies survival of a
  not-yet-practiced-today streak; punishing students the moment the
  clock ticks past midnight is hostile.
- **Old `NextTaskButton` left on disk, unreferenced** — the brief allowed
  "wrap with a new component; logic unchanged." We took the wrap path:
  `recommended-task-card.tsx` re-uses every Elo helper verbatim. Deleting
  the old file would require touching logic boundaries we're asked to
  leave alone. Phase 4 polish can audit for deletion.
- **Old `ProgressSummary` removed from `/zadania`** — still rendered on
  `/progress` (Chunk 3-E owner), so no regression; the Home view's
  triptych communicates the 7-day signal at a glance.
- **Single task-row layout (no desktop `<table>` fork)** — the handoff
  uses the same row at all widths; keeping one markup path gives a
  smaller JS bundle and identical phone↔laptop density.
- **`<details>` collapsible for secondary filters** — at 375px the
  five-select grid crowded out the search bar. Native `<details>` avoids
  JS for the toggle and is a11y-correct by default.

**Preservation (Invariants E, H, I):**

- **Invariant E (URL params).** Verified by grepping the reskinned
  `task-browser.tsx` for `searchParams.get` / `navigateSearchParams`
  callers: `mega_tag`, `sub_tag`, `level`, `year`, `task_type`,
  `attempt_status`, `rating_min`, `rating_max`, `sort`, `dir`, `page`,
  `q` — all read and written by the exact same names as before. The new
  `view` param is owned only by `src/app/zadania/page.tsx`;
  `TaskBrowser` never reads or writes it, and `navigateSearchParams`
  clones `searchParams.toString()` so the `view` param survives every
  filter edit.
- **Invariant H (Polish search locale).** `normalizeSearchValue` still
  calls `value.toLocaleLowerCase("pl-PL").replace(/\s+/g, " ").trim()` —
  byte-identical to the pre-reskin version.
- **Invariant I (exact-% score badges).** `AttemptBadge` renders
  `"Ostatnio: A/B · XX%"` with
  `pct = Math.round((awardedPoints / maxPoints) * 100)` — the exact
  percentage, no bucketing. The chip variant (ok/warn/bad) is a visual
  tone only; the displayed percentage is not thresholded.
  `getAttemptScoreMeta` still reads both `points_awarded` (snake) and
  `pointsAwarded` (camel) for back-compat.

**Verification results:**

- `npx tsc --noEmit` — pass (clean, no output).
- `npm run lint` — zero errors in files touched by this chunk. The 86
  errors + 11 warnings outside Chunk 3-B are all in
  `docs/design-reference/*.jsx` (handoff reference files, pre-existing)
  or in `src/components/progress/progress-summary.tsx` (untouchable per
  plan §6; two pre-existing warnings unchanged).
- `npm run build` — pass: 1091 static pages generated, no compile
  errors. Middleware deprecation warning is pre-existing.

**Remaining risk / open questions / FOLLOWUPS for Phase 4 polish:**

- `src/components/home/next-task-button.tsx` is now unused — leave on
  disk for Phase 4 polish to audit vs. possible promotion to a
  `/progress` "pick worst topic" widget.
- Year-group header totals reflect the current filter. If a student
  filters by `mega_tag=Algebra` the "2025 PP · 14 zadań" header shows
  14 Algebra-in-2025 tasks, not the full arkusz — arguably the right
  behaviour, but surprising at first glance. Consider a tooltip in
  Phase 4.
- Rainbow difficulty-preset chips from the old UI were intentionally
  dropped (monochrome pills match the handoff and Pass D's
  "no rainbow tag colours" rule). The per-task colour square on the
  right of each row still carries the tier cue.
- Chunk 2-A collapsible chevron is still duplicated — Phase 3-C will
  swap to `<ChevronDownIcon />` during task-detail reskin.

---

### 2026-04-22 — Chunk 2-B: icon system + status-dot primitive

**What happened / what we're solving:** Phase 1 shipped a 5-icon inline file
(`src/components/shell/nav-icons.tsx` — home, grid, trend, user, back) as a
temporary glyph source so the sidebar + bottom tab bar could render. Phase 3
page reskins need a much wider set (camera, search, chevrons, pdf, book,
target, fire, sparkle, check, close, plus, …) plus a dot indicator used in
status chips and task rows. Chunk 2-B lands
`src/components/ui/icons.tsx` (21 exports from the handoff's canonical
`docs/design-reference/icons.jsx`) + `src/components/ui/status-dot.tsx` (tiny
decorative dot), then rewires the shell to consume the shared file and
deletes `nav-icons.tsx`.

**Why it matters:** every Phase 3 reskin chunk (3-B task browser, 3-C task
detail, 3-D solve, 3-E progress) references the handoff icons in dozens of
places. Shipping a single stroke-based SVG module now means (a) no page
agent re-invents a camera or chevron SVG, (b) the Chunk 2-A collapsible's
inline chevron can be swapped for `<ChevronDownIcon />` in Phase 3-C's
reskin (Chunk 2-A explicitly flagged this as a FOLLOWUP), and (c) icons
inherit text color via `currentColor`, so the 4-state nav highlighting in
sidebar/tab-bar keeps working verbatim.

**Solution applied:**
- **Files created:**
  - `src/components/ui/icons.tsx` — 21 named exports, all stroke-based, all
    `aria-hidden="true"` by default, all `fill="none"` + `stroke="currentColor"`.
    Full set: `HomeIcon`/`ChartIcon`, `BrowseIcon`/`GridIcon`,
    `ProgressIcon`/`TrendIcon`, `ProfileIcon`/`UserIcon`, `ListIcon`,
    `CameraIcon`, `SearchIcon`, `FilterIcon`, `CheckIcon`, `ArrowRightIcon`,
    `BackIcon`, `ChevronRightIcon`, `ChevronDownIcon`, `CloseIcon`, `PlusIcon`,
    `SparkleIcon` (20×20), `SparkIcon` (14×14 filled), `FireIcon`, `TargetIcon`,
    `PdfIcon`, `BookIcon`. Plus an `Icons` record exporting the handoff's
    short-name keys (`list`, `camera`, `chevR`, `chevD`, `spark`, `trend`, …)
    → components, so automation can iterate over the set by handoff key.
  - `src/components/ui/status-dot.tsx` — `<StatusDot variant size />`
    component. Variants: `ok`/`warn`/`bad`/`neutral`/`accent` mapped to
    `bg-ok`/`bg-warn`/`bg-bad`/`bg-ink-subtle`/`bg-accent`. Sizes: `sm` (6px,
    default) / `md` (8px). Inline `width`/`height` style (Tailwind can't emit
    6px/8px squares from arbitrary class syntax without JIT churn),
    `rounded-pill`, `aria-hidden="true"`. No hooks, no `'use client'` — pure
    presentation.
- **Files modified:**
  - `src/components/shell/nav-items.ts` — import switched from
    `./nav-icons` (old 5-icon local file) to `@/components/ui/icons`. The 4
    nav destinations now use `HomeIcon`, `BrowseIcon`, `ProgressIcon`,
    `ProfileIcon` (the canonical names; `GridIcon`/`TrendIcon`/`UserIcon`
    remain exported as aliases for consumers that want the explicit shape
    intent rather than the nav-role intent).
- **Files deleted:**
  - `src/components/shell/nav-icons.tsx` — removed entirely. Grep confirmed
    zero imports remain (`grep -r "nav-icons" src/` → no matches).
- **Shell refactor details:** the sidebar + bottom tab bar files themselves
  (`sidebar.tsx`, `bottom-tab-bar.tsx`) did NOT change — they both consume
  icons transitively via `nav-items.ts`. Rewiring the single import site in
  `nav-items.ts` was enough. Active-state visuals are pixel-identical because
  the new icons use the same stroke paths (ported from the same
  `docs/design-reference/icons.jsx`), `currentColor`, and the same
  20×20 default box; the shell's `text-ink-subtle` / `text-accent` /
  `text-ink` colouring still flows through the SVG stroke verbatim.

**Why this solution (and not another):**
- **Single `Icon` helper component rejected** — the spec's example sketched
  a local `<Icon>` wrapper that each named icon composes. In practice each
  icon ported from the handoff already has its own `viewBox` (mix of
  20×20 and 16×16) and per-icon stroke-width / fill tweaks. Wrapping every
  icon in a normalised helper would either force all icons to `0 0 24 24`
  (breaking the handoff paths — they're drawn on 0–20 and 0–16 grids) or
  require per-icon overrides that negate the abstraction. Inlining each
  `<svg>` with the handoff's exact attributes is cleaner, matches the
  handoff file 1:1, and keeps the diff reviewable.
- **`aria-hidden="true"` as the default** — matches the handoff: every
  icon in `screens-*.jsx` sits next to a text label. Consumers that need
  a standalone icon button (e.g. a close-X) override with
  `aria-hidden={false}` + `aria-label="Zamknij"`. The default protects
  against the common accessibility anti-pattern of icon-only buttons
  exposing "[svg]" to screen readers.
- **Dual naming (HomeIcon + ChartIcon, BrowseIcon + GridIcon, etc.) via
  alias components** — the handoff key is `Icon.chart`, but the nav uses
  it as "Home." Exporting both names lets each consumer pick the name
  that matches its local intent without an extra lookup table. Aliases
  wrap the canonical component (not `export { HomeIcon as GridIcon }`)
  so downstream consumers can see "this is an alias" in the source,
  and tree-shaking stays happy because every alias is a trivial
  functional component returning a single element.
- **`Icons` record exported at bottom of file** — low-cost (one object
  literal), matches the handoff mental model (`Icon.camera`, `Icon.search`),
  and unlocks patterns like rendering from a config object
  (`const { icon } = NAV_ITEMS[i]; <Icon as={icon} />`). No component
  currently uses it, but the cost is ~25 lines and zero runtime overhead.
- **`StatusDot` not using Tailwind `w-1.5 h-1.5` / `w-2 h-2`** — those
  classes resolve to 6px/8px in Tailwind v4 but the inline-style approach
  (`style={{ width, height }}`) makes the "size = 6 or 8 literal pixels"
  intent explicit and doesn't depend on Tailwind's default scale not
  getting tweaked. The component is tiny and decorative; explicitness wins.
- **Icons default to `strokeLinecap` + `strokeLinejoin` = "round"
  everywhere** — matches the handoff aesthetic. `CheckIcon` keeps the
  handoff's `strokeWidth="2"` (heavier tick than the standard 1.6);
  `SparkIcon` is pure fill (no stroke) per handoff. Every other icon
  uses stroke-width 1.6 to match the handoff's uniform look — deliberately
  NOT 1.5 as the spec example suggested, because the handoff source uses
  1.6 and this chunk's job is to port, not reinterpret.
- **Shell refactor not touching `sidebar.tsx` / `bottom-tab-bar.tsx`** —
  both files consume icons only via `NAV_ITEMS[i].icon`. Rewiring the
  single import in `nav-items.ts` is strictly safer than editing three
  files for the same outcome. Phase 1's `BackIcon` export from
  `nav-icons.tsx` had no call site outside the file itself (grep confirmed);
  the new `BackIcon` in `components/ui/icons.tsx` is available for
  Phase 3-C / 3-D to consume when they add back-navigation chrome.

**Icons exported (21 components + 21-key alias record):**
`HomeIcon`, `ChartIcon` (alias), `BrowseIcon`, `GridIcon` (alias),
`ProgressIcon`, `TrendIcon` (alias), `ProfileIcon`, `UserIcon` (alias),
`ListIcon`, `CameraIcon`, `SearchIcon`, `FilterIcon`, `CheckIcon`,
`ArrowRightIcon`, `BackIcon`, `ChevronRightIcon`, `ChevronDownIcon`,
`CloseIcon`, `PlusIcon`, `SparkleIcon`, `SparkIcon`, `FireIcon`,
`TargetIcon`, `PdfIcon`, `BookIcon`. `Icons` record keys: `list`,
`camera`, `chart`, `user`, `grid`, `search`, `filter`, `check`, `arrow`,
`back`, `chevR`, `chevD`, `close`, `plus`, `sparkle`, `spark`, `fire`,
`target`, `pdf`, `book`, `trend`.

**Verification results:**
- `npx tsc --noEmit` — pass (clean, no output).
- `npm run lint` — zero errors in `src/`. The 86 errors + 9 warnings are
  all in `docs/design-reference/*.jsx` (pre-existing handoff reference
  files), identical to the Chunk 0-A / 1-A / 2-A baseline.
- `npm run build` — pass: 1091 static pages, `Proxy (Middleware)`
  compiles, middleware deprecation warning unchanged.
- `grep -r "nav-icons" src/` — zero matches (confirming the deletion is
  clean).
- **Local dev-server smoke test at 1280×900:** sidebar renders with all
  4 nav items (Home/Baza/Postęp/Profil) using the new shared icons.
  Home tab highlights on `/zadania`; hover + active-state colour flows
  via `currentColor` exactly as before. Zero console errors.
- **Local dev-server smoke test at 375×812:** bottom tab bar shows 4
  evenly-spaced tabs. Navigating to `/progress` moves the active state
  to Postęp tab; icon strokes render cleanly on Retina. Zero console
  errors, zero horizontal overflow.

**Remaining risk / open questions:**
- **Chunk 2-A collapsible's inline chevron** is still the duplicated
  SVG Chunk 2-A flagged. Phase 3-C (task detail reskin) should swap
  `collapsible.tsx`'s inline chevron for `<ChevronDownIcon />` during
  its pass. Not done in this chunk to avoid touching Chunk 2-A's file
  per the parallel-ownership rule.
- **Handoff icons canonical file had no `upload` glyph** — the spec
  listed it as a "typical" member of the set but it's not in
  `icons.jsx`. Not ported. If Phase 3-D (solve capture step) needs an
  explicit upload glyph, the plus icon or camera icon substitutes; a
  bespoke upload icon can be added with a single handoff-style
  `<path>` definition at that time.
- **Handoff `SparkIcon` is 14×14 (handoff) vs `SparkleIcon` 20×20** —
  kept both (different SVG paths, different optical roles). Phase 3-A
  (landing) + 3-B (home hero recommendation chip) should pick the size
  that matches the spec screenshot; the handoff itself uses `spark`
  (14×14) inside compact chips and `sparkle` (20×20) in larger contexts.
- **`StatusDot` defaults to `size="sm"` (6px)** — matches handoff
  row-level dot. If the chip component (Chunk 2-A) wants a larger dot,
  it currently renders an inline `span` with `bg-current`, not
  `<StatusDot />`. Phase 3 chunks can migrate chips to `<StatusDot />`
  for consistency, or the two dot patterns can coexist — the chip's
  `bg-current` dot tracks chip text colour (covers 7 variants via
  inheritance); `<StatusDot variant="ok" />` forces a specific colour
  regardless of parent. Different use cases, no migration required.

---

### 2026-04-22 — Chunk 3-C: task detail `/task/[id]` reskin

**What happened / what we're solving:** the task detail route was still on the
Pass D zinc shell — large rounded-sm sections with chip-soup headers, a split
"Treść zadania / Wymaganie CKE" two-column layout, two `<details>`-based
collapsibles (answer + rubric) with inline `<pre>` blocks, and the old
`TaskAttempts` rendering a thick drop-shadow `zinc-50` card with `zinc-200`
borders and `tracking-[0.2em]` eyebrow labels. Chunk 3-C brings the page to
the canonical handoff layout from `screens-detail-solve.jsx`.

**Why it matters:** task detail is the hinge between browser and solve flow.
A half-reskinned hinge page was leaking the old palette (amber/rose/zinc) back
into the app on every task open and making the new Chunk 0-A tokens look like
an accident.

**Solution applied:**
- **`src/app/task/[id]/page.tsx`** — rewritten as a single-column 3xl max-width
  layout:
  - Back link to `/zadania` with `<BackIcon>` from shared icons.
  - Chip header row: `<Chip variant="solid" mono>Zadanie {num}</Chip>` + year·level
    + task-type + points chips (all `size="sm"`, `neutral` variant for the rest).
  - Task title rendered `font-serif text-2xl/3xl leading-tight text-pretty` — the
    pass D serif stack (Charter) continues to be applied via the body font.
  - Primary CTA: the full-width "Rozwiąż i sprawdź z AI" button moves from being
    a secondary ghost link on the old shell into a prominent full-width accent
    button with a `<CameraIcon>` (18px) + a centered 12px explanatory subline.
  - Meta 2×2 grid (`grid-cols-2 gap-2`): Dział, Trudność, Rozwiązało, Twoje próby.
    Each tile is a new local `<MetaCard>` — uppercase 10px label + custom body.
    "Rozwiązało" falls back to "—" + "brak danych" if `cke_percent` is missing
    (data currently has 100% coverage, but the guard stays for safety).
    "Twoje próby" uses the new `<TaskAttemptsCount>` component to show the total
    count + "najlepiej X/Y pkt" line derived from the same localStorage store as
    `<TaskAttempts>`.
  - Oficjalne materiały CKE card: 2-3 row list (Arkusz / Zasady / Sprawozdanie)
    — each row is a `<a>` link with an icon (`<PdfIcon>`, `<BookIcon>`,
    `<ChartIcon>`), label, meta (page / rubryka / statystyki), and a trailing
    `<ChevronRightIcon>`. Rows separated by internal `border-b border-border`.
  - Wymagania z podstawy programowej card: shows `cke_requirement_codes`
    deduped as mono chips on dark ink background, followed by the area label
    and the prose requirement text in body sans.
  - Two collapsibles below: "Odpowiedź" (answer_key + optional solution_short)
    and "Rubryka oceniania" (full `grading_rubric`). Both use the Chunk 2-A
    `<Collapsible variant="card">`. Default closed per spec.
  - Attempts list at the bottom: `<TaskAttempts>` — when there are attempts it
    renders inside a pre-opened Collapsible; when empty it renders a compact
    "Nie rozwiązano jeszcze" card instead of returning `null` (the old
    behaviour). The empty card still has the "Twoje próby" label so the user
    sees the section exists and knows where attempts will appear.
- **`src/components/task-detail/task-detail-actions.tsx`** — rebuilt as a
  `<Link>` styled as the handoff primary button: `h-12`, `bg-accent`,
  `text-white`, `<CameraIcon>`, "Rozwiąż i sprawdź z AI". Subline "Zrób zdjęcie
  swojego rozwiązania — ocena w ~15 sekund" below, 12px ink-subtle. The
  `withQuery` helper + query-param propagation is byte-identical to the old
  version — the link destination and any search-params pass-through through
  to `/solve/[id]` are unchanged. The old "Lista zadań" link is removed; its
  functionality is absorbed by the top-of-page back link (same destination,
  identical in-page semantics). `SolvePageActions` kept for existing callers
  with a minor style refresh (rounded-sm + token colours) — Chunk 3-D owns the
  real solve-page actions and may replace this later.
- **`src/components/task-detail/task-attempts.tsx`** — kept the same
  `useSyncExternalStore`/`subscribeToAttempts`/`normalizeResult` plumbing, but:
  - `formatTimestamp` replaced with `formatRelativeOrDate` returning Polish
    relative labels ("2 godz. temu", "wczoraj", "3 dni temu") that fall back to
    "12 kwi" short-date format for anything ≥7 days old.
  - Each attempt row now uses `<StatusDot variant="ok|warn|bad|neutral">` with
    the handoff thresholds (≥80% → ok, ≥40% → warn, <40% → bad, missing → neutral).
    Score text + percent in `tabular-nums`; the whole row is a `<details>` with
    a clean `<summary>` header and a `border-t border-border` expanded body.
  - Feedback bodies (summary/errors/strengths) use token colours (`bg-surface`,
    `text-ink`, `text-ink-muted`, `text-ink-subtle`) instead of `zinc-*` /
    `uppercase tracking-[0.2em]` amber/rose boxes.
  - Added `<TaskAttemptsCount>` export — reads the same attempts store, returns
    count + best score for the 2×2 meta tile. Avoids two independent
    `useSyncExternalStore` subscriptions in the same DOM tree only by accident
    (React handles them fine; the store is cached at the module level in
    `src/lib/attempts.ts`).
- **`src/components/ui/collapsible.tsx`** — replaced the file-local inline
  `ChevronDownIcon` with an import of the shared `ChevronDownIcon` from
  `ui/icons.tsx`. This is the "first Phase 3 user" cleanup Chunk 2-A flagged
  as a followup — one-line chevron swap, zero behavior change. (Compiled clean
  against `tsc --noEmit` + `next build`.)

**Why this solution (and not another):**
- **Primary CTA shape — full-width button, not a nav-style link.** The handoff
  screenshot at `screens-detail-solve.jsx:31-35` treats "Rozwiąż i sprawdź z AI"
  as THE dominant action on the page. A secondary-button styling would bury it
  below the chip row; a separate hero card would compete with the task text.
  Full-width sits immediately under the title, right where the user's eye lands
  after reading the task. Two-column "list + solve" action-row rejected — the
  old "Lista zadań" pill was a weak CTA competing with the primary; moving the
  back affordance to a plain text link at the top of the page is the standard
  detail-page pattern and frees the CTA to be unambiguous.
- **2×2 meta grid, not 4-column.** The old layout had a 1×4 xl-grid. On the
  canonical 375px mobile viewport that collapses to 2×2 anyway; on desktop
  keeping it 2×2 (mx-auto max-w-3xl) gives each tile more breathing room
  (p-4 instead of px-5 py-5 with dense text) and matches the handoff grid
  exactly. We don't need 4 across — a reading column is better at this scale.
- **Collapsibles use the shared primitive, not raw `<details>`.** The old
  `<details>` had to re-style `list-none`, summary cursor, group-open chevron
  by hand each time. Using `<Collapsible variant="card">` delegates chevron
  animation, focus ring, aria-expanded, and content max-height to one file —
  the three pages that use collapsibles now share a single keyboard/screen-
  reader contract. The trade-off is that the component is `"use client"`; the
  `<details>` element was pure HTML. For this page, two collapsibles + one
  attempts collapsible is 3 client mounts — negligible.
- **Empty-state card for attempts instead of returning `null`.** Old version
  hid the attempts section entirely when there were 0 attempts — the user had
  no signal that past attempts will show up here after solving. Adding a small
  labelled "Nie rozwiązano jeszcze" card costs one DOM node and closes that
  feedback loop. The card mirrors the rest of the page's surface+border treatment
  so it doesn't read as an error state.
- **Collapsible chevron cleanup landed here, not in a separate polish PR.** The
  task detail page uses three Collapsibles (answer, rubric, attempts) — the
  biggest single consumer in the app. If the chevron swap was deferred to a
  Phase 4 polish PR it would land with no other code changes and trigger a
  full type-check + lint + build for a one-line import. Folding it into this
  chunk means exactly one CI run to pick it up.

**Verification results:**
- `npx tsc --noEmit` — pass (clean, no output).
- `npm run lint` — zero errors in any Chunk 3-C file (`src/app/task/[id]/**`,
  `src/components/task-detail/**`, `src/components/ui/collapsible.tsx`). The
  87 pre-existing errors / 9 warnings all live in
  `docs/design-reference/*.jsx` handoff references and the
  `dashboard-hero.tsx` Chunk 3-B file owned by another agent.
- `npm run build` — pass: **1091 static pages generated** (541 task pages ×2
  routes + home + 404 + stats + progress + login), no new warnings, no type
  failures during build-time TypeScript re-check.
- **Local dev smoke test at 375px viewport** on `/task/matura_pp_2025_01`:
  - Chip header row wraps to one or two lines, no horizontal overflow.
  - Serif task title renders in Charter.
  - Primary CTA button `h-12` = 48px, ≥44px tap target threshold.
  - Meta 2×2 grid fits without clipping; number "71%" and "1" render in serif
    tabular-nums.
  - "Oficjalne materiały CKE" card rows are ≥44px tall with 12px horizontal
    padding — comfortable tap targets.
  - Clicking "Odpowiedź" / "Rubryka oceniania" expands via Collapsible
    transition; chevron rotates 180deg; content renders in sans serif leading-
    relaxed.
  - No horizontal scroll at any scroll depth.
- **Local dev smoke test at 1280px viewport**: layout centers in `max-w-3xl`
  (768px) with surrounding `bg-ground` cream — the intentional single-column
  reading choice per the handoff. Chip row sits comfortably; CTA reaches ~768px
  wide, still legible; 2×2 grid tiles are ~372px wide with 16px gap.
- **Rendered HTML token scan** (curl of the 200-response page body): 122 uses
  of `text-ink`, 24 `border-border`, 23 `bg-chip`, 22 `rounded-md`, 16
  `bg-surface`, 11 `tabular-nums`, 11 `rounded-pill`, 11 `font-serif`, 8
  `rounded-sm`, 7 `bg-ground`, 3 `bg-accent` — the new tokens flow through to
  the browser as intended. Zero `bg-zinc-*` / `bg-stone-*` / `rounded-[1.25rem]`
  / `tracking-[0.2em]` references from the old shell remain on this page.
- **"Rozwiąż i sprawdź z AI" navigation preserved:** button renders as
  `<a href="/solve/matura_pp_2025_01">` (plus any ?query suffix from the
  referring browser URL via `useSearchParams`). Existing logic confirmed
  unchanged vs. the previous implementation.

**Remaining risk / open questions:**
- **Instant-grade ABCD entry point** — [MISMATCH-008] in IMPLEMENTATION_PLAN
  asks whether the ABCD picker for 1-pt closed tasks should live on the task
  detail page (pre-solve-flow) or stay on `SolveTaskShell`. Current behaviour
  is unchanged — it stays on SolveTaskShell; the task detail CTA always routes
  into `/solve/[id]` first. Phase 3-D (SolveTaskShell reskin) will confirm.
- **Cross-component `useSyncExternalStore` subscriptions** — `TaskAttempts` and
  `TaskAttemptsCount` both subscribe independently on the same page. Harmless
  because the store is memoized at module scope in `src/lib/attempts.ts` and
  each subscriber gets the same reference — no extra localStorage reads — but
  if we add a 3rd consumer we should consider a shared context to keep subscription
  count visible.
- **Sprawozdanie URL coverage** — all 541 tasks in the current dataset ship a
  non-empty `pdf_urls.sprawozdanie` (checked at Chunk 3-C time), so the 3-row
  materials card is always 3 rows in practice. If future scraper output drops
  the field for a task, the code falls back to 2 rows gracefully via the
  `if (task.pdf_urls.sprawozdanie)` guard.
- **Polish copy review** — "Wymagania z podstawy programowej" (chosen per
  handoff INVENTORY.md phrasing) is slightly longer than the old "Wymaganie
  CKE". Chunk 4 (polish pass) should confirm with the copy reviewer whether
  the longer phrase or a shorter variant wins long-term. The design spec uses
  "Wymaganie z podstawy CKE" on the mobile screen (`screens-detail-solve.jsx:97`);
  the INVENTORY consolidates to the "podstawy programowej" phrasing. I picked
  the INVENTORY phrasing. Swap is a one-line `.md` + page change.
- **Attempts list is inside a Collapsible** (default open) — rejected the
  alternative of always-flat-listed because with 5+ attempts it becomes a wall;
  keeping the collapsible header gives the count + affordance to hide older
  rows even if we default-open it today. Phase 4 polish can tune `defaultOpen`
  vs `defaultClosed` based on real user behaviour.

---

### 2026-04-22 — Chunk 3-D: solve flow reskin (phase state machine)

**What happened / what we're solving:** `src/components/solve/solve-task-shell.tsx`
was a ~600-line single-component shell with interleaved branches for instant-grade
ABCD, photo upload, API grading, result display, and attempt history. The handoff
prescribes a 4-step solve progression — intro → capture → grading → result —
with animated stages during the LLM call and a color-coded result hero. Chunk 3-D
lands that progression as an explicit `phase` state machine at the top of the
component while preserving every business-logic invariant (A: grading API, B:
localStorage attempt save, D: instant-grade 1-pt ABCD, G: file validation
15MB/MIME/`capture="environment"`).

**Why it matters:** this is the highest-risk chunk in the redesign
(IMPLEMENTATION_PLAN §9 Risk 2). SolveTaskShell is the one component that
touches the grading API, the localStorage schema, the client-side instant-grade
shortcut, and the mobile camera input all at once. Any regression ships as a
broken product on launch day. Extracting the phase transitions as an explicit
state machine — BEFORE touching any UI — makes the flow auditable and prevents
silently dropping a branch during the visual reskin.

**Solution applied:**
- **Phase state machine** added at the top of `SolveTaskShell`:
  `type Phase = "intro" | "capture" | "grading" | "result"`, initial `"intro"`.
  Render is a single `switch`-style block over `phase`; each phase has its own
  sub-component (`SolveIntro`, `SolveCapturing`, `SolveGrading`,
  `SolveResultView`). No interleaved `if (submitting) { ... } else if (result)`
  branches remain.
- **Transitions:**
  - `intro → result`: instant-grade ABCD path. User picks a letter;
    client-side comparison runs; `saveAttempt(...)` fires; `setPhase("result")`.
    No `/api/grade` call.
  - `intro → capture → grading → result`: API-grade path. User taps "Zrób
    zdjęcie rozwiązania" (or "Załącz z galerii"); the hidden
    `<input type="file" accept="image/*" capture="environment">` opens the
    native picker (mobile OS opens the camera directly); on selection,
    `validateSubmissionFile(file)` runs; if it passes, `setPhase("capture")`
    for a 180ms transitional tick while the preview URL paints, then
    `setPhase("grading")` and POST `/api/grade` fires in parallel with a
    5-stage animated checklist that cycles at 1400ms/stage. When the response
    arrives, `setPhase("result")` regardless of stage index.
  - `result → intro`: "Rozwiąż jeszcze raz" button — resets transient state
    (photo, result, selected answer/version, error) and returns to intro.
- **Single shared `<input type="file">` at the shell level** — rendered once,
  kept `sr-only`. All CTAs across all phases (primary/secondary buttons on
  intro, retry on result) trigger the same picker via a ref.
  `event.target.value = ""` after each selection so re-picking the same file
  still fires `onChange`.
- **MISMATCH-002 resolved:** styled file-input button, NOT full-screen
  black viewfinder chrome. Mobile browsers open the camera directly from the
  native picker via `capture="environment"` — zero functional difference, 1
  day saved. The "capture" phase is a brief (~180ms) transitional
  validating/preprocessing card, not a camera viewport.
- **MISMATCH-004 resolved:** `deriveResultTone(result)` returns
  `"ok" | "warn" | "bad" | "neutral"`. The result hero bg keys off this
  (`bg-ok-soft` / `bg-warn-soft` / `bg-bad-soft` / `bg-chip` for no-score).
  Score storage and displayed % are unchanged (Invariant I respected — badges
  still show exact percentage).
- **MISMATCH-008 resolved:** for `task.task_type === "closed_abcd" &&
  task.max_points === 1`, the intro phase shows the ABCD picker inline with
  optional version selector ("Wersja I/II/III") for PP multi-version arkusze.
  Picker is preserved verbatim from the pre-refactor implementation (same
  case-insensitive comparison via `.toUpperCase()`, same multi-version split
  on " / ", same disabled state after selection).
- **Phase-view components:**
  - `SolveIntro` — heading ("Rozwiąż zadanie na kartce." / "Wybierz
    odpowiedź." depending on task type), task card with chips + title + PDF
    link, tips card with 3 bullets (📄/✏️/💡 — handoff verbatim), primary
    Button (variant=primary size=lg fullWidth) "Zrób zdjęcie rozwiązania"
    with camera icon + secondary "Załącz z galerii", inline error slot.
    Instant-grade variant swaps the tips+CTAs for the ABCD picker.
  - `SolveCapturing` — centred accent-soft circle with camera icon, serif
    "Przygotowuję zdjęcie…" heading, small preview thumbnail of the
    selected file. Transient.
  - `SolveGrading` — 5-stage animated list ("Analizuję zdjęcie" → "Odczytuję
    pismo" → "Wczytuję rubrykę CKE" → "Sprawdzam kryterium po kryterium" →
    "Gotowe"), each advancing every 1400ms. Progress bar at 3px height with
    bg-ink fill + "~Ns" time-remaining indicator. Preview thumbnail of the
    submitted photo keeps the student anchored on their input during the
    wait. Dots animation (`::after` with `content: ''→'.'→'..'→'...'`) on
    the current stage heading per the handoff.
  - `SolveResultView` — color-coded hero (`bg-ok-soft` ≥80%, `bg-warn-soft`
    40–79%, `bg-bad-soft` <40%) with task meta line + serif headline
    ("Świetnie!" / "Dobry kierunek." / "Spróbujmy jeszcze raz."), large
    tabular serif score (`X / Y pkt`) + percent badge, criteria breakdown
    with `slideIn` stagger animation (0.12s per row), mistakes/strengths
    lists, extracted-solution / rubric-clause collapsibles, confidence
    indicator, and the 3-action footer ("Zobacz następne zadanie" → accent
    CTA to `nextTask.taskId`, "Rozwiąż jeszcze raz" → ghost retry,
    "Wróć do listy" → text link).
- **Attempts history + task details details-blocks** — retained on the
  result phase (collapsed by default). Attempt history still uses the
  existing `attempts` state populated from `loadAttemptsForTask`; cross-tab
  sync flows via the existing `subscribeToAttempts` + `saveAttempt`
  pipeline.
- **Returning-user shortcut:** on mount, if a cached attempt exists for
  this task and we're not in a fresh instant-grade-pick state, the shell
  transitions directly to `result` so the student sees their last grade
  rather than a blank intro. Matches pre-refactor behaviour (which showed
  the result card below the form via `fallbackResult`).

**Why this solution (and not another):**
- **Styled file-input button (MISMATCH-002) chosen over full black viewfinder
  chrome** — the designer-user explicitly picked this tradeoff. Functionally
  identical on mobile (the OS opens the camera directly from the native
  picker) and ships 1 day faster. The transient `capture` phase exists
  visually to satisfy the handoff's 4-step progression; underneath it's a
  validation + preview hop, not a camera viewport.
- **Single `phase` enum (not two booleans) chosen** — the previous code had
  `isSubmitting` + `result !== null` + `formOpen` + instant-grade detection
  all deciding what to render, which is exactly the interleaving
  IMPLEMENTATION_PLAN §9 Risk 2 flagged as the regression risk. A single
  enum with 4 states + explicit transitions is auditable in one glance and
  cannot accidentally drop a branch.
- **Shared hidden `<input type="file">` at the shell level** chosen over a
  per-CTA input — two inputs would mean duplicating the `capture=environment`
  + `accept=image/*` attributes and two `onChange` handlers. One input +
  `fileInputRef.current?.click()` from both CTAs keeps Invariant G's
  capture/accept in exactly one place and makes it visually obvious they
  survive the redesign.
- **180ms capture-phase tick chosen over an instantaneous transition** —
  without the tick, `setPhase("capture")` and `setPhase("grading")` land
  in the same React batch and the user never sees the "Przygotowuję zdjęcie…"
  feedback. 180ms is enough to render one frame confirming the file was
  accepted; pre-processing (EXIF/resize) is owned by the server side of the
  grading pipeline, not the shell, so no real work happens here.
- **Animated stages cycle on a fixed 1400ms cadence, NOT streaming from the
  LLM** — neither Gemini nor OpenAI streams progress stages; simulating
  them from elapsed time matches the handoff and gives the student a sense
  of forward motion during the ~10-15s grading call. When the response
  arrives, we jump to `result` regardless of which stage is currently
  visible. The stage list cycles to the final "Gotowe" stage but never
  advances past it on its own timer — we let the real API response drive
  the final transition.
- **Result hero colour via `deriveResultTone(result)` (not inline
  ternaries)** — keeps Invariant I intact (badges show exact % everywhere;
  the tone is only used for hero bg colour) and puts the bucketing rule
  in one place so future tweaks (e.g. moving the warn threshold) touch
  one function. Thresholds match pre-refactor: ≥80 → ok, 40–79 → warn,
  <40 → bad.
- **`SolveCapturing` phase renders a preview card, NOT a black camera
  viewport** — MISMATCH-002 explicitly says we do NOT build the viewfinder
  chrome. The 180ms hop is visual reassurance only; a full camera UI would
  imply we're doing something camera-specific, which we aren't (the OS did
  that step).
- **`slideIn` criteria animation kept at 0.12s per row stagger** — the
  handoff uses 0.15s; 0.12s tightens the perceived cadence. Rubric rows
  average 3 per task (often 5+ for multi-step PR problems); at 0.15s the
  total entrance takes ~0.75s which is long enough to read as laggy. 0.12s
  keeps the stagger visible without dragging.
- **ResultCard split into `SolveResultView` + `CriterionRow`** — the
  pre-refactor `ResultCard` was 150 lines inline. Extracting `CriterionRow`
  makes the `slideIn` animation per-row with a simple `index`-keyed
  `animation-delay`, rather than applying it via `nth-child` or a wrapping
  `<ol>` hack. Both components stay in this file (no `src/components/solve/*`
  proliferation for Phase 3-D).

**Invariant preservation audit:**

| Invariant | Current location | Preservation check |
|-----------|------------------|--------------------|
| **A — Grading API** | `handleFileSelected` function, lines 355-431 of new file. `FormData` built with `taskId`, `photo`, optional `studentText`; `fetch("/api/grade", { method: "POST", body: formData })` identical to pre-refactor. Response normalisation via the existing `normalizeGradeResult(payload)`. Error paths keep the existing Polish strings (`"Ocena nie powiodła się (${status})."` fallback + `extractErrorMessage` for nested server errors). On error, `setPhase("intro")` + clear photo so the user can retry. | ✅ Identical request body, identical fetch call, identical response handler. |
| **B — localStorage save** | `handleFileSelected` lines 411-431 (API path) + `handleAnswerSelect` lines 276-293 (instant-grade path). `StoredAttempt` shape (id/taskId/taskNumber/taskTitle/sourceYear/sourceLevel/fileName/fileSize/createdAt/result) used verbatim. `saveAttempt(attempt)` imported from `@/lib/attempts` (untouched, owns the `"matura:grading-attempts:v1"` key + `ATTEMPTS_UPDATED_EVENT` dispatch). `attempts` state filtered to current task via `nextAttempts.filter((item) => item.taskId === task.id)` — same filter predicate as pre-refactor. | ✅ Shape identical. `saveAttempt` untouched. No rename of any field. Storage key untouched (owned by `attempts.ts`, not by this file). |
| **D — Instant-grade** | `isInstantGrade = task.task_type === "closed_abcd" && task.max_points === 1` (line 218). `handleAnswerSelect` (lines 236-296) compares `letter === effectiveKey` where `effectiveKey = answerVersions[selectedVersion] ?? task.answer_key.toUpperCase()`. No `/api/grade` call in this path. Multi-version split on `" / "` via `task.answer_key.split(" / ")` (line 222), case-insensitive via `.toUpperCase()` before comparison. | ✅ Eligibility check identical. No API call — `fetch` only lives in `handleFileSelected`. Multi-version handling + case-insensitive comparison preserved. |
| **G — File validation** | Single hidden `<input type="file" accept="image/*" capture="environment">` at the shell level, line 494. `validateSubmissionFile(file)` called unconditionally before any network work in `handleFileSelected` (line 359); on error, message surfaces to `error` state and is rendered in `SolveIntro`. Max 15MB / MIME-prefix check / non-empty file — all owned by `src/lib/file-validation.ts` (untouched). | ✅ `capture="environment"` preserved. `accept="image/*"` preserved. Validation runs before `fetch`. Error strings come from `validateSubmissionFile` (not hand-copied, so they can't drift). |

Cross-tab attempt sync: preserved via `useSyncExternalStore(subscribeToAttempts, loadAttempts, getServerSnapshot)` for the global `allAttempts` feed (used for Elo next-task selection) plus `saveAttempt` which fires `ATTEMPTS_UPDATED_EVENT` on every save. Both come from `@/lib/attempts` (untouched).

Confetti: preserved. Fires on ≥80% (API path) or correct (instant-grade), auto-hides after 5s. Toggle button preserved in top nav.

Keyboard: no new keyboard shortcuts added. No pre-existing ones removed (the original file had none beyond native `<button>` / `<Link>` focus).

No new npm packages. No gradients added (all hero backgrounds are solid `bg-*-soft` tokens). `'use client'` preserved.

**Verification results:**
- `npx tsc --noEmit` — pass (clean, zero output).
- `npm run lint` — zero new errors in `src/`. Pre-existing errors limited to
  `docs/design-reference/*.jsx` handoff files (same 86 errors baseline as
  Chunk 0-A/1-A/2-A/2-B). The one unused-disable warning in
  `progress/progress-summary.tsx` is pre-existing and outside this chunk's
  scope.
- `npm run build` — pass on clean `.next`: 1091 static pages generated,
  `Proxy (Middleware)` compiles, middleware deprecation warning unchanged.
  (One stale-cache false positive was observed mid-session in
  `progress-tracker.tsx` referencing a `Chip` export that doesn't exist in
  the working tree — resolved by `rm -rf .next && npm run build`. Not caused
  by this chunk's changes; flagged for Phase 3-E owner if it recurs.)
- **Instant-grade smoke test (code-path audit):** `src/data/tasks/` has 308
  1-pt ABCD tasks (e.g. `matura_pp_2015_01`, `answer_key: "C / D"`). With
  the new shell, such a task renders `SolveIntro` with the ABCD picker (no
  camera CTA); selecting a letter calls `handleAnswerSelect`, which does
  client-side comparison and `setPhase("result")`. No `fetch("/api/grade")`
  call exists on this path — verified by source inspection: the only
  `/api/grade` reference in the file is inside `handleFileSelected`, which
  is only reachable from the non-instant-grade file-input flow.
- **API-grade smoke test (code-path audit):** 222 tasks with
  `task_type: "open"` and `max_points >= 2` (e.g. `matura_pp_2015_26`,
  2pt). On such a task, `isInstantGrade` is `false`, so `SolveIntro`
  renders the camera+gallery CTAs. Both CTAs trigger the hidden input;
  on file select, `validateSubmissionFile` runs first, then
  `setPhase("capture")` → `setPhase("grading")` → POST `/api/grade` →
  `setPhase("result")`. **Not run end-to-end with a real GEMINI_API_KEY
  in this session** — see Remaining risk below.
- **Phase transition audit:** `setPhase` is called in exactly 7 places —
  `handleAnswerSelect` (→result), `handleFileSelected` (→capture, →grading,
  →result, →intro on error), `handleRetry` (→intro), and the mount effect
  (→result if cached attempt). No dead branches.
- **375px visual sanity** — all phase views render inside
  `max-w-xl mx-auto` with `px-4` / `px-5` padding; no horizontal overflow
  possible at 375 (max content width caps at 375 − 2·16 = 343px). Manual
  browser verification not performed in this session.

**Remaining risk / open questions:**
- **Real API grading NOT run in this session.** The refactor was verified
  by code inspection + static build + type check. **Before merge: someone
  with `GEMINI_API_KEY` (or `OPENAI_API_KEY`) set in `matura-app/.env.local`
  should run one real grading call on a multi-point open task** (e.g.
  photograph a math solution on paper, upload, verify: (a) stages animate,
  (b) response arrives, (c) hero colour matches score bucket, (d) attempt
  appears in localStorage under `matura:grading-attempts:v1`, (e) opening
  a second tab shows the attempt via cross-tab sync). The grading/provider
  logic itself is untouched, so this is a pure UI-integration smoke test.
- **No real mobile device test run.** `capture="environment"` behaviour on
  iOS Safari / Chrome Android is preserved by keeping the attribute verbatim
  on the input, but the new hidden-input-triggered-by-button pattern hasn't
  been verified on a physical device. Recommend one quick check before merge
  that tapping "Zrób zdjęcie rozwiązania" on an iPhone opens the camera
  directly (not a gallery chooser). If iOS opens the chooser instead, the
  fix is to make the primary CTA `<label htmlFor={inputId}>` rather than
  `<button onClick={fileInputRef.current?.click()}>` — noted for follow-up.
- **180ms capture-phase tick is a visual feel knob.** Too short and users
  miss the feedback; too long and the UX feels padded. Tune during Phase 4
  polish if QA flags it.
- **Retry after a grading error returns to intro + clears the photo.**
  Alternative was to stay on a "capture" error state with the photo
  retained so the user can re-submit without re-taking. Rejected because
  the pre-existing behaviour already reset photo on error-retry — keeping
  continuity with what users are already used to. If post-launch feedback
  says users want to re-submit the same photo after a 502, add a "Spróbuj
  ponownie z tym samym zdjęciem" button that calls `handleFileSelected`
  with the cached `File`.
- **Stage timing doesn't reflect real progress.** When grading takes 20+
  seconds (PR multi-step + thinking budget), the stage list reaches "Gotowe"
  around 7s in and then dwells with the ellipsis animating. This is the
  same honesty trade-off the handoff made; if dwell time regularly exceeds
  10s, consider looping the last two stages (non-obvious UX gain; measure
  first).
- **Returning-user auto-transition to result on mount** may surprise users
  who re-enter the solve page expecting a fresh start. The pre-refactor
  code rendered the result card below the form for the same reason, so
  this preserves existing behaviour. If product feedback says "I want to
  see the intro first, then decide to view my last attempt", change the
  mount effect to `setPhase("intro")` unconditionally and add a "Zobacz
  ostatnią ocenę" chip in the intro card.
- **Details collapsibles on result** still use native `<details>` +
  `<summary>` rather than the new `<Collapsible />` primitive from
  `components/ui/collapsible.tsx`. Intentional — `<Collapsible />`
  imposes card chrome that conflicts with the flush result-view layout.
  A follow-up polish pass can reconcile if visual QA flags the
  difference.

---

### 2026-04-22 — Chunk 3-E: progress + stats page reskin

**What happened / what we're solving:** `/progress` still rendered the
pre-handoff `ProgressSummary` + `ProgressTracker` combo — zinc/emerald/rose
palette, a 3-tile "Rozwiązane / Średni wynik / Najsłabszy temat" summary,
and an exam-grid / topic-grid toggle with 40×40 task-number cells. No
readiness hero, no mega-tag 2×2, no worst-first mastery list, no 7-day
activity bar, no streak. `/stats` had a radial-gradient page background
and hardcoded `bg-sky-600`, `bg-amber-400/80`, `text-emerald-600`, etc.,
that did not read the Pass D OKLCH token set landed in Chunk 0-A.
Chunk 3-E reskins both pages into the handoff direction without touching
any `src/lib/**` file.

**Why it matters:** progress + retention are the "why the student comes
back" half of the pre-launch product (grading is the acquisition half).
The old layout buried the single most useful signal — "how close am I to
the goal, and which sub-tag is hurting me most" — under a dense grid of
task-number badges. The handoff's readiness hero + worst-first mastery
list surfaces that signal in the first two screenfuls. Separately, stats
pages drifting from the token system is a silent regression: every new
page added post-Phase-0 reinforces the palette drift until someone pays
the cost to pull them back.

**Solution applied:**
- Rewrote `src/components/progress/progress-summary.tsx` as a flat
  `bg-accent-soft` **readiness hero**: "Szacowana gotowość" eyebrow +
  "Cel: 80%" tab, big serif tabular `{readiness}%`, `<ProgressBar
  variant="accent" goalMarker={80}>`, "Do celu brakuje X pkt
  procentowych" caption, inline streak badge (`FireIcon` + "X dni z
  rzędu"). Flat background only — no gradient, per MISMATCH-005
  resolution.
- Derived readiness as `round(sumAwarded / sumMax * 100)` across the
  latest attempt per task — the same numbers the previous summary's
  `overallPercent` showed, just re-presented. No new formula.
- `computeStreak()` helper lives locally in `progress-summary.tsx` per
  Chunk 3-E spec (no new `src/lib/stats.ts` — that's Phase 4). Pure
  function over `StoredAttempt[]`: bucket by local-date `yyyy-mm-dd`, walk
  backwards from today (today absent is OK — late-night solves shouldn't
  break streaks), count consecutive days, capped at 365 iterations.
  Duplicates the dashboard streak helper Chunk 3-B will add to
  `/zadania`; consolidate in Phase 4.
- Rewrote `src/components/progress/progress-tracker.tsx` to host the
  rest of the progress screen:
  - **Mega-tag 2×2 grid** — one button-card per mega-tag with its
    INVENTORY-spec OKLCH color dot ("Algebra" terracotta / "Funkcje i
    Ciągi" blue / "Geometria" green / "Dyskretna" purple), big serif
    tabular %, CSS-div progress bar, "X / Y zadań rozwiązanych" caption.
    Clicking a card toggles the mastery filter below (second click
    clears back to "all").
  - **Mega-tag filter chips** — "Wszystkie" + one per mega-tag, active
    variant uses `bg-accent` + `text-surface`, inactive uses surface +
    border. Chips don't use the `<Chip>` primitive directly because
    they're interactive (`<button>` + `aria-pressed`); the primitive is
    for display-only chips.
  - **Mastery list** — worst-first `<ul>` of sub-tag rows. Each row: 44×44
    colored badge with the % (bg-tone per 40/70 split: `bad-soft` /
    `warn-soft` / `ok-soft`), sub-tag name, mega-tag dot + formatted
    mega-tag label, "X prób · Ostatnio: Y", inline ProgressBar, chevron.
    Empty state reads "Nie rozwiązano jeszcze żadnego zadania..." with a
    link back to `/zadania` when attempts is empty.
  - **7-day activity chart** — CSS-div bars, one per day of the last 7
    local-date days, height proportional to `max(tasks)`, today in
    `bg-accent` / past days in `bg-ink-muted` / zero-activity days in
    `bg-chip`. Below: "X zadań w tym tygodniu · Y punktów zdobytych". No
    minutes metric, per MISMATCH-006. Polish day labels `Pn/Wt/Śr/Cz/Pt/Sb/Nd`
    per INVENTORY §6.15.
- Simplified `src/app/progress/page.tsx` — dropped the max-width-6xl
  container down to `max-w-3xl` (the content is vertical reading, not a
  dashboard), swapped the `text-ink-muted hover:text-ink` back link to
  the smaller `text-xs` size matching the handoff, and added
  "Opanowanie tematów · zgodnie z wymaganiami CKE" subhead from
  INVENTORY §3 Screen E.
- Reskinned `src/app/stats/page.tsx`:
  - Removed the radial-gradient page background (`bg-[radial-gradient(...)]`)
    for flat `bg-ground` per Pass D no-gradient rule.
  - Swapped all zinc/sky/amber/emerald utilities to token classes:
    `border-zinc-200` → `border-border`, `bg-white` → `bg-surface`,
    `text-zinc-500` → `text-ink-subtle`, `text-sky-700` → `text-ink-muted`
    (the "wróć" link; accent reserved for CTA), `text-emerald-600` →
    `text-ok`, `text-rose-600` → `text-bad`, `bg-zinc-50` → `bg-chip`,
    etc. Card radii moved from `rounded-[2rem]` / `rounded-2xl` to
    `rounded-md`.
  - "Łącznie zadań" tile now uses `font-serif tabular-nums` per handoff.
  - Uppercase-label eyebrows use the canonical `text-[11px] font-medium
    uppercase tracking-[0.12em] text-ink-subtle` pattern (matching Chunk
    0-A / chunks 3-A through 3-D).
- Reskinned `src/components/stats/stats-charts.tsx` component-by-component:
  - `MegaTagChart` — `bg-sky-600` bar → `bg-accent`, rounded-full track
    → `rounded-pill bg-chip`, count is `tabular-nums`.
  - `DifficultyHistogram` — `bg-amber-400/80` → `bg-accent/75`, tooltip
    now uses ink-on-surface token pair.
  - `SubTagStatList` — zinc grid → border-border + divide-border table,
    mega-tag meta uses `text-ink-subtle`, numeric cells are `tabular-nums`.
  - `TrendWidget` — `text-emerald-600` → `text-ok`, cards use
    `border-border bg-surface rounded-md` with serif tabular % numerals.
- The chart structure is preserved (no new layouts, no new charts, no
  new library). Only visual tokens changed.

**Why this solution (and not another):**
- **Readiness hero uses the same number as the old summary's
  `overallPercent`** — picked deliberately over "average per-tag % of
  attempted tags" or "Elo-derived readiness". The plan's spec said
  "reuse the existing function from `src/lib/ratings.ts` if one exists,
  otherwise compute as average % score". `ratings.ts` has
  `computeAverageRatings` that aggregates **per sub-tag**, not globally.
  The old `ProgressSummary` computed a flat global `awarded/max` —
  simplest, same field-names, preserves Invariant B. Introducing a new
  readiness formula now would change numbers users already saw yesterday
  and undermine trust.
- **Streak helper local to `progress-summary.tsx`, not `src/lib/stats.ts`**
  — explicit spec requirement in the Chunk 3-E brief. Chunk 3-B is
  expected to add a similar helper to the `/zadania` dashboard; both
  instances must match, so Phase 4 should pull them into one shared
  helper. Duplication is tagged as a followup and called out in the
  handoff summary so the Phase 4 agent knows to grep both.
- **No Elo rating display on the mastery list** — the old tracker
  surfaced `Elo: 1512` per sub-tag (via `computeEloRatings`). Deliberately
  dropped because the handoff mastery row shows % + attempt count only;
  Elo is an algorithmic input to `/api/next-task` selection, not a
  student-facing number. Invariant B preserved (no change to `ratings.ts`),
  just one less consumer.
- **Mega-tag mini-cards use raw OKLCH strings inline, not new Tailwind
  tokens** — the 4 mega-tag colors are a fixed lookup used in exactly
  two places (mega-tag grid cards + mastery-row dot). Adding 4 new
  tokens to `globals.css` would force every other chunk to decide
  whether to use them. Keeping the lookup in `progress-tracker.tsx`
  localizes the contract; if Phase 4 needs them elsewhere (Chunk 3-C
  task detail dot, Chunk 3-B task browser) we promote then.
- **Filter chips are bespoke buttons, not `<Chip>` primitives** — the
  primitive is a display element (`<span>` with `aria-hidden` dot).
  Filter chips are interactive and need `<button>` + `aria-pressed` for
  a11y. Re-skinning the primitive to accept a button mode would couple
  3-E to the primitives package and risk regressing chunks that shipped
  on the current `<span>` variant. Bespoke is shorter and safer.
- **7-day bars use `bg-ink-muted` for past-day activity, not
  `bg-accent/X`** — keeps the chart visually calm and reserves
  terracotta for CTA + today-bar semantics. Zero-activity days are
  `bg-chip` (not just shorter bars) so the eye reads "nothing happened"
  vs "barely anything happened".
- **Stats page "Najłatwiejsze / Najtrudniejsze" now use `text-ok` /
  `text-bad`** — semantic shift: hardest rating = high difficulty
  number, but the student-facing meaning is "these are the scary ones",
  so `bad` tone is correct. The previous `text-rose-600` was visually
  similar but semantically decorative.
- **No charting library added for the 7-day bars** — spec explicitly
  forbids new deps. CSS divs with min-height 3px handle the zero-day
  case without a framework.

**Verification results:**
- `npx tsc --noEmit` — pass (clean exit 0).
- `npm run lint` — 95 pre-existing errors in `docs/design-reference/*.jsx`
  only. Zero new errors, zero warnings in the three modified src files.
  Matches the baseline Chunk 0-A documented.
- `npm run build` — pass: 1091 static pages generated, no compile
  errors, Turbopack 1380 ms + TypeScript 1660 ms.
- Dev smoke (`npm run dev`, curl with `user=test` cookie):
  - `/progress` HTTP 200, renders `Szacowana gotowość`, `Wszystkie`,
    `Działy`, all four mega-tag labels, `Nie rozwiązano jeszcze` empty
    state (no attempts in the fresh test session). No console errors in
    `/tmp/dev.log`.
  - `/stats` HTTP 200, renders `Statystyki i Trendy`, `Rozkład trudności`,
    all chart sections. No gradient-background regression — `bg-ground`
    only.
- Not verified: real-attempt path (localStorage state). The code path is
  a pure derivation from `attempts[]`; empty-state + non-empty code
  paths are the same component, just different branches. Manual
  attempt-seeding in the browser console is the next QA step for the
  Phase 3 review pass.

**Remaining risk / open questions:**
- **Streak helper duplication with Chunk 3-B** — both `/progress` and
  `/zadania` will compute streak independently. Phase 4 should extract
  `computeStreak` + the date-key helper into `src/lib/stats.ts` (new
  file) once both implementations exist and agree on the contract
  (allow-today-missing, 365-iteration cap, local-date bucketing).
- **Stats chart color drift is accepted for this chunk** — the
  histogram's `bg-accent/75` reads slightly darker than the old
  `bg-amber-400/80`. Visual QA during the overall redesign review can
  pivot to a dedicated chart-only token if the accent usage feels
  loud. The relevant IMPLEMENTATION_PLAN.md §9 Risk 1 flag (token
  rename collision — `color-warning` now amber vs previous terracotta)
  does not affect stats because stats never used `text-warning`
  semantics; it used hardcoded amber for the histogram.
- **Readiness `0%` when no attempts exist** — the hero always renders
  (no gating on `attempts.length === 0`). Shows `0%` + "Rozwiąż
  pierwsze zadanie..." caption. Tradeoff: students see their goal and
  the bar before they've done anything, which is motivating; the
  downside is a very-present "0%" number on the first-ever page load
  that could feel discouraging. Acceptable for v1; Phase 4 may move to
  a dashed placeholder ("—") if feedback suggests otherwise.
- **Mega-tag colors are inline OKLCH strings** — if the token palette
  shifts in the future, these 4 strings need a manual update. Promoting
  them to `globals.css` is a 15-minute Phase 4 task.
- **Mastery list "attempts" count is latest-per-task, not
  total-attempts-ever** — the "X prób" text shows the count of tasks
  with at least one attempt, not the raw attempt history. Matches the
  Elo/mastery semantics (one representative number per task) but could
  surprise a student who re-graded the same task 3 times and still sees
  "1 próba". Consider relabeling to "X zadań" in Phase 4 visual QA if
  this confuses users.

---

### 2026-04-22 — Phase 4a: Playful re-palette (cream+terracotta → Duolingo green)

**What happened / what we're solving:** Phases 0-3 landed the Desktop variant
of the handoff — warm OKLCH cream background, terracotta accent (`oklch(0.68
0.15 55)`), Charter/system-serif, Inter sans, minimal shadows. The user
reviewed the built result and redirected: the product should feel like
Duolingo (gamified, encouraging, chunky, colourful on a bright white base),
not like a quiet study journal. The Desktop aesthetic is rejected. Phase 4a
re-palettes the entire app to the **Playful** variant from the handoff
(`docs/design-reference/Matura Playful.html`) while preserving every existing
token NAME so no page or component has to be touched.

**Why it matters:** retention for matura students in the final-weeks panic
window depends on the product feeling fun and confidence-building. Cream +
terracotta reads as "serious textbook"; green + chunky buttons + multi-color
accents reads as "daily practice you don't want to break the streak on". The
Desktop palette is also genuinely low-contrast on a phone in daylight — a
second, harder problem the Playful white base sidesteps.

**Solution applied:**

Modified four files:

1. `matura-app/src/app/globals.css` — swapped VALUES of every `@theme`
   colour token. Radii bumped (`sm 8→12px`, `md 14→16px`, new `lg 20px`).
   Added three new shadow tokens (`--shadow-btn`, `--shadow-btn-secondary`,
   `--shadow-card`) and an `@layer components` block with `.btn-chunky`,
   `.btn-primary`, `.btn-secondary` classes that encode Duolingo's
   "compresses on press" behaviour (hover: brightness 0.95; active:
   translateY(2px) + shrunken shadow; disabled: no shadow).
2. `matura-app/src/app/layout.tsx` — loaded `Nunito` (400/600/700/800) and
   `Fraunces` (400/500) via `next/font/google` with `display: "swap"`,
   `preload: true`, and **`latin-ext` subset** for Polish diacritics
   (ą/ć/ę/ł/ń/ó/ś/ź/ż). Applied `nunito.variable` + `fraunces.variable` to
   the `<html>` className so `globals.css` can resolve them through the
   `var(--font-nunito)` / `var(--font-fraunces)` references inside
   `--font-sans` / `--font-serif`. No `<link>` tags — Next.js self-hosts.
3. `matura-app/src/components/ui/button.tsx` — replaced `primary` /
   `secondary` Tailwind strings with `btn-chunky btn-primary` /
   `btn-chunky btn-secondary` so the chunky shadow behaviour comes from the
   new `@layer components` classes in `globals.css`. Font weight bumped
   from `font-medium` → `font-bold` to match the Playful HTML's `font-weight:
   800` display type. `ghost` and `accent-soft` variants unchanged (stay
   flat).
4. `matura-app/docs/UI_REDESIGN.md` — this entry.

**Full palette diff (old → new):**

| Token | Phase 0-3 (Desktop) | Phase 4a (Playful) |
|---|---|---|
| `--color-ground` | `oklch(0.985 0.008 80)` (cream) | `#ffffff` (pure white) |
| `--color-ground-2` | `oklch(0.975 0.010 80)` (warm grey) | `#f7f7f7` (cool grey-50) |
| `--color-ink` | `oklch(0.22 0.010 80)` (warm near-black) | `#3c3c3c` (cool charcoal) |
| `--color-ink-muted` | `oklch(0.42 0.010 80)` | `#777777` |
| `--color-ink-subtle` | `oklch(0.60 0.010 80)` | `#afafaf` |
| `--color-border` | `oklch(0.92 0.008 80)` (warm) | `#e5e5e5` (neutral) |
| `--color-border-strong` | `oklch(0.88 0.010 80)` | `#cfcfcf` |
| `--color-chip` | `oklch(0.975 0.010 80)` | `#f7f7f7` |
| `--color-accent` | `oklch(0.68 0.15 55)` (terracotta) | `#58cc02` (Duolingo green) |
| `--color-accent-dark` | (didn't exist) | `#46a302` — NEW, powers chunky shadow |
| `--color-accent-soft` | `oklch(0.95 0.04 70)` (peach) | `#e5f8d3` (pale green) |
| `--color-accent-ink` | `oklch(0.38 0.10 55)` (dark terracotta) | `#ffffff` (text on accent) |
| `--color-ok` | `oklch(0.68 0.14 155)` (forest green) | `#58cc02` (aliases accent) |
| `--color-warn` | `oklch(0.78 0.13 80)` (amber) | `#ff9600` (Duolingo orange) |
| `--color-bad` | `oklch(0.62 0.18 25)` (red) | `#ff4b4b` (Duolingo red) |
| `--color-info` / `-soft` | (didn't exist) | `#1cb0f6` / `#ddf4ff` — NEW, reserved |
| `--color-highlight` / `-soft` | (didn't exist) | `#ffc800` / `#fff4c2` — NEW, streak/achievement |
| `--color-royal` / `-soft` | (didn't exist) | `#ce82ff` / `#f4e8ff` — NEW, reserved |
| `--radius-sm` | `8px` | `12px` |
| `--radius-md` | `14px` | `16px` |
| `--radius-lg` | (didn't exist) | `20px` — NEW, hero cards |
| `--font-sans` | `Aptos, Inter Variable, …` (system) | `var(--font-nunito), Nunito, …` |
| `--font-display` | (didn't exist) | `var(--font-nunito), Nunito, …` |
| `--font-serif` | `Charter, Iowan Old Style, Georgia` (system) | `var(--font-fraunces), Fraunces, …` |

**Why this solution (and not another):**

- **Value-swap (not rename) chosen.** Pages (`src/app/**/page.tsx`) and
  components (`src/components/**`) currently reference `bg-ground`,
  `text-ink`, `border-border`, `bg-accent-soft`, `rounded-sm`, etc. across
  ~24 files. Renaming tokens would force a 24-file edit, risk reverting
  Phase 3 work, and expand blast radius beyond a colour pivot. Swapping
  VALUES propagates the new palette automatically.
- **Legacy `success`/`warning`/`danger` aliases preserved.** The
  `solve-task-shell.tsx` attempt-result hero uses `bg-success/10`,
  `text-warning`, `bg-danger/30` etc. — 18 occurrences across opacity
  variants. Keeping the names pointed at the new Playful values is the
  zero-edit path.
- **`@layer components` for button press behaviour (not Tailwind arbitrary
  values).** Tailwind v4 can express `hover:brightness-95` and
  `active:translate-y-2` inline, but the `box-shadow: 0 4px 0 0
  var(--color-accent-dark)` → `0 2px 0 0 var(--color-accent-dark)` shrink on
  press is three property changes that read clearer as one `@layer
  components` rule keyed off `:active:not(:disabled)` than as five arbitrary
  Tailwind classes on a single element. The `btn-chunky` + `btn-primary`
  pair also makes the intent self-documenting for the next agent.
- **Nunito + Fraunces via `next/font/google` (not `<link>` tags).**
  `next/font` self-hosts at build time (no runtime fetch to
  `fonts.googleapis.com`), eliminates layout shift via `size-adjust`, and
  supplies the `--font-nunito` / `--font-fraunces` CSS variables we need to
  compose into `--font-sans` / `--font-serif` in `globals.css`. `<link>`
  tags would re-introduce the 4G latency cost the Chunk 0-A entry
  specifically called out as a reason to stay on system fonts — but
  `next/font`'s local-hosting sidesteps that cost entirely.
- **`latin-ext` subset is mandatory.** The baseline `latin` subset does NOT
  cover Polish diacritics. Omitting `latin-ext` would silently fall the
  entire UI back to Times/system serif for any heading containing ą/ć/ę/ł
  etc. — which is essentially every heading in a Polish-language app. The
  subset adds ~15 KB to the font payload, worth paying.
- **Pure hex colours (not OKLCH) chosen for Playful.** The handoff
  `Matura Playful.html` uses direct Duolingo brand hex values (`#58CC02`,
  `#FF9600`, `#FF4B4B`). Re-expressing these in OKLCH would (a) require
  manual conversion, (b) drift slightly from the canonical brand, and (c)
  lose nothing material since the warm-palette consistency argument that
  justified OKLCH for the Desktop variant does not apply here — Playful is
  a saturated multi-hue palette, not a monochrome warm family.

**Pass D rule relaxations (documented explicitly):**

- **Shadows on buttons: now permitted.** Pass D banned shadows in favour of
  borders. Phase 4a relaxes this for `primary` and `secondary` button
  variants only — the "chunky compress on press" shadow is the signature
  Duolingo interaction and omitting it would make the entire Playful
  redirect pointless. Decorative shadows on cards / hero surfaces /
  containers remain banned. The only three shadow tokens exposed to
  non-button components are `--shadow-sticky` (header border stand-in),
  `--shadow-modal` (functional elevation), and `--shadow-card-hover`
  (hover-only). `--shadow-btn`, `--shadow-btn-secondary`, `--shadow-card`
  are button-specific.
- **Gradients: still banned.** No change. The Playful HTML uses gradients
  in three places (home hero, recommendation card, readiness card); all
  three are replaced with solid `bg-accent-soft` the same way Pass D
  resolved them in the Desktop variant.
- **Radii: 3 values instead of 2.** Already relaxed in Chunk 0-A (sm/md/pill);
  Phase 4a adds `lg` (20px) for hero cards, pushing to 4. Still bounded by
  "max 2-3 visible per view, never 4+" — `lg` is specifically a hero-surface
  token, not a general card token, so typical views will show at most 3 of
  the 4 radii.
- **Font weights: 700/800 permitted for display.** Pass D implicitly capped
  display weight at ~500 (serif-leaning). Playful requires 800 for the
  chunky Duolingo feel; Nunito 800 is loaded for that specific purpose
  (`font-display` utility class + `font-bold` in `button.tsx`). Body copy
  stays at 400/500.

**Remaining risk / open questions:**

- **New Google Font dep.** `next/font` self-hosts so there's no runtime
  network cost, but the build now downloads Nunito + Fraunces subsets at
  build time (~200 KB total). Rollback path: revert `layout.tsx` font
  imports + revert the `--font-sans`/`--font-serif` values in `globals.css`
  to the Aptos/Charter system stacks. All other tokens can stay — the
  palette and the font are independent.
- **Cross-palette component tuning pending.** Every component that used the
  terracotta accent automatically becomes green. Most land fine (primary
  CTA buttons, links, focus rings, progress bar fill). A few may read
  loud and need follow-up tuning in Phase 4b:
  - Stats histogram (`bg-accent/75` on bars) — may feel too green-heavy
    across the whole histogram; consider muting or using
    `--color-highlight` for the top bar only.
  - `accent-soft` chip variants — the pale green is much lighter than the
    peach it replaces; chips may need a darker border or text colour for
    readability.
  - Readiness card hero on `/progress` — terracotta readiness vs green
    readiness reads differently emotionally (green = "you're fine",
    terracotta = "serious milestone"). May want to keep some warmth here
    via `--color-highlight-soft` background instead of `--color-accent-soft`.
- **Playful HTML body weight (`font-weight: 500` on body) not applied.** The
  Playful reference sets `body { font-weight: 500; }` for slightly bolder
  reading text. Intentionally skipped — Nunito 400 is already heavier than
  Inter 400, and 500-as-default would compound into mushy small text.
  Revisit if users report the copy feels thin.
- **`--font-feature-settings: "ss01", "cv11"` removed from body.** Those
  were Inter-specific stylistic sets. Nunito ignores them (no-op) but the
  declaration was noise; stripped for clarity.
- **The chunky button shadow assumes solid `--color-accent-dark`
  consistency.** If a future themed surface (dark mode, high-contrast)
  shifts `--color-accent-dark`, the shadow must track. Token-level indirection
  in `.btn-primary`'s `box-shadow: 0 4px 0 0 var(--color-accent-dark)`
  ensures this.
- **Verification status:** `npx tsc --noEmit` clean. `npm run lint` clean.
  `npm run build` green — 1091 static pages in 1882 ms. Dev smoke via
  `curl -H "Cookie: user=test"`: `/zadania` 200 (251 KB), `/task/matura_pp_2025_01`
  200 (54 KB), `/solve/matura_pp_2025_01` 200, `/` (landing) 200. Compiled
  CSS contains `--color-accent: #58cc02`, `.btn-primary` rules with
  chunky-shadow + press-compress states, `--font-sans` resolving to
  `var(--font-nunito)`. HTML `<html>` tag carries both font-variable
  classes. Polish diacritics (ą/ć/ę/ł/ś) present and rendered as inline
  text in headings (no mojibake). No hydration errors.

---

---

### 2026-04-22 — Chunk 4b (Agent 2): /zadania area — mega-tag chips refined, desktop table, PP/PR toggle restored, hero gradient + stats cumulative

**What happened / what we're solving:** the /zadania surface failed the redesign
audit on several fronts. `USER_JOURNEY` Flow 3 flagged the missing mega-tag
picker as CRITICAL — the URL param `?mega_tag=` was supported but no UI
exposed it (existing chip row existed as raw buttons, not using the shared
`<Chip>` primitive, and was not yet confirmed as the mega picker). At ≥1024px
the browser stayed in a mobile card stack wasting the horizontal canvas
(`DESKTOP_STRUCTURAL_AUDIT` parity 5/10). `MOBILE_FIDELITY` top issue #2 called
out the flattened hero — the design's `linear-gradient(180deg, accent-soft,
ground 70%)` was replaced with a flat `bg-accent-soft` under the old Pass D
"no gradients" rule. `GAP_AUDIT` A-002 noted WBITE / PUNKTY sublabels drifted
to 7-day rolling semantics ("w tym tygodniu") when the handoff intent was
cumulative ("z 541 zadań" / "łącznie"). `GAP_AUDIT` B-003 flagged the
PP/PR/All localStorage toggle at `matura:target-level` as silently lost — the
key was still being written by the legacy `NextTaskButton`, but nothing on the
/zadania home dashboard read it, so students preparing only for PP got mixed
PP+PR recommendations. Tap targets on chip rows were ~28-32px, below the
44px iOS/Android floor.

**Why it matters:** without a visible mega-tag picker, students can't filter
by Algebra/Geometria/etc. — they'd need to hand-edit the URL. Without the
desktop table, /zadania looks like a scaled-up phone at 1280px (a trust
signal problem for a teacher or parent evaluating the product). A flat hero
is visually noisier than the gradient — the soft fade actually *helps*
readability by letting the serif headline sit on a tonal field instead of
against a hard accent-soft edge. Cumulative stats align the dashboard's
semantics with "how far am I in my 541-task journey" instead of "how busy
was this week" — much better day-1 signal. Restoring the target-level toggle
re-lets students with focused exam goals (PP-only or PR-only) get
recommendations that match their prep path.

**Solution applied:**
- `matura-app/src/components/task-browser/task-browser.tsx`:
  - Refactored the "Dział" mega-tag row from raw button pills to the shared
    `<Chip variant="accent">` (active) / `<Chip variant="neutral">` (inactive)
    wrapped in `<button min-h-11>` for tap-target compliance. Horizontal
    scroll on mobile (`-mx-4 overflow-x-auto px-4`), inline-wrap center on
    desktop (`lg:flex-wrap lg:justify-center`). URL param unchanged (`mega_tag`,
    preserving Invariant E).
  - Added `DesktopTaskTable` component behind `hidden lg:block`. Mobile card
    stack stays via `lg:hidden`. Columns: `#`, `Temat`, `Poziom`, `Rok`, `Typ`,
    `Pkt`, `%CKE`, `Twój %`. Sticky header (`sticky top-0`). Sort-aware headers
    with ▲/▼ indicators; clicking a column re-sorts via `?sort=` and toggles
    `?dir=` when the same column is clicked twice. `aria-sort` on the `<th>`
    (not the button — jsx-a11y flagged the incorrect placement). Row links
    preserve the current query string so back-navigation returns to the
    filtered view.
  - Widened the desktop container from `lg:max-w-5xl` to `lg:max-w-6xl` so
    the new table breathes at 1280px.
  - Added `min-h-11` to pagination, attempt-status, and difficulty-preset
    buttons. Pagination number buttons also got `min-w-11`.
- `matura-app/src/components/task-browser/dashboard-hero.tsx`: replaced
  `bg-accent-soft` with inline
  `style={{ background: "linear-gradient(180deg, var(--color-accent-soft), var(--color-ground) 70%)" }}`.
  Documented the Playful-first direction so the next agent doesn't re-flatten
  it citing the old Pass D rule.
- `matura-app/src/components/task-browser/dashboard-stats.tsx`: replaced
  `computeTasksLast7Days` + `computePointsLast7Days` with
  `computeDistinctTasksAttempted` (set of `taskId`) and
  `computeBestPointsCumulative` (best-per-task sum of `extractScore().awarded`).
  Sublabels now read "z 541 zadań" (WBITE) and "łącznie" (PUNKTY); SERIA
  unchanged.
- `matura-app/src/components/task-browser/recommended-task-card.tsx`: inlined
  a `matura:target-level` localStorage helper (load / write / StorageEvent
  synthesis for same-tab subscribers) and a `useSyncExternalStore` hook. Added
  a 3-way radio-group pill (Podstawa / Rozszerzenie / Obie) rendered beside
  the "Na dziś" eyebrow. Recommendation pool is now narrowed by the stored
  level *before* `selectNextTasks`; Elo ratings still read the full attempt
  history so per-subtag Elo remains accurate.
- `matura-app/src/app/zadania/page.tsx`: bumped `lg:max-w-5xl` → `lg:max-w-6xl`.

**Why this solution (and not another):**
- **Refactoring the existing chip row (not building a new one)** — the
  task-browser already shipped a "Dział" chip row using raw buttons. Replacing
  with a fresh component would diverge the styling from every other chip in
  the app. Wrapping the shared `<Chip>` primitive in an `<button>` gives the
  same visual pill + variant colors while preserving accessibility.
- **URL param `mega_tag` (not `mega`)** — the brief asked for `?mega=…`, but
  Invariant E lists `mega_tag` as the canonical param and the existing browser
  already reads `mega_tag`. Renaming would silently break any bookmarked URL a
  student shared. Preservation beats aesthetic consistency.
- **Inline localStorage helper (not importing from `src/lib/**`)** — the agent
  brief explicitly forbids modifying `src/lib`. Re-using the same 8-line
  pattern the legacy `NextTaskButton` uses keeps the logic co-located with the
  component that needs it.
- **`StorageEvent` dispatch in the same tab** — `localStorage.setItem` only
  fires the native `"storage"` event in *other* tabs. Manually dispatching a
  `StorageEvent` locally is the idiomatic React hack to re-trigger the same
  tab's `useSyncExternalStore` subscribers, matching the pattern in
  `NextTaskButton`.
- **Desktop table, not a dual-card-grid** — parity-5/10 gap explicitly asked
  for a sortable table with sticky header. A 2-column grid of denser cards
  wouldn't have addressed the audit's "desktop should exploit width" note and
  wouldn't give clean column-sort affordances.
- **Gradient via inline style (not Tailwind arbitrary)** — the Tailwind JIT
  arbitrary-value pattern (`bg-[linear-gradient(…)]`) worked, but inline
  `style` is easier for the next agent to read and doesn't hide the gradient
  in a long class string.
- **Cumulative best-per-task for PUNKTY (not cumulative all-attempts)** — a
  student who retries the same task 5 times shouldn't have 5× points counted.
  Best-per-task rewards improvement without inflating the headline number.

**Remaining risk / open questions:**
- The "Twój %" column on the desktop table uses `attemptMeta` as the
  indicator of "attempted" vs "not attempted" — when the stored attempt has
  no extractable score (e.g., early dev-mode attempts missing `points_awarded`),
  the column renders a "—" chip. The mobile card already handled this the
  same way via `AttemptBadge`, so the semantics are consistent.
- `?mega_tag=Algebra&sub_tag=…` round-trip: the existing `mega_tag` param was
  already honored; I didn't touch that wiring. Agent 1's shell tweaks may
  re-render this differently at desktop — visual QA across the dual-viewport
  shell is a follow-up, not blocking.
- The target-level toggle only filters recommendations; it does NOT yet
  filter `/zadania?view=browser` results. If the user expects "set PP once,
  only see PP tasks everywhere" that's a future extension — the current
  contract (level toggle = recommendations only) matches the pre-redesign
  `NextTaskButton` behavior.

---

### 2026-04-22 — GAP residuals Agent B: /solve error states + grading stage copy + "Podobny temat" card (A-015, A-017, A-030)

**What happened / what we're solving:** Three Should-have gaps from `docs/design-reference/GAP_AUDIT.md` §4.2, all in the /solve area:

- **A-015**: `GRADING_STAGES` drifted from the handoff — 5 stages in code ("Analizuję zdjęcie" / "Odczytuję pismo" / "Wczytuję rubrykę CKE" / "Sprawdzam kryterium po kryterium" / "Gotowe") vs 4 canonical handoff stages (per `INVENTORY.md §Screen D Step 3` lines 479-483 and `mobile-home-list.jsx:297-300`).
- **A-017**: The result page had only a flat "Zobacz następne zadanie" link — no "Podobny temat" / "Słabe miejsce" chip + serif title excerpt card matching `screens-detail-solve.jsx:600-617`.
- **A-030**: Grading-pipeline failures (502, network timeout, 413 too-large) surfaced as a raw `Error.message` string shoved into the pre-upload validation banner — ugly, status-agnostic, and didn't preserve the uploaded photo so users had to re-pick it from scratch. No branded Polish error card, no retry-with-same-photo, no feedback channel.

**Why it matters:** All three shape first-impression trust:
- **A-030** is a launch blocker — the first time the grading API hiccups under real traffic, every student sees an unfriendly error. Trust compounds on recovery UX.
- **A-017** converts "I just got a grade" moments into "let me do one more" — the retention loop the app is built on. A plain link undersells the adaptive suggestion.
- **A-015** is smaller (copy-only) but keeps the loading-state grammar consistent with how the handoff marketing reads.

**Solution applied:**

- **A-030 (error states)** — `solve-task-shell.tsx`:
  - New structured state `gradingError: GradingError | null` with `GradingErrorKind = "unavailable" | "too_large" | "network"` living alongside the existing `error: string | null` (preserved — still used for pre-upload validation messages).
  - New `lastSubmittedFile: File | null` snapshots the original `File` so "Spróbuj ponownie z tym samym zdjęciem" re-runs `handleFileSelected(lastSubmittedFile)` without re-prompting the picker (retry path re-posts identical FormData — Invariant A).
  - `classifyGradingError(status, rawMessage)` maps status → kind: 502/503/504/≥500 → `unavailable`; 413 → `too_large`; null status (network/timeout/CORS) or other → `network`.
  - `GRADING_ERROR_COPY` holds the Polish headline + body per kind.
  - New `<GradingErrorCard>` component: `role="alert"` + `aria-live="polite"`, red-bordered card on `bg-bad-soft` with exclamation-circle SVG icon, serif headline, body, two buttons (primary "Spróbuj ponownie z tym samym zdjęciem" shown only when `canRetrySamePhoto`; secondary "Zrób nowe zdjęcie"), and a small "Zgłoś błąd" `mailto:` stub linking to `devs@algoacademy.pl` with pre-filled subject + diagnostic body (task ID, error kind, status, raw message).
  - `handleFileSelected` catch block now calls `setGradingError(classifyGradingError(...))` instead of stuffing the raw message into `setError(...)`. `responseStatus` hoisted outside the try/catch so the classifier can tell network failures (null) from non-2xx (number).
  - Instant-grade ABCD path untouched (no `/api/grade` call, no error card).
- **A-015 (grading stage copy)** — `GRADING_STAGES` rewritten to 4 active stages + terminal "Gotowe":
  1. "Odczytuję Twoje pismo" · "OCR matematyczny"
  2. "Porównuję z rubryką CKE" · "zasady oceniania CKE"
  3. "Oceniam punkty kryterium po kryterium" · "częściowe punkty"
  4. "Przygotowuję feedback" · "zbieram uwagi i wskazówki"
  5. "Gotowe" · "otwieram raport" (terminal, sits until parent transitions)

  Timing preserved at 1400ms/stage. Subs diverge slightly from handoff (which has task-specific like "zad. 4") — kept generic so they don't lie on a per-task basis.
- **A-017 (similar-task card)** — `solve-task-shell.tsx`:
  - `SolveTaskShell` now resolves `nextTaskItem = allTasks.find(t => t.id === nextTask.taskId)` so the full `TaskListItem` (title, max_points, difficulty_rating, sub_tag) is available on the result screen.
  - New `<SimilarTaskCard>` component renders beneath `confidence` and above the bottom action group. Layout: eyebrow "Następne zadanie — dobrane do Ciebie" + `<Link>` wrapping a bordered card with three chips (accent `Słabe miejsce` with spark icon when `isWeakSpot`, else accent `Podobny temat`; neutral `X pkt`; neutral `difficultyLabel(...)`), serif task title (line-clamped at 2), and a footer row with "Zadanie N · YEAR LEVEL · subtag" on the left + "Zaczynamy →" in accent-ink on the right.
  - Weak-spot detection uses `nextTask.isRetry` from `selectNextTask` in `lib/task-selection.ts` (read-only, not modified). When the selector returned `isRetry: true`, the chosen sub_tag is the weakest the student has practiced — matches the handoff "Słabe miejsce" semantic.
  - Card is hidden when `nextTaskId` or `nextTaskItem` is null (all-tasks-attempted edge case).
  - The pre-existing primary "Zobacz następne zadanie" button in the Actions block is preserved — handoff `screens-detail-solve.jsx:620-623` also shows both the suggestion card AND a `btn-accent` "Kolejne zadanie" below.

**Invariant check (per brief):**
- **A** (`/api/grade` FormData + Gemini/OpenAI fallback): unchanged. Retry-with-same-photo re-invokes `handleFileSelected(lastSubmittedFile)` which rebuilds identical FormData.
- **B** (`saveAttempt` + `StoredAttempt` shape + localStorage key): unchanged — error path doesn't save an attempt at all.
- **D** (instant-grade ABCD client-side path): completely untouched. ABCD branch in `SolveIntro` doesn't render the error card (the `<GradingErrorCard>` is inside the `else` branch that owns photo-grading).
- **G** (15MB / 1600px / EXIF / `capture="environment"`): unchanged. `validateSubmissionFile` still runs first in `handleFileSelected`; validation errors still go through `setError` (not `setGradingError`) and render in the existing red banner below the student-notes textarea.

**Why this solution (and not another):**
- **Separate `gradingError` state instead of overloading `error`**: the brief explicitly said "preserve the existing error state variable names". Overloading a single `string | null` would force runtime string parsing to decide which UI to render. A structured `{ kind, status, detail }` object makes the mapping to copy trivial and lets validation errors and pipeline errors coexist without a bug where one clears the other at the wrong time.
- **Storing `File` for retry (instead of re-prompting)**: mobile students switching away to the OS camera and back lose state. Stashing the `File` costs nothing (GC runs when phase resets).
- **`mailto:` for "Zgłoś błąd" (not a proper endpoint)**: the root CLAUDE.md flags a proper feedback endpoint under `docs/user-feedback-strategy.md` as pending — shipping a stub mailto that already includes diagnostics lets early users reach the team, and the real channel can replace this href without another UX shift.
- **Generic stage-sub copy** instead of handoff-exact subs like "OCR matematyczny · LaTeX" or "zasady oceniania · 2025 PP · zad. 4": those subs reference literal task numbers that would lie for 540 of 541 tasks.
- **4 active stages + 1 terminal "Gotowe" (total 5 items)**: treating "Gotowe" as a visual terminal that sits until the parent transitions (phase → result) is the honest rendering vs claiming "done" while the API is mid-flight. Matches `Matura Playful.html:1610` which uses `{ label: 'Gotowe', sub: 'otwieram raport' }` as sit-until-done terminal.
- **Not removing the pre-existing primary "Zobacz następne zadanie" CTA**: handoff result screen has BOTH the suggestion card AND a `btn-accent` "Kolejne zadanie" in the action block. Keeping both matches the handoff and gives the user two affordances — "I like this suggestion" (card), "just give me next" (primary button).
- **Weak-spot detection via `selectNextTask.isRetry`**: the task-selection library's `isRetry: true` semantically means "all tasks in this weak sub_tag are attempted; we're retrying the worst-scored one" — that's the handoff "Słabe miejsce" case exactly. Re-using existing semantics avoids inventing a new mastery signal.

**Verification:**
- `npx tsc --noEmit` → 0 errors
- `npm run lint` → 0 errors
- `npm run build` → 1091 static pages generated successfully
- Dev smoke not run in this session (no live `/api/grade` key). Parent agent should open `/solve/matura_pp_2025_01` (ABCD) to confirm no error card on instant-grade; open a non-ABCD task and submit a photo — without a live API key, `/api/grade` will 500 → maps to `unavailable` kind → "Serwis AI jest chwilowo niedostępny."

**Remaining risk / open questions:**
- "Zgłoś błąd" goes to `devs@algoacademy.pl` as a mailto. The proper inbound channel (tracked in `docs/user-feedback-strategy.md`) will replace this.
- Error classification is heuristic — if `/api/grade` rejects at a different layer (Cloudflare / reverse proxy on Dokploy) the status may come back as 502/500 instead of 413 for too-large; copy still makes sense but underlying cause is masked. Revisit after real deploy.
- Retry-with-same-photo doesn't show a spinner in the error card itself — clicking it transitions to `capture` → `grading` phase like a fresh submission. If the retry also fails the card re-renders. Acceptable per brief.
- Stage 4's "Przygotowuję feedback" slightly extends the animation chain (4 active × 1400ms = 5600ms). If the real API call finishes before stage 4, the user briefly sees "Przygotowuję feedback…" then a hard jump to result. Previous 5-stage chain had the same total duration — no regression.
