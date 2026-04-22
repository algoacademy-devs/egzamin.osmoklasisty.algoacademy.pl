# UI Redesign — Log

Chunk-by-chunk log of the handoff → production UI redesign executed on branch
`feat/ui-redesign-handoff`. Full plan in
[`design-reference/IMPLEMENTATION_PLAN.md`](./design-reference/IMPLEMENTATION_PLAN.md).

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
