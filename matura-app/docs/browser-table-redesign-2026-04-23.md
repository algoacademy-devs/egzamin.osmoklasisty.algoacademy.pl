# Browser table redesign — 2026-04-23

Based on founder's screenshot of the older/better table variant, plus UX
audit pains #7 (tabela rozjebana), #12 (CKE% label), #13 (Twój% label),
#14 (missing difficulty gradient), #15 (counter position). Source screens
and laws mapping: [`ux-audit-2026-04-22.md`](ux-audit-2026-04-22.md).
Parent redesign plan:
[`ux-redesign-plan-2026-04-23.md`](ux-redesign-plan-2026-04-23.md) Screen 4.

**Status:** PLAN — no code changes yet. Founder must review + approve
copy before implementation.

---

## Current state

What `DesktopTaskTable` renders today (file
[`src/components/task-browser/task-browser.tsx`](../src/components/task-browser/task-browser.tsx),
function starts at line 1043):

- **8 columns**, in order:
  `#` (number) · `Temat` (title + sub-tag) · `Poziom` (PP/PR Chip) ·
  `Rok` · `Typ` (Chip) · `Pkt` · `Rozwiązało %` · `Twój wynik`.
- **Title column (Temat)** crams task title on line 1 and sub-tag label
  on line 2 (sub-tag as "supporting" meta). Mega-tag never shown in a
  column — only appears via filter chips above.
- **Poziom** renders as a pill Chip (`bg-chip` for PP, `bg-accent-soft`
  for PR). Founder's screenshot has PP/PR as plain centered text, no
  tile.
- **Typ** renders as outline Chip ("otwarte" / "Zamknięte ABCD" etc).
- **Trudność** column does not exist as such — difficulty is implied only
  via the left-edge colored vertical bar (`before:bg-ok/warn/bad`) which
  is actually a *status* indicator (attempt ratio), not difficulty. The
  raw difficulty number (0–100) and label ("trudne" / "średnie") is
  **invisible** in desktop table. Mobile row still has the numeric
  `difficulty100` badge; desktop dropped it.
- **"Ostatnio"** attempt info exists but only in the `AttemptBadge`
  component used in the mobile `TaskRow`. Desktop table instead shows a
  percentage Chip in the "Twój wynik" column (e.g. "75%"). The raw
  `X/Y` score breakdown is not shown inline on desktop.
- **Row height:** `py-3` on each cell (~48px row) — tighter than the
  ~60-70px screenshot target. Single-line title (`line-clamp-1`).
- **Sort arrow:** active column shows ▲/▼ in accent color; inactive
  columns show grey ▲▼ doublet. Sortable column keys: `number`, `year`,
  `points`, `solve_rate`, `worst_score`.
- **Pass-D compliance:** clean. No gradients, no decorative shadows,
  rounded-sm everywhere, tabular-nums on numbers.

---

## Target state (from founder's screenshot + audit)

Column order and format:

```
┌───────────────────────┬──────┬────────┬──────────────────┬──────────────────┬────────┬──────────────────┬──────────────┐
│ Zadanie               │ Rok  │ Poziom │ Temat            │ Typ              │ Punkty │ Trudność ↓       │ Rozwiązało   │
├───────────────────────┼──────┼────────┼──────────────────┼──────────────────┼────────┼──────────────────┼──────────────┤
│ Zadanie 29 [Ost. 0/4] │ 2020 │  PP    │ Planimetria      │ Otwarte          │   4    │ 71 / 100         │     16%      │
│ W trójkącie ABC...    │      │        │ Geometria        │                  │        │ [ trudne ]       │              │
├───────────────────────┼──────┼────────┼──────────────────┼──────────────────┼────────┼──────────────────┼──────────────┤
│ Zadanie 5             │ 2023 │  PP    │ Równania kwadr.  │ Zamknięte ABCD   │   1    │ 28 / 100         │     71%      │
│ Dokończ zdanie...     │      │        │ Algebra          │                  │        │ [ łatwe ]        │              │
└───────────────────────┴──────┴────────┴──────────────────┴──────────────────┴────────┴──────────────────┴──────────────┘
```

1. **Zadanie** (sortable `number`, default asc when year selected)
   - Line 1: `Zadanie {number}` in ink, weight 600, tabular-nums
     (e.g. "Zadanie 29"). If the task has an attempt, append the
     `Ostatnio` chip inline after the number: `[ Ostatnio: 0/4 ]`
     (bad-soft bg tint for <50%, warn-soft for 50–79%, ok-soft for
     ≥80%). Chip is absent on not-attempted tasks.
   - Line 2: task title, `text-[13px]`, `text-ink-muted`,
     `line-clamp-2` (allow two lines). Title is still the clickable
     target.

2. **Rok** — plain text, centered, `tabular-nums text-ink-muted`,
   `text-[13px]`. Sortable (`year`).

3. **Poziom** — plain "PP" / "PR" in `text-[13px] font-medium`,
   centered. **No Chip, no colored tile.** PR is not the "dangerous"
   level, no need to tint it. Not sortable (already filterable in the
   filter bar).

4. **Temat** — two-line cell (same column):
   - Line 1: sub-tag, `text-[13px] font-medium text-ink`
     ("Planimetria", "Równania kwadratowe")
   - Line 2: mega-tag label, `text-[11px] text-ink-subtle`
     ("Geometria", "Algebra")
   - Not sortable.

5. **Typ** — plain text, `text-[13px] text-ink-muted`, centered. Label
   values: "Otwarte" · "Zamknięte P/F" · "Zamknięte ABCD". **No Chip.**

6. **Punkty** — plain number, right-aligned, `tabular-nums
   font-semibold text-ink`. Sortable (`points`).

7. **Trudność ↓** (sortable, default desc) — two-part cell:
   - Line 1: `{score} / 100` — score number in `font-semibold
     tabular-nums text-ink`, " / 100" in `text-ink-subtle` same size.
   - Line 2 (below, tight): difficulty-tier pill. Four tiers:
     - `łatwe` — very-easy + easy band merged, soft green tint
     - `średnie` — medium, soft warn tint (yellow/amber)
     - `trudne` — hard, accent-soft-darker (terracotta, readable)
     - `b. trudne` — very-hard, deepest terracotta (bad-soft-adjacent)
   - Pill uses `rounded-pill text-[10px] font-medium px-2 py-0.5`,
     bg-tint + matching ink text.

8. **Rozwiązało** (sortable `solve_rate`) — plain percentage, right-
   aligned, `tabular-nums text-ink-muted`. Tooltip (on `title` attr):
   *"% maturzystów którzy zdobyli 100% punktów wg CKE ({year})"*.

### Row-level observations

- **Row height:** `py-4` or `py-3.5` minimum — ~60px target so the
  two-line Zadanie cell has breathing room.
- **Divider:** `border-b border-border` between rows (current).
- **Hover:** `hover:bg-chip/40` (keep current) — subtle only.
- **Status left-bar:** **REMOVE** the current colored `before:` vertical
  bar. The "Ostatnio" chip + the "Rozwiązało" percentage already
  carry attempt signal. Double-encoding adds noise without O(1) scan
  benefit (users don't read the left edge when each cell is self-
  labeled).
- **Active sort arrow:** show `↓` / `↑` only on the active column (drop
  the `▲▼` placeholder on inactive columns — it looks like a broken
  widget in the screenshot's quiet visual rhythm).

---

## Gaps

Eight numbered gaps, smallest → largest. File references include line
numbers from the pre-edit state of
[`task-browser.tsx`](../src/components/task-browser/task-browser.tsx).

### Gap 1 — Inactive sort indicator visual noise

- **What's missing:** inactive columns show `▲▼` in `text-ink-subtle/50`.
  In the screenshot, inactive columns have no arrow at all; only the
  active column shows `↓` (or `↑`).
- **Pain addressed:** #7 "rozjebany layout" (noise reduction) +
  aesthetic-usability.
- **File / line:** `task-browser.tsx` line 1125 (the `{isActive ? ...
  : "▲▼"}` expression inside the `<th>`).
- **Suggested approach:** Replace `"▲▼"` with `null` (render nothing
  for inactive). Simplify: `{isActive ? (dir === "asc" ? "↑" : "↓") :
  null}`. Keep the `aria-sort` attribute unchanged for a11y.
- **Polish copy to add:** none.
- **Effort:** S.
- **Pass-D exception required:** no.

### Gap 2 — Remove status left-edge bar (over-signaling)

- **What's missing:** current table renders a 3px colored `before:`
  bar on the row tied to attempt ratio (`ok/warn/bad`). Screenshot has
  no such bar — the Ostatnio chip inside the first column already does
  this job.
- **Pain addressed:** #7 (visual noise).
- **File / line:** `task-browser.tsx` lines 1254–1276 (`rowStatus`,
  `rowStatusBar`, and the `before:*` classes on the `<tr>`).
- **Suggested approach:** delete `rowStatus`, `rowStatusBar`, and the
  `before:` utility classes from the `<tr>` className. Keep the
  `hover:bg-chip/40` transition. The chip in Gap 6 replaces this
  signal on attempted tasks.
- **Polish copy to add:** none.
- **Effort:** S.
- **Pass-D exception required:** no.

### Gap 3 — Rename "Zadanie" column, drop standalone # column

- **What's missing:** current column `#` is 52px wide and shows a
  boxy `bg-chip` tile with the task number. Screenshot collapses
  number and title into a single "Zadanie" column with
  `Zadanie {num}` as bold header line.
- **Pain addressed:** #7 layout, Fitts (one larger hit target instead
  of two small cells to click).
- **File / line:** `task-browser.tsx` line 1075 (columns definition)
  and 1278–1297 (current `<td>` rendering for `#` and `Temat`).
- **Suggested approach:**
  1. Drop the `#` column from the `columns` array.
  2. Rename the `Temat` column → `Zadanie`, still `align: "left"`, no
     fixed width (let it flex).
  3. Add a new last column `Temat` two-line cell (sub-tag + mega-tag).
     See Gap 5.
  4. Render the first column as:
     ```
     Line 1: <span className="font-semibold tabular-nums">Zadanie {num}</span> [Ostatnio chip if any]
     Line 2: <span className="line-clamp-2 text-ink-muted text-[13px]">{title}</span>
     ```
  5. Keep the whole cell as a `<Link>` target (Fitts).
- **Polish copy to add:**
  - Column header: `Zadanie` (was `#` + `Temat`).
- **Effort:** M.
- **Pass-D exception required:** no.

### Gap 4 — Poziom + Typ as plain text (strip Chips)

- **What's missing:** current table wraps both Poziom and Typ in
  `<Chip>` components. Screenshot has both as plain centered text.
  Poziom-as-chip also tints PR with `bg-accent-soft` which reads as
  "this is special/harder" — misleading signal.
- **Pain addressed:** #7 visual noise + double-signaling (PR is
  already filterable in the level segmented control).
- **File / line:** `task-browser.tsx` lines 1298–1305 (Poziom Chip) and
  1309–1313 (Typ Chip).
- **Suggested approach:**
  - Poziom cell: `<td className="px-3 py-4 text-center text-[13px]
    font-medium text-ink">{task.source_level}</td>`.
  - Typ cell: `<td className="px-3 py-4 text-center text-[13px]
    text-ink-muted">{formatTaskType(task.task_type)}</td>`. The full
    label from `TASK_TYPE_LABELS` ("Zamknięte ABCD", "Zamknięte P/F",
    "Otwarte") already reads well.
- **Polish copy to add:** none (labels already in
  `task-presentation.ts`).
- **Effort:** S.
- **Pass-D exception required:** no.

### Gap 5 — "Temat" column: two-line sub-tag + mega-tag

- **What's missing:** current table shows only `sub_tag` as a meta
  line under the title (`formatSubTag(task.sub_tag)`). Mega-tag is
  never surfaced in the table. Screenshot has a dedicated two-line
  Temat column showing both.
- **Pain addressed:** #7 (semantic clarity — students think "algebra
  → wielomiany" hierarchically; hiding the top level breaks mental
  model) + Jakob's Law.
- **File / line:** a **new column** inserted between Poziom and Typ
  (see Gap 3 column reorder). Rendering uses
  `formatSubTag(task.sub_tag)` + `formatMegaTag(task.mega_tag)`.
- **Suggested approach:**
  ```tsx
  <td className="px-3 py-4 text-left">
    <div className="text-[13px] font-medium text-ink">
      {formatSubTag(task.sub_tag)}
    </div>
    <div className="text-[11px] text-ink-subtle leading-tight mt-0.5">
      {formatMegaTag(task.mega_tag)}
    </div>
  </td>
  ```
  Not sortable.
- **Polish copy to add:** none (uses existing
  `MEGA_TAG_LABELS` / `formatSubTag`).
- **Effort:** S.
- **Pass-D exception required:** no.

### Gap 6 — "Ostatnio" chip inline in first column

- **What's missing:** current desktop shows attempt result only in the
  rightmost "Twój wynik" column, as a percentage Chip. Screenshot
  shows "Ostatnio: 0/4" inline with the task number — so attempted vs
  not-attempted is distinguishable at a glance on the LEFT edge where
  users anchor their scan.
- **Pain addressed:** #7 scan efficiency + #13 ("Twój %" is
  ambiguous).
- **File / line:** first column cell rewrite (Gap 3). Also: **drop the
  "Twój wynik" column entirely** — the chip inline replaces it.
- **Suggested approach:**
  ```tsx
  // Inside first column cell, after "Zadanie {num}":
  {meta?.awardedPoints != null && meta.maxPoints != null ? (
    <span
      className={`ml-2 inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-medium tabular-nums ${chipVariantClass}`}
    >
      Ostatnio: {meta.awardedPoints}/{meta.maxPoints}
    </span>
  ) : null}
  ```
  Where `chipVariantClass` picks `bg-ok-soft text-ok` / `bg-warn-soft
  text-warn` / `bg-bad-soft text-bad` based on ratio (same thresholds
  as today: ≥80% ok, ≥50% warn, else bad).
- **Drop column:** remove `Twój wynik` from `columns` array + its
  corresponding `<td>`. The `worst_score` sort option stays valid —
  just no dedicated visible column. (The "słabe tematy" home widget
  + the Ostatnio chip here carry the same info.)
- **Polish copy to add:**
  - Chip label: `Ostatnio: {awardedPoints}/{maxPoints}`.
  - For malformed scores (no points data) but attempt exists: show
    `Ostatnio: próbowane` in `bg-chip` neutral.
- **Effort:** M.
- **Pass-D exception required:** no (status chip variants already
  exist).

### Gap 7 — "Trudność" column with score + tier pill

- **What's missing:** difficulty has no visible column. Screenshot
  shows a two-part cell: `{score} / 100` with tier pill below
  (`łatwe` / `średnie` / `trudne` / `b. trudne`) colored by tier.
- **Pain addressed:** #14 (missing difficulty gradient) — the O(1)
  scan signal the founder remembered from the older version.
- **File / line:** new column inserted between Punkty and Rozwiązało
  in the `columns` array. New cell renderer.
- **Suggested approach:**
  1. Collapse the existing 5-tier `difficultyClass` into a 4-tier
     table-display mapping (the 5th tier currently merges
     `very_easy` + `easy` for visual rhythm):
     ```ts
     function difficultyTableTier(rating: number): "easy" | "medium" | "hard" | "extreme" {
       const cls = difficultyClass(rating);
       if (cls === "very_easy" || cls === "easy") return "easy";
       if (cls === "medium") return "medium";
       if (cls === "hard") return "hard";
       return "extreme";
     }
     ```
     Labels: `easy → "łatwe"`, `medium → "średnie"`,
     `hard → "trudne"`, `extreme → "b. trudne"`.
  2. Tier → bg/ink tokens:
     | tier | bg | text |
     |---|---|---|
     | easy | `bg-ok-soft` | `text-ok` |
     | medium | `bg-warn-soft` | `text-warn` |
     | hard | `bg-accent-soft` | `text-accent-ink` |
     | extreme | `bg-bad-soft` | `text-bad` |
  3. Cell:
     ```tsx
     <td className="px-3 py-4 text-right">
       <div className="tabular-nums text-[13px]">
         <span className="font-semibold text-ink">{difficulty100}</span>
         <span className="text-ink-subtle"> / 100</span>
       </div>
       <span
         className={`mt-1 inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-medium ${tierClass}`}
         title={`Trudność: ${difficultyLabel(task.difficulty_rating)}`}
       >
         {tierShortLabel}
       </span>
     </td>
     ```
  4. Keep the existing `difficulty` sort key (already in the
     `SortKey` union and `compareTasks`).
- **Polish copy to add:**
  - Column header: `Trudność`.
  - Pill labels: `łatwe` · `średnie` · `trudne` · `b. trudne`.
  - Tooltip wording on the pill: `Trudność: {difficultyLabel}` (falls
    back to existing 5-tier labels: `bardzo łatwe` / `łatwe` /
    `średnie` / `trudne` / `bardzo trudne`).
- **Effort:** M.
- **Pass-D exception required:** **YES** — see dedicated section
  below. The 4 different soft-tint backgrounds on pills are the
  "gradient feel" the founder wants back; Pass-D "no rainbow tags"
  rule technically forbids this, so we need an explicit carve-out.

### Gap 8 — Rename "Rozwiązało %" → "Rozwiązało"

- **What's missing:** current column header says `Rozwiązało %`. The
  `%` suffix is redundant with the value format (`16%`). Screenshot
  has just `Rozwiązało`.
- **Pain addressed:** #12 (noise reduction — word earns pixel).
- **File / line:** `task-browser.tsx` line 1081.
- **Suggested approach:** rename label from `"Rozwiązało %"` to
  `"Rozwiązało"`. Keep the value format `{task.cke_percent.toFixed(0)}%`
  unchanged. Add `title` tooltip:
  `"% maturzystów którzy zdobyli 100% punktów wg CKE ({task.source_year})"`.
- **Polish copy to add:**
  - Column header: `Rozwiązało` (was `Rozwiązało %`).
  - Cell tooltip (per-row): `% maturzystów którzy zdobyli 100% punktów wg CKE ({year})`.
- **Effort:** S.
- **Pass-D exception required:** no.

---

## Polish copy dictionary (consolidated)

Single place for founder to review every string that lands in the UI.

### Table headers (left to right)

| Current | Target | Sortable |
|---|---|---|
| `#` + `Temat` | **`Zadanie`** | `number` (asc default when year selected) |
| `Rok` | `Rok` | `year` |
| `Poziom` | `Poziom` | no |
| *(new)* | **`Temat`** | no |
| `Typ` | `Typ` | no |
| `Pkt` | **`Punkty`** | `points` |
| *(new)* | **`Trudność`** | `difficulty` (desc default) |
| `Rozwiązało %` | **`Rozwiązało`** | `solve_rate` |
| `Twój wynik` | *(removed)* | — |

### Inline strings

- `Zadanie {number}` — first-column primary line.
- `Ostatnio: {awardedPoints}/{maxPoints}` — attempt chip inline after
  task number.
- `Ostatnio: próbowane` — fallback chip when attempt exists but has no
  numeric score.

### Difficulty tier pills

- `łatwe` — easy (score 0–44 on 0-100 scale; collapses current
  `very_easy` + `easy` bands).
- `średnie` — medium (score 45–64).
- `trudne` — hard (score 65–84).
- `b. trudne` — extreme (score 85–100).

### Tooltips (on `title` attribute)

- Trudność pill: `Trudność: {bardzo łatwe | łatwe | średnie | trudne | bardzo trudne}` (uses existing 5-tier `difficultyLabel` for tooltip fidelity even though display collapses to 4).
- Rozwiązało cell: `% maturzystów którzy zdobyli 100% punktów wg CKE ({year})`.

### Filter bar (already OK, no changes)

- Search placeholder: `Szukaj numeru lub treści…` — already
  implemented in
  [`filter-bar.tsx`](../src/components/task-browser/filter-bar.tsx)
  line 129. Audit #8 resolved. **No change needed.**

---

## Pass-D spec update needed

**YES** — Gap 7 (difficulty tier pill) requires an explicit carve-out.

### Proposed addition to
[`docs/superpowers/specs/2026-04-16-pass-d-visual-system-design.md`](superpowers/specs/2026-04-16-pass-d-visual-system-design.md)
Anti-AI-slop rules section:

> ### Wyjątki funkcjonalne (data viz)
>
> Reguła #3 ("brak rainbow-tags") zakazuje kodowania `mega_tag` /
> `sub_tag` kolorem bo to ozdoba. Istnieje jeden zatwierdzony wyjątek:
>
> **Difficulty tier pills w task browserze.** Cztery-stopniowa skala
> trudności (`łatwe` → `b. trudne`) jest renderowana pill-em na jednym
> z czterech tonów soft (`ok-soft` → `warn-soft` → `accent-soft` →
> `bad-soft`). Kolor niesie **funkcjonalną informację** (ordered scale,
> O(1) scan podczas przeglądu 541 zadań), nie dekorację. Dopuszczalne
> wyłącznie dla uporządkowanej skali (4 tiery odpowiadające istniejącym
> klasom `difficultyClass` z
> [`src/lib/task-presentation.ts`](../src/lib/task-presentation.ts)) —
> nie rozszerzać na inne rainbow'y (mega_tag, sub_tag, type).

No other Pass-D rules violated. Pill shape + radius-pill + text-size
all already compliant. No gradient *within* a single pill (solid
soft-tint only).

---

## Suggested implementation sequence

Aim: one commit per gap so PR review is rubber-stamp-able. Six commits
total — each stands alone, each produces a working table.

| # | Commit (conventional) | Gaps | Effort |
|---|---|---|---|
| 1 | `refactor(browser): drop inactive sort arrows + status left-bar` | 1+2 | S |
| 2 | `feat(browser): rename column "Rozwiązało %" → "Rozwiązało" + tooltip` | 8 | S |
| 3 | `refactor(browser): strip Chips from Poziom + Typ cells (plain text)` | 4 | S |
| 4 | `feat(browser): add Temat column with sub-tag + mega-tag two-line` | 5 | S |
| 5 | `feat(browser): merge # + Temat → "Zadanie" column with Ostatnio chip; drop "Twój wynik" col` | 3+6 | M |
| 6 | `feat(browser): add Trudność column with score + tier pill (+Pass-D carve-out)` | 7 + Pass-D doc | M |

Commits 1–4 are purely additive/cosmetic and risk-free; merging them
independently gives three intermediate ship points if Trudność
takes longer than expected.

Total code change estimate: ~120 lines touched in
`task-browser.tsx` + ~15 lines in Pass-D spec markdown. No new files.
No new dependencies.

---

## Out of scope / deferred

- **Mobile `TaskRow` restyling.** The mobile card variant already
  shows attempt badge inline; no urgent mismatch with this redesign.
  Revisit when the mobile task-list audit happens.
- **Year-group header rows inside the desktop table.** Current code
  already renders those when `sort === "year" | "number"`. Not touching
  — the founder's screenshot shows a flat sort-by-difficulty view;
  grouped view is a secondary mode and still works.
- **Sub-tag-as-filter-chip in the Temat column.** Clicking the Temat
  cell does NOT become a filter shortcut in this pass. Making it one
  double-purposes click targets (title click vs sub-tag click) —
  confusing. Add later as a separate "click sub-tag name to filter"
  PR after the basic table lands.
- **Difficulty sort remains global, not year-aware.** Current
  comparator already handles this correctly for `sort === "difficulty"`
  (grouping turns off). No change.
- **Tooltip component.** Uses raw `title` HTML attribute; a custom
  hover-tooltip would be polish but not blocking. Defer unless founder
  explicitly asks.
- **Attempt chip in second-line title position** (alternative layout:
  chip below title, not beside number). Not adopting — screenshot
  shows chip inline-right-of-number, and that's where attention
  lands first.
- **Row keyboard navigation arrow-keys** (Excel-style). Out of scope —
  keyboard users can Tab through the links which works fine.
- **`taskPresentation.difficultyColor()` / legacy per-tier hex colors.**
  Currently returns hex strings used only by the mobile row's inline
  `style={{ backgroundColor }}`. Not touching — mobile is out of
  scope.

---

## Open questions for the founder

1. **Do we drop "Twój wynik" column entirely (Gap 6), or keep it as a
   duplicate visible signal?** Recommendation: drop — Ostatnio chip
   + Rozwiązało column cover both "how I did" and "how hard it is for
   the cohort" and the column was the source of #13 ("o chuj
   chodzi"). Confirm.
2. **Difficulty pill labels — `b. trudne` vs `bardzo trudne` vs
   `ekstremalne`?** Recommendation: `b. trudne` (compact, matches the
   screenshot abbreviation feel; full "bardzo trudne" runs the pill
   wider and looks heavy).
3. **Difficulty pill tint for "hard" — `bg-accent-soft` (terracotta-
   adjacent, makes sense with the Pass-D palette) or a dedicated
   between-warn-and-bad hue?** Recommendation: `bg-accent-soft` —
   avoids adding a new token; reuses the existing accent ramp.
4. **Temat column width.** Recommended `w-36` (144px) so the two-line
   cell has room for long sub-tag names ("Wzory skróconego mnożenia",
   "Funkcja wykładnicza i logarytmiczna"). Confirm.
5. **Commit merge strategy.** Do we want one squashed PR with all
   six commits, or a PR-per-commit cadence for easier review?
   Recommendation: one PR, six commits, no squash — each commit is
   small enough to eyeball.
