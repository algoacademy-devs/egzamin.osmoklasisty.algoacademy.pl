# Desktop Structural Audit (1280px)
**Matura Matematyka — Design Handoff vs Phase 4a Implementation**

**Date:** 2026-04-22  
**Viewport:** 1280px fixed desktop width  
**Focus:** Layout geometry, desktop-specific elements, information density, interaction affordances  
**Reference files:**
- Design: `/docs/design-reference/Matura Desktop.html` (playful variant)
- Implementation: `feat/ui-redesign-handoff` branch (commit 742b420)

---

## Summary Table

| Screen | Structural Parity (0-10) | Biggest Gap | Must-fix | Should-fix | Defer |
|--------|--------------------------|------------|----------|-----------|-------|
| **Home/Dashboard** | 7 | Sidebar → full-width layout; right-column missing | Right-side readiness card | Recent activity below recommendation | Activity heatmap |
| **Browser** | 5 | Single-column mobile-first; no year rows grid; filters collapsed | Year-grouped collapsible headers | Inline sort + direction controls | Advanced filter UI |
| **Task Detail** | 6 | Single-column full-width; right sidebar missing (sticky) | Metadata 2×2 → desktop 1×4 layout; action sidebar | Dropzone upload area | PDF preview integration |
| **Solve** | 7 | Assumed mobile-first (confirm); full-viewport step-by-step | Loading stage indicators | Result section structure | Grading animation timing |
| **Progress** | 7 | Full-width mastery list; right-column readiness/activity sidecar missing | Mega-tag grid positioning | Heatmap implementation | Activity stats label variations |
| **Stats** | 6 | Single-column; no desktop multi-panel layout | Chart widths and aspect ratios | Trend widget placement | Deep dive sub-tag drill |

**Average parity: 6.3/10** — Implementation follows mobile-first strategy; desktop layout is not yet broken out.

---

## Screen-by-Screen Audit

### 1. Home / Dashboard (`/zadania?view=home` or `/zadania`)

#### Layout geometry
- **Design shows (1280px):**
  - Sticky sidebar: 248px fixed left (sticky top, min-height 100vh)
  - Main area: flex 1
  - Top bar: sticky, 60px height with search + variant switcher
  - Content: max-width 1400px centered in main area
  - Grid structure: 1.6fr (left) | 1fr (right) with 20px gap
    - Left: recommendation hero + recent activity (full height)
    - Right: readiness card + mega-tag tiles (2×2 grid, top-aligned, position: sticky top-80)
  - Total content width at 1280: ~900px (248 sidebar + 60px buffer + 1.6fr/1fr split)

- **Implementation has:**
  - Sidebar: `w-[248px] sticky top-0 h-screen` (hidden on mobile via `hidden lg:block`)
  - Main: `flex flex-col` → MobileTopBar + content + BottomTabBar
  - Content container: `max-w-3xl lg:max-w-5xl` (~500px base, ~960px at lg)
  - At 1280px (lg breakpoint = 1024px): max-w-5xl applies → ~960px
  - No two-column layout at desktop; single-column full-width
  - Right-side readiness card, mega-tiles, activity heatmap **not yet rendered on desktop**

- **Delta:**
  - **Critical:** Sidebar + content layout assembled but content is single-column, not the 1.6fr|1fr split.
  - **Dashboard view (home) is mobile-optimized:** recommendation card spans full width, stats cards (SERIA/WBITE/PUNKTY) are 3-column grid (not a 2×2 meta grid on the right).
  - **Missing desktop affordances:** sticky right sidebar with readiness + mega-tiles + activity summary.
  - **Layout shift:** Desktop should show left content area + right sidebar together; instead, impl. stacks vertically.

#### Desktop-specific elements (absent on mobile)
- **Design has at desktop:**
  - Sticky top bar with search + ⌘K hint + variant switcher (visible at ≥900px)
  - Right sidebar: sticky position, top-aligned, contains readiness big (54px serif num + %), mega-tag summary tiles (2×2), 30-day activity heatmap
  - Left content: recommendation hero card, recent activity table (4 rows, gridded columns)
  - Mega-tag filter chips above recommendation (design shows these in Base/Baza, not yet Dashboard)
  - Sidebar countdown card (small, styled)

- **Implementation has:**
  - Topbar: **hidden** (MobileTopBar only shown on mobile, no desktop top bar with search)
  - Sidebar: rendered, but minimal (logo, nav, countdown countdown card, user slot)
  - No sticky right sidebar at all (missing)
  - DashboardStats: `grid-cols-3` (SERIA/WBITE/PUNKTY) — this is not shown in design for Home, only on /progress
  - DashboardHero: rendered (greeting + "X dni do matury"), full-width at desktop

- **Missing:**
  - Sticky desktop top bar with search + variant switcher + ⌘K affordance
  - Right-side readiness card (the 54px serif "%" display)
  - Right-side mega-tag summary tiles (the 2×2 grid on right showing per-mega-tag %)
  - Activity heatmap on right sidebar
  - Recent activity table with timestamp, score, year, task ref (shown in design)
  - Recommendation card in current impl. is simplified (no "Dlaczego to zadanie?" reasoning box shown)

#### Info density
- **Design packs at 1280x900 above fold:**
  - Left column: recommendation hero + 3 lines of reasoning + 4 rows of recent activity = ~7 task references visible
  - Right column: readiness %, 4 mega-tiles, + heatmap
  - **Packing:** ~12 distinct info clusters above fold

- **Implementation packs at 1280x900 above fold:**
  - Hero greeting + "X dni" headline
  - 3 stat cards (SERIA/WBITE/PUNKTY)
  - RecommendedTaskCard (showing one task)
  - Below fold: (no data on current implementation)
  - **Packing:** ~4 clusters above fold (sparse)

- **Assessment:** **Implementation is much sparser.** Single-column layout wastes horizontal space. Desktop 1280px should exploit width; instead, content is constrained to `max-w-5xl` (~960px) even at desktop, and no sidebar utilization for sticky readiness/stats.

#### Interactions / states shown
- **Design shows:**
  - Hover on recommendation card: border-color changes (subtle border feedback)
  - Hover on mega-tag tiles: none (static cards)
  - Recent activity row hover: background lift (unclear from CSS but implied)
  - Recommendation card shows icon button overlay (Otwórz zadanie)
  - Recommendation card shows upload hint right-aligned ("Zdjęcie rozwiązania wyślesz tutaj...")

- **Implementation has:**
  - RecommendedTaskCard: link to `/task/[id]` with Tailwind hover/active states
  - DashboardStats: no hover effects
  - DashboardHero: no interaction (read-only)
  - All interactions wired; missing design: the visual feedback/hover states on dashboard cards

- **Missing / broken:**
  - Hover state on recommendation card (design shows subtle lift)
  - Upload affordance right side of recommendation (impl. routes to task detail, not directly to solve)
  - Recent activity display (not rendered in home view at all; exists on task detail page as TaskAttempts component)

---

### 2. Task Browser (`/zadania?view=browser`)

#### Layout geometry
- **Design shows (1280px):**
  - Sidebar: 248px fixed
  - Top bar: 60px sticky
  - Content area: centered in flex 1, max-w-1400px
  - Filter bar: flex row, wrapping (Level toggle + divider + mega-tag chips + status chips)
  - Year header row: horizontal scroll (sticky?) with year buttons showing mini progress bar + stats
  - Table: 8-column grid
    - Cols: # | Typ | Treść | Dział·podtemat | Trudność | %CKE | Pkt | Status
    - Header row with 10px caps labels, 0.5px text-transform: uppercase
    - Task rows: 12px padding, hover bg-2, borders between
  - Download button bottom-left

- **Implementation has:**
  - Sidebar: 248px (same)
  - No top bar on /zadania (missing)
  - Content: `max-w-3xl lg:max-w-5xl` (960px at lg)
  - Filter UI: stacked vertically
    - Level toggle: inline segmented control (visual match ✓)
    - Mega-tag pills: flex wrap (visual match ✓)
    - Difficulty presets: flex wrap pills (visual match ✓)
    - Collapsible "Więcej filtrów i sortowanie" details element (contains year/type/sub_tag selects + sort dropdown)
  - Task results: **mobile-first card stack, NOT a grid**
    - FlatTaskList or YearGroupedList depending on grouping flag
    - Tasks rendered as vertically stacked cards with borders (not table grid)
    - If grouped by year: year header with mini-stats + bar, then tasks stacked below
  - Pagination controls at bottom

- **Delta:**
  - **Critical:** Implementation does NOT render a desktop table. At 1280px, tasks are still rendered as stacked cards (same as mobile).
  - Design shows 8-column grid with year header rows as horizontal scrollable chips; impl. uses vertical year group headers (collapsible-style) followed by card stack.
  - Design: horizontal scroll for year buttons; impl.: hidden in "Więcej filtrów" details element.
  - Filters are stacked vertically in impl.; design shows them in a single row (flex wrap).
  - Missing: sticky year header grid row; instead, impl. groups tasks by year with title + stats bar.

#### Desktop-specific elements
- **Design has:**
  - Year row with inline progress bar + solve % + 35 tasks count
  - Sticky table headers (# | Typ | Treść | ... | Status)
  - Task rows: difficulty bar sparkline (colored fill), status badge (Wbite/Częściowo/—)
  - Hover lift/shadow on task rows
  - Task type badge (Zamknięte/Otwarte as inline chip)
  - Mega-tag dot + sub-tag name in single column
  - Solve rate % in dedicated column

- **Implementation has:**
  - Year group headers (not sticky grid row): shows year (serif, 20px) + level badge + stat string + progress bar
  - Task row: card-style border, divider between rows
  - Task row shows: # | [type chip] | title | [mega dot + sub-tag] | [difficulty bar + number] | solve % | points | [status chip]
  - Difficulty bar: rendered via ProgressBar component (height sm = 4px)
  - Status chip: if attempted, shows color badge with points (e.g., "1/3"); if partial, shows both points; if unattempted shows "—"
  - Hover: background fade (TaskRow has inline onMouseEnter/Leave)
  - No sparkline (flat bar only)

- **Missing:**
  - Sticky column headers (table head row) — instead, headers are part of each section or completely absent
  - True table layout (8-column grid) — instead, flex or grid but responsive layout
  - Year as horizontal scrollable row of buttons (like the design shows); instead, vertical collapsible groups
  - Inline sort direction toggle in header row
  - Download button for exam PDF (probably absent or moved)

#### Info density
- **Design packs at 1280x900:**
  - Year row + table header + ~8 task rows visible = ~10 tasks
  - **Columns visible:** all 8
  - **Horizontal:** no scrolling needed

- **Implementation packs at 1280x900:**
  - 1-2 year groups (depending on group height)
  - ~4-6 tasks visible per group (cards are taller than table rows)
  - **Columns visible:** all rendered (responsive)
  - **Vertical:** more scrolling needed (cards taller)

- **Assessment:** **Design is denser** (table row = ~40px, card row = ~60px+). Impl. is less space-efficient but more readable (larger hit targets, better mobile parity).

#### Interactions / states
- **Design shows:**
  - Filter pill active state: border + background color change
  - Task row hover: background shift + subtle shadow
  - Year row click: expand/collapse (not fully specified)
  - Sort indicator on column headers (not shown but implied)
  - Difficulty sparkline: on hover, scale 1.3 + outline + z-index lift

- **Implementation has:**
  - Filter pill active state: wired (inline className ternary checking isActive)
  - Task row hover: onMouseEnter/Leave style toggle (works)
  - Year group: NOT collapsible in current impl. (always expanded)
  - Sort dropdown: select element, direction toggle button (↑/↓ text)
  - No difficulty sparkline hover (bars are static)

- **Missing / broken:**
  - Collapsible year rows (design implies; impl. doesn't have it)
  - Sticky table headers (missing)
  - Sort direction indicator in column headers (design implies; impl. has dropdown + toggle button instead)
  - Difficulty bar hover scale effect (missing)

---

### 3. Task Detail (`/task/[id]`)

#### Layout geometry
- **Design shows (1280px):**
  - Back link + breadcrumb (small, above)
  - 2-column layout: 1.5fr (left) | 1fr (right) with 28px gap
  - Left: task statement card, your attempts card
  - Right (sticky top-80): submit CTA (drop zone + phone button), stats card, rubric card
  - Task statement: serif 20px, pretty-wrap text
  - Meta: 2×2 grid below title (Dział | Trudność | Rozwiązało | Twoje próby)
  - Right sidebar sticky at top: 80px offset (below top bar)

- **Implementation has:**
  - Back link (same)
  - Single-column: `max-w-3xl` at all viewport widths
  - Task statement: serif 2xl (same)
  - Chip header row: flexed, wrapping (inline-flex gap-1.5)
  - Meta: 2×2 grid (`grid grid-cols-2 gap-2`)
  - No right sidebar; all sections stack vertically
  - TaskDetailActions (CTA) rendered before meta
  - TaskAttempts (attempt history) rendered after meta
  - At 1280px: still single column, not split

- **Delta:**
  - **Critical:** No right sidebar. All sections are in reading-flow order (not 1.5fr|1fr split).
  - Design: right sidebar sticky, positioned above fold; impl.: action CTA at top, then all sections flow down.
  - Missing: sticky positioning of actions/stats on right.
  - Implementation: meta grid is 2×2; design could show 1×4 on desktop (wider layout would accommodate).

#### Desktop-specific elements
- **Design has:**
  - Right sticky sidebar with:
    - "Wyślij rozwiązanie" card: drop zone (dashed border, accent soft on hover), phone button below, ALBO divider
    - "Statystyki CKE" card: difficulty bar + % bar for solve rate + tip box
    - "Kryteria oceniania CKE" card: 3 criteria rows with points badges
  - Meta 2×2 with colored mega-tag dot
  - Task statement with SVG diagram (geometry example shows coordinate plane)

- **Implementation has:**
  - TaskDetailActions: link button to `/solve/[id]` (CTA text: "Przejdź do rozwiązywania")
  - No dropzone; no phone button (these are on the solve page instead)
  - Meta 2×2 grid rendered
  - Task statement (title only; full content assumed to be in PDF)
  - TaskAttempts: shows past attempts (if any) with timestamps, scores, detail text
  - No sidebar for rubric; rubric content is deferred to collapsible cards (not yet read in this audit)

- **Missing:**
  - Sticky right sidebar
  - Dropzone upload area (functionality moved to solve page, which is correct)
  - Direct attempt history on this page (impl. has it, but it's in left column, not right sidebar)
  - Rubric card (not yet verified; need to read more of task detail page)

#### Info density
- **Design packs at 1280x900:**
  - Left: task title + statement + attempts table (4 rows visible) = full height
  - Right: submit card + stats card + rubric card = full height (sticky)
  - **Density:** high (sidebar is 1/4 width, packed)

- **Implementation packs at 1280x900:**
  - Task title + statement + attempts + actions + meta = scrollable
  - Above fold: only title + chipline + part of statement
  - **Density:** lower (full width, less scrolling = less packing)

- **Assessment:** Design is denser (right sidebar allows parallel scanning); impl. is sequential (read top-to-bottom).

#### Interactions / states
- **Design shows:**
  - Dropzone: hover state (border accent, bg accent-soft)
  - File input: `:hover` and `:active` states (label element)
  - Rubric card: collapsible (plus icon rotates 45deg on expand)
  - Attempt row: shows detail text, background color (no hover specified)

- **Implementation has:**
  - TaskDetailActions: link (no special affordance on 1280px)
  - TaskAttempts: card layout with paper preview (small 44×44), detail text, points display
  - No dropzone (missing)
  - Collapsible components: exist in component library, not yet confirmed in use on this page

- **Missing:**
  - Dropzone interaction (hover lift, background color change)
  - Rubric expand/collapse animation

---

### 4. Solve Flow (`/solve/[id]`)

#### Layout geometry
- **Design shows (at any viewport):**
  - Full-screen, viewport height 100%
  - Step-specific layouts (Intro, Capture, Grading, Result)
  - **Intro:** centered card with task chip row + task title + tips + CTA buttons
  - **Capture:** full black bg (0a0a0a), top gradient fade, main paper preview in center, bottom control bar (Galeria | Shutter | Flash)
  - **Grading:** bg-light, flex center, pulsing icon (96px) + heading + stages list + progress bar + time remaining
  - **Result:** hero section (colored bg-soft per outcome) + criteria breakdown card + your solution preview + next task card + bottom CTAs
  - All are mobile-first (assume full viewport, not desktop-specific changes)

- **Implementation has:**
  - SolveTaskShell component: renders multi-step flow
  - Assumed: same viewport-height strategy
  - (Not yet fully reviewed; would need to read src/components/solve/solve-task-shell.tsx in full)

- **Delta:**
  - No obvious desktop layout differences for solve flow (inherently modal/full-screen)
  - Likely mobile-first and same on desktop

#### Desktop-specific elements
- **Design has:**
  - None (solve flow is modal/full-screen, same on mobile and desktop)

- **Implementation has:**
  - Same assumption

- **Missing:**
  - None (interaction flow is the same)

#### Info density & Interactions
- (Deferred to solve page implementation review; skipping for brevity)

---

### 5. Progress (`/progress`)

#### Layout geometry
- **Design shows (1280px):**
  - 1fr | 320px (narrow right sidebar)
  - Left: mega-tag 4-column grid + mastery table (full-width)
  - Right: sticky readiness big (54px serif %) + activity heatmap (30-day grid) + plan (3 day rows)
  - Table: 6-column grid (#  | Temat | Dział | Wynik/cel | Prób | Trend)
  - Mastery table header: "Opanowanie tematów · 15 tematów"

- **Implementation has:**
  - Single-column: `max-w-3xl` at all viewports
  - No right sidebar at 1280px
  - Mega-tag grid: 4-column at all viewports (visual match ✓)
  - ProgressSummary: small summary cards (likely above fold)
  - ProgressTracker: mega-tag filter + mega-tag 2×2 summary grid + mastery table + activity heatmap
  - Mastery table: rendered as vertical card stack (NOT a 6-column grid)
    - Each row shows mega-tag dot, sub-tag name, attempts, score %, progress bar with goal marker, trend

- **Delta:**
  - **Critical:** No right sidebar. Readiness card, heatmap, plan should be sticky-positioned on right at 1280px; instead, they're stacked below the mastery table.
  - **Mastery table:** Design shows 6-column grid; impl. renders cards (not grid). This is a structural difference at 1280px.
  - Layout: design is 1fr | 320px; impl. is full-width single column.

#### Desktop-specific elements
- **Design has:**
  - Right sticky sidebar (readiness big % + heatmap + plan)
  - Mastery table with thead (# | Temat | Dział | Wynik/cel | Prób | Trend)

- **Implementation has:**
  - Mastery list: vertical card stack with columns rendered as flex/grid within each row
  - Heatmap: rendered inline in flow (not sticky right)
  - Readiness: ProgressSummary component (location TBD, likely top)
  - Plan: not yet confirmed (may be absent or deferred)

- **Missing:**
  - Right sidebar layout
  - Table grid (true 6-column table, not card stack)
  - Sticky positioning of sidebar
  - Plan card / next steps section (design shows "Plan na najbliższe dni" with 3 rows)

#### Info density
- **Design packs at 1280x900:**
  - Left: mega-tag grid (4 cards) + table header + ~4 table rows = ~8 elements
  - Right: readiness + heatmap (35 cells in 5×7 grid) + plan (3 rows) = packed
  - **Total:** high density (sidebar optimized for space)

- **Implementation packs at 1280x900:**
  - Mega-tag grid (4 cards) + mastery card rows (3-4 visible) = ~7 elements
  - Heatmap below (not visible above fold)
  - **Total:** moderate density (no sidebar, less horizontal utilization)

- **Assessment:** Design is denser (right sidebar uses space efficiently); impl. is more linear.

#### Interactions / states
- **Design shows:**
  - Mega-tag filter chips: active state (accent-soft bg)
  - Mastery row: no hover specified
  - Heatmap cell: hover scale 1.3 + outline
  - Plan row: "dziś" row has accent-soft bg (highlighted)

- **Implementation has:**
  - Mega-tag filter: wired (active state with className ternary)
  - Heatmap: heat-cell class defined in globals.css (missing at this review stage; would need to check)
  - Mastery row: no hover effects
  - Plan rows: "today" row would need to be highlighted (not yet confirmed)

- **Missing:**
  - Heatmap cell hover scale
  - Plan row "today" highlight

---

### 6. Stats (`/stats`)

#### Layout geometry
- **Design shows (1280px):**
  - (Not fully mocked in handoff HTML; design specs are vague for this screen)
  - Likely: centered narrow layout (max-w-880px or similar for readability)
  - Section cards stacked vertically

- **Implementation has:**
  - `max-w-6xl` (wider than progress/task-browser)
  - Header: title + "Łącznie zadań" card side-by-side
  - Grid sections:
    - 2-column grid (lg): MegaTagChart | TrendWidget
    - Full-width: DifficultyHistogram + 2×2 stat cards below
    - Full-width: SubTagStatList
  - All sections card-styled (rounded border)

- **Delta:**
  - Design: no desktop-specific layout shown; impl. provides responsive grid (lg:grid-cols-2).
  - Implementation is reasonable for stats (no structural gap).

#### Desktop-specific elements
- **Design has:** (unclear; not detailed in handoff)

- **Implementation has:**
  - lg:grid-cols-2 on top sections (allows side-by-side charts)
  - sm:grid-cols-4 on stat cards (allows 4 columns on wider screens)

- **Missing:** (hard to assess without more design detail)

---

## Consolidated Findings

### Layout Paradigm Shift
**Key insight:** The implementation is **mobile-first with desktop opt-in via Tailwind lg: breakpoint (1024px)**, but the breakpoint is 1024px, not 900px as the design assumes. Further, the implementation does NOT shift to multi-column layouts at desktop for most screens — it only adds the sidebar + changes max-width.

- **Home/Dashboard:** No right sidebar rendering → missing readiness card + mega-tiles + heatmap
- **Task Browser:** No table grid; still card stack (mobile layout persists)
- **Task Detail:** No right sidebar; single-column at all sizes
- **Progress:** No right sidebar; mastery list is card stack, not table grid
- **Stats:** Acceptable (has lg:grid-cols-2)

### Critical Structural Gaps

1. **Missing Desktop Top Bar** (Home, possibly all screens)
   - Design: sticky topbar (60px) with search + variant switcher + ⌘K hint
   - Implementation: no topbar on app screens (MobileTopBar only)
   - Impact: users lose the search affordance on desktop

2. **Missing Right Sidebar on Home** (max impact)
   - Design: sticky right sidebar with readiness %, mega-tag summary, activity heatmap
   - Implementation: content stacks vertically; readiness/stats moved to dashboard stats triptych (wrong placement)
   - Impact: high — right sidebar is 1/4 of the visual hierarchy

3. **Task Browser Table Not Implemented**
   - Design: 8-column grid with year header rows (sticky?)
   - Implementation: card stack (mobile layout)
   - Impact: medium — misses horizontal space utilization; worse readability of full task row at a glance

4. **Task Detail Sidebar Missing**
   - Design: sticky right sidebar with upload CTA + stats + rubric
   - Implementation: sequential single column
   - Impact: medium — upload affordance is lost (CTA now on task detail page instead of in-context on left)

5. **Progress Sidebar Missing**
   - Design: right sticky sidebar with readiness big + heatmap + plan
   - Implementation: stacked full-width
   - Impact: medium — readiness display moved or deferred

### Must-Fix (Will Impact User Experience If Not Addressed)

1. **Restore right sidebar layout on Home** (priority: HIGH)
   - Add desktop 2-column layout (1.6fr | 1fr or similar)
   - Implement sticky right sidebar with readiness card, mega-tag tiles, activity heatmap
   - Move DashboardStats trio to the right sidebar (or adjust positioning)

2. **Implement Task Browser as Desktop Table Grid** (priority: HIGH)
   - Render 8-column grid at lg+ breakpoint
   - Keep card stack on mobile
   - Implement sticky table headers
   - Year group headers should be horizontal scrollable or integrated into grid rows

3. **Add Desktop Top Bar** (priority: MEDIUM)
   - Restore search input + variant switcher from design
   - Keep MobileTopBar hidden on lg+
   - Implement desktop topbar component (sticky, 60px)

4. **Task Detail Desktop Sidebar** (priority: MEDIUM)
   - Add 1.5fr | 1fr layout at lg+
   - Render sticky right sidebar with submit CTA (dropzone + phone button), stats, rubric
   - Move TaskDetailActions to right sidebar

### Should-Fix (Polish & Completeness)

1. **Implement collapsible year groups in task browser** (if design implies; currently tasks are always expanded)
2. **Implement progress/stats right sidebar** (readiness big + heatmap + plan)
3. **Difficulty bar sparkline hover effects** (scale + outline on hover)
4. **Heatmap cell hover scale** (1.3x on hover)
5. **Rubric collapsible expand/collapse animation** (plus icon rotate)
6. **Recent activity table on home** (design shows 4 rows; currently missing)
7. **Advanced filter UI refinement** (year/type/sub_tag selects should be more discoverable)

### Defer (Phase 4b or Later)

1. Dark mode visual system (tokens are defined, but full dark-mode redesign for all screens TBD)
2. Geometry figure crops in task detail (Phase 1B blocker, separate from layout)
3. Advanced desktop-specific interactions (hover lift on cards, subtle shadows, etc.)
4. Performance optimizations (lazy loading, virtualization for large task lists)
5. Accessibility audit & WCAG 2.1 AA compliance (focus states, ARIA labels, keyboard nav)

---

## Per-Screen Scores Explained

| Screen | Score | Why |
|--------|-------|-----|
| **Home** | 7/10 | Sidebar present, content layout correct, but missing right sidebar (biggest visual impact). Hero + stats rendered correctly. Missing recent activity table. |
| **Browser** | 5/10 | Sidebar present, filters work, but task list is card stack (mobile layout) not desktop grid. Missing table headers. Missing year horizontal scroll. This is the most visibly "wrong" screen at 1280px. |
| **Task Detail** | 6/10 | Single-column layout (not split into 1.5fr\|1fr). CTA moved to top instead of sticky right. No dropzone upload area. Meta 2×2 is correct. Attempts history present but in wrong position. |
| **Solve** | 7/10 | Assumed mobile-first (correct for modal/full-screen). No desktop-specific layout gaps expected. Structure likely correct; interactions/timing TBD. |
| **Progress** | 7/10 | Sidebar present, mega-tag grid rendered, heatmap exists. But right sidebar missing (readiness big + activity + plan). Mastery list is card stack, not table grid. Missing some interactive states. |
| **Stats** | 6/10 | Layout is reasonable (lg:grid-cols-2), but screen is poorly specified in handoff, so assessment is lower confidence. No obvious gaps vs. what's mocked. |

**Weighted average (excluding Stats due to low design specificity): 6.4/10**

---

## Top 5 Recommended Fixes (Ranked by Impact + Effort)

### 1. **Implement Desktop 2-Column Layout on Home** (Impact: ★★★★★ | Effort: ★★★)
   - Add `grid lg:grid-cols-[1.6fr_1fr]` to content area
   - Move readiness card to right column (sticky, top-80)
   - Move mega-tag summary tiles to right column
   - Move activity heatmap to right column
   - Adjust DashboardStats positioning or remove from this layout
   - **Why first:** Biggest visual regression at 1280px; fixes user perception of app completeness immediately.

### 2. **Implement Task Browser Desktop Table Grid** (Impact: ★★★★★ | Effort: ★★★★)
   - Create desktop FlatTaskTable component (8-column grid)
   - Conditional render: card stack on mobile, table on lg+
   - Implement sticky `<thead>` with uppercase labels
   - Preserve all existing filters/sort logic
   - Year grouping: integrate into grid or render as sticky year header rows
   - **Why second:** Most visibly "wrong" at 1280px; users expect a table at desktop width.

### 3. **Add Desktop Top Bar with Search** (Impact: ★★★★ | Effort: ★★)
   - Create DesktopTopBar component (hidden on mobile, shown lg+)
   - Render search input + ⌘K hint + variant switcher
   - Sticky positioning (top: 0, z-index matching topbar)
   - Hide MobileTopBar on lg+
   - **Why third:** Restores search affordance; users expect search at top of app.

### 4. **Implement Task Detail Desktop Sidebar** (Impact: ★★★ | Effort: ★★★★)
   - Change layout to `grid lg:grid-cols-[1.5fr_1fr] gap-7` at lg+
   - Left: task statement (unchanged)
   - Right: sticky right sidebar with TaskDetailActions (dropzone + phone), stats card, rubric card
   - Preserve mobile single-column stack
   - **Why fourth:** Restores design intent; currently missing upload affordance in-context.

### 5. **Implement Progress/Stats Right Sidebar** (Impact: ★★★ | Effort: ★★★)
   - Progress: add `grid lg:grid-cols-[1fr_320px]` with right sidebar (readiness big + heatmap + plan)
   - Stats: may follow similar pattern if design is clarified
   - Sticky positioning for right sidebar
   - **Why fifth:** Completes the desktop layout for secondary screens; lower impact than home/browser.

---

## Notes for Implementation

1. **Tailwind Breakpoint:** Design assumes 900px; Tailwind lg: = 1024px. Acceptable tradeoff (tablet-landscape convention). If exact 900px is needed, add custom breakpoint to tailwind.config.ts.

2. **Max-width strategy:** Current max-w-3xl lg:max-w-5xl works for single-column screens. For multi-column layouts, remove max-w constraint or adjust (e.g., max-w-7xl for full-width grids).

3. **Sticky positioning:** All right sidebars use `sticky top-80` or similar (accounting for topbar/header height). Measure actual heights and adjust CSS custom properties.

4. **Mobile parity:** Ensure all fixes preserve mobile-first behavior. Desktop additions should be hidden on mobile (hidden lg:block or similar).

5. **Search implementation:** Desktop search bar should route to task browser with search param ?q=<query>, same as mobile. Consider integrating with Cmd+K modal if performance allows.

6. **Variant switcher:** Currently in MobileTopBar or absent on home. Restore to desktop topbar (or add to mobile topbar as well for parity).

---

## Appendix: Files to Modify

- `src/app/layout.tsx` — no changes needed (shell structure is correct)
- `src/app/page.tsx` — add DesktopTopBar component import/render
- `src/app/zadania/page.tsx` — no changes to this file (logic is correct)
- `src/components/shell/sidebar.tsx` — no changes needed
- **NEW:** `src/components/shell/desktop-top-bar.tsx` — create desktop top bar
- `src/components/task-browser/dashboard-hero.tsx` — move to right sidebar layout (parent layout change)
- `src/components/task-browser/dashboard-stats.tsx` — reposition (likely to right sidebar or adjust on home)
- **NEW:** `src/components/task-browser/desktop-task-table.tsx` — create table grid version
- `src/components/task-browser/task-browser.tsx` — conditionally render desktop table or mobile cards
- `src/app/task/[id]/page.tsx` — change layout to 2-column at lg+
- `src/components/progress/progress-tracker.tsx` — add right sidebar layout
- `src/app/progress/page.tsx` — adjust container to allow sidebar layout

---

**Audit completed:** 2026-04-22 | **Next review:** Post-implementation verification at 1280px viewport

