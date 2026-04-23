---
id: 2026-04-23-declutter-zadanie-prefix
status: active
priority: P1
created: 2026-04-23
updated: 2026-04-23 17:35
blocks: []
blocked-by: []
owner: claude
---

# Declutter — strip "Zadanie N. (0–M)" prefix from every rendered title

## Cel
Every visible task title across the app drops the redundant `"Zadanie N."`
and `"(0–M)"` prefix because both facts are already shown elsewhere (chip
`Zadanie {number}` + pill `{max_points} pkt`). One helper
`stripTaskPrefix()` in `src/lib/task-presentation.ts` powers the 5
render surfaces.

## Dlaczego to się robi TERAZ
Founder feedback after the UI polish round: "musimy simplify reduce
clutter reduce overwhelm usera". `"Zadanie 9 Zadanie 9 (0–4) Dany jest…"`
was the concrete trigger. First commit out of the declutter audit
(`matura-app/docs/declutter-audit-2026-04-23.md`) — highest leverage,
lowest risk, no data / route / prompt changes.

## Stan pracy
- 2026-04-23 17:25 — product-designer agent produced
  `matura-app/docs/declutter-audit-2026-04-23.md`. North-star issue:
  title-prefix duplication across 5 surfaces.
- 2026-04-23 17:30 — BEFORE screenshots captured via Playwright
  (`before-task-browser.png`, `before-task-detail.png`, `before-trening.png`).
- 2026-04-23 17:35 — Added `stripTaskPrefix()` + regex to
  `src/lib/task-presentation.ts`. Regex:
  `/^Zadanie\s+\d+(?:\.\d+)?\.?\s*(?:\(0[–-]\d+\))?\s*/`. Handles dotted
  task numbers ("14.2"), en-dash AND hyphen in the point range.
- 2026-04-23 17:35 — Applied at 5 render sites: task-browser mobile card +
  desktop table (title attr + cell), recommended-task-card, task detail h1,
  solve-task-shell intro h2.

## Edge cases / gotchas
- Search index (`matchesTaskSearch`) reads `task.title` RAW — must stay
  raw so typing "zadanie 9" still matches. Only render output strips.
- Attempts stored in localStorage use `task.title` raw via
  `attempt.taskTitle` (written in solve-task-shell lines 460, 593).
  History display currently doesn't render `attempt.taskTitle`, but IF
  we ever do, re-apply the helper at the render site — not at the
  storage site.
- Scraper-side fix would be cleaner in theory (strip on extract, write
  clean `title` to JSON). Rejected: data-contract touch to fix a pure
  presentation issue is too much blast radius for a pre-launch change.

## Acceptance criteria
- [x] `stripTaskPrefix()` added with tight regex.
- [ ] 5 render sites swapped: browser mobile, browser desktop, recommended
      card, task detail h1, solve intro h2.
- [ ] tsc + lint + build green.
- [ ] AFTER screenshots captured; founder visual review.
- [ ] Commit + push.

## Next concrete step
Finish the 2 remaining swaps (task/[id]/page.tsx h1 + solve-task-shell h2),
verify, take AFTER screenshots, commit.

## Batch #2 — same commit, broader declutter (added 2026-04-23 17:40)

Founder pushed deeper declutter pass same session:
- **Mega-tag under sub-tag in TEMAT column is dead weight** — sub-tag is
  already unique across the 25-tag universe; appending "Geometria" under
  "Planimetria" just repeats the parent H2 meaning. Dropped.
- **Rozwiązało column** — initial cut (same signal as Trudność), but
  founder reverted: "a dodaj ponownie tamto rozwiazalo % CKE zobaczymy
  jak to bd wygladac". Restored, just muted instead of bold. The raw
  % may land differently than the mapped tier label for students.
- **"Zamknięte ABCD" / "Zamknięte P/F" too verbose** — use
  `formatTaskTypeGroup` which collapses to "Zamknięte" / "Otwarte".
  Filter dropdowns still get full labels (unchanged call sites).
- **De-emphasize POZIOM / Pkt / Trudność numbers** — all were
  `font-medium`/`font-semibold` + `text-ink` which makes the eye focus
  on low-stakes info. Founder: "to takie wlasnie ze sie odroznia od
  reszty wymaga skupienia wzroku i tak sie zastanawiasz no kurcze ale
  po co skupialem ten wzrok". Swapped to `text-ink-muted`. First tried
  dropping "X / 100" Trudność number — founder vetoed
  ("strasznie golo to teraz wyglada"). Restored with muted styling.
- **Recommended cards on /zadania?view=trening** — mirror /solve/[id]
  shell's 3-badge pattern: `Zadanie N` (solid) + `YEAR LEVEL` + `M pkt`
  (neutral). Dropped "Słabe miejsce"/"Następne"/"Powtórka" label chips
  (accent border on primary keeps the weak-spot signal), dropped
  "· zamknięte"/"· otwarte" suffix, dropped meta line with sub_tag +
  "Zadanie N · YEAR LEVEL" duplicate.

Known limitation: ~54/541 tasks (10%) have sub-marker residue like
"31.2." or "0–1–" at start of the stripped title — scraper-side extract
bug, not a regex problem. Open follow-up task to audit `matura-scraper`
title extraction for sub-question markers.

### Post-review iterations (same session, 17:50+)
- Trudność gradient widened: easy → ok (green), medium → highlight
  (yellow), hard → warn (orange), extreme → custom `bg-[#8b1538]`
  (dark garnet). Founder: "od zieleni do czerwieni, b. trudne jakas
  brudna czerwien ciemna".
- Preview-only: Rok + Poziom columns merged into one "Arkusz" column
  rendering `{year} {level}`. Waiting on founder verdict — if approved,
  land in same commit; if not, revert before ship.
- Gradient remapped from logit-class to display-0-100 thresholds:
  <30 green, <70 yellow, <90 red, ≥90 dark garnet. Founder: "te latwe
  i to tak pewnie w okolicy 0-30 tylko zielone potem juz zolte, a
  gdzies od 70 czerwone".
- Matura-native title format: bold "Zadanie 13. (0–4)" as the row
  identifier. Pkt column deleted — the `(0–M)` suffix encodes max_points
  inside the identifier, which is exactly how students see it on the
  actual matura PDF. Founder: "jak kazdy szanujacy sie uczen czyta".
- Open inconsistency flagged: `PR 2025` on /progress vs `2025 PR` on
  browser. Founder wants my take + unification. Recommend level-first
  ("PR 2025") everywhere. Separate commit.
- Open: `/progress Wg arkusza` counter — `solved/total` vs
  `points/max_points`. Founder leans points (matura-native). Separate
  commit.
- Added `ProgressBar` to each matura card on /progress Wg arkusza view
  (under header, above tile strip). Accent-filled thin bar showing
  solved/total ratio. Founder: "pasek postepu... to by bylo jeszcze
  bardziej clean i zajebistsze".
- Mirrored progress bar + `{solved}/{total}` counter onto sub-tag cards
  on /progress?view=tematy. Consistency across both views per founder.
- Sub-tag card header is now a `<Link>` to
  `/zadania?mega_tag=X&sub_tag=Y` (interactive drill-down). Founder:
  "klikniecie tam sobie Potęgi pierwiastki logarytmy powinno otwierac
  baze danych z tamtym tematem wklepanym". Tiles remain separate
  `<Link>`s to /solve/{id}; avoided nested anchors by wrapping only
  the header row.
- Recommended cards on Trening switched from 3-chip identity pattern to
  matura-native inline: serif title starts with bold "Zadanie N. (0–M)"
  + stripped content. Chip row below: trudność pill + `{year} {level}`
  + sub_tag. Mirrors /zadania row shape. Founder: "moze spojnosz wieksza?"
- Task-browser column widths: Zadanie `w-96` (was auto), Temat `w-36 → w-56`.
  Shifts Arkusz closer to the title and gives long sub_tags like
  "Geometria analityczna" room without 2-line wrap. Founder:
  "nazwy zadań maja dosyc krotkie nazwy... na ta nazwe dzialu bo czasem
  nawet 2 linijki zajmuje".
- Recommended card layout restacked: chip row (trudność pill + year+level
  + sub_tag) → bold serif "Zadanie N. (0–M)" → stripped content muted.
  Founder: "clearly Zadanie nr.(punkty-) musze byc pogrubione, a tam juz
  tresc to juz mniejszym i pod spodem".
- Chip row overflow: `flex-wrap → flex-nowrap overflow-hidden`. Long
  sub_tags like "Potęgi pierwiastki logarytmy" truncate with ellipsis
  via plain span (Chip's built-in `whitespace-nowrap` blocked truncation —
  swapped to raw spans styled like neutral chips). Founder: "jak tagi
  sie mieszcza w jednej linii else jest syf".
- Browser table sort: added `topic` + `task_type` sort keys so Temat +
  Typ columns are sortable (previously `key: null`). Founder: "giga
  wkurwiajace jest to ze nie moge sortowac po tych tematach".
- Solve page title mirrors matura-native inline: bold "Zadanie N. (0–M)"
  + stripped content pod spodem. Consistency across browser row /
  recommended card / solve header.
- Sidebar countdown label "Do matury" → "Do matury zostało" (reads
  more natural in Polish as a full clause over a fragment).
