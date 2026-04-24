---
id: 2026-04-23-public-ia-bloat-cut
status: active
priority: P0
created: 2026-04-23
updated: 2026-04-23
blocks: [landing-page, launch]
blocked-by: []
owner: —
---

# Public-first IA restructure + bloat cut

## Cel
Anonymous visitor at `matura.algoacademy.pl/` lands directly on the task
base (browse + filter + pick task + see full content + rubryka + answer
key) with zero login wall. Only `/solve/[id]` ("Sprawdź AI") gates behind
login. Every user-visible surface re-audited against Radek's "liczba
informacji przytłacza" — each field, widget, and section justifies its
pixel or is removed. `/progress` restored to the pre-redesign "zajebiście"
shape (founder flagged regression 2026-04-24).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

**External signal (strong):** Radek round-2 feedback 2026-04-24:
> "zadania chcemy mieć wyświetlane bezpośrednio na stronie, pokazałem
> tą stronkę kilku osobom i wszystkie mówiły to samo"
> "design jest ładny, ale liczba informacji przytłacza. Wyrzućmy
> wszystkie info, które nie daje wartości dla użytkownika"

Multi-person convergent feedback = product-market fit signal we cannot
ignore pre-launch. Currently `/` is a countdown landing behind which
`/zadania` hides; tire-kickers never see the product. Discovery + SEO
story is broken (search engines index the ascetic countdown, not 541
tasks). Panic-studying student lands on `/`, sees countdown + "Zaloguj
się", bounces.

**Internal signal (compounding):**
- 32-bół UX audit (`matura-app/docs/ux-audit-2026-04-22.md`) already
  catalogued `/`, `/zadania`, `/solve`, task-detail, `/progress`. Many
  fixed; top-pattern remaining = "dashboard reflex" (home tries to be
  landing + dashboard + cockpit simultaneously).
- `/progress` regression: founder 2026-04-24 — old `/progress` was
  "zajebiście", current version regressed. Recording on Desktop
  `Screen Recording 2026-04-23 at 13.37.22.mov` (local-only) = ground truth.
- `/stats` = suspect phantom page; `/profil` = placeholder; `/login` =
  dev-stub 3-user hardcode. All need a launch-time story (kill, gate,
  or SSO-wait).

**Market window constraint:** panic-study peak late April 2026, exam May
5 PP / May 11 PR. This restructure is blocking landing-page task because
`/` semantic changes — can't wire landing CTA into a `/zadania` that
doesn't exist as a public destination yet.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-23 — task file created after founder ask "zadania na
  stronie + cut bloat + use design reviewer, think carefully". Brainstorming
  skill invoked. Q1 (shape of anon experience) resolved: **Shape A
  `[HUMAN]`** — browse + task detail + rubryka + answer key public; only
  `/solve/[id]` gated. Founder follow-up: "reszta widoczna od razu" →
  no lazy reveal of task content for anon; everything on task-detail
  visible, only AI grading button gated. Next: Q2 (scope of bloat cut)
  + spawn design-ux + product-designer agents for parallel plan doc.
- 2026-04-24 — **Nav-label clarity pass (part of clutter cut, pre-public).**
  `[HUMAN]` founder proposed specific wording. Applied Krug "Don't Make Me
  Think" consistency + self-evidence to the 4 nav destinations in
  `src/components/shell/nav-items.ts`:
  - `"Baza"` → `"Baza zadań"` — removed ambiguity ("database"? "base camp"?);
    matches existing task-browser H1 (`task-browser.tsx:608`) which already
    said "Baza zadań" — the nav was the outlier.
  - `"Trening"` → `"Ćwicz"` — imperative verb ("do this") over abstract noun
    ("this is a thing"). Tells the user the action, not the concept.
  - `"Postęp"` → `"Postępy"` — plural matches what the page actually renders
    (matura-grid + per-tag mastery = multiple metrics, not a single status).
  - Consistency follow-on (founder flagged mid-edit "header giga dziwny"):
    `/zadania?view=trening` H1 `"Trening"` → `"Ćwicz"`
    (`src/app/zadania/page.tsx:71`); `/progress` H1 `"Postęp nauki"` →
    `"Postępy"` (`src/app/progress/page.tsx:49`); worst-topics-widget link
    `"Postęp →"` → `"Postępy →"`
    (`src/components/task-browser/worst-topics-widget.tsx:150`).
    Krug chapter 6 "name things consistently": nav click → landing H1 →
    any cross-link must all read the same way.
  Kept out of scope (deliberate): internal `id: "trening"` + URL param
  `?view=trening` + `TreningView` component name — all dev-only, changing
  them trades UX-zero for bookmark break + churn. Historical code comment
  in `zadania/page.tsx:14` referencing `"Home" / "Baza"` left as-is (it
  documents a past decision, not current state). One link NOT touched:
  `profil/page.tsx:56` "Postęp i tematy" — describes destination content,
  not nav; felt like a different register decision (keep or shift to
  "Postępy i tematy"?) — flagged to founder, pending.
  Next in this thread: PP/PR natural-language naming research (founder
  flagged inconsistent mix of "Podstawa/Rozszerzenie" vs "Podstawowa/
  Rozszerzona" vs "matura podstawowa/rozszerzona" across the app — want
  to standardise on whatever students actually say).
- 2026-04-24 — **PP/PR register normalization (3-register rule,
  `[HUMAN]` approved).** Research synthesis (forum + blog corpus):
  Polish students use three live registers, one per context — picking
  a single "winner" flattens natural speech into stilted repetition, so
  rule is contextual, not absolute:
  - **filter pills + compact chips:** `"Podstawa"` / `"Rozszerzenie"`
    (paired noun — "między podstawą a rozszerzeniem").
  - **countdown / profile / "the exam on date X":** `"Matura
    podstawowa"` / `"Matura rozszerzona"` (natural speech — "matura
    rozszerzona jest 11 maja"). Replaces the CKE-register "Poziom
    podstawowy" which no student actually says conversationally.
  - **dense stats cells (`2025 PP`):** `PP` / `PR` (abbrev only when
    paired with year or code).
  Sites changed: `app/page.tsx:70,79` (public landing — founder approved
  wording verbatim); `profil/page.tsx:37`; `shell/sidebar-countdown.tsx:47`;
  `task-browser.tsx:515` (dropped the `"(PP)"/"(PR)"` hybrid suffix on
  the level filter-pill — pill stands alone, abbrev was clutter at pill
  size). `filter-bar.tsx:148-149` + `recommended-task-card.tsx:163-164`
  already used the short noun form — kept. `LEVEL_LABELS` in
  `task-presentation.ts` kept as `"PP"`/`"PR"` (it's the dense-cell
  register, has legitimate callers). No helper constants added for the
  long form — 3 sites = YAGNI.
- 2026-04-24 — **Open questions raised by founder during this session
  (queued for next commits, not yet implemented):**
  - **Baza zadań cold-visit defaults.** Founder: "zadania z 2025
    posortowane po kolejności, default PP — żeby pierwsze wejście w
    bazę zachęcało do robienia czegoś." → plan: seed `level=PP` +
    `year=<latest>` when URL has zero params; existing conditional
    already gives `sort=number asc` once year is set. Honor explicit
    URL params as-is.
  - **Sort rule: closed-before-open, categorically.** Founder strong:
    "niedorzeczne, że najprostsze niby nie są zamknięte — one ABSOLUTNIE
    zawsze są prostsze." → plan: when `sortKey === "difficulty"`,
    primary key = task_type ordinal (closed_abcd=0, closed_tf=1, open=2);
    direction applies to both primary + secondary. Rationale: even the
    easiest open task demands written work (commitment cost) while
    closed ABCD = guess-and-verify (low psychological barrier).
    `difficulty_rating` alone is type-blind, which is the bug.
  - **PP/PR level toggle visible on /progress.** Founder: "w Postępy
    absolutnie powinno być też switch podstawa / rozszerzenie." → plan:
    new `<LevelFilterToggle>` styled to match existing
    `<ProgressViewToggle>` (Pass D tokens: `rounded-pill border-border
    bg-surface`, active `bg-ink text-surface`); writes the shared
    `matura:target-level` localStorage key which existing components
    already read via `useTargetLevel`. No cross-component plumbing
    required.
- 2026-04-24 — **Commit G in-flight: filter bloat cut.** Founder
  live-reaction: "STRASZLIWIE NIEMOZLIWIE WRECZ MNIE WKURWIA TA BAZA
  DANYCH FILTRY" + listed visible offenders: "Temat: Najpierw wybierz
  Dział / Podstawa / Rok 2025 / Wyczyść wszystkie." Subsequent
  clarifications:
  1. **Dział UI is low-value, high-bloat** — founder confirms rarely
     selected by actual users. Kill the UI, keep URL param honor
     (deep-links from dashboard widgets still work).
  2. **Search bar is "basically useless without content indexing"** —
     keep visible but mark as CRITICAL pre-launch TODO on the haystack
     construction. Currently matches only metadata (number/title/tags/
     year/level/type); student searching for "kwadratowa" finds
     nothing because task.title is usually just "Zadanie 1".
  3. **Active-filter-pills row is redundant** — "i mean those badges
     of actualy selected ones" — the Poziom segmented + Rok select
     already show their own selection state. "Just one reset button
     or sth no big deal" → one inline "Wyczyść filtry" button when
     user-modified filters exist.
  4. **Dział returns after search gets full-text indexing** —
     founder: "i future add ten dzial wlasnie."

  **Bug discovered mid-edit:** `navigateSearchParams` treats
  `value === "all"` as "delete the URL param". With my 2026-04-24
  cold-visit defaults (level cold-default = `"PP"`), clicking
  "Wszystkie" on Poziom deletes the URL param, which falls through
  to cold-default `"PP"` on re-parse → the "Podstawa" pill
  re-highlights. User intent ("show all levels") is silently
  reversed. Fix: for level + year (the only params whose cold default
  isn't `"all"`), write the param explicitly when user picks "all"
  instead of deleting. Other params (mega_tag, sub_tag, task_type,
  attempt_status) have `"all"` as their cold default, so the
  delete-on-`"all"` behavior stays correct for them.

  **Files touched so far (uncommitted):**
  - `filter-bar.tsx` — dropped Dział chip row + `megaTag`/`megaTags`/
    `onMegaChange` props + `formatMegaTag` import + `MegaFilter`
    type; unlocked Temat (no more "Najpierw wybierz Dział" gate);
    added inline "Wyczyść filtry" button on the Trudność/Rok row
    (shows only when `hasActiveFilters`); fixed search placeholder
    "Szukaj numeru lub treści…" → "Szukaj zadania (numer, dział,
    temat)…" (honest about what's indexed); rewrote the big
    top-of-file TODO block to reflect the new direction + note that
    the 2026-04-23 redesign plan is superseded.
  - `filter-panel.tsx` (mobile) — dropped Dział FilterGroup; Temat
    already ungated by `availableSubTags.length > 0` so it
    auto-unlocks.

  **task-browser.tsx edits shipped in working tree:**
  - Dropped `ActiveFilterPills` import + its `<ActiveFilterPills>`
    render at the old line 668 + the entire `activePills[]`
    construction block (was 60+ lines).
  - Fixed `navigateSearchParams` cold-default bug: for `level` +
    `year`, writing `"all"` now writes the param explicitly
    (because "all" ≠ their cold default of "PP"/latest). For
    mega_tag/sub_tag/task_type/attempt_status, `"all"` still
    deletes the param because "all" IS their cold default. Dodges
    the "click Wszystkie → falls back to Podstawa" round-trip.
  - `hasActiveFilters` now counts URL presence for level + year
    (`isLevelFilter(searchParams.get("level"))` etc.) instead of
    value-difference — so cold-visit arrival with level="PP",
    year="2025" reads as NOT-active (hides the reset button),
    while explicit `?level=all` reads as active.
  - Dropped `megaTags` + `onMegaChange` + dummy `megaTag` props
    from `<FilterBar>` invocation; added `hasActiveFilters` +
    `onResetFilters={clearFilters}` pass-through.
  - Added CRITICAL TODO comment (30 lines) on the search haystack
    construction explaining why full-text indexing of
    `task.statement` + `task.grading_rubric` is a pre-launch
    must-do, with user-impact quote + Dział-filter companion
    plan.

  **Ready to commit.** tsc + lint + build all green. Also cleaned
  up cascade dead-code warnings in `filter-panel.tsx` (dropped
  `formatMegaTag`/`Chip` imports, `megaTags`/`megaTag` props, local
  `ChipButton` helper) and `task-browser.tsx` (`setRatingRange`
  helper) — all only used by the deleted Dział/activePills
  surfaces, so pruning them keeps the file intent clear.
- 2026-04-24 — **Commit H in-flight: filter row layout + default
  sort + H1 polish** (follow-on to Commit G).
  - **Row order flip:** `[Trudność] [Rok]` / `[Temat]` (two rows) →
    `[Rok] [Temat] [Trudność] [Wyczyść]` on a single line
    (`filter-bar.tsx`). Founder direct ask for one-line compactness;
    `flex flex-wrap` still handles narrow viewports gracefully.
  - **Default sort flip:** cold-visit now defaults to
    `sort=difficulty asc` (easiest-first) instead of `number asc`,
    pairing with the closed-before-open rule to put ABCD/TF before
    opens regardless of raw rating. When the user EXPLICITLY picks
    a year in URL (`?year=2023`), default flips to `number asc`
    (walk-the-arkusz semantics). Distinction hinges on
    `yearExplicit = searchParams.get("year") !== null` — cold
    visit has a seeded latest-year value but no URL param, so
    arrives on difficulty-asc; deliberate `?year=X` click gets
    number-asc.
  - **H1 polish:** `Baza zadań` font-size 26/28px → 22/24px.
    Founder: "minimalnie wezszy bym header dal, mogloby pomoc z
    przejrzystoscia". Gives visual weight to the filter row + task
    list underneath.
  - Dropped unused `yearSelected` local (its only caller was the
    old conditional default-sort branch).
  tsc + lint + build all green.

- 2026-04-24 — **Commit F shipped: "Algorytm wybrał dla Ciebie" →
  "Wybrane dla Ciebie"** (`recommended-task-card.tsx:130`). Founder
  weighed 3 options: current (colon + "Algorytm" = AI-marketing-slop),
  "Wybrane dla Ciebie na dzisiaj" (temporal promise the recommender
  doesn't actually keep — it's Elo + weak-topics, not date-scoped),
  "Zadania, które Cię rozwiną" (motivational but overclaims; teacher-
  speak). Pareto pick: **"Wybrane dla Ciebie"** — warm passive voice,
  no temporal promise, drops `algorytm` word per existing comment flag,
  and exactly matches `solve-task-shell.tsx:1858` "Następne zadanie —
  wybrane dla Ciebie" so both recommend-surfaces share language.
- 2026-04-24 — **Commit E shipped: "Obie" → "Wszystkie" (level-filter
  label consistency) + filter-bar switched to noun form per 3-register
  rule.** Founder caught "Obie" vs "Wszystkie" inconsistency live across
  adjacent surfaces: `recommended-task-card.tsx` said `Podstawa /
  Rozszerzenie / Obie`, the new `level-toggle.tsx` said
  `Wszystkie / Podstawa / Rozszerzenie`. Normalized to **"Wszystkie"**
  — it's the house word for "all" across 7+ other filters (year,
  topic, typ zadania, trudność, dział); "Obie" was the outlier in 2
  level pickers. Also flipped `filter-bar.tsx:147-149` from
  `short: "Obie"/"PP"/"PR"` display to full noun labels
  (`Wszystkie / Podstawa / Rozszerzenie`) — the `short` field was a
  space-saving hack that broke the 3-register rule (filter pills =
  short noun form, not abbrev). Dropped `title` tooltip since button
  now shows the full label. `next-task-button.tsx` intentionally NOT
  touched — it still uses `Wszystkie / PP / PR` + Pass D-forbidden
  `bg-zinc-*` tokens; fixing labels there alone would mask the real
  legacy-styling migration task.
- 2026-04-24 — **Commit D shipped: matura cards clickable (parity with
  topic cards).** Founder noticed asymmetry: Wg-tematu sub-tag cards in
  `progress-tracker.tsx:155-172` already link to
  `/zadania?mega_tag=X&sub_tag=Y`, but Wg-arkusza matura cards in
  `matura-progress-grid.tsx` left the header as a plain `<h3>`. Clicking
  "Algebra liniowa" filtered the baza; clicking "PP 2025" did nothing.
  Fix: wrap the card header (h3 + solved/total counter) in a Next
  `<Link>` to `/zadania?level=<LVL>&year=<YR>`, matching the topic
  card's hover + focus-ring pattern exactly. Task tiles inside the card
  keep linking to `/solve/[id]` (direct-to-attempt shortcut preserved —
  the two click targets are intentionally different granularities: card
  = "show me all tasks in this arkusz"; tile = "let me redo THIS one").
  Keeps the dense-cell `PP 2025` register per the 3-register rule
  (not a natural-language hero context).
- 2026-04-24 — **Commit C shipped: visible PP/PR toggle on /progress.**
  New `<LevelFilterToggle>` at `components/progress/level-toggle.tsx`
  — styled as a peer to `<ProgressViewToggle>` (Pass D tokens:
  `rounded-pill border-border bg-surface p-0.5`, active
  `bg-ink text-surface`). Reads via the existing exported
  `useTargetLevel` hook from `progress-tracker.tsx`; writes to the same
  shared `matura:target-level` localStorage key that the home +
  Ćwicz recommender also read. Synthesizes a `StorageEvent` on write so
  same-tab consumers (`MaturaProgressGrid`, `ProgressTracker`,
  `ProgressHero`) react immediately without needing a cross-tab round
  trip. Mounted at `/progress` inside a `flex flex-wrap gap-3` row
  alongside the existing view toggle — both are filter dimensions,
  two-per-row on wide, stacks on mobile. Intentionally did NOT extract
  a shared `<LevelToggle>` to replace the legacy inline pickers in
  `next-task-button.tsx` + `recommended-task-card.tsx` (they use
  Pass D-forbidden `bg-zinc-*` tokens per the design spec kill-list,
  which is a separate migration — YAGNI today).
- 2026-04-24 — **Commit B shipped: Baza cold-visit defaults +
  closed-before-open in difficulty-asc sort** (`task-browser.tsx`).
  - Level fallback: `"all"` → `"PP"`. Year fallback: `"all"` →
    `String(years[years.length - 1])` (latest available, dynamic).
    `yearSelected=true` on cold visit → existing conditional below
    gives `sort=number asc`, so the visitor lands on latest PP arkusz
    in natural 1 → N order. Clear-filters still resets to `"all"` for
    both (the button's literal label). Bookmarks + share links with
    explicit `?level=...` / `?year=...` are honored verbatim.
  - `compareTasks` difficulty branch: new
    `TASK_TYPE_DIFFICULTY_ORDINAL` record (abcd=0, tf=1, open=2). When
    `sortKey === "difficulty"` AND `sortDir === "asc"` AND types
    differ → primary key is the ordinal diff. All other cases (same
    type in asc, or any desc direction) → primary key is the raw
    rating diff. Direction multiplier at line 209 applies uniformly.
  - Key design choice: **asc-only** categorical rule. `desc` ("hardest
    first") stays rating-pure, because a high-rating closed_tf CAN be
    the single hardest task — burying it under every open task would
    break the mental model of "show me the hardest single task". Easiest-
    first is a pedagogical query (type dominates); hardest-first is a
    numerical query (rating dominates). Explained in the code comment
    above the ordinal map.

## Edge cases / gotchas odkryte podczas pracy

- **Middleware flip affects static build:** `/task/[id]` has
  `dynamicParams = false` + 541 × 2 routes pre-rendered. Making them
  public (remove from protected matcher) also means they ship as static
  HTML to anon users → keep an eye on `generateStaticParams` behaviour
  when the auth gate is removed. Probably fine (the gate was middleware,
  not server-component-level), but worth a smoke test.
- **Dashboard widgets (`RecommendedTaskCard`, `WorstTopicsWidget`) are
  per-user by construction** — both read `loadAttempts()` from
  localStorage. Anon user = empty state. Need explicit decision: show as
  "empty + sign in to personalize" slot, or hide entirely on anon surface.
- **`/zadania?view=home` vs `view=browser` was decided 2026-04-23** to
  collapse into single `/zadania` route with `?view=` param. If `/`
  becomes the task browser, the `?view=home` dashboard view may have no
  home (no page to live on). Resolve alongside scope decision.
- **Cookie-auth stub allows 3 hardcoded users.** "Login wall" today =
  redirect to `/login` with form that accepts `radek/maciek/maja`. Before
  Radek's SSO ships, the login wall on `/solve` is a dev-stub. Need
  launch-time decision: does the login button say "Zaloguj przez
  algoacademy.pl — wkrótce"? Or redirect to a "Coming soon, notify me"
  email capture? Or hard-block with "Konto będzie dostępne [data]"?
- **Progress-page restore has a watch-out bug in old version** —
  founder: "tamte % liczby zielone były źle policzone bo liczyły
  punktację a nie % zrobionych zadań wszystkich" (pain #29 in audit).
  Restore must use `solved_tasks_count / total_tasks_in_subtag`, not
  `awarded_points_sum / max_points_sum`.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` **Shape A — grading gated, everything else public** (2026-04-23,
  founder chat). Browse + task detail + rubryka + answer key all public
  for anon users. Only "Sprawdź AI" (`/solve/[id]` + `/api/grade`) behind
  login. Rationale: maximize discovery/SEO + zero tire-kicker cost on
  LLM + forces intent-to-prepare users through SSO → email capture for
  outbound launch comms. Shape B (freemium anon gradings) deferred
  post-launch once SSO + monitoring prove safe.
- `[HUMAN]` **Task detail is fully visible to anon — nothing lazy-revealed**
  (2026-04-23, founder: "a reszta widoczna od razu"). Rubryka + answer
  key NOT behind "attempt first" gate on anon surface; the reveal-after-
  attempt pattern only makes sense once there's an attempt tracker,
  which requires login. For anon = show everything so they see the
  product's content density.

## Acceptance criteria

_Pending scope decision (Q2) — will be filled out after design review
spawns plan doc. Placeholder checkboxes for direction:_

- [ ] Anonymous visitor at `/` sees the task browser (layout TBD — pure
      table, hero+table, or other — pending design review)
- [ ] `/task/[id]` fully visible for anon (rubryka, answer key,
      metadata); "Sprawdź AI" button visibly replaced with "Zaloguj,
      żeby sprawdzić AI" for anon
- [ ] `/solve/[id]` + `/progress` + `/profil` remain auth-gated
- [ ] `middleware.ts` `PUBLIC_PATHS` reflects the change
- [ ] Every remaining user-visible surface passes "each field earns its
      pixel" re-audit (scope: TBD in Q2)
- [ ] `/progress` restored to pre-regression shape (matura-grid + proper
      sub-tag mastery formula)
- [ ] `/stats` / `/profil` / `/login` each have a launch-time story
      (kill, gate, SSO-stub)
- [ ] Brand-playbook audit score attached to the plan doc BEFORE any
      public-page copy change lands on main (public-page approval gate)
- [ ] User (devs@algoacademy.pl) approved the plan doc in-chat before
      implementation starts

## Next concrete step (if I walked away right now)

1. Resolve Q2 — scope of bloat cut (IA-only vs IA+top-3-pages vs full
   re-audit). Ask founder, capture answer with [HUMAN] tag.
2. Offer visual companion per brainstorming skill (next question will be
   layout — hero above browser vs pure browser + slim header vs hybrid —
   that's the "show me a picture" moment).
3. Spawn `design-ux` + `product-designer` agents in parallel with crisp
   brief: (a) Shape A locked, (b) scope from Q2, (c) restore /progress
   reference + audit doc links, (d) brand-playbook rubric. Have them
   produce independent plan docs, synthesize into single proposal at
   `docs/tasks/active/2026-04-23-public-ia-bloat-cut-plan.md`.
4. Founder reviews synthesized plan doc. Only after approval → code
   (public-page approval gate enforces).

## Open questions / needs user input

- **Q2 — scope of bloat cut:** IA-only (just `/` ↔ `/zadania` + gate
  `/solve`), IA + top-3 worst-pain pages (dashboard widgets, `/progress`
  restore, phantom cleanup), or full app-wide "every field earns pixel"
  re-audit across all 5 audited surfaces? Scope drives timeline.
- **Login CTA wording pre-SSO.** While Radek's SSO is still on a
  sibling branch, what does the login wall on `/solve/[id]` say?
  Options: "Zaloguj przez algoacademy.pl — wkrótce" (honest, might
  trigger bounce), "Zapisz się na powiadomienie o starcie" (collects
  email, no real auth), or temporary dev-stub with 3-user login form
  shipped (fast but looks unfinished). Decide before commit.
- **Countdown on public surface.** Current `/` has PP (May 5) + PR
  (May 11) countdowns as hero. If `/` = task browser, does the countdown
  move to a thin strip above the browser, into the sidebar only, disappear
  entirely, or live as a collapsible accent? Radek's "info-overwhelm
  trim" pressure suggests minimal.
- **Dashboard widgets fate.** `RecommendedTaskCard` + `WorstTopicsWidget`
  are per-user signal — empty for anon. Three options: (a) hide entirely
  on anon surface, show only after login; (b) show as "sign in to
  personalize" sell slots; (c) kill both because Radek's bloat cut
  demands less, not more. Related: if / = pure task browser, these
  widgets might not belong anywhere in anon IA.

## Research / sources actually used

- `matura-app/docs/ux-audit-2026-04-22.md` — 32 bóle walkthrough + 9 PR
  clusters + 4 meta-patterns
- `docs/product-backlog.md` § Radek's round-2 strategic feedback
  (2026-04-24) + § Progress tracking regression vs pre-branch main
- `docs/state/current.md` — current in-flight + locked decisions
  (freemium 30/acct, rate limit 30 req/h/IP, Sonnet 4.6 default)
- `matura-app/src/middleware.ts` — current PUBLIC_PATHS shape
- `matura-app/src/app/layout.tsx` — cookie-gated shell rendering
- `matura-app/src/components/shell/nav-items.ts` — Home/Baza/Postęp/Profil
  global nav + matchers
- `matura-app/src/app/zadania/page.tsx` — `?view=home` vs `?view=browser`
  split
- `matura-app/src/components/task-browser/recommended-task-card.tsx`,
  `worst-topics-widget.tsx` — per-user widgets that break on anon
