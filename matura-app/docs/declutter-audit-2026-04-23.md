# Declutter audit — 2026-04-23

**Scope:** every student-facing surface in `matura-app`. Founder trigger:
`"Zadanie 9 Zadanie 9 (0–4) Dany jest..."` — the `title` field from the
scraper is rendered raw and already contains the `Zadanie N. (0–M)`
prefix, which the app then stamps a second chip/label on top of. That one
pattern repeats on 5+ surfaces. This audit walks every page through the
same lens.

**Method:** Krug DMMT §3 (each word must earn its pixel), Miller's Law
(chunks), Norman §2 (signal vs noise), Pass-D (no rainbow chrome). Prior
rounds (`ux-audit-2026-04-22.md`, `progress-page-redesign-2026-04-23.md`)
cut gamification + marketing copy; this pass is the sharper **dedup +
density** pass.

---

## 1. Executive summary

- **Top offender — `title` prefix duplication.** 541 tasks carry
  `"Zadanie N. (0–M) …"` in `title`. Every list row, card and hero stamps
  its own `Zadanie N` / `M pkt` chips *and then* prints `title` raw — so
  the student reads "Zadanie 9" + "(0–4)" twice (sometimes three times
  with the points chip). Five rendering sites. **One helper fixes it
  everywhere.**
- **Info density on the desktop task table is over the line.** 8 columns,
  every row has 2 chips + title + sub-tag + mega-tag + year + level + type
  + points + difficulty-score + difficulty-pill + CKE% — that's ~11
  glanceable elements per row. Miller-busting.
- **Eyebrows and section headers duplicate each other.** "Oceniane
  kryteria — zgodnie z rubryką CKE" lives one line above a rubric that
  references CKE in every criterion; "Następne zadanie — wybrane dla
  Ciebie" above a card that literally says "Podobny temat" / "Słabe
  miejsce". Krug §3.
- **Progress page header stack is redundant.** `MasteryLegend` runs
  5 pills at the top while tiles right below show the same colors; h1
  "Postęp nauki" + summary card eyebrow "Twój postęp" + h2
  "Podsumowanie nauki" are three labels for one idea.
- **`/login` breaks Pass-D.** `bg-stone-50`, `border-zinc-200`,
  `rounded-2xl`, `shadow-sm`, `text-red-600` — the tokenless old system
  is still live on this route. Not clutter per se, but it's the only
  page left that ignores the design system.

Estimated LOC scope for the clean cut: ~160 lines removed, 1 helper
added (~20 lines). Start point: a tiny `stripTaskPrefix()` helper in
`src/lib/task-presentation.ts` + 5 call sites.

---

## 2. Findings table

| # | Surface | File:line | What's cluttered | Why it hurts | Proposed fix | Sev | Eff | Deps |
|---|---|---|---|---|---|---|---|---|
| 1 | Desktop task table row | `task-browser.tsx:1283–1302` | `Zadanie {task.number}` chip renders, then `{task.title}` prints `"Zadanie N. (0–M) …"` raw — the N duplicates the chip, `(0–M)` duplicates the `Pkt` column. | Reader does 2× identification work. Krug §3 + Miller. | `stripTaskPrefix(task.title, task.number)` helper in `src/lib/task-presentation.ts`; render that. Drop leading `"Zadanie N. (0–M) "` + variants `"N."` / `"N. (0–M)"`. | S | S | §3 cross-cutter |
| 2 | Mobile task card | `task-browser.tsx:960–976` | Same. `task.title` renders with the prefix while the 9×9 tile already shows `task.number`. | Same as #1 on every mobile row. | Same helper. | S | XS | §3 |
| 3 | Recommended-task card | `recommended-task-card.tsx:232–242` | `task.title` prints `"Zadanie 9. (0–4) …"` AND the footer reads `"Zadanie 9 · 2024 PP"`. Points chip `{task.max_points} pkt` duplicates `(0–4)`. | Same story on the home/trening hero — worst place to duplicate. | Same helper on the serif title line. | S | XS | §3 |
| 4 | Task detail hero | `task/[id]/page.tsx:138–160` | `Zadanie {task.number}` chip + `{task.max_points} pkt` chip + `<h1>{task.title}</h1>` where h1 starts with "Zadanie 9. (0–4)". So "Zadanie 9" shows twice, "4 pkt" / "(0–4)" show twice. | Page-level heading repeats the chip beside it. | Same helper on the h1. Keep chips as-is — they are the scan anchors. | S | XS | §3 |
| 5 | Solve intro task card | `solve-task-shell.tsx:984–997` | Three chips (`Zadanie N`, `year level`, `N pkt`) + serif h2 clamped to 4 lines starting with "Zadanie N. (0–M)". | Same duplication at the moment of maximum attention (right before upload). | Same helper on the h2. | S | XS | §3 |
| 6 | Solve grading loader header | `solve-task-shell.tsx:1403–1415` | Eyebrow `"Ocenianie · zad. {task.number} · {year} {level}"` + h2 rotating text — OK; then `"Ocenianie zajmie ok. 10–15 sek"` under an H2 that says `"Odczytuję Twoje pismo…"`. The word "Ocenianie" appears twice in 4 lines. | Small but every echo adds reading tax during a wait. | Drop the duplicate: keep the h2 (it rotates and carries the info); change the eyebrow to `"zad. {N} · {year} {level}"` (no "Ocenianie" prefix). The duration line is fine. | M | XS | none |
| 7 | Solve result hero eyebrow | `solve-task-shell.tsx:1599–1604` | `"Zadanie N · YEAR LEVEL"` above the headline; the exact same identifier already showed through the full solve flow. | Useless restatement — the student knows what they submitted. | Delete the eyebrow `<div className="text-xs text-ink-muted">`. The headline ("Świetnie!" / "Dobry kierunek.") carries the peak moment cleaner. | M | XS | none |
| 8 | Solve result body "Oceniane kryteria — zgodnie z rubryką CKE" eyebrow | `solve-task-shell.tsx:1653–1655` | 11px uppercase eyebrow above the criteria list restating what the rubric already signals (and "CKE" is in the section label below inside the criterion text half the time). | Krug §3 + Pass-D "no tracking-[0.08em] eyebrow restatements". | Just render the criteria list. If a label is required for a11y, use a `<h3 className="sr-only">Kryteria oceniania</h3>`. | S | XS | none |
| 9 | Solve result "Następne zadanie — wybrane dla Ciebie" eyebrow | `solve-task-shell.tsx:1859–1861` | Eyebrow above a card whose first chip is already `"Podobny temat"` or `"Słabe miejsce"` (same semantic). | Two labels for one idea. | Delete the eyebrow. The chip on the card tells the story. | S | XS | none |
| 10 | Solve result "Szczegóły oceny" + "Szczegóły zadania" + "Historia · N prób" stack of `<details>` | `solve-task-shell.tsx:826–851, 856–922, 1681–1741` | Three collapsed sections stacked directly on top of each other, each with the same `▶`, same padding, same "summary + expander" pattern, same border. Reads like one unclear accordion that got duplicated. | Visual repetition suggests the same action three times. Jakob's Law: stack of identical `<details>` looks like nav, not content. | Merge visual chrome: share one container with hair-line dividers between summaries. Or drop "Szczegóły zadania" (the dział/wymaganie chips are re-shown from `/task/[id]`, rarely needed post-grade). Recommendation: drop "Szczegóły zadania" on the solve result — the student can tap "Wróć do zadania" for that. | M | S | none |
| 11 | Task-detail right sidebar "Statystyki CKE" duplicates meta grid | `task/[id]/page.tsx:411–444` | Sidebar renders Trudność, Zdawalność, Twoje próby. The 2×2 meta grid on the left (lines 186–246) renders Trudność, Rozwiązało, Twoje próby. Same three numbers, on the same page, within one scroll. | Two versions of the same three facts. Desktop user reads both. | Drop the sidebar "Statystyki CKE" card entirely. The sidebar already has: sticky CTA + rubric preview — that's enough. The meta grid owns the stats. | M | XS | none |
| 12 | Task-detail right sidebar "Kryteria oceniania CKE" first-3-lines preview | `task/[id]/page.tsx:449–473` | Three clamped lines with `·` bullets, followed by "Pełna rubryka w sekcji poniżej." The full rubric is in a collapsible 200px below. | "Here's a preview of the thing that's 200px away" — the preview IS the clutter. Krug §3. | Drop the sidebar rubric preview. Keep the full Collapsible on the left as the single source. | M | XS | none |
| 13 | Task-detail meta grid MetaCard padding + wrapper eyebrow `"TWOJE PRÓBY"` tracking-wider uppercase | `task/[id]/page.tsx:232–245` | Pass-D spec says "Brak ALL-CAPS eyebrów" and the MetaCard uses `text-[10px] font-semibold uppercase tracking-wider` — direct violation in a meta card that also carries a number and a caption. | Pass-D non-compliance; also burns a line of attention on a label every card repeats. | Drop `uppercase tracking-wider`. Use `text-xs text-ink-subtle`. Labels: "Dział" / "Trudność" / "Rozwiązało" / "Twoje próby" stay. | M | XS | none |
| 14 | Progress page `<MasteryLegend>` above view | `progress/page.tsx:53` + `task-tile.tsx:103–125` | 5 legend pills (Nierozwiązane / <40% / 40-60% / 60-80% / 80%+) rendered full-width above the view toggle. Every tile below shows the color + a hover title carrying the exact percent. | Legend for a glanceable tile. Users don't RTFL. Krug § "users don't read". | Move legend to a tiny `?` tooltip on the view toggle, OR drop — the hover-title already carries "`Zadanie N · {awarded}/{max} pkt`". Keep the concept accessible via an `aria-description` on the tile grid. | M | S | none |
| 15 | Progress page header stack | `progress/page.tsx:41–51` + `progress-hero.tsx:151–167` | h1 "Postęp nauki" → h2 "Podsumowanie nauki" (in hero) + eyebrow "Twój postęp" (also in hero). Three ways to say the same thing in 40vh. | Three headings = "where do I look?". Miller-busting. | `progress/page.tsx` h1 → `"Twój postęp"`. Drop `progress-hero.tsx:151–156` (eyebrow + h2); let the stat pills be the hero content. | S | XS | none |
| 16 | Progress hero right-side pills | `progress-hero.tsx:158–167` | `{solved}/{total} zadań` pill + `{solvedPercent}%` pill side-by-side. Same information: 12/541 == 2%. | Redundant encoding (Norman §2). | Keep one pill (recommend `{solved} / {total}` — the raw count is the honest signal founder wanted; "%" of 541 is always tiny pre-launch and misleading). Move `{solvedPercent}%` to a tooltip if anyone asks. | S | XS | none |
| 17 | Progress hero 3-card stat strip | `progress-hero.tsx:170–204` | "Rozwiązane {solved}/{total}", "Średni wynik", "Najsłabszy temat" — "Rozwiązane" restates the hero pill; "Średni wynik" meaning unclear (avg over attempted tasks ≠ avg of 541); "Najsłabszy temat" is a second surface for the sidebar Plan card. | Three stats, one is a dup of the above pill, one is ambiguous, one is also on sidebar. | Drop "Rozwiązane" (already in hero pill). Rename "Średni wynik" → "Średnio z prób" or delete (ambiguity > precision). Keep "Najsłabszy temat" only if Plan sidebar is deleted; else drop. | M | S | #16 |
| 18 | Sub-tag card wrapper on progress Tematy view | `progress-tracker.tsx:141–158` | Each sub-tag wrapped in a `<article>` with `rounded-md border bg-surface p-4 sm:p-5` + its own `<h3>`. With 22 sub-tags across 4 megas, that's 22 bordered cards in 4 sections. | Card-in-card density; Gestalt common-region violated by one card per sub-tag instead of one card per mega. | Replace `<article>` with a plain `<div>` — no border, no card bg, no extra padding. Sub-tag h3 is enough; the tile strip below it is the content. | M | S | none |
| 19 | `solve-task-shell.tsx:715–717` confetti toggle 🎉 emoji | `solve-task-shell.tsx:716` | Persistent `🎉`/`"konfetti wył."` toggle at the top-right of the solve page, across ALL phases (intro, result). | 1-of-1 decorative emoji that students see 10× per session. Pass-D "Emoji rare and intentional". | Move the toggle inside the confetti-celebration moment only (first-time onboarding: after first confetti, a "Wyłącz konfetti" link below the score). Don't keep it in the page nav row. | M | S | none |
| 20 | Login page | `app/login/page.tsx` (entire file) | `bg-stone-50`, `border-zinc-200`, `rounded-2xl`, `shadow-sm`, `text-red-600`, `bg-zinc-900`, `focus:ring-zinc-200`. Zero tokens. | Only page that ignores the tokenised system. Feels like a different product. | Replace with `bg-ground`, `border-border`, `rounded-md`, `text-bad`, `bg-ink text-surface`, focus `outline-accent`. 1-file rewrite, no logic change. | M | S | none |
| 21 | Grading error card mail-to body + `Zgłoś błąd` link | `solve-task-shell.tsx:1205–1222, 1280–1289` | Feedback widget shipped 2026-04-23 (recently-done). The `Zgłoś błąd` mailto in the error card now duplicates the floating feedback pill. | Two reporting channels = both get half. | Swap the mailto for a button that opens the feedback pill pre-filled with the error context. Or drop the link entirely — the feedback pill is always visible. | S | S | feedback widget wiring |
| 22 | Task attempts card empty-state | `task-attempts.tsx:211–220` | When zero attempts: renders a bordered card with uppercase eyebrow "TWOJE PRÓBY" + "Nie rozwiązano jeszcze." | Empty state should be quiet. Krug: invisible is better than filler. | Return `null` when no attempts — the 2×2 meta grid already shows "0" + "brak prób" in the Twoje próby card at the top. | S | XS | none |
| 23 | `formatSolveRate` helper unused | `task-presentation.ts:38–40` | Helper returning `"${ckePercent}% uczniów rozwiązało"`. Grep shows it's imported nowhere. | Dead code that suggests copy that no longer exists. | Delete the helper. | S | XS | none |
| 24 | Task-browser `"Pokazujesz {start}-{end} · strona N z M"` paginator + footer counter `"Pokazuje N z M zadań"` | `task-browser.tsx:1402–1410` + `735–738` | Two counters, 4 numbers total, same concept (how many tasks match), stacked in the bottom zone. | Duplicated counters at footer. Previous round moved one; the other was not removed. | Drop the footer counter at `733–739`. The paginator phrasing ("Pokazujesz 1-24 · strona 1 z 7") already answers "how many do I see". | S | XS | none |
| 25 | Rating-preset URL param still renders `"Trudność 800–2200"` fallback label | `task-browser.tsx:528–537` | When `ratingMin/Max` diverge from a preset, the active pill shows raw numbers — internal rating scale, not student-facing. | Leaks internal numbers to student. | Preset label only; if no preset match, drop the pill entirely (this code path is unreachable from UI once the select-only filter landed; it's defensive only). Or render `"Trudność: niestandardowa"` for safety. | S | XS | none |
| 26 | Landing page footer reads "541 zadań · 2015–2025" | `app/page.tsx:95–98` | Raw number count on a public page intended to sell the product. | Number without context is noise; "2015–2025" is also re-encoded elsewhere. | Leave it — founder owns landing copy per public-page gate. Flagged only for visibility; **not in scope for this audit**. | N/A | — | gated |

---

## 3. Cross-cutting patterns (extract & fix once)

### §3.1 The `title`-prefix pattern (the north-star issue)

**Occurrences:** 5 render sites (findings #1–#5). Affected files:
`task-browser.tsx` (2 sites), `recommended-task-card.tsx`,
`task/[id]/page.tsx`, `solve-task-shell.tsx`. Also feeds:
`attempts.taskTitle` (stored on save), LLM grading prompt
(`grading.ts:332, 670`) — so the raw prefix ALSO goes to the model.

**Root cause:** `title` from the scraper is
`"Zadanie N. (0–M) <treść>"`. App never strips it.

**Two possible fix locations:**

- **(a) App-side helper — recommended.** Add
  `stripTaskPrefix(title, number)` to `src/lib/task-presentation.ts`.
  O(5) call-site edits, zero migration risk, reversible. Also
  incidentally cleans the grading prompt input (fewer duplicate tokens
  to the LLM).

- **(b) Scraper-side.** Strip in `matura_scraper/extractors/*` and
  regenerate all 22 JSON files. Pro: fixes at the source; con: touches
  the data contract, risks breaking `grading_rubric`/eval snapshots,
  requires a scraper release + `npm run sync-data` + full E2E sanity +
  re-running the grading eval harness. Not worth the gate for a purely
  presentational concern.

**Decision: (a).** Scraper remains canonical raw text; app strips at
presentation. If the app ever exports a student-facing `title`
(emails, OG metadata), the helper is the single source.

**Helper sketch:**

```ts
// src/lib/task-presentation.ts
const TASK_PREFIX_RE = /^Zadanie\s+\d+(?:\.\d+)?\.?\s*(?:\(0[–-]\d+\))?\s*/;
export function stripTaskPrefix(title: string, number?: string): string {
  return title.replace(TASK_PREFIX_RE, "").trim();
}
```

Then at every call site:

```tsx
// before
{task.title}

// after
{stripTaskPrefix(task.title, task.number)}
```

### §3.2 Eyebrow-above-a-thing-that-labels-itself

Occurrences: #8, #9, #13, #15. Pattern: 11px uppercase eyebrow whose
text is the section label of the card beneath it. Pass-D already bans
`tracking-[0.22em]` eyebrows — extend the rule to "no eyebrow above a
labelled thing". Single cut per site; no helper needed.

### §3.3 Double meta (sidebar vs main) on `/task/[id]`

Occurrences: #11, #12. Right sidebar repeats stats already in the left
meta grid, plus a rubric preview pointing to the full rubric 200px
below. Cut the sidebar down to **CTA + nothing else** (or CTA + empty
space; sidebar card density on this page is Pass-D-unfriendly anyway).

### §3.4 Accordion stack pretending to be nav

Occurrence: #10 on solve-result; less severe echo on `/task/[id]`.
Three `<details>` of equal chrome, stacked, suggests "pick one" rather
than "here's optional detail". Standard fix: group into one container,
or drop the most-redundant summary.

---

## 4. Proposed first commit

**Title:** `refactor(ui): stripTaskPrefix helper + kill duplicate Zadanie-N labels`

**Why first:** 5 surfaces × 1 helper = highest-leverage single commit
against founder's explicit trigger. Touches no business logic, no
routes, no data. Reverts cleanly.

**Files touched:** 5 + 1 new helper location.

**Diff sketch:**

```ts
// src/lib/task-presentation.ts — add
const TASK_PREFIX_RE = /^Zadanie\s+\d+(?:\.\d+)?\.?\s*(?:\(0[–-]\d+\))?\s*/;

export function stripTaskPrefix(title: string): string {
  return title.replace(TASK_PREFIX_RE, "").trim();
}
```

```tsx
// src/components/task-browser/task-browser.tsx:964 (mobile card)
- <div className="line-clamp-2 text-[13px] leading-snug text-ink">
-   {task.title}
- </div>
+ <div className="line-clamp-2 text-[13px] leading-snug text-ink">
+   {stripTaskPrefix(task.title)}
+ </div>

// same file lines 1299–1302 (desktop table title cell)
- title={task.title}
- ...
- {task.title}
+ title={stripTaskPrefix(task.title)}
+ ...
+ {stripTaskPrefix(task.title)}
```

```tsx
// src/components/task-browser/recommended-task-card.tsx:232
- {task.title}
+ {stripTaskPrefix(task.title)}
```

```tsx
// src/app/task/[id]/page.tsx:159 (h1)
- {task.title}
+ {stripTaskPrefix(task.title)}
```

```tsx
// src/components/solve/solve-task-shell.tsx:996 (h2 inside SolveIntro)
- {task.title}
+ {stripTaskPrefix(task.title)}
```

**Test plan:**

- Open `/zadania` at 375px width → each row reads
  `<tile:9> <title-without-prefix> … <diff-pill>`. No "Zadanie 9"
  twice.
- Open `/task/matura_pp_2024_09` → h1 starts with `"Dany jest …"` not
  `"Zadanie 9. (0–4) Dany jest …"`. Chips to the left carry
  `Zadanie 9` + `4 pkt`.
- Open `/solve/matura_pp_2024_09` → h2 same.
- Search box: type `"zadanie"` → should still match because the helper
  only strips display output; `matchesTaskSearch` (line 143–168) reads
  `task.title` directly. Search unchanged.
- Attempts saved before the commit keep their original
  `attempt.taskTitle` in localStorage — not touched by this PR. History
  card renders `formatTimestamp` + `attempt.fileName`, not
  `attempt.taskTitle`, so no visible leftover. (If `taskTitle` is ever
  surfaced later, re-run the helper there too.)

**LOC delta:** +6 (helper), −0 (all edits are in-place), net +6.

---

## 5. Deferred / needs scraper-side cleanup

- **Ellipsis-truncated titles** (founder: "W danych aplikacji zapisany
  jest skrót treści."). ~20% of `title` fields end with `"..."`. This
  is NOT a clutter problem, it's a data problem — the app correctly
  hints at it on `/task/[id]` lines 161–166. **Scraper fix:** extend
  the title extractor beyond the line-break that currently truncates.
  Out of scope here; already tracked as STRICT TODO in
  `ux-audit-2026-04-22.md` via the "Treść urwana" pain (#18) under PR
  cluster D.
- **`statement` vs `title` field merge** — scraper schema currently
  only exposes `title` (no separate full `statement`). If fixed, the
  app can render "short title in lists, full statement on detail" and
  avoid the Collapsible dance on the task detail page. Scraper-owned.
- **`grading_rubric` duplication of `title` header** — the rubric text
  frequently begins by re-stating the task identifier. Out of the app's
  hands; scraper-side formatting issue. Do not try to regex-clean in
  the prompt builder (grading prompt is LOCKED).

---

## 6. Out of scope (deliberately untouched)

- **Pass-D tokens** — don't propose new colors, radii, or font sizes.
  One finding (#13) notes an existing Pass-D violation but the fix is
  *removing* the violating classes, not adding new ones.
- **Grading prompt** (`buildPrompt()` in `src/lib/grading.ts`) — LOCKED
  product IP. The app-side `stripTaskPrefix` helper is not applied to
  the prompt input; keep the raw `title` there. (If the LLM
  duplication is ever a problem, that's a separate prompt-eval
  decision.)
- **Route structure** (`/zadania?view=trening` vs `/trening`,
  `/progress` layout) — founder's `public-ia-bloat-cut` task owns IA.
  This audit is microcopy + density only.
- **Landing page** (`app/page.tsx`) — public-page approval gate. One
  comment flagged (finding #26) for visibility but deliberately not
  proposed.
- **Feedback widget styling** — recently shipped
  (`docs/state/current.md` Recently done 2026-04-23). Two findings
  reference it (#21) only to suggest folding a duplicate channel into
  it.
- **Progress page Matury/Tematy formula** (mastery denominator bug
  fixed 2026-04-23) — not revisited.
- **`<Confetti>` / `react-confetti` library** — works; only the toggle
  placement is in scope (finding #19).

---

## Appendix — surfaces walked and noise level

| Surface | Route | Clutter score (1–5, 5=worst) | Findings |
|---|---|---|---|
| Task browser (mobile cards) | `/zadania` | 3 | #2, #24, #25 |
| Task browser (desktop table) | `/zadania` | 4 | #1, #24 |
| Trening (recommended + worst-topics) | `/zadania?view=trening` | 2 | #3 |
| Task detail | `/task/[id]` | 4 | #4, #11, #12, #13, #22 |
| Solve intro | `/solve/[id]` | 3 | #5, #19 |
| Solve grading loader | `/solve/[id]` | 2 | #6 |
| Solve result | `/solve/[id]` | 4 | #7, #8, #9, #10, #21 |
| Progress | `/progress` | 4 | #14, #15, #16, #17, #18 |
| Login | `/login` | 3 | #20 |
| Landing | `/` | 1 | — (gated) |
| Shell (sidebar / bottom nav) | all | 1 | — |

Aggregate: **26 findings, 1 cross-cutting helper, ~160 LOC deletable**
once approved. First commit is the helper. Rest can ship as 4 coherent
micro-PRs by surface (`task-detail-dedup`, `progress-dedup`,
`solve-result-dedup`, `login-pass-d`).
