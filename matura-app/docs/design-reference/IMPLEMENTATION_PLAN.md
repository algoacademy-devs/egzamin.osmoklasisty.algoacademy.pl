# IMPLEMENTATION PLAN — UI Redesign (Handoff → Production)

Produced by the architect agent on 2026-04-22 from `INVENTORY.md` (design) + `CURRENT_APP_INVENTORY.md` (current app + business-logic invariants) + root/app `CLAUDE.md`s + Pass D visual-system spec.

Rule overriding everything below: **logic wins over design.** Every mismatch is resolved by bending the design, not the code in `src/lib/**` or `src/app/api/**`.

---

## 1. Design-vs-Pass-D Reconciliation

Three visual specs exist simultaneously: (a) current `globals.css` with cold zinc tokens, (b) the Pass D spec (warm cream tokens defined but never applied to `globals.css`), and (c) the handoff's `styles.css` (warm OKLCH cream + terracotta + Instrument Serif + JetBrains Mono). The Desktop.html itself adds a fourth layer: it has a "playful" variant (green/Nunito, Duolingo-clone) and a "studious" variant (black accent/Fraunces). Neither desktop variant is the right target. The **mobile JSX screens (`screens-*.jsx`) using `styles.css` are canonical** — they represent the refined direction the designer converged on.

### Color Palette

| Family | Current `globals.css` | Pass D | Handoff `styles.css` | Final canonical | Rationale |
|--------|-----------------------|--------|----------------------|-----------------|-----------|
| Page bg | `#f4f4f5` (cold zinc) | `#F7F3EC` (warm cream) | `oklch(0.985 0.008 80)` ≈ `#fafaf8` | `oklch(0.985 0.008 80)` | Handoff wins. Pass D's #F7F3EC is too yellow. |
| Secondary bg | none | `#EFE7D7` | `oklch(0.975 0.010 80)` ≈ `#f5f4f2` | `oklch(0.975 0.010 80)` | Handoff wins. |
| Surface (cards) | `#ffffff` | `#FFFCF6` | `oklch(1 0 0)` | `#ffffff` | Pure white for cards — all three essentially agree. |
| Primary ink | `#18181b` | `#1C1917` | `oklch(0.22 0.010 80)` | `oklch(0.22 0.010 80)` | Near-black, OKLCH for consistency. |
| Muted ink | `#52525b` | `#57534E` | `oklch(0.42 0.010 80)` | `oklch(0.42 0.010 80)` | Handoff wins. |
| Subtle ink | `#71717a` | `#78716C` | `oklch(0.60 0.010 80)` | `oklch(0.60 0.010 80)` | Handoff wins. |
| Border default | `#e4e4e7` | `#E8DFCF` | `oklch(0.92 0.008 80)` | `oklch(0.92 0.008 80)` | Handoff wins — warm, OKLCH consistency. |
| Border strong | `#d1d1d6` | `#D6CCB7` | `oklch(0.88 0.010 80)` | `oklch(0.88 0.010 80)` | Handoff wins. |
| Chip/bg-fill | `#f0f0f1` | `#EFE7D7` | `oklch(0.975 0.010 80)` | `oklch(0.975 0.010 80)` | Uses bg-2 in handoff. |
| Accent | `#b45309` (amber-700) | `#B45309` (same) | `oklch(0.68 0.15 55)` ≈ `#c97a3a` | `oklch(0.68 0.15 55)` | Same hue family; OKLCH consistency. |
| Accent-soft | none | none | `oklch(0.95 0.04 70)` | `oklch(0.95 0.04 70)` | **New token** — chip-accent, readiness card bg. |
| Accent-ink | none | none | `oklch(0.38 0.10 55)` | `oklch(0.38 0.10 55)` | **New token** — text on accent-soft bg. |
| Success | `#15803d` | `#15803D` | `oklch(0.68 0.14 155)` | `oklch(0.68 0.14 155)` | Slightly desaturated, WCAG-friendly. |
| Success-soft | none | none | `oklch(0.94 0.05 155)` | `oklch(0.94 0.05 155)` | **New token** — grading result hero bg. |
| Warning (partial) | `#b45309` | `#B45309` | `oklch(0.78 0.13 80)` ≈ amber | `oklch(0.78 0.13 80)` | **Conflicts — new wins.** Pass D aliased warning = accent; handoff distinguishes amber vs terracotta for partial scores. |
| Warning-soft | none | none | `oklch(0.96 0.06 85)` | `oklch(0.96 0.06 85)` | **New token.** |
| Danger | `#b91c1c` | `#B91C1C` | `oklch(0.62 0.18 25)` | `oklch(0.62 0.18 25)` | Handoff wins, OKLCH consistency. |
| Danger-soft | none | none | `oklch(0.95 0.05 25)` | `oklch(0.95 0.05 25)` | **New token** — grading result hero bg when score is poor. |

### Typography

| Setting | Current | Pass D | Handoff | Final | Rationale |
|---------|---------|--------|---------|-------|-----------|
| Serif | `Charter, Iowan Old Style, Georgia` | same | Instrument Serif (Google Fonts) | **Pass D wins.** Keep system stack. | No Google Fonts — avoid font-load latency on mobile 4G. |
| Sans | `Aptos, Inter Variable, Inter, …` | same | `Inter, system-ui` | Keep current. | Aptos is Windows 11+ default; Inter fallback. Both are system fonts. |
| Mono | `ui-monospace, JetBrains Mono, Menlo` | same | JetBrains Mono (Google Fonts) | Keep current. | `ui-monospace` covers all modern platforms. |
| Font feature settings | none | none | `"ss01", "cv11"` | Add to `body` | Low-cost Inter refinement, no font-load dependency. |
| Tabular nums | Utility class | Utility class | Utility class | Unchanged. | |

### Border Radii — expand Pass D's 2-value system to 3

Pass D mandates `4px` + `9999px` only. The handoff uses 4 radii (`8 / 12 / 18 / 24`). Using `4px` only would make the design look rigid.

**Decision:**
- `--radius-sm: 8px` — buttons, inputs, small chips (was 4px in Pass D)
- `--radius-md: 14px` — standard cards, collapsibles (new)
- `--radius-pill: 9999px` — status chips, progress bar fills

Pass D's "max 2 radii" rule is relaxed to **"max 2-3 visible radii per view — never 4+"**.

### Shadows

| Shadow | Pass D | Handoff | Final |
|--------|--------|---------|-------|
| Default | none (borders) | none | none — borders win |
| Sticky header | `0 1px 0 rgba(28,25,23,0.06)` | none | Keep Pass D's `--shadow-sticky` |
| Card hover | none | subtle `--shadow-sm` | Accept for hover-only states |
| Modal | `0 8px 24px -8px rgba(28,25,23,0.18)` | `--shadow-lg` | Keep `--shadow-modal`, add `--shadow-card-hover` |

### Motion

| Use case | Pass D | Handoff | Final |
|----------|--------|---------|-------|
| Fast (hover/focus) | 120ms ease-out | 150ms ease | 150ms ease |
| Base | 200ms ease-out | 200ms ease | 200ms ease |
| Slow (modal/sheet) | 400ms ease-out | 350ms ease | 350ms ease |
| Loading stages | not specified | 1400ms linear | 1400ms linear (grading only) |

### Gradients — hard rule

Pass D bans all gradients. The handoff violates this in three places:
- `screens-home-list.jsx:33` — home hero `linear-gradient(180deg, var(--accent-soft), var(--bg) 70%)`
- `screens-home-list.jsx:74` — recommendation card `linear-gradient(135deg, var(--surface), oklch(0.99 0.02 70))`
- `screens-progress-profile.jsx:27` — readiness card `linear-gradient(135deg, var(--accent-soft), var(--surface))`

**Pass D wins on all three.** Replace with solid `var(--color-accent-soft)` (or surface with accent-tinted border for recommendation card). Covered by [MISMATCH-005].

---

## 2. Mismatches Requiring User Decision (CRITICAL)

### [MISMATCH-001] Navigation structure — design has Dashboard+Browse as separate screens; app combines them at `/zadania`

**Design:** Home (Dashboard) is separate from Baza zadań (Task Browser) — separate sidebar items, separate mobile tabs.
**Logic:** Currently `/zadania` combines `ProgressSummary` + `NextTaskButton` + `TaskBrowser` in one page. `/` is the marketing countdown.
**Recommendation:** Keep `/zadania` as the combined page; add an in-page tab toggle (Home / Baza). Avoids breaking shared links with filter params.
**User decision:** Two separate routes (breaks bookmarks), or in-page tab?

### [MISMATCH-002] Solve flow — design shows 4-step animated progression; app is a single-component shell

**Design:** `SolveIntro → SolveCapture (camera UI) → SolveGrading (animated stages) → SolveResult`, full-screen states with animated transitions. SolveCapture is a full-screen black camera UI.
**Logic:** `SolveTaskShell` handles all states in one component with a `phase` local state. Upload uses `<input type="file" capture="environment">` — no camera chrome. Instant-grade ABCD bypasses upload entirely.
**Recommendation:** Add `phase` state to `SolveTaskShell`. The camera UI is cosmetic chrome around the same file input. Animated stages run during the API call. Instant-grade skips to `'result'`. All invariants preserved.
**User decision:** Full black-screen camera UI (1 extra day), or styled file input button (functionally identical, ships faster)?

### [MISMATCH-003] Profile screen — design shows school name/achievements/settings; app has no user model

**Design:** `/profile` shows `USER.name`, `USER.school`, exam goal, streak, achievements, settings.
**Logic:** No auth, no user object, no school data, no achievements, no reminders. The cookie user value in `layout.tsx` is a WIP stub.
**Recommendation:** Defer full Profile entirely for this branch. Profile tab either links to `/progress` as placeholder or is hidden.
**User decision:** Profile tab routes to `/progress`, or hide it entirely until post-auth?

### [MISMATCH-004] Grading result hero color by score — new behavior, but SAFE

**Design:** Hero bg changes by score: `ok-soft` (≥80%), `warn-soft` (40-79%), `bad-soft` (<40%).
**Logic:** Current result has no color-coded backgrounds. Invariant I: badges show exact %, no bucketing for stored data.
**Recommendation:** Add a `resultTone` derived value used ONLY for the hero bg color. Doesn't change score storage or displayed %. Compatible with Invariant I.
**User decision:** None. Noted for awareness.

### [MISMATCH-005] Readiness hero gradient vs. Pass D no-gradient rule

**Design:** `screens-progress-profile.jsx` + `screens-home-list.jsx` use `linear-gradient` on hero sections. Visually striking.
**Logic:** Pass D bans gradients.
**Recommendation:** Replace with solid `var(--color-accent-soft)`. Visually close enough.
**User decision:** Accept flat backgrounds, or carve out a Pass D exception for hero gradients?

### [MISMATCH-006] 7-day activity heatmap — "minutes/day" metric is impossible

**Design:** Progress shows "42 min średnio dziennie".
**Logic:** `StoredAttempt` has `createdAt` (ISO timestamp). Tasks-per-day + points-per-day are derivable. Minutes/day is not — app never records session duration.
**Recommendation:** Show tasks-per-day + points-per-day bars. Omit "minutes" entirely.
**User decision:** Is the 7-day chart needed for launch, or deferred?

### [MISMATCH-007] Desktop sidebar — needs user avatar + school name that don't exist

**Design:** 248px sidebar with logo, nav, goal countdown card, user avatar + school.
**Logic:** No user model. Countdown can use the hardcoded PP matura date from existing `Countdown` component.
**Recommendation:** Add responsive layout shell: sidebar (≥900px) + bottom tabs (<900px). Countdown from existing component. User slot shows generic "Maturzysta" placeholder.
**User decision:** Sidebar user slot — generic placeholder, or localStorage-stored name (also doesn't exist yet)?

### [MISMATCH-008] Instant-grade ABCD — design has no version selector or answer picker

**Design:** Only shows `SolveIntro → camera → grading → result`.
**Logic:** Invariant D: 1-pt ABCD tasks use instant-grade (A/B/C/D buttons + optional version selector). Removing it costs significant API tokens.
**Recommendation:** Keep instant-grade entirely. On SolveIntro, detect `isInstantGrade` and show ABCD picker inline instead of camera CTA. Use chip styling from handoff.
**User decision:** ABCD picker on task detail page (pre-solve-flow) or on SolveIntro step? (Current: on SolveTaskShell at top of solve page.)

### [MISMATCH-009] Landing page — public-page approval gate

**Design:** Full marketing page with pricing tiers (0 zł / 29 zł / 19 zł/mies), FAQ, social proof, countdown.
**Logic:** Per CLAUDE.md, any change to `/` requires **explicit user approval before commit**.
**Recommendation:** Plan + implement but STAGE before commit. Pricing tier copy in handoff is the clearest yet — use as approval proposal.
**User decision:** When will you review + approve the landing page copy + pricing?

### [MISMATCH-010] Streak counter — not implemented, but easy

**Design:** "11 dni z rzędu" on home + profile.
**Logic:** `StoredAttempt.createdAt` lets us compute it. Pure function over attempts, ~30 lines.
**Recommendation:** Add `computeStreak()` to `src/lib/ratings.ts` or new `src/lib/stats.ts`. Phase 3 polish.
**User decision:** None. Safe additive.

---

## 3. Scope + Cut List

### In Scope (branch `feat/ui-redesign-handoff`)

- Design token overhaul — `globals.css` warm OKLCH, expanded radii, font features
- Responsive root layout — sidebar ≥900px, bottom tab bar <900px, mobile top bar
- Landing page `/` — full redesign (requires user approval before commit)
- Task browser `/zadania` — filter UI, row styling, PP/PR segmented control, year groups
- Task detail `/task/[id]` — metadata grid, collapsible answer/rubric, CKE requirement card
- Solve flow `/solve/[id]` — 4-phase progression, ABCD instant-grade preserved, file validation unchanged
- Progress `/progress` — readiness hero (flat bg), mega-tag grid, worst-first mastery, filters
- Polish copy alignment — all pages verified against handoff strings

### Deferred (post-launch or separate branches)

- **Full Profile screen** — requires user model (Phase 2 / Supabase)
- **"Minutes/day" metric** — impossible without time tracking
- **Achievements** — no data model
- **Settings panel** (reminders, export, CKE handbook) — mostly requires backend
- **Dark mode** — tokens defined but no complete dark screens
- **Geometry figure crops** — separate `feat/mobile-task-images` branch
- **Camera viewfinder chrome** — Phase 2
- **Stats `/stats`** — token reskin only, keep existing layout
- **⌘K search** — shown in Desktop.html, not in scope
- **Pricing tier Stripe integration** — copy only, no paywall

---

## 4. Implementation Order (Phased, Parallelizable)

### Phase 0: Token Foundation (BLOCKING, single agent, ~2-3h)

**Chunk 0-A: Design token overhaul**
- Files: `matura-app/src/app/globals.css`
- Changes: Warm OKLCH palette, new tokens (`accent-soft`, `accent-ink`, `ok`, `ok-soft`, `warn`, `warn-soft`, `bad`, `bad-soft`), `--radius-sm: 8px`, `--radius-md: 14px`, `font-feature-settings` on body
- **Pre-change grep:** `grep -r "color-ground\|color-surface\|color-ink\|color-border\|color-chip\|color-accent\|color-success\|color-warning\|color-danger\|radius-sm\|radius-pill" src/` — enumerate every token usage before renaming
- Depends on: Nothing. Blocks everything.
- Complexity: S. Risk: Low.

### Phase 1: Layout Shell (BLOCKING, single agent, ~3-4h)

**Chunk 1-A: Responsive shell + navigation**
- Files: `src/app/layout.tsx` (modify); create `src/components/shell/{sidebar,bottom-tab-bar,mobile-top-bar}.tsx`
- Changes: Grid `[248px_1fr]` at ≥900px, single column below. Logout moves into sidebar/profile slot.
- Depends on: Phase 0. Blocks all page reskins.
- Complexity: M. Risk: Medium (affects all routes).

### Phase 2: Reusable Primitives (2 parallel agents, ~2-3h each)

**Chunk 2-A: Button + Chip + Card + Collapsible + ProgressBar**
- Files: `src/components/ui/{button,chip,progress-bar,collapsible}.tsx` (new)
- Depends on: Phase 0. Parallel with 2-B.
- Complexity: S. Risk: None.

**Chunk 2-B: Icons + status dots**
- Files: `src/components/ui/{icons,status-dot}.tsx` (new — minimal 20×20 stroke SVGs from handoff `icons.jsx`)
- Depends on: Phase 0. Parallel with 2-A.
- Complexity: XS. Risk: None.

### Phase 3: Page Reskins (up to 5 parallel agents)

Each route is independent. Agents MUST NOT touch `src/lib/**` or `src/app/api/**`.

**Chunk 3-A: Landing `/`** — `src/app/page.tsx`. Reference `Landing Page.html`. Requires user approval before commit.
- Depends on: 0, 1. Parallel with 3-B,C,D,E. Complexity: L. Risk: Low.

**Chunk 3-B: Task browser `/zadania`** — `src/app/zadania/page.tsx`, `task-browser/task-browser.tsx`, `home/next-task-button.tsx`, `progress/progress-summary.tsx`. Preserve URL params verbatim, Polish locale search, exact-% score badges.
- Depends on: 0, 1, 2. Complexity: L. Risk: Medium (Invariants E, H, I).

**Chunk 3-C: Task detail `/task/[id]`** — `src/app/task/[id]/page.tsx`, `task-detail/{task-attempts,task-detail-actions}.tsx`. Chip header, 2×2 meta grid, CKE materials card, CKE requirement card, collapsibles.
- Depends on: 0, 1, 2. Complexity: M. Risk: Low.

**Chunk 3-D: Solve flow `/solve/[id]`** — `src/app/solve/[id]/page.tsx`, `components/solve/solve-task-shell.tsx`. Add `phase` state machine. Grading stages animation during API call. Color-coded result hero. **Preserve: instant-grade ABCD path, file validation (15MB / 1600px / EXIF), `capture="environment"`, attempt save, confetti, Gemini/OpenAI fallback.**
- Depends on: 0, 1, 2. Complexity: XL. **Risk: HIGH (Invariants A, D, B, G).**

**Chunk 3-E: Progress `/progress` + Stats `/stats`** — `progress/{progress-summary,progress-tracker}.tsx`, `stats/stats-charts.tsx`, page files. Readiness hero (flat bg), mega-tag 2×2, mega-tag filter, 7-day bar chart (no minutes). Stats: token reskin only.
- Depends on: 0, 1, 2. Complexity: M. Risk: Medium (Invariant B — only visual changes).

### Phase 4: Polish (single agent, ~2-3h)

- Criterion `slideIn` animation on result rows
- Collapsible plus→cross rotation
- Loading dots on grading stages
- Polish copy cross-check against handoff
- Empty states (browser no-results, progress no-attempts)
- Error states (grading 502 friendly copy)
- Mobile 375px smoke test — no overflow
- `font-feature-settings` render verification
- `tabular-nums` audit on all numeric displays
- A11y: focus rings, `aria-expanded`, icon-button labels

---

## 5. Component Mapping (Design → Code)

| Design Name | Source | Current Component | New File | Logic Touchpoints |
|-------------|--------|-------------------|----------|-------------------|
| MobileHeader | screens-home-list.jsx | inline | `src/components/shell/mobile-top-bar.tsx` | None |
| Sidebar | Matura Desktop.html | none | `src/components/shell/sidebar.tsx` | Cookie user (layout) |
| BottomTabBar | screens-home-list.jsx | none | `src/components/shell/bottom-tab-bar.tsx` | Active route |
| Dashboard (Home) | screens-home-list.jsx | `zadania/page.tsx` top + `ProgressSummary` | same | None |
| TaskBrowser | screens-home-list.jsx | `task-browser/task-browser.tsx` | same (reskin) | Invariants E, H, I |
| TaskDetail | screens-detail-solve.jsx | `task/[id]/page.tsx` + attempts/actions | same (reskin) | None |
| SolveIntro | screens-detail-solve.jsx | `SolveTaskShell` (phase 'intro') | same | None |
| SolveCapture | screens-detail-solve.jsx | `SolveTaskShell` (phase 'upload') | same | Invariant G |
| SolveGrading | screens-detail-solve.jsx | inline spinner | `SolveTaskShell` (phase 'grading') | None (visual) |
| SolveResult | screens-detail-solve.jsx | existing result | `SolveTaskShell` (phase 'result') | Invariants A, D |
| Progress | screens-progress-profile.jsx | `progress/*` | same (reskin + mega-tag filter) | Invariant B |
| Profile | screens-progress-profile.jsx | none | **Deferred** | N/A |
| Collapsible | screens-detail-solve.jsx | inline | `src/components/ui/collapsible.tsx` | None |
| ProgressBar + GoalMarker | screens-progress-profile.jsx | inline | `src/components/ui/progress-bar.tsx` | None |
| Chip variants | styles.css | inline | `src/components/ui/chip.tsx` (if 3+ uses) | None |
| Icon set | icons.jsx | none | `src/components/ui/icons.tsx` | None |
| Landing | Landing Page.html | `src/app/page.tsx` | same | Public-page gate |

---

## 6. What Implementers Must NOT Touch

**API routes + grading (UNTOUCHABLE):**
```
src/app/api/grade/route.ts
src/lib/grading.ts
src/lib/image-processing.ts
src/lib/file-validation.ts
```

**Progress + rating (UNTOUCHABLE):**
```
src/lib/attempts.ts
src/lib/ratings.ts
src/lib/score.ts
src/lib/task-selection.ts
```

**Task data contract (UNTOUCHABLE):**
```
src/lib/types.ts
src/lib/tasks.ts
src/data/tasks/
scripts/sync-data.sh
```

**Build config (UNTOUCHABLE):**
```
next.config.ts
postcss.config.mjs
package.json
tsconfig.json
.pre-commit-config.yaml
.github/workflows/*.yml
```

**Additional rules:**
- Never change localStorage key `"matura:grading-attempts:v1"` — user data loss
- Never change `ATTEMPTS_UPDATED_EVENT` name
- Never change Elo K-factor (40), start rating (1500), denominator (400)
- Never change URL search params (mega, sub, level, year, type, sort, dir, page, q)
- Never change `extractScore()` field names (pointsAwarded, maxPoints, points_awarded, max_points)
- Never change `capture="environment"` on the file input

---

## 7. Verification Plan

**Baseline (every merge):**
```bash
cd /Users/mcjmk/matura.algoacademy.pl/matura-app
npx tsc --noEmit && npm run lint && npm run build
```

**Golden path (manual, GEMINI_API_KEY):**
1. `localhost:3000` at 375px viewport, land on `/` — countdown + no overflow
2. CTA → `/zadania` → filter chips work, search "funkcje" finds results
3. Open a task → 4 metadata tiles render, collapsibles expand
4. "Rozwiąż i sprawdź z AI" → SolveIntro
5. Attach photo → Grading stages animate → result with criteria breakdown
6. `/progress` shows new attempt
7. Second tab `/zadania` — cross-tab sync shows attempt
8. Next-task suggestion on result page ≠ current task

**Instant-grade:**
1. Find 1-pt ABCD (e.g. matura PP 2025 task 1)
2. Solve page shows ABCD picker instead of camera
3. Select answer → instant result, no spinner
4. Attempt saved to localStorage

**URL params:**
- `?mega=Algebra&level=PP&sort=difficulty&dir=desc` → reload → preserved
- Same URL in incognito → same filter state

**Regression:**
- Elo next-task selection before/after redesign (log output)
- `bestScorePercent()` returns identical values
- Search case-insensitivity ("funkcje" == "Funkcje")

**Mobile breakpoints:** 375, 390, 768, 1280 — no horizontal scroll at any. Bottom tab bar <900px, sidebar ≥900px.

---

## 8. Documentation Deliverables

1. `matura-app/docs/UI_REDESIGN.md` — what changed, what was preserved, rejected alternatives (gradients, Google Fonts, full camera UI)
2. `docs/adr/0001-ui-redesign-handoff-2026-04.md` — decision record: why handoff OKLCH over Pass D hex, why system fonts kept, why token-rename strategy
3. `docs/changelog-daily.md` — entry on merge day
4. `matura-app/docs/design-reference/IMPLEMENTATION_PLAN.md` — this file (landed)

---

## 9. Risks + Open Questions

**Risk 1 (HIGH): Token rename collision.** `color-warning` and `color-success` are currently aliases for `color-accent` (same `#b45309`). If we split them in the new system (warn = amber, accent = terracotta), components using `text-warning` silently change. Mitigation: full grep before Phase 0, explicit audit of every touched component.

**Risk 2 (HIGH): SolveTaskShell phase refactor regresses instant-grade or API call.** ~600 lines with interleaved instant-grade, API-grade, file-handling, confetti, attempt-save. Mitigation: extract phase logic into explicit state machine at top of component before touching UI.

**Risk 3 (MEDIUM): Mobile top bar conflicts with page-level headers.** Progress has serif h1, task detail has back link. Decide: shell top bar owns title (sidebar pattern) or pages own their own top bar (nested)?

**Risk 4 (MEDIUM): Desktop sidebar width forces content reflow.** 248px sidebar at 1024px leaves ~776px. Task browser desktop table assumes full width. Audit at this width before shipping.

**Risk 5 (LOW): OKLCH not supported in old browsers.** Chrome 111+, Firefox 113+, Safari 15.4+. Polish high schoolers are overwhelmingly modern. Theoretical.

**Open questions:** See MISMATCH-001, 002, 003, 005, 007, 009 above.

---

## Executive Summary

The handoff introduces a warm OKLCH token system (cream bg + terracotta accent), a responsive sidebar/bottom-tab shell, and a 4-screen solve flow with animated grading stages. The primary tension with existing code is **architectural** (no sidebar, single-route dashboard+browser, single-component solve shell) rather than **logical** (all business invariants live in `src/lib/` and stay untouched). The most consequential finding is three `linear-gradient` violations of Pass D's no-gradient rule — logic wins; flatten to solid `accent-soft`. The highest-risk single change is the `SolveTaskShell` phase refactor (Invariants A + D). The recommended first move is **Phase 0 — Chunk 0-A** token overhaul, which unlocks all downstream parallel work with zero logic risk.

**Top 5 mismatches requiring user decision before implementation:**

1. **[MISMATCH-005]** Accept flat `accent-soft` replacing hero gradients, or carve out a Pass D exception?
2. **[MISMATCH-009]** When will landing page copy + pricing be reviewed? Blocks Chunk 3-A.
3. **[MISMATCH-001]** Dashboard/browser — separate routes (breaks bookmarks) or in-page tabs?
4. **[MISMATCH-002]** Camera UI — full black-screen viewfinder (+1 day) or styled file input button?
5. **[MISMATCH-003]** Profile tab — route to `/progress` as placeholder, or hide until post-auth?

**Recommended Phase 1 first-move:** Chunk 0-A (token overhaul in `globals.css`). Single agent, 2-3h, zero regression risk. After it lands, all 5 page agents can dispatch simultaneously.
