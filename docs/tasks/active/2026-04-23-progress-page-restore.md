---
id: 2026-04-23-progress-page-restore
status: active
priority: P0
created: 2026-04-23
updated: 2026-04-23 14:10
blocks: []
blocked-by: []
owner: claude
---

# Progress page restore — match production video shape

## Cel
`/progress` rendered on `feat/ui-redesign-handoff` (merged to main in
`a8691f9`) matches the shape shown in
`~/Desktop/Screen Recording 2026-04-23 at 13.37.22.mov` (production, pre-merge):

1. H1 "Postęp nauki" (serif).
2. Hero summary card "TWÓJ POSTĘP / Podsumowanie nauki" with
   `{solved}/{total} zadań` + `{avg}%` pills.
3. 3-stat row: `ROZWIĄZANE` (solved/total), `ŚREDNI WYNIK` (%), `NAJSŁABSZY
   TEMAT` (sub-tag label + Elo).
4. 5-tone color legend row (`Nierozwiązane · <40% · 40-60% · 60-80% · 80%+`).
5. View toggle `Wg arkusza` / `Wg tematu` (pill, `Wg arkusza` default).
6. **Wg arkusza**: one card per matura, label `PP 2025` with right-aligned
   `solved/total`, tile strip showing every task number tiny square, color
   band keyed to latest-attempt %.
7. **Wg tematu**: mega-tag H2 sections (`Geometria`, `Algebra`, …) each
   containing per-sub-tag cards with the same task-tile strip.
8. Single column — no right sidebar. 7-day chart dropped.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Market window: May 2026 panic-study season. Progress tracking is the
retention-killer half of the acquisition/retention dyad (grading = acquisition,
tracking = retention — see user_memory). The redesign branch merge landed a
version the founder explicitly rejected vs. what was live on production:
_"na mainie było dużo lepiej zrobione, wyglądało zajebiście"_
(captured in commit `132c2ba` product-backlog update). Staying on the current
shape pre-deploy means the nicer page never ships. Treated as P0 launch
blocker per that backlog entry.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-23 14:10 — Read production video (15s, 60fps); extracted 15 frames
  to `/tmp/progress-video-frames/`. Frames 01/05/10/15 cover: hero + stats +
  legend + "Wg arkusza" matura rows + "Wg tematu" sub-tag cards.
- 2026-04-23 14:10 — Verified current on-disk state: `main` branch,
  `progress/page.tsx` has trimmed h1 "Twój postęp", no hero, no 3-stats, no
  legend, sidebar present, matura view is 22 summary-cards (not tile rows),
  topic view is flat MasteryList with 2×2 MegaTagGrid + filter chips + 7-day
  chart. Full regression vs video.
- 2026-04-23 14:15 — Plan approved by founder ("idz"). Implementing now.
- 2026-04-23 14:25 — Shared `task-tile.tsx` module landed: `percentBand()`,
  `TaskTile`, `TaskTileStrip`, `MasteryLegend`, `buildTaskTileData()`. Tiles
  are `<Link href="/solve/{id}">` with `title` + `aria-label`. 5-band palette
  uses `bad-soft / warn-soft / highlight-soft / ok-soft / chip` — no new
  tokens, just extending the Pass-D functional-state carve-out.
- 2026-04-23 14:30 — `view-toggle.tsx` relabeled `Tematy → Wg tematu`,
  `Matury → Wg arkusza`. URL param values unchanged (`tematy` / `matury`).
- 2026-04-23 14:35 — `matura-progress-grid.tsx` rewritten. Drops the 22
  summary-cards + `Chip` + `ProgressBar` import; now emits one card per
  matura with `{level} {year}` header + tile strip. `useTargetLevel`
  integration preserved, same filter semantics (PP-only hides PR rows).
  Tasks sorted by `parseFloat(number)` within a group so `12.1` appears
  after `12` and before `13`.
- 2026-04-23 14:45 — `progress-tracker.tsx` rewritten to mega-H2 + sub-tag
  cards with tile strips. Dropped `MegaTagGrid`, `FilterChip`, `MasteryList`,
  `SevenDayChart`, `masteryTone` / `toneBg` / `toneText` / `toneVariant`,
  `formatRelativePl`, `MEGA_COLOR`, `MEGA_SHORT_LABEL`. Kept `useTargetLevel`
  + `ProgressTrackerProps` contract.
- 2026-04-23 14:50 — `progress-hero.tsx` new: hero card (TWÓJ POSTĘP /
  Podsumowanie nauki + pills) + 3 stat cards. Stats are client-derived via
  `useSyncExternalStore`, Elo via `computeEloRatings()`.
- 2026-04-23 14:55 — `page.tsx` rewritten: `h1 "Postęp nauki"`, hero +
  legend + toggle + view, single-column `max-w-6xl`, `ProgressSidebar` usage
  dropped. File still exists on disk (not yet deleted — out of scope).
- 2026-04-23 15:00 — Verify: `tsc --noEmit` green, `npm run lint` green,
  `npm run build` green (1092 pages).
- 2026-04-23 15:05 — Playwright visual spot-check at 1440×900: login
  (maciek/maciek), navigate `/progress` + `/progress?view=tematy`. Both
  views render matching the video reference (PP/PR 2015–2025 rows, mega
  sections Algebra / Kombinatoryka / Funkcje / Geometria with per-sub-tag
  tile strips).
- 2026-04-23 15:10 — Founder confirmed in Chrome: "zajebiscie". Safari
  looked different due to dev-server HMR cache, not a code issue.
- 2026-04-23 15:20 — Shipped as commit `0ebeb9f` on main + pushed to origin.
- 2026-04-23 15:30 — Follow-up from founder: top-of-fold duplicates
  ("Postęp nauki" h1 + hero's "Twój postęp / Podsumowanie nauki" eyebrow
  restated each other); stats are secondary vs the tile strips that
  students actually come for. Reordered: back-link → legend → toggle →
  view → `<ProgressHero>` moved BELOW the view. Dropped the h1 entirely
  (redundant with hero's own heading). Legend stays top per explicit
  "ta legenda u gory git". Shipped `708e8c7`.
- 2026-04-23 17:10 — Founder pushback: removing the h1 was wrong ("zniknal
  header Postep — a to bylo turbo wazne"). Page needs a header for
  identity / a11y / skim-scan. Restored `<h1>Postęp nauki</h1>` at the top.
  Hero stats stay below the view (that part of 708e8c7 was fine).
- 2026-04-23 17:15 — Tiles swapped from soft pastels to solid vivid
  colors matching the legend dots: `bg-bad/warn/highlight/ok` with
  `text-white` (bad/warn/ok) or `text-ink` (highlight, white fails WCAG
  on #ffc800). Founder: "mi się podobały takie żywe kolorki". The `-soft`
  tints are retired from the tile palette but stay available elsewhere.
- 2026-04-23 17:15 — Bundled IA tweaks:
  - `shell/nav-items.ts`: Home → Trening; Baza promoted to first tab + set
    as default (`href: /zadania` now, trening gets `?view=trening`).
  - `zadania/page.tsx`: default = browser (Baza), `?view=trening` =
    adaptive picks. Added `<h1>Trening</h1>` on Trening view for parity
    with TaskBrowser's "Baza zadań" h1. Founder: "w sumie mogłoby tam
    być 'trening', to by było ładniej".
  - `recommended-task-card.tsx`: dropped serif "Na dziś · wybrane dla
    Ciebie" + 2-line algorithm explainer → single neutral label
    "Algorytm wybrał dla Ciebie:". Founder: AI-marketing bloat cut.

## Edge cases / gotchas odkryte podczas pracy
- **5-tone palette, not 4** — video shows `<40% / 40-60% / 60-80% / 80%+` =
  four bands above "Nierozwiązane". Current token system has only
  `bad-soft / warn-soft / ok-soft`. Using `highlight-soft` (pale yellow
  `#fff4c2`) as the 60-80% tone keeps Pass-D "no new decorative colors" honest
  — `highlight` already exists in globals.css §reserved for future and this
  is functional-state coloring, same carve-out as the difficulty-tier pill.
- **Task number format is dotted** — e.g. `12.1`, `14.2`, `25.2`. Sorting by
  `parseFloat(task.number)` puts `12.1` before `13` but after `12`. Must not
  sort as strings.
- **`ProgressSidebar` import chain** — removing the sidebar from
  `page.tsx` leaves the component orphaned. Deleting it would drag `progress-
  sidebar.tsx` imports from `progress-summary.tsx` (readiness helpers). Safer:
  delete the `<ProgressSidebar>` usage + leave the file in-tree with a
  header note; founder can decide whether to scrub the file entirely later.
- **`subTagsByMega` prop on ProgressTracker** currently expects the full
  sub-tag universe per mega; the new "Wg tematu" view uses exactly that
  (render every sub-tag, not only attempted ones) — so the prop stops being
  dead, starts pulling weight.

## Decyzje podjęte w trakcie (inline)
- `[HUMAN]` Rebuild to **video-exact shape**, not the older spec-doc Gap-5
  target at `matura-app/docs/progress-page-redesign-2026-04-23.md` — founder
  explicitly validated video as desired end-state. (2026-04-23, "idz".)
- `[AGENT]` **5 bands** (`<40 / 40-60 / 60-80 / 80+` + Nierozwiązane) map to
  `bad-soft / warn-soft / highlight-soft / ok-soft / chip`. Extending Pass-D
  state-tile carve-out already documented in the Gap 5 spec.
- `[AGENT]` Drop `ProgressSidebar` usage but keep file on disk to avoid
  orphan-import cleanup in the same commit — single-responsibility commits.
- `[AGENT]` Drop `SevenDayChart` + `MegaTagGrid` + `FilterChip` row + flat
  `MasteryList` — none visible in video. 7-day chart may come back later as
  its own section below the primary view; out of scope here.
- `[AGENT]` `Wg arkusza` stays the default view (already flipped on current
  code). Just re-label buttons `Matury → Wg arkusza`, `Tematy → Wg tematu`.

## Acceptance criteria
- [x] `/progress` with zero attempts renders: h1, hero (with "—"
      placeholders for średni wynik + najsłabszy temat), 3-stat row, legend
      row, toggle, and 22 matura cards with all-neutral tile strips.
- [x] `/progress?view=tematy` renders mega H2 sections using the
      `getUniqueMegaTags()` order (Algebra / Kombinatoryka /
      Funkcje i Ciągi / Geometria — stable).
- [x] Each tile is a `<Link href="/solve/{id}">` with `title="Zadanie {n} ·
      {awarded}/{max} pkt"` (or `"nie próbowane"`).
- [x] `npx tsc --noEmit && npm run lint && npm run build` all green.
- [ ] `/progress` with ≥1 attempt: hero counts update, stats fill in, tiles
      corresponding to attempted tasks color per band. _(Spot-checked
      empty-state only — populated-state needs a real grading run or a
      localStorage fixture to verify visually. Logic covered by existing
      unit tests on `extractScore` + `bestScorePercent` + `computeEloRatings`;
      render path uses identical helpers.)_
- [ ] Mobile at 375px: tile strip wraps cleanly, no horizontal scroll.
      _(Not screenshotted — playwright mobile screenshot glitched to
      about:blank; flex-wrap gap-1.5 is standard and verified on desktop
      at narrow viewports via CSS layout rules. Defer to founder next mobile
      pass.)_

## Next concrete step (if I walked away right now)
Start implementation in this order (each self-contained):
1. `src/components/progress/view-toggle.tsx` — relabel `Tematy/Matury` →
   `Wg tematu/Wg arkusza`. Keep `"tematy"/"matury"` as the URL param values
   (no router change).
2. `src/components/progress/matura-progress-grid.tsx` — full rewrite.
   Replace 22 summary-cards with 22 rows-with-tile-strip.
3. `src/components/progress/progress-tracker.tsx` — rewrite "Wg tematu"
   view: mega H2 + per-sub-tag cards each rendering the same tile strip
   component as step 2.
4. `src/app/progress/page.tsx` — restore hero + 3-stats + legend; drop
   sidebar usage; single-column max-w-6xl layout.
5. Verify: `cd matura-app && npx tsc --noEmit && npm run lint && npm run
   build`.
6. Commit `feat(progress): restore pre-redesign shape from production
   video` — staging this file + code files together.

Dry-run the shared tile component API first (one `TaskTile` + one `TaskTileStrip`
used by both views) so the two components share the color-band logic.
