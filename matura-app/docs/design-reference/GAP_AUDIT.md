# Matura App — Gap Audit

**Last audited:** 2026-04-22 by gap-audit agent against commit `742b420` + Phase 4a (Playful re-palette).
**Branch:** `feat/ui-redesign-handoff`
**Baseline references:**
- Designer handoff: `matura-app/docs/design-reference/INVENTORY.md` (943 lines)
- Pre-redesign app: `matura-app/docs/design-reference/CURRENT_APP_INVENTORY.md` (937 lines)
- My executed plan: `matura-app/docs/design-reference/IMPLEMENTATION_PLAN.md`
- Chunk log: `matura-app/docs/UI_REDESIGN.md` (1548 lines, 9 chunks + Phase 4a)

**Purpose:** a cold inventory of what the designer's handoff prescribes that is NOT in the current app (Diff A), what the pre-redesign app had that is broken or reduced after this branch (Diff B), and the intersection that suggests features that should have been preserved continuously (Diff C). The user reads this and decides what to rebuild.

---

## Inventory accuracy note

Neither `INVENTORY.md` nor `CURRENT_APP_INVENTORY.md` is silently wrong, but **two pre-redesign features that existed in main are NOT documented in `CURRENT_APP_INVENTORY.md`**:

1. **`NextTaskButton` PP/PR/All level toggle** persisted in localStorage at key `matura:target-level`. The inventory lists the component but does not call out the level filter or the localStorage key. The redesign dropped this feature silently (see `[B-003]` below) — if the user was relying on the inventory as a baseline they'd never discover it was lost.
2. **Optional "Tok rozumowania" student-notes textarea** on the solve page. The inventory's §6 copy table lists the placeholder "Tok rozumowania, wynik, uwagi..." but doesn't flag it as a must-preserve control. The redesign keeps the `studentText` state variable and the `formData.set("studentText", …)` wiring — the textarea UI itself is gone. Dead state, no way to fill it (see `[B-004]`).

Both are included in Diff B.

Separately, `IMPLEMENTATION_PLAN.md §3` enumerated deferred scope items (full Profile, minutes/day metric, achievements, settings, dark mode, full landing, etc.) but did NOT flag: (a) pre-redesign level toggle loss, (b) student-notes textarea removal, (c) the complete absence of Chunk 3-A (landing page) from the UI_REDESIGN.md log. The log has 0-A → 3-B → 2-B → 3-C → 3-D → 3-E → Phase 4a — no 3-A entry. The landing at `/` is still the pre-redesign "under construction" countdown in commit `75d7ce0` style, untouched.

---

## 1. Diff A — Design handoff → current implementation

Everything the designer prescribed in `INVENTORY.md` that the app does not render today. Exhaustive.

### [A-001] Full marketing landing page (hero, how-it-works, killer feature, comparison, proof, pricing, FAQ, final CTA, full footer)

- **Design shows:** 10-section landing at `/` per `INVENTORY.md §3 Screen A`: sticky glass-blur nav (Jak to działa, Ocenianie, Porównanie, Cennik, FAQ + dual CTA), hero with rotated paper-card visual demo, 3-step "How It Works", 5-column killer-feature diagram + testimonial, 4-column comparison table, dark-inverse proof strip with 4 metrics, 3-tier pricing grid, 9-question FAQ accordion, final CTA with live countdown, 4-column footer.
- **Location in design:** `Landing Page.html` + `INVENTORY.md §3 Screen A` (lines 216-335).
- **Current state:** not implemented. `src/app/page.tsx` is the pre-redesign under-construction countdown page (hero headline + 3 value props + PP/PR countdowns + footer). ~100 lines total.
- **User impact:** acquisition funnel absent. No value-prop explanation, no pricing, no FAQ, no proof data, no comparison to "ChatGPT / korepetytor". Students who land and don't already know what this is bounce.
- **Why I cut it:** `IMPLEMENTATION_PLAN.md §3` listed "Landing page / — full redesign (requires user approval before commit)" as in-scope Chunk 3-A, but the Chunk 3-A log entry is absent from `UI_REDESIGN.md`. It was never implemented. Not flagged as deferred anywhere.
- **Category:** must-have-for-launch. Landing is on the pre-launch critical path per root `CLAUDE.md` ("Landing page with free-try CTA into the task browser").

### [A-002] Dashboard "SERIA / WBITE / PUNKTY" sublabel copy mismatch

- **Design shows:** per `INVENTORY.md §3 Screen B`:
  - `SERIA` → "dni z rzędu"
  - `WBITE` → "z 541 zadań" (cumulative distinct tasks ever solved)
  - `PUNKTY` → "łącznie" (cumulative)
- **Location in design:** `screens-home-list.jsx`, `INVENTORY.md §3 Screen B Polish Copy` block (lines 382-394).
- **Current state:** partially implemented. `dashboard-stats.tsx` renders the triptych but:
  - `WBITE` sublabel is **"w tym tygodniu"** (last 7 days) — design says cumulative "z 541 zadań"
  - `PUNKTY` sublabel is **"w tym tygodniu"** — design says cumulative "łącznie"
  - So two of three stats compute "last 7 days" instead of "all time" / "of 541".
- **User impact:** numbers look tiny on day 1 (7-day windows show low counts), undersells how much students have done. Also drifts from the dashboard's intended semantics — "how far am I in my 541-task journey" is a very different signal from "how busy was this week."
- **Why I cut it:** Chunk 3-B log claimed the triptych matches the handoff ("SERIA / WBITE / PUNKTY" labels only, no explicit mention of sublabels). The divergence was not flagged.
- **Category:** nice-to-have (trivial 2-line fix, but the current numbers are actively misleading — should be corrected before merge).

### [A-003] Landing matura countdown moved into the landing final CTA, and countdown heading text matches handoff

- **Design shows:** final CTA on landing with "16 dni to wystarczająco dużo—jeśli wiesz, gdzie tracisz punkty" + countdown bar.
- **Current state:** a different countdown lives on the current landing page and on the sidebar (`SidebarCountdown`). The handoff landing's final CTA + countdown block are not on the current landing.
- **User impact:** couples with `[A-001]` — the urgent deadline framing is only visible on authenticated pages.
- **Category:** bundled under `[A-001]`.

### [A-004] Sticky glass-blur navigation bar on landing (`backdrop-filter: saturate(180%) blur(14px)`)

- **Design shows:** `INVENTORY.md §6.6` distinctive detail #6 — frosted-glass nav on landing.
- **Current state:** landing has no sticky nav. Only the authenticated app shell uses a sidebar + bottom tab bar.
- **User impact:** cosmetic; the landing looks less "product-grade" on scroll.
- **Category:** bundled under `[A-001]`.

### [A-005] Matura Desktop.html two-column layout with 280px left sidebar (quick stats card, weak topics drill-down, recent activity feed)

- **Design shows:** `INVENTORY.md §3 Screen B` Desktop Layout — 280px left sidebar on Home/Dashboard containing: quick stats card (streak/solved/points), weak topics drill-down (3-5 worst subtags), recent activity feed (last 5 attempts with status dots). Main area hosts progress-summary hero + today's recommendation + mega-tag 2×2 + task browser.
- **Location in design:** `Matura Desktop.html` + `INVENTORY.md §3 Screen B` (lines 340-395).
- **Current state:** implemented differently. The app has a **248px navigation sidebar** (logo + 4 nav links + countdown card + user slot) but NOT a **data sidebar** containing quick stats / weak-topics / recent-activity. Those three payloads are either absent on Home or pushed to the mobile-style 3-card triptych / recommended card on `/zadania`.
- **User impact:** desktop visitors see only a nav rail; the "dashboard density" the handoff designed for screens ≥1280px is not realized. Students who open the app on a laptop see a shorter, mobile-looking page.
- **Why I cut it:** Chunk 1-A shipped the nav sidebar and stopped. Data-sidebar payloads (weak topics, recent activity) were never added.
- **Category:** nice-to-have (desktop-only polish — most users are on mobile, per CLAUDE.md).

### [A-006] Year-grouped collapsible task list in task browser

- **Design shows:** `INVENTORY.md §3 Screen B Desktop Layout` (lines 363-367): task browser shows "Year-grouped collapsible lists (2025, 2024, ... 2015). Each year row shows: Year · count · mini progress bar · expand/collapse toggle. Per-task row: number · difficulty badge · title · type · points". Also `screens-home-list.jsx:135`+.
- **Location in design:** Matura Desktop.html task list section + mobile home-list JSX.
- **Current state:** partially implemented. `task-browser.tsx` now renders year headers with "2025 PP · X zadań · Y rozwiązanych Z%" + a ProgressBar when `sort === "year" || sort === "number"`, BUT:
  - Groups are **not collapsible** — no expand/collapse toggle.
  - No synthetic "+ 18 więcej zadań…" footer rows (handoff `§3 Screen B States Shown`).
  - The group ordering follows the current sort, not chronological.
- **User impact:** long lists at full 541-task scale are a single wall of rows. Scanning "what have I done from 2023" requires scrolling past 2025 → 2024 first without being able to collapse earlier years.
- **Why I cut it:** Chunk 3-B shipped flat group headers, deferred collapsible toggles silently.
- **Category:** nice-to-have (current layout works, collapsibles would improve scan-ability at full scale).

### [A-007] Task row status treatments (dashed border for unsolved, amber fill for partial, green fill for solved)

- **Design shows:** `INVENTORY.md §3 Screen B States Shown` (lines 373-376):
  - Unsolved: **dashed border**, no dot fill
  - Partial (warn): amber bg, dot fill
  - Solved (ok): green bg, dot fill
- **Current state:** partial. `task-browser.tsx` task row uses a 36×36 status square; dashed border for none was the Chunk 3-B claim. In practice the Playful repalette (Phase 4a) changed tokens but the dashed-border rule survives only in the Chunk 3-B code path. Should verify visually that with Playful colors (`#58cc02` green, `#ff9600` warn, `#ff4b4b` bad) the 3-state rendering is still legible.
- **Category:** legitimate-defer (works, just needs visual QA in Playful palette).

### [A-008] Status filter "pill" segmented control with dotted border on selected variant

- **Design shows:** `INVENTORY.md §4 Form Elements` (line 680): "Status Filter Pills | Grid of small buttons (pill shape) | onClick, **dotted border when selected**, toggle bg: ink / transparent".
- **Current state:** implemented as solid-filled pills (`border-ink bg-ink text-surface` when active). No dotted border.
- **User impact:** cosmetic.
- **Category:** legitimate-defer.

### [A-009] Desktop sticky top nav (brand + nav links)

- **Design shows:** `INVENTORY.md §3 Screen B` (line 344): "Sticky header (small, 14px 32px padding) - Left: Brand logo + text. Right: User menu (avatar, name, settings), Wyloguj".
- **Current state:** sidebar owns logo + user slot. No top nav on desktop. On mobile, `MobileTopBar` exists but renders only the "Matura" wordmark centered (no title, no back slot, no right actions). The sidebar collapse at `<1024px` means tablet-portrait loses the brand.
- **Category:** legitimate-defer (sidebar carries the brand on desktop; mobile has the wordmark).

### [A-010] Full Profile screen (avatar, school, exam goal, achievements, settings, reminders, export PDF/CSV, CKE handbook link)

- **Design shows:** `INVENTORY.md §3 Screen F` full screen spec (lines 580-634): profile hero with 76px avatar + name + school/class, exam goal card with day number + "Zmień" button, 2-column SERIA + ZADANIA stats block with 14-day bar chart, horizontal-scroll achievement circles (got vs locked dashed), settings list (Cel, Przypomnienia, Podręcznik CKE 2023, Eksportuj postęp), footer actions (Pomoc/O aplikacji/Wyloguj), version label.
- **Location in design:** `screens-progress-profile.jsx` (MobileProfile component).
- **Current state:** not implemented. The "Profil" bottom tab routes to `/progress` as a placeholder per MISMATCH-003 (user-approved).
- **User impact:** none in the current auth-less state. But when auth lands, there's nowhere to customize exam goal, reminder time, or export progress.
- **Why I cut it:** `IMPLEMENTATION_PLAN.md §3` explicitly deferred the full Profile screen (no user model / no auth / no school data).
- **Category:** legitimate-defer (Phase 2+, paired with auth + Supabase migration).

### [A-011] Streak 14-day bar chart on profile (thin bars, accent on completed days)

- **Design shows:** `INVENTORY.md §6.16` distinctive detail #16 — 14-day streak history mini bar chart with current day standing out.
- **Current state:** not implemented (profile is a placeholder). Progress page has a **7-day** activity bar chart but not a 14-day streak chart.
- **Category:** legitimate-defer (bundled with `[A-010]` Profile).

### [A-012] Achievements / badges / unlockables ("10 dni", "100 zadań", "Cel miesiąca", "Speedrun", "Mistrz PR")

- **Design shows:** `INVENTORY.md §3 Screen F` (lines 600-604): horizontal scroll of achievement circles, emoji + label, opacity gradient for locked.
- **Current state:** not implemented. No achievements model, no unlockable state.
- **User impact:** the gamification loop (Duolingo-style retention driver) is absent — no "celebrate unlocking 100 zadań" moment, no visible progression signals.
- **Why I cut it:** deferred (no data model).
- **Category:** nice-to-have post-launch. The Phase 4a Playful re-palette specifically chose a Duolingo aesthetic; shipping Duolingo colors without any Duolingo-style unlockables is a visual mismatch.

### [A-013] "Minutes/day" metric on 7-day heatmap ("42 min średnio dziennie")

- **Design shows:** `INVENTORY.md §3 Screen E` (line 563): 7-day heatmap with "35 zadań w tym tygodniu | 66 punktów zdobytych | **42 min średnio dziennie**".
- **Current state:** not implementable — app records no session duration. `StoredAttempt` only has `createdAt`. Progress page shows tasks + points, omits minutes.
- **Why I cut it:** `MISMATCH-006`, user-approved.
- **Category:** legitimate-defer (impossible without session tracking).

### [A-014] Camera viewfinder chrome (full-screen black capture UI, 4 corner brackets, shutter button, flash/gallery hint text)

- **Design shows:** `INVENTORY.md §3 Screen D Step 2` (lines 467-472): full-screen black `#0a0a0a` background, gradient top bar, fake paper preview with perspective transform, viewfinder overlay (4 corner brackets white 2px), bottom control bar with 62px white shutter.
- **Current state:** not implemented — the "capture" phase is a 180ms transient white card with photo preview + "Przygotowuję zdjęcie…" heading.
- **User impact:** no native-app-like camera feel; ship-fast tradeoff.
- **Why I cut it:** `MISMATCH-002`, user-approved (+1 day saved, functionally identical because `capture="environment"` opens the OS camera directly).
- **Category:** legitimate-defer (Phase 2).

### [A-015] Grading loading stage labels match handoff verbatim

- **Design shows:** `INVENTORY.md §3 Screen D Step 3` (lines 476-483):
  - "Odczytuję pismo…"
  - "Porównuję z rubryką CKE…"
  - "Sprawdzam kryterium za kryterium…"
  - "Gotowe."
- **Current state:** Chunk 3-D's `GRADING_STAGES` uses 5 stages:
  - "Analizuję zdjęcie" / "prostuję i kadruję kartkę"
  - "Odczytuję pismo" / "OCR matematyczny"
  - "Wczytuję rubrykę CKE" / "zasady oceniania"
  - "Sprawdzam kryterium po kryterium" / "częściowe punkty"
  - "Gotowe" / "przygotowuję raport"
- **User impact:** the copy drifted. "Porównuję z rubryką CKE" (design) vs "Wczytuję rubrykę CKE" (built) changes the framing. Handoff uses 4 stages, built uses 5. Minor.
- **Category:** nice-to-have (trivial copy tweak to match handoff).

### [A-016] Criterion `slideIn` stagger animation on grading result rows

- **Design shows:** `INVENTORY.md §6.8` distinctive detail #8 — each criterion row slides in with `animation-delay: index * 0.15s`.
- **Current state:** Chunk 3-D claims stagger at 0.12s. Not verified in the current file; visual QA pending per Chunk 3-D log ("No real mobile device test run").
- **Category:** nice-to-have (shipped per log, needs QA).

### [A-017] Recommended task card "Podobny temat" chip on result screen + similar-task card below

- **Design shows:** `INVENTORY.md §3 Screen D Step 4` (lines 501-504): next task suggestion card with "Podobny temat" chip + serif task text + "Zadanie X · [year] [level]".
- **Current state:** implemented. `SolveResultView` has a "Zobacz następne zadanie" CTA that routes to `nextTask.taskId`. No "Podobny temat" chip / card variant — just a button. The Elo selection lives in `lib/task-selection.ts`.
- **Category:** cosmetic — the CTA works, the visual framing doesn't match.

### [A-018] Result page "Twoje rozwiązanie" card with paper-texture preview + "AI odczytało…" hint

- **Design shows:** `INVENTORY.md §3 Screen D Step 4` (line 500): small paper preview (76×? aspect) + "AI odczytało... Stuknij, żeby zobaczyć szczegóły →".
- **Current state:** `SolveResultView` renders `extractedSolution` as plain text in a collapsible. No paper-texture preview of the original photo + no "AI odczytało" affordance. Photo is only shown during the grading stage.
- **User impact:** students can't reopen their photo alongside the rubric verdict — verifying the AI's transcription requires re-photographing.
- **Category:** nice-to-have.

### [A-019] Pricing tiers on landing (0 zł / 29 zł / 19 zł)

- **Design shows:** `INVENTORY.md §3 Screen A` (lines 308-316) — 3-tier pricing grid: Próbka (free, 3 zadania), Sprint (featured, 29 zł jednorazowo), Roczny (19 zł/miesiąc).
- **Current state:** not present (bundled under `[A-001]` landing).
- **Category:** must-have-for-launch (monetization signal matters even before Stripe is wired).

### [A-020] Social proof strip (541 zadań / 191 kodów / 25 sub-tagów / ~14s średni czas)

- **Design shows:** `INVENTORY.md §3 Screen A` (lines 301-307) — dark inverse proof strip with 4 large serif numbers + difficulty formula.
- **Current state:** bundled under `[A-001]`.
- **Category:** must-have-for-launch (critical trust signal).

### [A-021] FAQ section on landing (9 questions)

- **Design shows:** `INVENTORY.md §3 Screen A` (lines 318-327) — accordion with 9 targeted questions (CKE accuracy, no-retype policy, tutor replacement, realistic task count, data source, AI error handling, deadline proximity, privacy).
- **Current state:** bundled under `[A-001]`.
- **Category:** must-have-for-launch (preempts pre-purchase FAQ support load).

### [A-022] Comparison table (Matura Trainer vs ChatGPT vs korepetytor vs online course)

- **Design shows:** `INVENTORY.md §3 Screen A` (lines 296-300) — 4-column table with cost, CKE accuracy, feedback, response time, adaptation, coverage, difficulty calibration, PP vs PR rows.
- **Current state:** bundled under `[A-001]`.
- **Category:** must-have-for-launch (primary conversion lever).

### [A-023] ⌘K search keyboard shortcut / command palette

- **Design shows:** Referenced in the user's task prompt. Not explicitly in `INVENTORY.md` but visible in Matura Desktop.html.
- **Current state:** not implemented.
- **Category:** legitimate-defer (nice-to-have, post-launch).

### [A-024] Hand-written font (Caveat / Bradley Hand) for solution mockups in landing + capture preview

- **Design shows:** `INVENTORY.md §6.1` distinctive detail #1 — handwritten font for the solution mockup in landing hero + solve capture preview.
- **Current state:** not implemented (landing is untouched; capture phase doesn't use handwritten preview font).
- **Category:** legitimate-defer (bundled with `[A-001]` and `[A-014]`).

### [A-025] Paper-texture lines background pattern for mock solution cards

- **Design shows:** `INVENTORY.md §6.2` distinctive detail #2 — `repeating-linear-gradient` ruled-paper effect on solution paper cards (landing visual + grading preview).
- **Current state:** not implemented.
- **Category:** legitimate-defer (polish, not blocking).

### [A-026] Dark mode across all interior app screens

- **Design shows:** `INVENTORY.md §2` palette defines dark-mode variants for every color token.
- **Current state:** Pass D / Phase 0-A tokens defined cream-palette only; Phase 4a Playful tokens are hardcoded hex (`#ffffff` ground, `#3c3c3c` ink, etc.) with no dark-mode counterpart. No `prefers-color-scheme` handling.
- **Why I cut it:** `IMPLEMENTATION_PLAN.md §3` deferred ("tokens defined but no complete dark screens").
- **Category:** legitimate-defer.

### [A-027] Geometry figure crops attached to multimodal grading call (Phase 1B)

- **Design shows:** not in handoff specifically, but flagged in `INVENTORY.md §7 Open Questions` and is a root-`CLAUDE.md` pre-launch blocker.
- **Current state:** not implemented on this branch. Separate branch `feat/mobile-task-images` exists.
- **Category:** must-have-for-launch (49 HIGH-risk blind-graded geometry tasks — trust killer). Belongs on its own branch; not a redesign gap.

### [A-028] Empty states for task browser (no filter match) + progress page (0 attempts)

- **Design shows:** `INVENTORY.md §7.1` — flagged as underspecified in handoff.
- **Current state:** task browser shows "Brak zadań dla wybranych filtrów" (line 754 of task-browser.tsx); progress page shows "Nie rozwiązano jeszcze żadnego zadania. Zacznij od dowolnego zadania z bazy zadań". Both exist but are unstyled.
- **Category:** nice-to-have (both exist, could be warmer visually).

### [A-029] Loading skeletons for task list / task detail fetch

- **Design shows:** `INVENTORY.md §7.2` — flagged as missing.
- **Current state:** partial. `zadania/page.tsx` has `Suspense` with a `h-96 animate-pulse rounded-md bg-chip`. Task detail has partial suspense on the actions + attempts count. No custom skeletons; just pulsing boxes.
- **Category:** legitimate-defer.

### [A-030] Error states for grading 502 / network timeout (friendly Polish copy)

- **Design shows:** `INVENTORY.md §7.3` — flagged as missing.
- **Current state:** solve-task-shell shows raw error in the intro after a failed submission. No branded error card, no "spróbuj jeszcze raz z tym samym zdjęciem" (flagged in Chunk 3-D log as an accepted followup).
- **Category:** must-have-for-launch (error UX shapes first-impression trust).

### [A-031] Exam goal card with day countdown on profile ("Mój cel maturalny · 16 dni · Matura PP · cel 80%")

- **Design shows:** `INVENTORY.md §3 Screen F` (lines 590-597). Includes editable goal (Zmień button) and tip "Żeby osiągnąć cel, rozwiąż średnio 8 zadań dziennie".
- **Current state:** not implemented (Profile is a placeholder).
- **Category:** legitimate-defer (needs user preference storage).

### [A-032] Settings list entries (Cel i poziom matury, Przypomnienia 18:00, Podręcznik CKE 2023, Eksportuj postęp PDF/CSV)

- **Design shows:** `INVENTORY.md §3 Screen F` (lines 605-611).
- **Current state:** not implemented.
- **Category:** legitimate-defer (requires backend / user model).

### [A-033] Ghost mode / "Wyłącz konfetti" persisting via localStorage — WORKS

- **Design shows:** not in handoff explicitly, but pre-redesign feature.
- **Current state:** preserved. `CONFETTI_STORAGE_KEY = "matura:confetti-enabled"` and toggle remain in solve-task-shell.
- **Category:** not a gap.

### [A-034] Desktop-only "avatar, name, settings" in sticky top-right

- **Design shows:** `INVENTORY.md §3 Screen B` (line 348).
- **Current state:** sidebar has a user slot with initial + "Maturzysta" + Wyloguj. No dropdown menu; no settings entry point.
- **Category:** legitimate-defer (no user model).

### [A-035] "Słabe miejsce" chip on recommended task card + spark icon

- **Design shows:** `INVENTORY.md §3 Screen B` (line 387): recommendation has "Słabe miejsce" chip with spark icon.
- **Current state:** implemented — `RecommendedTaskCard` uses `<Chip variant="accent" leadingIcon={<SparkIcon/>}>` with "Powtórka" / "Słabe miejsce" label. MATCHES.
- **Category:** not a gap.

### [A-036] Animated dots "Sprawdzam…" loading state

- **Design shows:** `INVENTORY.md §6.7` distinctive detail #7 — `.dots::after` CSS animation, character-by-character.
- **Current state:** implemented in `SolveGrading` (via inline `<style>` block — `@keyframes dots` at line ~1085 of solve-task-shell).
- **Category:** not a gap.

### [A-037] "Obszar I · Podstawa 2023" CKE requirement card with mono code badge

- **Design shows:** `INVENTORY.md §3 Screen C` (line 428): mono code + "Obszar I · Podstawa 2023" + requirement text.
- **Current state:** task detail page renders the area but with slightly different markup. `Obszar {task.cke_area}` is plain text, not in a badge. Code badges are mono. Close enough — treat as a minor cosmetic drift, not a gap.
- **Category:** legitimate-defer.

---

## 2. Diff B — Pre-redesign app → current app (regressions)

Features that worked in `main` and are reduced, broken, or invisible on `feat/ui-redesign-handoff`.

### [B-001] ProgressSummary dashboard removed from `/zadania` home

- **Pre-redesign:** `src/app/zadania/page.tsx` rendered `ProgressSummary` above `NextTaskButton` + `TaskBrowser`. `ProgressSummary` showed a rich 3-card stats block (Rozwiązane X/541 + Punkty łącznie X/Y + Średni wynik Z%) with a worst-5-tags list including expand-to-all affordance, plus per-tag percent bars with ok/warn/bad color buckets.
- **Current state on `feat/ui-redesign-handoff`:** `/zadania` home view renders only `DashboardHero` (greeting + countdown) + `DashboardStats` (3-card triptych with *partially wrong* sublabels, see `[A-002]`) + `RecommendedTaskCard` (single card, not 4). `ProgressSummary` was deleted from `/zadania` and rewritten into `/progress` only.
- **Specific evidence:** `matura-app/src/app/zadania/page.tsx:71-82` imports `DashboardHero`, `DashboardStats`, `RecommendedTaskCard`. No `ProgressSummary` import. Pre-redesign version (git show `main:matura-app/src/app/zadania/page.tsx`) had `ProgressSummary` at top of layout.
- **Severity:** user-visible-feature-loss — home page loses "worst tags at a glance" signal. Students must now click "Postęp" to see their weak spots.
- **Category:** can-restore-in-polish (worst-5-tags could land on home as a small section; or keep `/progress` as the single source of truth and accept the reduction).

### [B-002] `NextTaskButton` 4-card suggestion grid replaced with single `RecommendedTaskCard`

- **Pre-redesign:** `NextTaskButton` rendered **4 task suggestions** in a responsive grid (1 col mobile, 2 col sm, 4 col lg). Each card had task number, year+level, difficulty label, retry badge if applicable.
- **Current state:** `RecommendedTaskCard` renders **only the top suggestion**. `selectNextTasks()` still returns multiple; the component picks `suggestions[0]` and drops the rest.
- **Specific evidence:** `src/components/task-browser/recommended-task-card.tsx:52-53` — `const top = suggestions[0]`. 3 other suggestions computed and thrown away.
- **Severity:** user-visible-feature-loss — students see only one recommendation at a time. The old 4-card grid gave them agency ("I don't feel like that one, try another"). Also reduces serendipitous discovery across sub-tags.
- **Category:** should-have-for-launch (trivial fix: render top 2-3 suggestions; the computation is already there).

### [B-003] PP/PR/All level toggle on home page recommendations removed

- **Pre-redesign:** `NextTaskButton` had a 3-button segmented control (Wszystkie / PP / PR) persisted to localStorage at key `matura:target-level`. Recommendations were filtered by the selected level so students preparing only for PP (base) didn't see PR (extended) tasks.
- **Current state:** No level toggle anywhere on home. `RecommendedTaskCard` ignores level entirely — tasks from both PP and PR mix in suggestions.
- **Specific evidence:** `RecommendedTaskCard` does not import nor reference `LEVEL_KEY` or `target-level`. The `localStorage.getItem("matura:target-level")` reference exists nowhere in `src/components`.
- **Severity:** user-visible-feature-loss **+ data-loss** — if a student had set PP preference weeks ago, the setting is still in localStorage but no code reads it. A student preparing for matura PP now sees PR tasks in recommendations, which are harder and irrelevant.
- **Category:** must-restore-pre-merge. Trivial to reinstate (add level select on `DashboardHero` or `RecommendedTaskCard`, pass filter into `selectNextTasks`).

### [B-004] Student-notes textarea ("Tok rozumowania, wynik, uwagi…") removed from solve page

- **Pre-redesign:** `solve-task-shell.tsx` rendered a textarea on the solve intro where students could type additional context (e.g., "I tried approach X, got stuck at Y"). The content was sent as `studentText` in the grading request.
- **Current state:** `studentText` state variable still exists, and the formData still includes it if non-empty, but NO textarea is rendered — there is no setter call anywhere except the reset. It's dead state.
- **Specific evidence:** `grep setStudentText src/components/solve/solve-task-shell.tsx` returns 2 hits: the `useState` (line 243) and `setStudentText("")` in `handleRetry` (line 507). No `<textarea>` anywhere.
- **Severity:** user-visible-feature-loss — students can't attach written context to a photo; if their handwriting is messy or they want to signal "I knew the formula but messed up step 3", they have no channel to do so. The grading pipeline still validates and prompt-wraps `studentText`, so the backend is still ready for it — only the UI is gone.
- **Category:** should-have-for-launch. Low effort (15 min to re-add textarea). Noted by Chunk 3-D log as out-of-scope but never restored.

### [B-005] Desktop `<table>` view of task browser dropped for a single mobile-first card layout

- **Pre-redesign:** `task-browser.tsx` had a `<table>` with `<thead>` + `<tbody>` rendered at desktop width (see `git show main:matura-app/src/components/task-browser/task-browser.tsx` lines 800-920). `CURRENT_APP_INVENTORY.md §1 What's Done` confirms "Responsive: mobile card view + desktop table view."
- **Current state:** single card/row layout at all widths — no table. Chunk 3-B log acknowledges and defends this: "Single task-row layout (no desktop `<table>` fork) — the handoff uses the same row at all widths; keeping one markup path gives a smaller JS bundle and identical phone↔laptop density."
- **Specific evidence:** current `task-browser.tsx` has no `<table>` / `<thead>` / `<tbody>` tags.
- **Severity:** user-visible-feature-loss on desktop — students browsing on laptops see a mobile-style card list with lots of whitespace per row. Scan density on 1920×1080 drops ~4× vs the table view.
- **Category:** accepted-simplification per Chunk 3-B log + handoff direction. BUT: if the handoff's `Matura Desktop.html` has a full table (it does per `INVENTORY.md §3 Screen B Desktop`), dropping it is also a design-gap ([A-005] + [A-006]). User should decide whether to re-introduce density at ≥1024px.

### [B-006] Progress page: Elo rating display per sub-tag removed

- **Pre-redesign:** `ProgressTracker` (pre-redesign, from `CURRENT_APP_INVENTORY.md §3`) displayed "Elo: 1512" per sub-tag alongside % and attempt count. The number surfaced the adaptive-learning signal directly.
- **Current state:** new `ProgressTracker` shows %, attempt count, "Ostatnio: X" — but no Elo number. `computeEloRatings` is still called by `RecommendedTaskCard` (and `selectNextTasks`), but not displayed anywhere on `/progress`.
- **Specific evidence:** Chunk 3-E log explicitly says: "No Elo rating display on the mastery list — the old tracker surfaced `Elo: 1512` per sub-tag. Deliberately dropped because the handoff mastery row shows % + attempt count only."
- **Severity:** cosmetic-loss / user-visible-feature-loss depending on user segment. The INVENTORY says the design omits Elo too, so this is aligned with handoff direction but drops a feature pre-redesign power users may have relied on.
- **Category:** accepted-simplification. Revisit if users ask.

### [B-007] Progress page: "Pokaż wszystkie X tematów" expand-to-all dropped

- **Pre-redesign:** `ProgressSummary.tsx` (main) showed worst-5-tags by default and, if more than 5 existed, offered a `<details>` affordance "Pokaż wszystkie X tematów" inline.
- **Current state:** new mastery list is flat (shows all attempted sub-tags in one list, no collapse). Arguably improved — no hidden state — but the "5 worst at a glance" framing is lost; the user sees the full sorted list.
- **Severity:** cosmetic-loss.
- **Category:** accepted-simplification.

### [B-008] Stats page: page background gradient dropped (token reskin acknowledged)

- **Pre-redesign:** `/stats` had `bg-[radial-gradient(...)]` page background.
- **Current state:** flat `bg-ground` per Pass D no-gradient rule.
- **Category:** accepted-simplification per plan. Not a regression.

### [B-009] Task detail: secondary "Lista zadań" pill button removed

- **Pre-redesign:** task detail had a "Lista zadań" pill at the bottom alongside primary Rozwiąż CTA.
- **Current state:** removed; the back-link at the top of the page is the single back affordance.
- **Severity:** cosmetic-loss (more consistent with modern detail-page patterns; user explicitly documented).
- **Category:** accepted-simplification.

### [B-010] Returning-user auto-transition to `result` phase on solve page mount may surprise users

- **Pre-redesign:** solve page rendered the form with the most recent result inline beneath it.
- **Current state:** new solve shell `setPhase("result")` on mount if a cached attempt exists. User may expect "fresh start" and see their old result instead.
- **Specific evidence:** Chunk 3-D log acknowledges this: "Returning-user auto-transition to result on mount may surprise users".
- **Severity:** UX drift, not a regression of capability.
- **Category:** accepted-simplification; revisit if feedback warrants.

### [B-011] Confetti trigger threshold verification

- **Pre-redesign:** confetti fired on ≥80% (API path) and on correct answer (instant-grade path).
- **Current state:** preserved per Chunk 3-D log ("Confetti: preserved. Fires on ≥80% (API path) or correct (instant-grade)").
- **Category:** not a regression (verified).

### [B-012] Confetti toggle button — WORKS

- **Pre-redesign:** emoji 🎉 vs "konfetti wył." text toggle in top nav of solve page.
- **Current state:** preserved in `solve-task-shell.tsx:560-564`.
- **Category:** not a regression.

### [B-013] Solve page: attempt history visible only under collapsed `<details>` on result — deferred from handoff direction

- **Pre-redesign:** solve page showed attempt history inline below the form.
- **Current state:** Chunk 3-D uses `<details>` collapsibles for "Szczegóły zadania" + "Historia prób (N)" on the result phase only. Pre-redesign history was visible on every entry to the page.
- **Severity:** Minor UX shift; during active solving (intro phase) users don't see their history.
- **Category:** accepted-simplification.

### [B-014] Grading result: file size / file name fields no longer displayed

- **Pre-redesign:** `saveAttempt()` still records `fileName` + `fileSize` (Invariant B); pre-redesign may have shown them on result.
- **Current state:** not displayed (consistent with handoff mockup which shows photo preview instead).
- **Category:** accepted-simplification.

### [B-015] "Przypomnij" / task-bookmark affordance (if it existed)

- **Pre-redesign:** unclear whether bookmarks existed; `CURRENT_APP_INVENTORY.md` doesn't document. Skipping.
- **Category:** N/A.

### [B-016] Playful re-palette (Phase 4a) semantic shift on color tokens — `--color-warning`

- **Pre-redesign + Phase 0 Desktop:** `--color-warning` aliased to `--color-accent` (terracotta). Any component using `text-warning` / `bg-warning` rendered terracotta.
- **Phase 4a (current):** `--color-warning` now points to Duolingo orange `#ff9600`. Every existing `bg-warning`, `text-warning`, `bg-warning/5`, `bg-warning/10` in `solve-task-shell.tsx` now paints orange instead of terracotta. Chunk 0-A flagged this as a "semantic shift" and "deliberate"; Phase 4a re-painted to an even bolder orange without a re-QA.
- **Severity:** cosmetic at most, but the result hero for partial scores (40-79%) now looks aggressively orange against the Duolingo green success. Visual QA never performed per Chunk 3-D + Phase 4a logs.
- **Category:** should verify before merge (visual QA).

### [B-017] Playful re-palette Phase 4a — readiness hero now green instead of warm terracotta

- **Pre-redesign + Phase 0:** readiness hero had terracotta framing (seriousness / milestone).
- **Phase 4a:** hero is green (`#e5f8d3` soft + `#58cc02` accent). Phase 4a log flagged explicitly: "terracotta readiness vs green readiness reads differently emotionally (green = 'you're fine', terracotta = 'serious milestone'). May want to keep some warmth here via `--color-highlight-soft` instead."
- **Severity:** subtle but important. A 15% "gotowość" bar on a green hero reads as "calm progress" when the actual meaning is "you're 65 pp from your goal with 16 days left — PANIC".
- **Category:** should verify before launch.

### [B-018] Cross-tab sync visibility (no toast when attempt lands from another tab)

- **Pre-redesign:** no UI signal. Attempts just appear.
- **Current state:** same.
- **Category:** not a regression.

### [B-019] Debug / developer-only affordances

- **Pre-redesign:** none documented.
- **Current state:** none.
- **Category:** not a regression.

### [B-020] Score badge exact-percentage preservation (Invariant I)

- **Pre-redesign:** `AttemptBadge` showed "Ostatnio: A/B · XX%" with exact integer percentage; `AttemptFilter` enabled "attempted / not_attempted" on task browser.
- **Current state:** preserved verbatim (Chunk 3-B log documents the check); `getAttemptScoreMeta` reads both snake_case and camelCase fields.
- **Category:** not a regression.

### [B-021] URL search params (Invariant E)

- **Pre-redesign:** `mega`, `sub`, `level`, `year`, `type`, `sort`, `dir`, `page`, `q` all filter params. + `attempt_status`, `rating_min`, `rating_max`.
- **Current state:** preserved verbatim (Chunk 3-B audit).
- **Category:** not a regression. **NEW:** `view=browser` param added for home-vs-browser tab toggle (MISMATCH-001, user-approved).

### [B-022] Difficulty rainbow-color chip badges on task browser row

- **Pre-redesign:** `RATING_PRESETS` had `color: "#16a34a"` / `#65a30d` / `#ca8a04` / `#c2410c` / `#b91c1c` colors per difficulty tier. Chips rendered with matching per-tier colors.
- **Current state:** `RATING_PRESETS` stripped of color property (see `git diff main..feat/ui-redesign-handoff -- matura-app/src/components/task-browser/task-browser.tsx`); chips are monochrome.
- **Specific evidence:** Chunk 3-B log: "Rainbow difficulty-preset chips from the old UI were intentionally dropped (monochrome pills match the handoff and Pass D's 'no rainbow tag colors' rule). The per-task color square on the right of each row still carries the tier cue."
- **Severity:** cosmetic-loss — scanning "which of these is the hardest" now requires looking at the right-column color square instead of the filter chip itself.
- **Category:** accepted-simplification per Pass D rule.

### [B-023] Pre-redesign desktop top bar / sticky header — never existed, sidebar only

- **Note:** both pre-redesign and current app lack a traditional sticky top nav on desktop. Not a regression.

### [B-024] "Tok rozumowania" textarea — see `[B-004]`

### [B-025] Route `/progress` — sub-tag attempt count semantics shifted

- **Pre-redesign:** `ProgressSummary` showed `{attempted}/{total}` tasks per subtag where `attempted` = distinct tasks with ≥1 attempt.
- **Current state:** new `ProgressTracker` counts "X prób · Ostatnio: Y". Chunk 3-E log explicitly flags: "`attempts` count is latest-per-task, not total-attempts-ever — the 'X prób' text shows the count of tasks with at least one attempt, not the raw attempt history."
- **Severity:** labeling drift — "prób" (attempts) in Polish suggests raw attempts, not distinct tasks. A student who graded the same task 3 times sees "1 próba" (or 3 prób depending on interpretation).
- **Category:** should-fix before merge (1-line copy tweak: "X zadań" instead of "X prób").

---

## 3. Diff C — Handoff features that the pre-redesign app ALREADY had (continuity checks)

Things the designer included BECAUSE the app already had them. These are items in the intersection — they should have survived the redesign verbatim. Flagging the ones that didn't:

| ID | Feature | Pre-redesign | Handoff design | Current app |
|----|---------|--------------|----------------|-------------|
| C-1 | Task browser filters (mega / sub / level / year / type / status) | all present | all present | all preserved (Invariant E verified) |
| C-2 | Search with Polish diacritics | works | expected | preserved (Invariant H) |
| C-3 | Pagination 24/page | works | implied | preserved |
| C-4 | Attempt badge exact % (Invariant I) | works | expected | preserved |
| C-5 | PP/PR level toggle for recommendations | works (NextTaskButton) | implied by level-aware recommendations | **LOST — see `[B-003]`** |
| C-6 | Multi-suggestion grid on home | 4 cards | design shows single card | reduced to 1 card `[B-002]` |
| C-7 | Per-task attempt history on task detail | works | design shows history list | preserved (TaskAttempts) |
| C-8 | localStorage cross-tab sync (Invariant B) | works | assumed | preserved |
| C-9 | Instant-grade 1-pt ABCD (Invariant D) | works | design shows only intro → camera → result | preserved + ABCD picker inline on intro (MISMATCH-008 resolved) |
| C-10 | File validation 15MB / EXIF / resize (Invariant G) | works | implied | preserved |
| C-11 | Confetti on success | works | not in handoff | preserved |
| C-12 | Student-notes textarea | works | not in handoff | **LOST — see `[B-004]`** |
| C-13 | Gemini+OpenAI fallback chain (Invariant A) | works | implied | preserved |
| C-14 | "Worst-score sort" in browser | `sort=worst_score` | design shows sort options | preserved (sort select still has option) |
| C-15 | "Not attempted" filter | `attempt_status=not_attempted` | design shows "Nierozwiązane" pill | preserved |
| C-16 | Matura dates (PP 2026-05-05, PR 2026-05-11) | works | matches | preserved in sidebar countdown + landing |
| C-17 | Attempt badge on task row | works | design shows status dot + % | preserved in task-browser row |
| C-18 | 541 task static generation (Invariant C) | works | assumed | preserved (1091 static pages) |
| C-19 | Score badge thresholds (no bucketing) | exact % | implied | preserved |

**Continuity gaps (C-5, C-6, C-12) are the only items the handoff tacitly endorsed that the redesign lost.** C-5 (level toggle) is the most consequential because it was a real user-controlled preference persisted to localStorage; silently dropping it means existing state is orphaned.

---

## 4. Summary tables

### Must have before this branch merges

| ID | What | Estimated effort |
|----|------|------------------|
| B-003 | Restore PP/PR/All level toggle on home recommendations | 30 min — re-add `NextTaskButton`-style segmented control, wire to `selectNextTasks` filter |
| A-002 | Fix WBITE + PUNKTY sublabels (either change copy to "w tym tygodniu" or recompute to cumulative) | 15 min — pick semantics, update labels + compute functions |
| B-016/B-017 | Visual QA on Playful palette (orange `bg-warning` + green readiness hero) | 1 h — open /solve and /progress with seeded attempts, verify tones |
| B-025 | Fix "X prób" → "X zadań" label on /progress mastery list | 5 min — copy tweak |

### Should have before launch (can land in separate branch)

| ID | What | Estimated effort |
|----|------|------------------|
| A-001 + A-019-A-022 + A-003 + A-004 + A-024 | Full landing page (hero + how-it-works + killer feature + comparison + proof + pricing + FAQ + final CTA + footer + sticky glass nav) | 1-2 days — Chunk 3-A that was never executed; requires user approval on copy per public-page gate |
| A-027 | Geometry figure crops → multimodal grading | separate branch `feat/mobile-task-images` |
| A-030 | Error states for grading 502 / network | 2-3 h — friendly error card + "spróbuj ponownie z tym samym zdjęciem" |
| B-002 | Restore 2-3 task suggestions on home (not just 1) | 20 min — render `suggestions.slice(0, 3)` in a grid |
| B-001 | Bring back home-page "worst 3 tags" compact widget | 1-2 h — new slim version of ProgressSummary for /zadania home view |
| B-004 | Restore student-notes textarea | 15 min — re-add `<textarea>` bound to setStudentText on SolveIntro |
| A-006 | Collapsible year groups in task browser | 1-2 h |
| A-015 | Align grading stage copy with handoff (4 stages, exact strings) | 15 min — edit `GRADING_STAGES` |

### Legitimate defer (post-launch / Phase 2) — user signs off

| ID | What | Why defer |
|----|------|-----------|
| A-005 | Matura Desktop dashboard with data-sidebar (weak topics + recent activity) | Desktop-only polish; most users on mobile |
| A-010, A-031, A-032 | Full Profile screen + Settings | Needs auth + user model (Phase 2) |
| A-011, A-012 | Achievements / badges / 14-day streak bar | No data model; needs gamification scaffolding |
| A-013 | Minutes-per-day heatmap metric | Impossible without session tracking |
| A-014 | Full black-screen camera viewfinder chrome | MISMATCH-002 user-approved; functionally identical to file picker |
| A-018 | Paper-texture preview "Twoje rozwiązanie" card on result | Polish detail |
| A-023 | ⌘K search / command palette | Keyboard-power-user affordance |
| A-025 | Paper-texture ruled-lines background | Decoration |
| A-026 | Dark mode | Tokens partial, no screens designed |
| A-028, A-029 | Warmer empty states / custom skeletons | Both technically present, could be nicer |
| A-034 | Desktop user dropdown menu | Needs user model |
| B-005 | Desktop table view in task browser | Accepted per Chunk 3-B decision; matches handoff direction |
| B-006 | Elo rating display on mastery list | Accepted — handoff also omits |

---

## 5. Recommendation

The `feat/ui-redesign-handoff` branch **should not merge as-is.** Four items should be fixed inside this branch before merge (they are either outright bugs or lost-pre-redesign features that took 5-30 minutes each to build originally and take the same to restore): `[B-003]` level toggle, `[A-002]` sublabel drift, `[B-025]` "prób" copy, and a quick visual-QA pass on the Playful palette against seeded attempts. Total: half a day.

Four items should land in a Phase 4b follow-up branch (not blocking merge but blocking launch): the **full landing page `[A-001]`** (the single biggest unshipped piece — Chunk 3-A never ran, and without a landing the branch has no acquisition funnel), **error states `[A-030]`**, **restoring 2-3 suggestions and worst-tags on home** (`[B-001]` + `[B-002]` + `[B-004]` — three items that collectively make the home screen feel less sparse on day 1). Total: 2-3 days.

Everything else is legitimate Phase 2+ work: Profile, achievements, dark mode, desktop-data-sidebar — they need auth / new data models / dedicated design work and cutting them was correct. The `[A-001]` landing is the surprise here — reading the plan, a user would assume it was executed alongside the other page reskins; reading the log, Chunk 3-A simply isn't there. That's the single biggest process gap in the branch, not a content gap.

The recommended merge sequence: (1) fix the four must-restore items in this branch, (2) open the branch PR with the must-have fixes, (3) open `feat/landing-page` from this branch for the landing redesign + error states + home-page density restoration, (4) merge both sequentially into main.
