# Filters redesign — 2026-04-23

Based on founder's round-2 walkthrough (*"klikam sobie jakiś dział,
pojawiają się nowe opcje tych tematów. To jest po prostu giga
niewygodne i nieintuicyjne"*, *"jest jakiś absolutny absurd. To jest
całkowita duplikacja tego, co już tutaj jest"*) + UX audit pains
[#9, #10, #11, #15](./ux-audit-2026-04-22.md) + explicit brief to run
the current UI through best-practice filter patterns (Linear, Gmail,
GitHub Issues, Notion DB views).

**Verdict:** the problem isn't chips vs dropdowns — it's that we
currently have **three parallel filter surfaces** (top bar inline
chips + conditional Temat chips that appear after Dział click +
sheet/popover panel) that all write the same URL params. Kill two,
keep one. Canon: one horizontal filter chip row + one popover for the
long-tail stuff, everything multi-selectable, everything always
visible, no drill-down, no duplicate panel.

---

## Current state

### Surfaces that render today

`TaskBrowser` (`task-browser.tsx`) wires three children in this DOM order:

1. **`<FilterBar>`** (`filter-bar.tsx`) — three rows at lg:
   - Row 1: search input · Poziom segmented (PP/PR/Wszystkie) · **"Więcej
     filtrów · N"** button (opens sheet on mobile, popover on desktop)
   - Row 2: `Dział:` label + Mega-tag chips (4 + "Wszystkie") · pushed
     right: Trudność `<select>` + Rok `<select>`
   - Row 3 (*conditional*): `Temat:` label + Sub-tag chips — **appears
     only when a Dział is picked** (`megaTag !== "all"`). This is the
     drill-down founder flagged.

2. **`<ActiveFilterPills>`** (`active-filter-pills.tsx`) — pill row of
   every active filter, each with its own × button.

3. **`<FilterSheet>`** / **`<FilterPanel>`** (panel opened by the
   "Więcej filtrów" button) — contains seven groups in this order:
   Status · Dział · Temat szczegółowy (`<select>`, not chips) ·
   Trudność · Rok · Typ zadania · Sortowanie.

### What the "Więcej filtrów · N" button does

Opens a sheet (mobile) or inline popover (desktop) containing
`<FilterPanel>`. The panel **repeats** every filter already visible in
the bar (Dział chips, Trudność presets, Rok select) plus three more
(Status, Typ zadania, Sortowanie).

Count badge `N` excludes the search box and the Level segmented because
those have their own affordance; it still counts Dział, Sub-tag,
Rating, Year, Task type, Attempt filter, Sort. So the badge "lies" —
it promises N hidden filters, but most of them are already on the
screen, not hidden.

### Drill-down mechanic

`filter-bar.tsx` lines 324–360: sub-tag chips only render when
`megaTag !== "all"`. Clicking a mega-tag chip (Row 2) reveals Row 3
(Temat chips) below it. The reveal is *additive in height* but
*subtractive in comprehension* — the page reflows, the student's
visual anchor moves, and a new group of 5–7 chips arrives with no
warning. From the student's POV it's "I pressed one thing and six
other things appeared."

### URL contract (stays)

Filter state lives in search params (Invariant E): `mega_tag`,
`sub_tag`, `level`, `year`, `task_type`, `attempt_status`,
`rating_min`, `rating_max`, `sort`, `dir`, `page`, `q`.
Multi-select is **not** supported by the URL contract — every
dimension is a scalar. This is a gap to close in the redesign.

---

## Why it's broken today

Map of each reported pain → law violation → primary cause in code.

### Pain A — drill-down after clicking Dział (audit #9, #11)

*Founder: "klikam sobie jakiś dział, pojawiają się nowe opcje tych
tematów. To jest po prostu giga niewygodne i nieintuicyjne."*

- **Norman §6 — Mapping violation.** One action (select Dział) causes
  two results (filter applied + new row appears). The visible effect
  doesn't map to the user's intent.
- **Hick's Law.** User expected to evaluate 4 mega-tag chips; now they
  must re-evaluate 4 + 5–7 sub-tag chips mid-decision.
- **Tesler's Law.** The UI delegated "decide if you want to drill
  further" to the user every time they touch a mega-tag, including
  when they just wanted "wszystkie z algebry".
- **Jakob's Law.** Filter bars on Gmail, Linear, GitHub, Notion do
  not expand rows on selection — multi-level facets live in
  collapsible popovers, not in the same row stream.
- **Peak-End negative.** The "surprise new row" moment is the peak
  emotional beat of this screen and it's bad.

### Pain B — "Więcej filtrów" panel duplicates the bar

*Founder: "jest jakiś absolutny absurd. To jest całkowita duplikacja
tego, co już tutaj jest. Nie mam pojęcia, co to tu robi."*

- **Miller's Law.** Presenting the same option twice in two surfaces
  forces the student to chunk "filter bar" and "filter panel" as
  separate concepts — four extra chunks for zero extra power.
- **Don't Make Me Think §1.** The button's payoff is not
  self-evident; opening it reveals the thing you were already
  looking at. Thinking fail.
- **Jakob's Law.** Competing pattern: in every production filter UI
  I looked up, the "More filters" button either (a) reveals the full
  canonical filter list (when the bar is a preview) or (b) doesn't
  exist (when the bar is already canonical). Never (c) duplicates.

### Pain C — sub-tag chips zlewają się (audit #10)

- **Law of Proximity / Common Region.** `gap-1.5` on the sub-tag
  flex row (filter-bar.tsx:329) reads as "one blob" instead of
  "discrete choices". Spacing too tight.

### Pain D — filter order ≠ student decision order (audit #11)

Student narrates "temat → trudność → rok → poziom → typ".
Current bar order: search → Poziom → Więcej → Dział → Trudność/Rok.
Panel order: Status → Dział → Temat → Trudność → Rok → Typ →
Sortowanie. Two orders, both wrong, neither matches narration.

- **Jakob's Law.** Breaks workflow convention.

### Pain E — Typ + Status + Sortowanie hidden behind "Więcej"

Three dimensions that a student might want in the bar (most notably
**Status "Nierozwiązane"** — the "what should I do right now?" query)
are buried in the panel.

- **Discoverability (Norman §1).** Students who don't open "Więcej"
  never learn these filters exist.

### Pain F — Every filter is single-select

`mega_tag=Algebra` excludes `Geometria`. No way to ask "Algebra OR
Geometria". Real prep workflow: *"wzmacniam dwa działy w tym tygodniu"*.

- **Tesler's Law.** System absorbs no complexity; user has to filter
  twice.

---

## Target state

### Pattern pick — hybrid, canon one row

Considered three patterns before picking:

| Option | Shape | Verdict |
|---|---|---|
| **(a) Full inline chip bar** — all 6 dimensions always rendered as chip rows, 25 sub-tags flat | Rejected: flat 25 sub-tag chips breaks Miller (25 > 7). Page becomes a filter screen, not a task screen. |
| **(b) Faceted sidebar** — left column, always-open accordions, mobile → bottom sheet | Rejected: desktop steals 280px from the task table for a surface the student touches 2–3× per session. Sidebar is right for enterprise (Linear inbox, Notion DB), wrong for a "pick one zadanie and go" flow. |
| **(c) Hybrid — primary chips in the bar, long-tail in a single popover, multi-select everywhere, NO duplication** | **Picked.** Matches the mental model (Gmail / GitHub Issues / Linear views): short list of canonical primary filters up top, "Add filter" menu for rare stuff. |

### Desktop wireframe (≥ lg)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Baza zadań                                                               │ h1
├──────────────────────────────────────────────────────────────────────────┤
│ [🔍 Szukaj numeru lub treści…                  ] [Status ▾] [+ Filtr ▾] │ Row 1
├──────────────────────────────────────────────────────────────────────────┤
│ Dział   ●Wszystkie ○Algebra ○Funkcje... ○Geometria ○Kombinatoryka       │ Row 2
│ Temat   (pokaż wszystkie ▾)  [×Wielomiany] [×Trygonometria]             │ Row 3  (see note)
│ Trudność ●Wszystkie ○Łatwe ○Średnie ○Trudne ○Bardzo trudne              │ Row 4
│ Poziom  ●Wszystkie ○Podstawa ○Rozszerzenie                              │ Row 5
│ Rok     [2025 ▾ multi-select]                                            │ Row 6
├──────────────────────────────────────────────────────────────────────────┤
│ [×Algebra] [×Rozszerzenie] [×Trudne]  ·  Wyczyść wszystko               │ active pills
│ Pokazuje 38 z 541 zadań  ·  Sortuj: Trudność ↓                           │ counter + sort
├──────────────────────────────────────────────────────────────────────────┤
│   <task table>                                                           │
└──────────────────────────────────────────────────────────────────────────┘
```

**Design choices:**

- **One primary row per dimension**, always rendered. Rows are
  uniform visual atoms (label on left, chips on right), so the
  student can skim top-to-bottom.
- **"Temat" row NEVER drill-downs.** Default state: collapsed to a
  `"Pokaż wszystkie ▾"` button + any selected sub-tags rendered as
  chips. Clicking the button opens a **popover** (anchored, not
  inline-expanding) with sub-tags grouped under mega-tag headers —
  all 25 visible at once, scrollable if needed. Mega-tag selection
  in Row 2 **pre-filters** what the popover shows (e.g. picking
  Algebra in Row 2 filters the popover to 7 Algebra sub-tags, but
  the popover's structure stays identical). This preserves filter
  power without reflowing Row 3 of the bar.
- **"+ Filtr"** dropdown in Row 1 (right of Status) lets the student
  add rarely-used filters: Typ zadania, Rok (if they prefer menu to
  multi-year chips), Sortowanie-by-column. This is the *canonical*
  "More filters" affordance — it adds NEW rows to the bar, it does
  not duplicate existing rows.
- **Status** gets a first-class dropdown in Row 1 because
  "Nierozwiązane" is a high-frequency "what do I do next" query.
- **Sortowanie** stays on the table header (click column → sort) AND
  appears as a muted summary line ("Sortuj: Trudność ↓") above the
  table. No dedicated chip row for sort — it's not a filter.

### Mobile wireframe (< lg)

```
┌───────────────────────────────────┐
│ Baza zadań                        │
│ [🔍 Szukaj…              ]        │
│ [Status ▾] [+ Filtr ▾]            │
├───────────────────────────────────┤
│ Dział                             │
│ ●Wsz. ○Alg. ○Fun. ○Geom. ○Kombi. │
│                                   │
│ Temat          pokaż wszystkie ▾  │
│ [×Wielomiany]                     │
│                                   │
│ Trudność                          │
│ ●Wsz. ○Łatwe ○Śr. ○Tr. ○B.tr.    │
│                                   │
│ Poziom                            │
│ ●Wsz. ○PP ○PR                    │
│                                   │
│ Rok         [2025 ▾]              │
├───────────────────────────────────┤
│ [×Algebra] [×Trudne]              │
│ 38 z 541 · Sort: Trudność ↓       │
├───────────────────────────────────┤
│ <task list>                       │
└───────────────────────────────────┘
```

**Mobile degradation rules:**

- Same structure as desktop, just stacked vertically. No bottom-sheet
  drawer. The filter area is simply the top section of the page; the
  task list is below it. User scrolls past filters to reach tasks —
  same as Gmail's label drawer or Linear's mobile view filter.
- **"pokaż wszystkie ▾"** opens a **full-screen sheet** on mobile
  (narrow viewport → anchored popover doesn't fit), closes on apply
  or tap-outside. This is the only sheet in the redesign and it's
  justified: 25 sub-tags genuinely don't fit inline.
- **"+ Filtr ▾"** opens an anchored `<details>`-style popover above
  or below the trigger (detection via `matchMedia("(pointer:
  coarse)")` picks bottom-sheet variant on touch; else popover).
  Again, this is the *canonical* overflow menu, not a duplicate.

### Filter order (both viewports)

**Targeted decision order:** Status → Dział → Temat → Trudność → Poziom
→ Rok → Typ (overflow) → Sortowanie (overflow).

Rationale:
- **Status first** because *"co mam zrobić teraz"* → "Nierozwiązane"
  is the primary retention query.
- **Dział → Temat → Trudność** matches the audit-#11 narration.
- **Poziom after Trudność**, not before, because a matura-bound PP-only
  student usually picks Poziom once at the top and leaves it alone;
  a PR student lives in "both". It's a set-and-forget axis, not a
  drill axis.
- **Rok** after Poziom because matura-year is typically a *last-pass*
  filter (*"ok geometria trudne, może z 2023"*).
- **Typ + Sortowanie** demoted to "+ Filtr" dropdown because very
  few students filter by Zamknięte/Otwarte in practice (closed 5-min
  drills vs open extended-analysis).

### Multi-select semantics

- **Dział, Temat, Trudność, Typ**: chips are toggleable buttons with
  `aria-pressed`. Clicking adds to a set; clicking an active chip
  removes. `"Wszystkie"` is a special chip that, when clicked, clears
  the set (and becomes `aria-pressed="true"` when the set is empty).
- **Rok**: multi-select dropdown (checkbox list) because 11 years
  don't fit comfortably as chips; multi-select beats a single-year
  `<select>` which forces the 2019+2020+2023 student to filter 3×.
- **Poziom**: single-select segmented (the current pattern). This is
  a 3-option axis (Wszystkie/PP/PR) and multi-select adds no power.
- **Status, Sortowanie**: single-select (exclusive by nature).

### URL contract (v2)

Scalars stay; sets get comma-serialized:
- `mega_tag=Algebra,Geometria` (set)
- `sub_tag=Wielomiany,Trygonometria` (set)
- `rating_band=easy,medium` (NEW — replaces `rating_min`+`rating_max`;
  named bands beat numeric bounds, avoids the 1079/1429/1709 brittleness
  documented in `clampRating`)
- `year=2024,2025` (set)
- `task_type=closed,open` (set, but usually unused)
- `level=PP|PR|all` (scalar, unchanged)
- `attempt_status=all|attempted|not_attempted` (scalar, unchanged)
- `sort`, `dir`, `page`, `q` unchanged

Backward compatibility: on mount, if `rating_min`/`rating_max` are
present, parse into the closest band and write `rating_band`. Old
shared URLs keep working one release; remove the shim after.

### "Filtry / Więcej filtrów" button — **DELETED**

There is no overlap panel. There is no duplicated surface. There is
only the filter bar itself (always visible) plus the one justified
popover (Temat all-25) plus the overflow dropdown ("+ Filtr").

---

## Gaps

Numbered smallest → biggest. Each gap references a file/line and an
effort T-shirt (XS < S < M < L).

| # | Gap | File / anchor | Effort |
|---|---|---|---|
| G1 | Kill the "Więcej filtrów · N" button and its desktop popover | `filter-bar.tsx:202–234` + `task-browser.tsx:642–662` | S |
| G2 | Delete the `<FilterSheet>` bottom-sheet | `filter-sheet.tsx` (whole file) + `task-browser.tsx:679–703` | S |
| G3 | Collapse `<FilterPanel>` into the inline bar — it becomes the bar's row renderer, not a modal body | `filter-panel.tsx` + wiring in `task-browser.tsx` | M |
| G4 | Kill the drill-down conditional render of sub-tag chips | `filter-bar.tsx:324–360` | XS |
| G5 | Replace sub-tag chip row with the "Temat" summary + anchored popover pattern | new `temat-picker.tsx` component | M |
| G6 | Bump chip `gap-1.5` → `gap-2.5` (pain C / audit #10) | `filter-bar.tsx:246, 329` + `filter-panel.tsx:101, 141` | XS |
| G7 | Reorder rows to Status → Dział → Temat → Trudność → Poziom → Rok | `filter-bar.tsx` JSX | S |
| G8 | Move Status out of the panel up into Row 1 as a top-level dropdown | remove from `filter-panel.tsx:87–97`, add to bar | S |
| G9 | Demote Typ + Sortowanie into a "+ Filtr" overflow dropdown in Row 1 | new `add-filter-menu.tsx` | M |
| G10 | Multi-select for Dział (set semantics, comma-serialized param) | `task-browser.tsx:214–218` + `navigateSearchParams` + filter logic `matchesTagFilters` | M |
| G11 | Multi-select for Temat, scoped to selected Działy | same surface as G10 + `availableSubTags` recomputation | M |
| G12 | Multi-select for Rok (checkbox dropdown in bar) | `filter-bar.tsx` year select → new `year-multi-select.tsx` | S |
| G13 | Replace `rating_min`/`rating_max` URL params with `rating_band` (named tiers). Back-compat shim on mount. | `task-browser.tsx` rating parsing | M |
| G14 | Active-filter pills row stays, but "Wyczyść wszystko" link becomes always-visible when ≥1 filter is on (not ≥2) | `active-filter-pills.tsx:53` | XS |
| G15 | Empty-state copy refinement when filters return 0 tasks | `task-browser.tsx:707–723` | XS |
| G16 | `count` label moved inline with sort summary under the pills, per audit #15 (already partially done — polish only) | `task-browser.tsx:670–674` | XS |
| G17 | a11y: ensure every chip is `role="button"` (or `<button>`), has visible focus ring, supports keyboard Space/Enter | across bar + popovers | S |
| G18 | Popover dismiss rules — Escape + click-outside + focus-trap while open | new popover primitive or `<details>` reuse | S |

**Total effort:** ~3.5–4 days solo (estimated from above
breakdown). Lion's share is G10+G11 (multi-select refactor) and G3
(panel collapse). Everything else is surface edits.

---

## Polish copy dictionary

| Where | Copy |
|---|---|
| Search placeholder | `Szukaj numeru, treści lub tematu…` |
| Row label: Status | `Status` |
| Status options | `Wszystkie` · `Nierozwiązane` · `Rozwiązane` |
| Row label: Dział | `Dział` |
| Row label: Temat | `Temat` |
| Temat summary empty | `pokaż wszystkie 25 ▾` |
| Temat summary with picks | `[×Wielomiany] [×Trygonometria]  ·  więcej tematów ▾` |
| Temat popover header | `Wybierz tematy` |
| Temat popover group headers | Mega-tag labels (reuse `formatMegaTag`) |
| Temat popover footer | `Wyczyść tematy` · `Zastosuj (3)` |
| Row label: Trudność | `Trudność` |
| Trudność options | `Wszystkie` · `Łatwe` · `Średnie` · `Trudne` · `Bardzo trudne` |
| Row label: Poziom | `Poziom` |
| Poziom options | `Wszystkie` · `Podstawa` · `Rozszerzenie` |
| Row label: Rok | `Rok` |
| Rok empty | `Wszystkie lata ▾` |
| Rok with picks | `2024, 2025 ▾` |
| Overflow button | `+ Filtr` |
| Overflow menu items | `Typ zadania` · `Sortowanie` |
| Typ options | `Zamknięte` · `Otwarte` |
| Sortowanie options | `Kolejność w arkuszu` · `Rok` · `Trudność` · `Rozwiązało` · `Punkty` · `Najsłabszy wynik` |
| Active pill clear-all | `Wyczyść wszystko` |
| Counter line | `Pokazuje {n} z 541 zadań  ·  Sortuj: {sort} {arrow}` |
| Empty state heading | `Brak zadań pasujących do filtrów` |
| Empty state body | `Zmień temat albo trudność — najczęściej wystarczy ruch jednego chipa.` |
| Empty state CTA | `Wyczyść filtry` |

**Copy principles:**
- No abbreviations in row labels ("Dział", not "D."). Labels are
  quiet (11px uppercase) so length doesn't cost visual weight.
- **Always lowercase** for chip content (Wielomiany not WIELOMIANY).
- "Pokaż wszystkie 25 ▾" — the count **inside** the button earns its
  pixel. Number is load-bearing: student knows what they're opening.
- No "filtry" in any UI element text except the overflow button label
  "+ Filtr" — the whole page is filters, don't repeat the word.

---

## Interaction spec

### Chip click behaviour

- **Single-select row (Poziom, Status)**: click = `aria-pressed=true`
  on target, false on others. URL write. `"Wszystkie"` is an explicit
  chip (reset state).
- **Multi-select row (Dział, Temat, Trudność, Typ, Rok)**: click a
  chip = toggle membership in set. URL writes comma-joined set.
  `"Wszystkie"` chip clears set (writes empty → URL param deleted via
  `navigateSearchParams`).
- **Chip focus**: visible 2px ring `outline-accent` on keyboard focus.
  `Space` / `Enter` toggle like click. `Arrow Right/Left` moves focus
  within a row (optional but recommended for keyboard users).

### Popover (Temat picker)

- Trigger button has `aria-haspopup="dialog"`, `aria-expanded`.
- On open: focus moves to popover heading; focus-trap active; Escape
  closes and returns focus to trigger.
- On select (chip or checkbox): **apply-as-you-change** — URL
  rewritten on every click. Popover stays open so student can pick
  multiple. Footer button = "Zamknij" or implicit tap-outside close.
  **No separate "Apply" step** (matches `FilterSheet` existing
  convention).
- Popover visually renders all 25 sub-tags under 4 mega-tag headers;
  if Row 2 has filtered Dział, items for other mega-tags render
  **dimmed** but not hidden (progressive disclosure of scope — stays
  discoverable). Optional v2 behaviour: hide on Row 2 filter for
  cleaner scan; decide after dogfooding.

### Overflow "+ Filtr" dropdown

- Tap trigger → menu opens anchored below-right of trigger.
- Menu lists the currently-hidden filter dimensions: `Typ zadania`,
  `Sortowanie`. (Rok is in the bar by default; only here if a future
  gap moves it out.)
- Tapping an item adds a new row to the bar for that dimension AND
  closes the menu. Row remains until student clicks "×" on the row's
  label or un-toggles every option (auto-collapse when the dimension
  is back to default).

### URL-sync guarantees

- Every filter change = URL write (already works; keep).
- Browser Back restores previous filter state (already works; keep).
- Deep-linked URL with `mega_tag=Algebra,Geometria&temat=Wielomiany`
  hydrates the bar with two Dział chips active and the Temat summary
  showing one chip — no loading flicker (parse server-side where
  possible; `searchParams` is available at render time).

### Mobile bottom-sheet (Temat only)

- When `pointer: coarse` AND viewport < lg, the Temat popover renders
  as a bottom-sheet (re-use `<FilterSheet>`'s animation/scroll-lock
  logic — but applied to ONLY this popover, not to the overall filter
  panel which no longer exists).
- Backdrop click + Escape + swipe-down grip = close. Body scroll
  locked.

### Accessibility

- Every chip row: `role="group"` with `aria-label` = row label.
  Single-select rows also get `role="radiogroup"` when appropriate.
- Every chip: minimum 44×44 hit target (already enforced via
  `min-h-11` on mobile; keep desktop-compact at ≥36px but with
  `-outline-offset` for visual breathing room).
- Search input: `type="search"` with `aria-label` (already done).
- Active pills remain accessible via keyboard — each × is a labelled
  `<button>` (already done).

---

## Pass-D notes

- **No color encoding for mega/sub-tag chips.** Pass-D line 179
  explicit: "Brak rainbow-tags — chipy mają jeden ton.
  Mega_tag/sub_tag różnicowane TEKSTEM, nie kolorem." The redesign
  holds this — every non-Trudność chip uses the neutral chip tint
  (active state = `bg-ink text-surface`, inactive = `bg-surface
  text-ink-muted`).
- **Trudność chips keep the carve-out** established by the browser
  table redesign (`browser-table-redesign-2026-04-23.md`): easy→ok
  soft, medium→warn soft, hard→accent soft, extreme→bad soft. Ordered
  functional scale, not decorative.
- **Spacing scale**: chip gap `gap-2.5` (10px) — increases from
  current `gap-1.5`/`gap-2`. Row-to-row gap `space-y-3` (12px). Meets
  audit #10's call for visible chip separation without exploding
  filter-area height.
- **Radii**: chips are `rounded-pill`, row container is `rounded-md`
  (existing). Max 2 radii in view — conforms.
- **Tabular nums** on the counter line (`Pokazuje 38 z 541`) and on
  the Rok dropdown's comma list — already enforced.
- **No shadow, no gradient, no decorative borders.** Popover uses a
  single-stop subtle shadow already specified; leave as is.

---

## Open questions for founder

1. **Should mega-tag selection auto-filter the Temat popover, or
   always show all 25 dimmed?** Recommendation: dim, not hide.
   Reveals power, preserves discoverability. But this is a feel call
   you should eyeball on a prototype before commit.

2. **Rok — multi-select dropdown or a "last 3 years" quick chip +
   dropdown for older?** 11 years is Hick-borderline. Quick chips
   match the panic-studying pattern ("tylko nowe formuły = 2023+").
   Recommendation: quick chips `2023` `2024` `2025` in the bar, rest
   in the dropdown.

3. **Keep Poziom as segmented or convert to chips for consistency?**
   Segmented has the advantage of "permanently one-of-three selected,
   never empty". Chips would match the rest of the bar but break the
   exclusive-selection signal. Recommendation: **keep segmented** —
   it's the only row where "empty set" makes no sense (a student is
   always filtering for some level, including "both").

4. **Apply-as-you-change on the Temat popover, or explicit Apply
   button?** Current sheet uses apply-as-you-change. Recommendation:
   **keep apply-as-you-change** — the table updates live behind the
   popover, student sees immediate count feedback. Explicit-Apply
   adds a tap and conflicts with the rest of the UX.

5. **Search scope — keep matching across number + title + tag labels
   (current) or split into separate surfaces?** Current
   `matchesTaskSearch` is greedy which is correct for a panicked
   student. Recommendation: leave alone, it's not broken.

---

## Implementation sequence

Five commits, smallest → biggest. Start with deletions to ship
confidence, end with multi-select refactor.

1. **`refactor(browser): delete "Więcej filtrów" button + popover +
   FilterSheet wiring`** — removes the duplicate surface (G1 + G2).
   Filter count badge disappears with it. Panel code stays on disk
   but unwired so diff is small. Users on old URL params are
   unaffected — Status/Typ/Sort become temporarily missing; fine for
   one commit window since they move into the bar in the next
   commits.

2. **`refactor(browser): move Status, Typ, Sortowanie, Rok into bar
   rows (single-select)`** — G7 + G8. Everything single-select for
   now, no multi-select refactor yet. Kill the panel-only versions.
   After this commit, bar is the canonical and only filter surface.

3. **`fix(browser): kill Dział → Temat drill-down, introduce Temat
   summary + popover`** — G4 + G5 + G6 (spacing bump). Sub-tag chips
   come out of the bar; new `TematPicker` component opens a popover
   with all 25 grouped by mega-tag. Still single-select on sub-tag
   for this commit.

4. **`feat(browser): multi-select for Dział + Temat + Trudność
   (comma-serialized URL params)`** — G10 + G11. URL contract widens.
   Back-compat: if `mega_tag=Algebra` (scalar) arrives, treat as
   single-member set. Old URLs keep working.

5. **`feat(browser): multi-select Rok + rating_band migration + a11y
   pass`** — G12 + G13 + G17. Rok becomes a checkbox-list dropdown
   in the bar (or quick-chip + overflow, per open question 2).
   `rating_band` replaces `rating_min/rating_max`; shim deletes old
   params after mapping to nearest band.

6. **`docs(browser): log filter UX decision in DECISIONS, screenshot
   before/after, mark audit pains #9 #10 #11 #15 as fixed`** — per
   documentation discipline rule in root CLAUDE.md. Update
   `ux-audit-2026-04-22.md` pain entries with fix-shipped dates.

7. **(optional) `feat(browser): overflow "+ Filtr" menu for Typ +
   Sortowanie`** — G9. Demotes Typ/Sort out of the default row set
   once we see real usage data confirming they're low-frequency.
   Ships last because it's a *nice-to-have*, not a fix.

---

## Out of scope

- **Saved filter views** ("moje zestawy", Linear-style named
  filters). Power-user feature, tempting but not a matura-launch
  need.
- **Natural language parse** (*"geometria 2015 trudne"* → filters) —
  audit #9's "Ambitny" tier. Defer to post-launch once we have usage
  data.
- **Quick presets card on home page** (*"Geometria PP"*,
  *"Najczęściej oblane na PR"*) — lives on `/` home page, not in the
  filter bar. Tracked separately as part of PR-A (home redesign) in
  `ux-audit-2026-04-22.md`.
- **Task card / table rendering changes** — `browser-table-redesign-2026-04-23.md`
  covers that. This redesign touches the filter surfaces only.
- **Touch gesture for chip removal** (swipe-to-remove pills) —
  standard × button is convention; don't invent.
- **Difficulty slider UI** — rejected in favour of named bands per
  audit #10 group and the band preset mechanic already in place.
- **New color tokens or Pass-D extensions** — redesign fits inside
  existing tokens. If Pass-D needs a new "chip-active" token, that's
  a separate ADR.
