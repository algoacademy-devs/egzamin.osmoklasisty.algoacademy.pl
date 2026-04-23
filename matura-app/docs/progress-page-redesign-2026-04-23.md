# Progress page redesign — 2026-04-23

Based on founder's round-3 walkthrough + audit pains #27–#32
([`ux-audit-2026-04-22.md`](ux-audit-2026-04-22.md) §Progress page).

Scope: `src/app/progress/**`, `src/components/progress/**`, optionally
`src/lib/stats.ts`. **Plan only — no code in this doc.**

---

## Current state

`/progress` is composed of one server page + five client components.

### Page composition — `src/app/progress/page.tsx`

Top-of-fold, top-to-bottom:

1. **Header** (line 41–54)
   - `← Wróć do bazy zadań` link
   - `<h1>Postęp</h1>` (serif)
   - Sub-label: *"Opanowanie tematów · zgodnie z wymaganiami CKE"*
2. **Two-column grid** (line 56)
   - Main column (left)
     1. `<ProgressSummary>` — the *Szacowana gotowość* hero
     2. Section eyebrow + `<ProgressViewToggle>` (Tematy / Matury)
     3. If view=`matury`: `<MaturaProgressGrid>`; else `<ProgressTracker>`
   - Sidebar column (right, `lg:` only)
     3. `<ProgressSidebar>`

### `ProgressSummary` (`progress-summary.tsx`) — the hero

Renders the *Szacowana gotowość* block on top of main column.

- Eyebrow *"Szacowana gotowość"* + right-aligned *"Cel: 80%"*
- Giant serif % (e.g. `68%`) tinted by tone: `<40 bad` / `40–79 warn` / `≥80 ok`
- Streak pill in the top-right corner when `>0` (*"X dni z rzędu"* + FireIcon)
- `<ProgressBar>` with a goal-marker at 80%
- Caption: *"Do celu brakuje N pkt procentowych. Skup się na najsłabszych
  tematach poniżej."* (or empty-state / achieved variants)

Formula: `readiness = sum(awarded)/sum(max)` across latest attempt per task
— i.e. *points-awarded ratio*, exactly what founder flagged as the wrong
denominator in pain #29.

### `ProgressTracker` (`progress-tracker.tsx`) — the *Tematy* view

Three sub-sections stacked:

1. **`<MegaTagGrid>`** — 2×2 grid of mega-tag tiles
   (Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna), each showing
   `{percent}%` serif, colored dot, accent-colored mini progress bar,
   `"{solved}/{total} zadań rozwiązanych"`. Clicking a tile toggles a
   mega-tag filter on the list below. **Each mega-tag carries a unique
   accent OKLCH** (terracotta, blue, green, purple) as a dot + bar fill —
   Pass-D "no rainbow tag colors" violation.
2. **`<FilterChip>` row** — *Wszystkie / Algebra / Funkcje i Ciągi /
   Geometria / Dyskretna*. Same colored dots.
3. **`<MasteryList>`** — flat list of sub-tag rows, sorted worst-percent first.
   Each row:
   - 44×44 pct tile (bad/warn/ok/neutral tone)
   - Sub-tag label (one line)
   - Meta sub-line: `<mega color dot> {Algebra} · {N}/{M} zadań · Ostatnio: {relative time}`
   - Full-width `<ProgressBar>` below meta
   - Chevron on right; row is `<Link>` to `/zadania?sub_tag=…&sort=worst_score`
4. **`<SevenDayChart>`** — 7 vertical bars, weekday labels, today highlighted
   in accent terracotta. Footer: `{total} zadań w tym tygodniu · {total} punktów`.

**Mastery formula used today** (lines 269, 302):

```ts
percent = max > 0 ? Math.round((awarded / max) * 100) : null
```

This is the "points-sum" bug the founder identified in #29 ("tamte % liczby
zielone były źle policzone bo liczyły punktację a nie % zrobionych zadań
wszystkich").

### `MaturaProgressGrid` (`matura-progress-grid.tsx`) — the *Matury* view

22 cards, 1–4 per row depending on viewport. Each card is a `<Link>` to
`/zadania?level={X}&year={Y}`. Card content:

- Top row: level `<Chip>` + year `font-mono`
- Big serif `{solved}` + muted `/ {total}` + `zadań`
- `<ProgressBar variant="accent">` of `{solved}/{total}` percent
- Caption: *"Średnio {avgPercent}%"* or *"Nie zaczęto"*
- Muted *"Zobacz zadania ›"* footer

Grid is **22 grouped cards**, *not* 22 task-tile rows. Founder's exact
objection (#30): *"a nie tak jak jest teraz — randomowe kolory nic nie
znaczące, jakieś random działy."*

### `ProgressSidebar` (`progress-sidebar.tsx`) — desktop-only sticky

Three blocks, top-to-bottom:

1. **Readiness big** — duplicates the hero in miniature (54px serif %,
   goal-marker bar, `Cel: 80%`).
2. **7-day mini chart** — same logic as tracker's chart, compact.
3. **Plan card** — *"Rozwiąż zadanie z działu {Geometria}"* + current
   mastery % + link to `/zadania?mega_tag=…&sort=worst_score`.

### `ProgressViewToggle` — pill-in-pill segmented control, *Tematy* / *Matury*.

### Color semantics used today

| Element | Color | Semantic? |
|---|---|---|
| MegaTagGrid dot + bar | 4 hard-coded OKLCH (per mega) | No — decorative |
| MasteryList pct tile bg | `bg-bad-soft / warn-soft / ok-soft / chip` | Yes — mastery band |
| ProgressBar fill | accent / ok / warn / bad | Yes — mastery band |
| Szacowana gotowość hero bg | `bg-bad-soft / warn-soft / ok-soft / accent-soft` | Yes — readiness band (flagged by founder as meaningless) |
| 7-day chart bar today | accent | Yes — "today" marker |
| Matura card chip | `solid` for PP, `neutral` for PR | Semi — level marker |

---

## Target state

### Top-of-fold order (new)

```
[← Wróć do bazy zadań]
Twój postęp              ← single clean h1 (was "Postęp")
{short one-liner}        ← kills CKE duplication (pain #27)

[View toggle: Tematy / Matury]  ← moves up, no more eyebrow noise

{view === matury:}  ← probably DEFAULT now (see open Q)
  Twoje matury
  PP 2025 · 12/35 [▓▓▓▓░░]   ← one row per matura, full width
    ○○●●●◐○◐●○○○○○○○○○○○○○○○○○○○○○○○○○     ← task-tile strip
  PR 2025 · 3/29  [▓░░░░░]
    ○◐○○○○○○○○○○○○○○○○○○○○○○○○○○○
  … (22 rows total)

{view === tematy:}
  Algebra                    ← mega_tag as big section HEADER (serif, 20–24px)
    Równania       12/18  67%  [▓▓▓▓▓░░░]  · Elo 1510
    Nierówności     4/10  40%  [▓▓░░░░░░]  · Elo 1380
    Wartość bezwzględna 2/6  33%  [▓░░░░░░░]  · Elo 1325
    …
    (sub_tags within mega sorted weakest-first)

  Funkcje i Ciągi
    …
```

Below-the-fold, main column:

- **7-day chart** — kept, demoted as secondary context.
- **Stats strip** — new: `{N} wbitych zadań · {M} punktów zebranych łącznie
  · +{k} w tym tygodniu` (replaces the deleted readiness hero).

Sidebar (desktop):

- Readiness "Gotowość" block — **delete** (mirror of deleted hero).
- 7-day mini chart — keep.
- Plan card — keep (weakest mega tag + link).

### ASCII wireframe — Topic tracker (Tematy)

```
┌──────────────────────────────────────────────────────────┐
│  Algebra                                                  │
│  ─────────────────                                        │
│    Równania i układy                   12 / 18   67%      │
│    ▓▓▓▓▓▓▓░░░                              Elo 1510 →     │
│    „Dobieramy zadania ~1560 (trochę powyżej)"             │
│                                                            │
│    Nierówności                          4 / 10   40%      │
│    ▓▓▓░░░░░░░                              Elo 1380 →     │
│                                                            │
│    Wartość bezwzględna                   2 /  6   33%      │
│    ▓▓░░░░░░░░                              Elo 1325 →     │
│                                                            │
│  Funkcje i ciągi                                          │
│  ─────────────────                                        │
│    Trygonometria                         8 / 22   36%      │
│    ▓▓▓░░░░░░░                              Elo 1450 →     │
│    …                                                       │
└──────────────────────────────────────────────────────────┘
```

- Whole sub-tag row is a `<Link>` to `/zadania?sub_tag=…&sort=worst_score`.
- `%` is `(solved_tasks / total_tasks_in_subtag) * 100` — **new formula**.
- `Elo` tabular-nums, muted. Elo caption shows only when the student has
  practiced in that sub-tag; hidden when cold-start.

### ASCII wireframe — Matura progress (Matury)

```
┌──────────────────────────────────────────────────────────┐
│  Twoje matury                                             │
│                                                            │
│  Matura PP 2025                            12 / 35        │
│  ▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░                   │
│   1  2  3  4  5  6  7  8  9 10 11 12 13 14 ... 35         │
│  [G][G][Y][G][_][_][G][G][Y][_][_][G][G][G]...            │
│   ↑ each is a <Link> to /solve/{task.id}                  │
│                                                            │
│  Matura PR 2025                             3 / 29        │
│  ▓░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░                       │
│   1  2  3  4  5  6  7  8 ...                              │
│  [_][Y][_][_][_][G][_][_]...                              │
│                                                            │
│  Matura PP 2024                            18 / 35        │
│  ▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░                               │
│   …                                                        │
└──────────────────────────────────────────────────────────┘

Tile states:   [G] = green/ok-soft   = max points on latest attempt
               [Y] = yellow/warn-soft = partial (0 < awarded < max)
               [_] = neutral/chip     = not attempted OR 0 pts
```

- Tiles are `~32px` squares on desktop, `~28px` on mobile, flex-wrap so
  35 tiles always fit one row on desktop; 2 rows on phones.
- Tile content: task number (`tabular-nums`, small).
- Tile `title="Zadanie {n} · {awarded}/{max} pkt"` for hover / long-press.
- Each tile is `<Link href="/solve/{id}">`. Full-row tap-target for the
  label; tile grid is discrete per-task links.

---

## Gaps (numbered)

### Gap 1 — Header bloat ("Opanowanie tematów · CKE / CKE")

- **What's wrong today**: `page.tsx` lines 48–53 render `<h1>Postęp</h1>` +
  sub-label *"Opanowanie tematów · zgodnie z wymaganiami CKE"*. The
  sub-label repeats CKE framing already owned by the product; the word
  "CKE" shows up 2× on the page and a 3rd time via *"Opanowanie działów
  i tematów CKE"* eyebrow (line 66).
- **Pain addressed**: #27.
- **Files**: `src/app/progress/page.tsx` lines 48–69.
- **Approach**: rename h1 to `Twój postęp`. Delete the sub-label entirely
  (or one-line neutral replacement: *"Co masz już opanowane, co warto
  jeszcze poćwiczyć"*). Drop the *"Opanowanie działów i tematów CKE"* /
  *"Twoje matury · PP + PR · 2015–2025"* eyebrows above the view-toggle
  — the toggle labels *Tematy* / *Matury* already tell you which view
  you're in.
- **Polish copy to add**: `Twój postęp` (h1).
- **Polish copy to remove**: *"Postęp"*, *"Opanowanie tematów · zgodnie
  z wymaganiami CKE"*, *"Opanowanie działów i tematów CKE"*, *"Twoje
  matury · PP + PR · 2015–2025"*.
- **Pass-D exception**: no.
- **Effort**: S (copy-only).
- **Dependencies**: none — land first.

### Gap 2 — DELETE *Szacowana gotowość* hero (+ sidebar duplicate)

- **What's wrong today**: `ProgressSummary` renders a prominent bad/warn/ok
  tone-tinted block with a 4xl serif percent and a goal-marker bar claiming
  80% readiness. The underlying formula is `sum(awarded)/sum(max)` over
  latest attempt per task — it has no grounding (no user-set goal, no
  per-year target, no realistic readiness model) and the color tone
  implies a judgment the math doesn't support. Founder:
  *"basically jest AI slop"*.
- **Pain addressed**: #28.
- **Files to touch**:
  - `src/app/progress/page.tsx` line 58–60 — remove the `<ProgressSummary>`
    usage.
  - `src/components/progress/progress-summary.tsx` — **delete the file**
    *but* move the exported helpers `readinessTone` + `readinessToneClasses`
    to `src/lib/stats.ts` first (the sidebar imports them). If we decide
    to kill them entirely, we must also delete them from the sidebar's
    readiness block (which we do in sub-gap below).
  - `src/components/progress/progress-sidebar.tsx` lines 209–238 —
    remove Block 1 "Readiness big". The sidebar becomes 2 blocks: 7-day
    chart + Plan.
- **Approach**: delete.
- **Polish copy to remove**: *"Szacowana gotowość"*, *"Cel: 80%"*, *"Do
  celu brakuje X pkt procentowych…"*, *"Gotów na pierwszą próbę?"*,
  *"Gotowość"*, *"{N} dni z rzędu"* (streak pill — pain #31).
- **Polish copy to add**: none (stripping).
- **Pass-D exception**: no.
- **Effort**: S (deletion + 2 file cleanup).
- **Dependencies**: none — land early, big visual win on its own.
- **Cross-file coordination**: `progress-sidebar.tsx` imports
  `readinessTone` + `readinessToneClasses` from `progress-summary.tsx`.
  Since both readiness blocks die, the imports die too. If keeping helpers
  for future re-introduction, relocate to `src/lib/stats.ts`; otherwise
  inline-delete with the hero.

### Gap 3 — Topic tracker: kill flat list, hierarchize by mega-tag

- **What's wrong today**: `MasteryList` is a flat list of sub-tag rows
  across all mega-tags, filtered only by the chip row. Each row shows
  the mega-tag as a text chip + colored dot ("Algebra · 12/18") so
  "Algebra" repeats 6–7 times. No section structure.
- **Pain addressed**: #29 (primary) + #31 (partial — removes colored
  mega-dot decoration which isn't really earning its pixels).
- **Files**: `src/components/progress/progress-tracker.tsx` (primary
  rewrite target).
- **Approach**:
  - Replace `MasteryList` with a new `<TopicTracker>` section structure:
    4 mega-tag sections (stable order: Algebra → Funkcje i Ciągi →
    Geometria → Dyskretna), each with a serif h2 header + indented
    sub-tag rows beneath.
  - Within each mega, sort sub-tags by mastery % ascending (weakest
    first) — preserves the retention moment ("what to practice next").
  - Mega-tag sections include ALL their sub-tags (not only the ones with
    attempts) so the student sees the full topic universe + which they
    haven't touched.
  - Drop the `<MegaTagGrid>` tile block (redundant with section headers)
    and the `<FilterChip>` row (sections replace the filter semantic).
- **Polish copy**:
  - Section headers: `Algebra`, `Funkcje i ciągi`, `Geometria`,
    `Kombinatoryka i prawdopodobieństwo` (reuse `formatMegaTag` labels;
    lowercase follow-on words to match current convention).
  - Row pattern: `{Sub-tag label}` · `{solved} / {total}` · `{percent}%`
    · `<ProgressBar>` · `Elo {rating}` → (chevron)
  - Empty-state per mega (no attempts anywhere in that mega): single row
    *"Jeszcze nie zaczęte"* + link to `/zadania?mega_tag=…`.
- **Pass-D exception**: no. Mega-tag headers use serif h2, no decorative
  color, and the old 4-color OKLCH system is retired — one less Pass-D
  violation on the page.
- **Effort**: M (structural rewrite of the tracker component + drop
  MegaTagGrid + drop FilterChip row).
- **Dependencies**: Gap 4 (mastery formula) — implement together, same
  commit scope.

### Gap 4 — Mastery formula bug (points-sum → solved-count)

- **What's wrong today**: sub-tag `percent` is computed as
  `sum(awarded)/sum(max)` across latest attempts in that sub-tag. A
  student who tried 2 of 15 Trygonometria tasks and got 100% on both
  currently reads as "100%" mastery — they haven't touched 13/15 tasks.
- **Pain addressed**: #29 (watch-out). Also propagates to mega-tag
  summaries.
- **Files**:
  - `src/components/progress/progress-tracker.tsx` lines 260–303 (row +
    summary derivations).
  - `src/lib/stats.ts` (optional — could add a shared helper
    `computeSubTagMastery` here if it will be reused by e.g. home page).
- **Approach**: `percent = (solved_tasks / total_tasks_in_subtag) * 100`
  where **solved_tasks** depends on founder's open question (see Open
  Questions §A).
  - *My recommendation*: `solved_tasks = count of tasks with at least
    one attempt where awarded_points > 0 on the LATEST attempt`. Rationale:
    "wbite" in the founder's words is not binary-correctness — partial
    credit still counts; the tile color differentiates full-max vs
    partial (green vs yellow). A 0-point latest attempt excludes the task
    (student still has a retry opportunity).
- **Polish copy**: `%` label unchanged; keep `12 / 18` format under it.
- **Pass-D exception**: no.
- **Effort**: S (formula swap + 2 callers) once Q-A is answered.
- **Dependencies**: answer to open Q-A.

### Gap 5 — New hero: Matura progress as task-tile rows

- **What's wrong today**: current `MaturaProgressGrid` renders 22 small
  cards with solved-count + avg% + a meta progress bar. Student cannot
  see individual task states; progress is abstract.
- **Pain addressed**: #30.
- **Files**: `src/components/progress/matura-progress-grid.tsx` — full
  rewrite (keep filename, replace content) or retire and add
  `matura-progress-rows.tsx` (my preference — rename clarifies intent).
- **Approach**:
  - 22 rows, one per `(source_level, source_year)` pair. Row layout:
    - Line 1 (label): `Matura {PP|PR} {year}` — space-between —
      `{solved} / {total}` tabular-nums.
    - Line 2: full-width thin progress bar (solved/total ratio, accent
      fill).
    - Line 3: horizontal tile strip — 1 tile per task in that arkusz,
      ordered by `parseFloat(task.number)`. Each tile:
      - 32×32 (desktop) / 28×28 (mobile) square with `rounded-sm`.
      - Background:
        - `bg-ok-soft` (green) — latest attempt scored `awarded === max`.
        - `bg-warn-soft` (yellow) — latest attempt scored `0 < awarded < max`.
        - `bg-chip` (neutral) — no attempts OR latest attempt scored 0.
      - Text: task number, `tabular-nums`, small, centered. Color muted
        (`text-ink-subtle`) on neutral, `text-ok` / `text-warn` on
        green/yellow.
      - `title` attribute: `"Zadanie {n} · {awarded}/{max} pkt"` (or
        `"Zadanie {n} · Nie próbowane"` for neutral).
      - Anchor tag: `<Link href="/solve/{id}" aria-label="Zadanie {n},
        matura {PP|PR} {year}, {state}">`.
    - Tile container: `flex flex-wrap gap-1.5` so 35 tiles land on 1 row
      desktop, wrap to 2 on phones (≤375 px).
  - Sort rows: year desc; within a year, PP before PR (current sort in
    `sortGroups` is correct — reuse).
- **Polish copy**:
  - Row label: `Matura PP 2025`, `Matura PR 2025`, etc.
  - Empty-state (matura with zero attempts): unchanged tile strip (all
    neutral) + label still present so the student can discover + click in.
- **Pass-D exception**: **YES — required.** The green / yellow / neutral
  tile palette uses semantic-tinted backgrounds (`bg-ok-soft`,
  `bg-warn-soft`, `bg-chip`). Pass-D forbids "rainbow tag colors" and
  "decorative shadows" — but this tile system is *functional ordered-state
  visualization*, akin to the difficulty-tier pill carve-out accepted in
  the browser redesign (`browser-table-redesign-2026-04-23.md`). The
  tiles map **state → color**, not tag → color. Rationale should be
  recorded in the Pass-D spec (see "Pass-D spec updates needed").
- **Effort**: M (new component; tile-strip layout + link wiring + edge
  cases like tasks with non-integer numbers like `12.1`).
- **Dependencies**: Gap 2 (remove hero) — so this becomes the new
  hero/primary section when `view === matury`.

### Gap 6 — Elo surface per sub-tag (pain #32)

- **What's wrong today**: Elo ratings exist in `lib/ratings.ts` + drive
  `/` next-task selection, but are invisible in `/progress`. Student
  cannot see they're at 1450 in Trygonometria vs 1620 in Równania.
- **Pain addressed**: #32.
- **Files**: `src/components/progress/progress-tracker.tsx` — consumes
  `computeEloRatings()` + `buildTaskLookup()` from `lib/ratings.ts` and
  renders the Elo number inline on each sub-tag row.
- **Approach**:
  - On each sub-tag row, append a small right-aligned element:
    `Elo {rating}` (`text-xs text-ink-subtle tabular-nums`).
  - Hidden when `rating === undefined` (no scored attempts → no Elo yet).
  - Optionally one expandable per-section caption (collapsed by default)
    explaining: *"Dobieramy Ci zadania trochę powyżej Twojego poziomu,
    żebyś rosnął. Więcej →"*. Founder mentioned this; easy to defer to a
    follow-up PR if it feels like scope creep.
- **Polish copy**:
  - Row Elo: `Elo {1450}` (no caption by default).
  - Section caption (optional): *"Jak dobieramy zadania"* expander →
    *"Każdy temat ma swój poziom trudności. Im lepiej Ci idzie, tym
    trudniejsze zadania Ci pokazujemy — stale trochę ponad Twój obecny
    poziom."*
- **Pass-D exception**: no.
- **Effort**: S (read-only surface; logic already exists).
- **Dependencies**: Gap 3 (topic tracker rewrite — cleaner to add Elo
  during the rewrite than retro-fit).

### Gap 7 — Stats strip replacing the hero vacuum

- **What's wrong today**: once Gap 2 deletes Szacowana gotowość, the
  top-of-fold has a structural hole. The 7-day chart at the bottom of
  the tracker shows weekly totals but nothing shows **cumulative solid
  facts** ("total wbite", "punkty łącznie").
- **Pain addressed**: #31 (positive celebration of counts).
- **Files**: `src/app/progress/page.tsx` (composition). New tiny
  `<ProgressStatsStrip>` component in `components/progress/` OR inlined
  right above the view toggle. I'd prefer a tiny inline block to avoid
  over-componentization for 3 numbers.
- **Approach**: single row, 3 numbers, between the h1 and the view-toggle:
  - *Wbitych zadań* — `{count of tasks with ≥1 attempt where
    awarded > 0}`
  - *Punkty łącznie* — `{sum over latest attempts of awarded}`
  - *W tym tygodniu* — `{count of attempts in last 7 days}` (or points,
    see Open Q-C)
- **Polish copy**:
  ```
  12 wbitych zadań · 48 punktów zebranych · 5 w tym tygodniu
  ```
- **Pass-D exception**: no.
- **Effort**: S.
- **Dependencies**: Gap 2 (makes space) + Open Q-A (defines "wbite").

### Gap 8 — View-toggle default + position

- **What's wrong today**: view-toggle is an `UPPERCASE eyebrow + pill`
  combo at the top of the main column, with the eyebrow repeating view
  labels ("Twoje matury · PP + PR · 2015–2025"). Default view is `tematy`
  (no query param).
- **Pain addressed**: derivative of #27 + #30. The founder's strongest
  praise was for the matura-tile row visual; making Matury the default
  surfaces the celebratory payoff first.
- **Files**: `src/app/progress/page.tsx` line 25 (default resolution) +
  lines 62–69 (eyebrow + toggle).
- **Approach**:
  - Remove eyebrow text (already covered by Gap 1).
  - Move view-toggle directly under h1 (no eyebrow sibling).
  - **Flip default to `matury`** pending founder sign-off (Open Q-B).
- **Polish copy**: `Tematy` / `Matury` unchanged.
- **Pass-D exception**: no.
- **Effort**: XS.
- **Dependencies**: Open Q-B.

### Gap 9 — Sidebar cleanup

- **What's wrong today**: sidebar has 3 blocks; Block 1 (readiness)
  duplicates the hero; Block 2 (7-day chart) duplicates the tracker's
  chart on mobile/desktop depending on width; Block 3 (Plan) is the one
  useful block.
- **Pain addressed**: derivative of #28. Keeps Doherty (scannability)
  by trimming repeating blocks.
- **Files**: `src/components/progress/progress-sidebar.tsx`.
- **Approach**:
  - Block 1 Readiness → delete (tied to Gap 2).
  - Block 2 7-day mini → keep.
  - Block 3 Plan → keep, unchanged.
  - Add a tiny text block at top: `Co robić dalej →` with the plan card
    below. Or drop the uppercase eyebrow entirely so the sidebar opens
    with the plan card content.
- **Polish copy**: unchanged for Plan (`Rozwiąż zadanie z działu X`).
- **Pass-D exception**: no.
- **Effort**: S.
- **Dependencies**: Gap 2.

---

## Polish copy dictionary (consolidated)

Single table for founder review. Labels in proposed column are what
students see on the redesigned page.

| Surface | Current string | Proposed string |
|---|---|---|
| Page back-link | `← Wróć do bazy zadań` | unchanged |
| Page h1 | `Postęp` | `Twój postęp` |
| Page sub-label | `Opanowanie tematów · zgodnie z wymaganiami CKE` | **delete** (or `Co masz już opanowane, co warto poćwiczyć`) |
| View-toggle | `Tematy` / `Matury` | unchanged |
| View eyebrow (left of toggle) | `Opanowanie działów i tematów CKE` / `Twoje matury · PP + PR · 2015–2025` | **delete** |
| Stats strip | (none) | `{N} wbitych zadań · {M} punktów zebranych · {K} w tym tygodniu` |
| Readiness hero eyebrow | `Szacowana gotowość` | **delete** |
| Readiness goal | `Cel: 80%` | **delete** |
| Readiness caption | `Do celu brakuje X pkt procentowych…` / `Gotów na pierwszą próbę?` | **delete** |
| Streak pill | `{N} dni z rzędu` | **delete** |
| Tracker empty-state | `Rozwiąż pierwsze zadanie, żeby zobaczyć opanowanie tematów.` | unchanged |
| MegaTagGrid dot label | `Algebra` / `Funkcje i Ciągi` / `Geometria` / `Dyskretna` | **delete (grid gone)** |
| Filter chip `Wszystkie` | `Wszystkie` | **delete (chips gone)** |
| Mastery row meta | `Algebra · 12/18 zadań · Ostatnio: 2 dni temu` | `12 / 18 · 67%` + `Elo 1510` on the right |
| Mastery section headers (new) | (none) | `Algebra` / `Funkcje i ciągi` / `Geometria` / `Kombinatoryka i prawdopodobieństwo` |
| Mastery row empty mega | (none) | `Jeszcze nie zaczęte` + link `Przejdź do zadań →` |
| Matura row label | `PP` chip + `2025` | `Matura PP 2025` |
| Matura row counter | `12 / 35 zadań · Średnio 67%` | `12 / 35` (no avg%) |
| Matura tile title (hover) | `{year}` | `Zadanie {n} · {awarded}/{max} pkt` or `Zadanie {n} · nie próbowane` |
| Matura empty | `Nie zaczęto` | unchanged (but now per-tile, not per-card) |
| 7-day chart header | `Ostatnie 7 dni` | unchanged |
| 7-day totals | `zadań w tym tygodniu` / `punktów zdobytych` | `zadań` / `punktów` (shorter — they already have context) |
| Sidebar plan header | `Plan` | `Co robić dalej` |
| Sidebar plan body | `Rozwiąż zadanie z działu X` | unchanged |
| Sidebar plan meta | `Obecne opanowanie: X% — najniższe z Twoich działów.` | `Twój najsłabszy dział` (shorter) |
| Sidebar readiness | `Gotowość` + value | **delete** |
| Elo row caption (optional) | (none) | `Elo {1450}` + expandable `Jak dobieramy zadania` |

---

## Pass-D spec updates needed

Propose adding to `docs/superpowers/specs/2026-04-16-pass-d-visual-system-design.md`
under the "Anti-AI-slop reguły → Wyjątki funkcjonalne" section:

> **Wyjątek funkcjonalny — kafelki stanu zadań (matura progress tiles).**
> Na stronie `/progress` widoku *Matury* każda matura jest reprezentowana
> jako wiersz z paskiem kafelków per zadanie. Kafelki używają 3-stopniowej
> palety stanów:
>
> | Stan | Semantyka | Kolor tła |
> |---|---|---|
> | Zaliczone | `awarded === max` na ostatniej próbie | `bg-ok-soft` + `text-ok` |
> | W trakcie | `0 < awarded < max` na ostatniej próbie | `bg-warn-soft` + `text-warn` |
> | Nie zaczęte | brak prób lub `awarded === 0` | `bg-chip` + `text-ink-subtle` |
>
> To nie jest **rainbow tag palette** — kolor koduje stan zadania
> (start/progress/done), identycznie jak difficulty-tier pill w
> `task-browser` (`browser-table-redesign-2026-04-23.md`). Mega_tag i
> sub_tag **nigdzie** nie są kodowane kolorem.

Also: the "Brak shadow-as-decoration" + "Brak ALL-CAPS eyebrów" rules
cascade well to this page — progress-tracker had shadow-less borders
but the tracker's mega-dot decorations were a soft violation. The redesign
retires the mega-color-dot system, aligning with Pass-D better.

---

## Open questions for founder

Numbered for reference in sign-off.

**Q-A. Definicja "wbitego" zadania?**
Kafelek na zielono + licznik "wbitych zadań" potrzebują spójnej definicji.
Trzy kandydaci:
  1. `awarded === max` na ostatniej próbie (strict — tylko 100%).
  2. `awarded > 0` na ostatniej próbie (permissive — partial counts).
  3. `awarded > 0` na jakiejkolwiek próbie ever (permissive + history).
Moja rekomendacja: **#1 dla koloru zielonego (Max), #2 dla licznika
"wbite"** i dodatkowy stan żółty (`0 < awarded < max`). Uzasadnienie:
celebracja "zaliczone w 100%" ≠ "próbowałem i dostałem punkty". Daje 3
tony (zielony/żółty/neutralny) na kafelkach i jeden liczący metric na
stripie.

**Q-B. Default widok: Tematy czy Matury?**
Obecnie `tematy` jest defaultem (bez query param). Matura-tile view jest
mocniejszy peak-end moment ("cieszę się widokiem zielonych kafelków").
Rekomendacja: **flip default na `matury`** + przekierowanie `/progress`
i `/progress?view=tematy` identyczne jak dziś, `/progress?view=matury`
zostaje parametrem awaryjnym tylko dla deep-linków. (Albo: tematy=default
dla power-userów, matury=default w cold-start widoku ≤3 prób.)

**Q-C. "W tym tygodniu" w stats strip — zadania czy punkty?**
Licznik musi być jeden. `zadania` (count) jest intuicyjniejsze;
`punkty` (sum) nagradza PR-owe zadania mocniej. Rekomendacja: **zadania**
(stabilniejsze, nie skaluje się z trudnością — w tygodniu pracy nad PR
wysoki licznik punktowy zaciemni "zrobiłem mało zadań ale ciężkich").

**Q-D. Kolejność sub-tagów w ramach mega: weakest-first czy alphabetical?**
Aktualnie weakest-first w MasteryList (worst% ascending). W nowej
hierarchii można zachować — ale to zmienia kolejność między sesjami
("ostatnio było na drugim miejscu, teraz na piątym"), co łamie
konwencję stabilnego porządku. Alternatywa: **stały porządek
alphabetical** + wskaźnik słabości zamiast pozycji. Rekomendacja:
**weakest-first zostaje** (retention > stability; student ma wracać do
najbliższej dźwigni) — ale warto to potwierdzić.

**Q-E. Elo caption — inline caption per row, zbiorczy ekspander pod
sekcją, czy w ogóle?**
Trzy poziomy ekspozycji:
  - Minimum: tylko liczba `Elo 1450` na wierszu (bez opisu).
  - Średni: jedna linia kaptwionego opisu pod każdą sekcją mega:
    *"Dobieramy zadania ~1500 — trochę powyżej Twojego poziomu."*
  - Max: ekspander *"Jak dobieramy zadania"* z edukacyjnym
    tekstem o Elo.
Rekomendacja: **minimum** w tym PR, średni poziom jako follow-up po
telemetrii — unikamy scope creep.

---

## Suggested implementation sequence

Commits ordered by delta risk. First 2 are pure deletions (zero-risk,
immediately visible). Meaty rewrites come last.

1. **`docs(progress): capture 2026-04-23 redesign plan`** — this document
   lands with founder sign-off. Zero code change.
2. **`refactor(progress): strip CKE header duplication, rename h1 to "Twój postęp"`** — Gap 1. XS. Copy-only.
3. **`feat(progress): delete Szacowana gotowość hero + sidebar duplicate`** — Gap 2 + Gap 9 upper half. S. Pure deletion; layout hole visible but intentional, fills in step 5.
4. **`refactor(progress): hierarchize topic tracker by mega_tag sections`** — Gap 3 + Gap 4 + Gap 6 together. M. New structure + formula fix + Elo display. One coherent commit.
5. **`feat(progress): matura progress as task-tile rows`** — Gap 5. M. New hero. Biggest single commit. Requires Pass-D spec update commit (below).
6. **`docs(design): pass-D carve-out for matura progress tiles`** — Update Pass-D spec text. Paired with step 5 (or precedes it).
7. **`feat(progress): stats strip — wbite / punkty / tydzień`** — Gap 7. S. Fills the hero vacuum.
8. **`refactor(progress): flip default view to Matury`** — Gap 8. XS. Depends on Q-B.
9. **`docs(progress): update ux-audit with resolved pains #27-#32`** — housekeeping. XS. Crosses pains off the audit log.

Total: **8–9 commits**, roughly **6–10 hours** of focused work. Steps
2–3 ship in first 30 min and already make the page feel 40% less bloaty.

---

## Out of scope / deferred

- **Goal-setting flow** — Szacowana gotowość can only come back alongside
  a real user-set goal (target year, target level, target score). Not in
  this pass. Roadmap: post-auth Phase 2+.
- **Home page (`/`) mastery tile** — similar mega/sub hierarchy would
  help on home too, but owned by the home redesign PR-A cluster.
- **Task detail page attempt history** — not touched (founder marked
  "git" in audit).
- **Adaptive difficulty badge on task browser** — Elo visible here; not
  surfaced in `/zadania` in this pass. Follow-up.
- **Weekly email / push recap** — out of scope; depends on auth + backend.
- **Celebration micro-animation** when all tasks in a matura are green
  (confetti, tile pulse) — nice idea for later, ship static first.
- **Keyboard navigation across tile grid** — tile `<Link>`s are
  tab-focusable by default; no arrow-key lattice nav in this pass.
- **Internationalization** — Polish-only, out of scope.
- **Dark mode** — Pass-D day-time only.
- **`matura-scraper`** — this plan touches the app only; no scraper work.
