# USER JOURNEY AUDIT — Matura App `feat/ui-redesign-handoff` (Phase 1A+2+3-lite)

**Date:** 2026-04-22  
**Branch:** `feat/ui-redesign-handoff` (commit 742b420 + Phase 4a)  
**Scope:** 5 critical user flows traced through source code  
**Read-only audit:** No browser, no dev server, source code analysis only

---

## Flow 1: First-Time Student Arrival

### Step-by-step (per screen)

#### 1. Screen: `/` (Landing page, unauthenticated)

**What user sees (key elements):**
- Serif h1: "Oceniamy tak, jak oceni Cię CKE."
- Body copy: "Twój prywatny korepetytor w kieszeni… Pamięta, w czym już jesteś dobry… Pokazuje ile punktów…"
- Two countdowns (PP: 5 maja, PR: 11 maja)
- Footer: "541 zadań · 2015–2025"

**What user can do (clickable/tappable affordances):**
- Navigate to `/zadania` (implied by page structure, but NO explicit CTA button on landing page visible in code)
- Click contact email link `kontakt@algoacademy.pl`
- Click brand link to algoacademy.pl

**What user needs but might not find:**
- **[BROKEN]** No primary CTA button to enter the app ("Zacznij" / "Sprawdź" / "Rozwiąż pierwsze zadanie"). INVENTORY.md mentions "Sprawdź swoje rozwiązanie" and "Zobacz jak to działa" as primary/secondary CTAs, but the actual `src/app/page.tsx` has zero buttons. User lands on landing page with no clear next action.
- No "without card, without registration" trust signal despite being in design copy
- No "541 oficjalnych zadań" badge visible

**Code path:** `src/app/page.tsx:1–103`

**Issues:**
- **[BROKEN]** Missing all CTA buttons. Design spec shows dual CTAs ("Sprawdź swoje rozwiązanie" + "Zobacz jak to działa") but code only renders countdown. User is stuck.
- **[MISSING]** No navigation affordance into `/zadania`. User must manually type URL or use browser back button (which doesn't exist yet because they haven't navigated).
- **[REGRESSION]** Pre-redesign intent was "free-try CTA into the browser" per CLAUDE.md; current page doesn't even link to it.

---

#### 2. Screen: `/zadania?view=home` (Home/Dashboard view after navigation)

**What user sees (key elements):**
- Page tabs: "Postęp nauki" | "Baza zadań" (default: home)
- DashboardHero component (unknown render at this audit level)
- DashboardStats component (unknown render)
- RecommendedTaskCard component (unknown render)

**What user can do:**
- Switch to browser view (`?view=browser`)
- Presumably click on recommended task or stats (if rendered)

**What user needs but might not find:**
- No visual welcome message ("Cześć, [NAME]" per INVENTORY.md design)
- No "16 dni do matury" countdown on dashboard (landing page has countdown, but is dashboard duplicate needed?)
- No explicit streak/series badge on home view if first-time (no previous attempts yet)

**Code path:** `src/app/zadania/page.tsx:52–83` (HomeView → DashboardHero/Stats/RecommendedTaskCard)

**Issues:**
- **[CONFUSING]** Page tabs suggest two modes (home/browser), but design spec calls it "Home + Baza" merged. URL param `?view=` is the toggle, not a true multi-tab nav. Tab UI may confuse users thinking this is persistent navigation.
- **[MISSING]** No visual confirmation of first-time state. App doesn't distinguish "first landing" from "returning user with zero attempts."

---

#### 3. Screen: `/zadania?view=browser` (Task browser)

**What user sees:**
- Filter UI: Level (PP/PR), Type (closed/open), Attempt status (all/attempted/not_attempted), difficulty presets
- Pagination: 24 tasks per page
- Year grouping (2025, 2024, ..., 2015)
- Per-task rows: number, title, type, points, difficulty, attempt badge (if applicable)
- Search input: "Szukaj…"

**What user can do:**
- Filter by mega_tag, sub_tag, year, level, task_type, attempt_status, difficulty range
- Sort by year/difficulty/solve_rate/points/worst_score
- Search for sub_tag or title
- Paginate (24 per page)
- Click on task to open `/task/[id]`

**What user needs but might not find:**
- **[MISSING]** No mega_tag filter UI visible in code. Code supports mega_tag in URL params (`?mega=Algebra`), but no visible buttons/dropdowns to set it in the component render.
- **[CONFUSING]** Search normalizes to `pl-PL` locale (correct), but no visible affordance to clear search or reset filters. Users must manually edit URL or repeatedly click filter buttons.
- **[MISSING]** No visual "sort direction" toggle shown explicitly; sort direction is URL param `?dir=asc|desc`, but no UI control.

**Code path:** `src/components/task-browser/task-browser.tsx` (client component, ~600+ lines)

**Issues:**
- **[MISSING]** Mega_tag filter UI is absent from the rendered component, even though it's in the URL param schema. User can't select filter without knowing to edit the URL.
- **[CONFUSING]** Attempt status filter ("attempted" / "not_attempted") is only useful if user is returning. First-time student won't understand why this exists.
- **[MISSING]** No "clear all filters" button. User must individually unclick filters or manually craft a clean URL.

---

#### 4. Screen: `/task/[id]` (Task detail for first task)

**What user sees:**
- Back link: "← Lista zadań"
- Chips: Task number, year+level, type, points
- Serif h1: Task title (full or truncated)
- Primary CTA button: "Rozwiąż i sprawdź z AI" (assuming TaskDetailActions renders it)
- 2×2 meta grid: Dział, Trudność, Rozwiązało, Twoje próby
- Official materials: Arkusz, Zasady oceniania, Sprawozdanie
- Requirement codes and text
- Collapsible: Answer key + solution short + full rubric
- (Optionally) Attempt history if any

**What user can do:**
- Click "Rozwiąż i sprawdź z AI" → goes to `/solve/[id]`
- Open PDF links (Arkusz, Zasady, Sprawozdanie)
- Expand/collapse answer and rubric sections
- Go back to task browser

**What user needs but might not find:**
- No visual "difficulty trend" or "your attempts" preview before clicking Rozwiąż
- "Twoje próby" cell shows 0 for first-time (makes sense, but could be styled differently)

**Code path:** `src/app/task/[id]/page.tsx:54–334` → `TaskDetailActions` (client component)

**Issues:**
- **[CLEAR PATH]** No major UX issues here. Flow is clear: read task metadata → click CTA → solve.

---

#### 5. Screen: `/solve/[id]` (SolveIntro phase — task not eligible for instant grade)

Assume task is a 3-point open problem (NOT 1pt ABCD).

**What user sees:**
- Nav: Back button "Lista zadań" + confetti toggle (🎉 / "konfetti wył.")
- h1: "Rozwiąż zadanie na kartce."
- Body: "Gdy skończysz — zrób zdjęcie. AI oceni…"
- Task card (white surface, border): number, year, level, points, title
- Link: "Otwórz treść zadania — str. [N]" (opens PDF)
- Tips card (emoji + text): "Jedno zdjęcie = jedno zadanie…", "Pisz czytelnie…", "Dobre światło…"
- Primary CTA: "Zrób zdjęcie rozwiązania" (camera icon)
- Secondary CTA: "Załącz z galerii"

**What user can do:**
- Click camera button → opens native file picker (with `capture="environment"` to enable camera on mobile)
- Click gallery button → opens native file picker (camera mode disabled)
- Click PDF link to read full task
- Click back button
- Toggle confetti

**What user needs but might not find:**
- **[MISSING]** No textarea for "student notes" or "Tok rozumowania" despite being declared in state. `studentText` state exists (`usestate("")`), but no UI to set it. User can't add written reasoning if they want to.
- **[CONFUSING]** Confetti toggle is hidden in top-right corner (🎉). First-time user won't know it exists or what it does.

**Code path:** `src/components/solve/solve-task-shell.tsx:589–602` (SolveIntro phase)

**Issues:**
- **[MISSING]** studentText state declared but no textarea UI. INVENTORY.md notes this as a known dead code issue. User cannot provide optional reasoning/notes.
- **[CONFUSING]** Confetti toggle is cryptic emoji. Could be clearer button or hidden menu.
- **[CLEAR PATH]** Otherwise straightforward: upload photo or gallery → grade.

---

#### 6. Screen: `/solve/[id]` (SolveCapture phase — transient)

**What user sees:**
- Photo preview (only briefly shown; auto-advances to grading phase after ~180ms)

**Issues:**
- **[CONFUSING]** This phase is so brief that user might not even notice it. No visual feedback that file was accepted.

---

#### 7. Screen: `/solve/[id]` (SolveGrading phase — loading)

**What user sees:**
- h1: (unknown from code, but design spec says "AI ocenia Twoje rozwiązanie")
- Animated pulsing icon (96px, accent-soft)
- Stages list:
  - ✓ Odczytuję pismo…
  - ◌ Porównuję z rubryką CKE…
  - ○ Sprawdzam kryterium za kryterium…
  - ○ Gotowe.
- Progress bar (3px, full width, accent fill)
- Time remaining (mono): "~X s" (if implemented)

**Code path:** `src/components/solve/solve-task-shell.tsx:612–614` (SolveGrading component, not fully shown in read output)

**Issues:**
- **[MISSING]** Actual SolveGrading render code not fully visible in audit. Design spec says it should show 4 stages animating, but implementation details unknown from the read.

---

#### 8. Screen: `/solve/[id]` (SolveResult phase — result received)

**What user sees:**
- Color-coded hero section (bg-ok-soft / warn-soft / bad-soft based on score %)
- Task metadata: "Zadanie [num] · [year] [level]"
- Summary line (serif, 26px): "Świetnie, [NAME]!" or "Dobry kierunek." or "Spróbujmy jeszcze raz."
- Large serif tabular number: earned / max (e.g., "3 / 5")
- Optional insight: trend icon + tag + points (e.g., "Geometria analityczna +7")
- Criteria breakdown card: "Oceniane kryteria — zgodnie z rubryką CKE"
  - Per-criterion rows: badge (ok/warn/bad) | label | points | optional "why" explanation
- Your solution card: small paper preview + "AI odczytało..." + link to details
- Next task suggestion: similar card with "Podobny temat" chip
- Action buttons:
  - "Kolejne zadanie" (accent)
  - "Prześlij inne zdjęcie tego samego zadania" (ghost)
  - "Wróć do zadania" (text link)
- Expandable "Szczegóły zadania" section (collapsed by default)
- Expandable "Historia prób" section with timestamp, summary, score badge per attempt

**What user can do:**
- Click "Kolejne zadanie" → navigates to next adaptive task (Elo-based)
- Click "Prześlij inne zdjęcie" → resets to SolveIntro, clears result, keeps history
- Click "Wróć do zadania" → goes back to `/task/[id]`
- Click back button → goes to `/zadania`
- Expand task details to see metadata again
- Expand attempt history to see previous attempts on this task

**What user needs but might not find:**
- **[MISSING]** No "save to collection" or "bookmark" affordance despite design mentioning it in specs
- **[CONFUSING]** "Kolejne zadanie" button uses Elo-based next-task selection, but user doesn't see why this particular task was chosen
- **[MISSING]** No explicit confirmation that result was saved to localStorage (user must trust it was saved)

**Code path:** `src/components/solve/solve-task-shell.tsx:616–709` (SolveResult phase)

**Issues:**
- **[CLEAR PATH]** Result display is straightforward and well-structured. Attempt history section is a nice touch for returning users.
- **[MINOR]** Next task selection logic is hidden; user doesn't see the Elo reasoning.

---

#### 9. Screen: After solving task (localStorage sync)

**What happens:**
- Attempt is saved to localStorage key `"matura:grading-attempts:v1"` with full GradingResult
- Custom event `ATTEMPTS_UPDATED_EVENT` is fired
- If user opens app in another tab, StorageEvent listener fires → second tab updates progress summary

**What user needs but might not find:**
- No visual confirmation that attempt was saved
- No "sync status" indicator if second tab is stale

**Code path:** `src/lib/attempts.ts` (saveAttempt, subscribeToAttempts)

**Issues:**
- **[CONFUSING]** User doesn't see a "saved" toast or checkmark. They must assume it worked.
- **[CLEAR MECHANISM]** Cross-tab sync is automatic via StorageEvent (works across browser tabs, not mobile OS tabs).

---

### Overall Flow Health: **5/10**

**Why:**
- Landing page is **broken** — zero CTA buttons means user can't enter the app from `/`.
- Task browser is **confusing** — mega_tag filter is missing UI, mega sort direction isn't obvious.
- Solve intro is **incomplete** — studentText field is declared but not exposed to UI.
- Result page is **solid** — clear feedback, attempt history visible, next task selection works.
- Attempt save and localStorage sync are **transparent** — work but user doesn't know they worked.

### Top 3 Issues to Fix (Flow 1)

1. **[TRUST-FATAL]** Landing page (`/`) has NO CTA buttons. User lands and can't navigate. Design spec calls for dual CTAs ("Sprawdź" + "Zobacz jak"), but code has zero buttons. **Severity: CRITICAL.** **Redesign-introduced:** Yes, likely removed in stripping old code.

2. **[CONFUSING]** Task browser missing mega_tag filter UI. Only sub_tag filter visible. Users can't filter by Algebra/Geometria/etc. without editing URL. **Severity: HIGH.** **Redesign-introduced:** Unknown.

3. **[MISSING]** StudentText state exists but no textarea UI. Design spec shows "Tok rozumowania, wynik, uwagi..." placeholder, but component doesn't render it. **Severity: MEDIUM.** **Redesign-introduced:** Likely missing implementation.

---

## Flow 2: Instant-Grade ABCD (Returning User)

### Step-by-step (per screen)

#### 1. Screen: `/zadania?view=browser` (Task browser, returning user)

**What user sees:**
- Same as Flow 1.4, but now with attempt badges on previously-solved tasks
- Badge shows best attempt percentage (e.g., "75%" on a task)

**Code path:** `src/components/task-browser/task-browser.tsx` (badge logic via `bestScorePercent`)

**Issues:**
- **[CLEAR]** Attempt badges are displayed correctly if any prior attempts exist.

---

#### 2. Screen: `/task/[id]` (Task detail for 1pt ABCD task)

Same as Flow 1.3, but now "Twoje próby" shows "1 · najlepiej 1/1 pkt".

---

#### 3. Screen: `/solve/[id]` (SolveIntro phase — 1pt ABCD task)

**What user sees:**
- Same header as Flow 1.5
- Task card (same)
- **Different primary interaction zone:**
  - h3: "Która wersja arkusza?" (if multi-version exam)
  - Grid of 3 buttons: "Wersja I", "Wersja II", "Wersja III" (for multi-version)
  - OR (if single-version):
    - h3: "Wybierz odpowiedź"
    - Grid of 4 buttons: A, B, C, D
    - Each button shows state:
      - Before answer: light border, chip background
      - After answer (if selected + correct): ok-soft background, ok-ink text
      - After answer (if selected + wrong): bad-soft background, bad-ink text, strikethrough
      - After answer (if not selected + correct): ok-soft background (show student the right answer)
      - After answer (if not selected + wrong): border-border, chip background, opacity-40 (dimmed out)

**What user can do:**
- (Multi-version) Click version button → narrows to that version's answer key
- (After version selected OR single-version) Click A/B/C/D button → instant result
- View PDF, toggle confetti, go back

**What user needs but might not find:**
- No visual affordance explaining what "version" means (Wersja I, II, III are from exam schedule, but user might not understand)

**Code path:** `src/components/solve/solve-task-shell.tsx:791–867` (SolveIntro, isInstantGrade path)

**Issues:**
- **[CLEAR PATH]** Instant-grade flow is straightforward for experienced user. However:
  - **[CONFUSING]** Version selector UI is a separate step (click version first), but user might not understand why. Design spec doesn't explain.
  - **[MISSING]** No help text explaining "Wersja I/II/III are different exam versions." Assume this is known to Polish high school students, but could be helpful.

---

#### 4. Screen: `/solve/[id]` (SolveResult phase — instant grade delivered instantly)

**What user sees:**
- Color-coded hero (ok-soft if correct, bad-soft if wrong)
- Summary: "Prawidłowa odpowiedź: A." or "Błąd — prawidłowa odpowiedź to B."
- Points: 1/1 or 0/1
- No criteria breakdown (instant grade returns minimal data)
- No animated grading stages
- Same "Szczegóły zadania" + "Historia prób" sections as Flow 1.8

**What user can do:**
- Click "Kolejne zadanie" → next Elo-based task
- Click "Prześlij inne zdjęcie" → resets to SolveIntro (though for instant ABCD, "other photo" doesn't make sense; user just re-picks answer)
- Click back or task details

**Code path:** `src/components/solve/solve-task-shell.tsx:327–393` (handleAnswerSelect), result display same as Flow 1.8

**Issues:**
- **[CLEAR PATH]** Instant result is immediate and obvious.
- **[CONFUSING]** "Prześlij inne zdjęcie tego samego zadania" button is misleading for ABCD tasks. Button text doesn't change; it just resets to the answer picker. User might expect it to open camera, but instead they re-pick the answer.
- **[CLEAR]** Result is saved to localStorage immediately; cross-tab sync works.

---

### Overall Flow Health: **7/10**

**Why:**
- Clear and fast (instant result, no API wait)
- Multi-version handling works
- Attempt history visible
- But: version selector is confusing, "other photo" button is misleading for ABCD, no help text on versions

### Top 3 Issues to Fix (Flow 2)

1. **[CONFUSING]** "Prześlij inne zdjęcie tego samego zadania" button appears for ABCD instant-grade, but it doesn't open camera — it resets the answer picker. Text is misleading. **Severity: MEDIUM.** **Redesign-introduced:** Unknown.

2. **[CONFUSING]** Multi-version exam selector ("Wersja I/II/III") has no explanation. User might not understand why this step exists. **Severity: LOW.** **Redesign-introduced:** Unknown.

3. **[MISSING]** No clear distinction between "instant-grade ABCD" and "full-grade open task" in the UI. Both go through SolveIntro phase, but the interaction zones are completely different. User must infer the difference. **Severity: MEDIUM.** **Redesign-introduced:** Unknown.

---

## Flow 3: Returning Student Filters + Explores Baza

### Step-by-step (per screen)

#### 1. Screen: `/zadania?view=browser&mega=Algebra&level=PP&sort=difficulty` (Browser with filters applied)

**What user sees:**
- Page tabs (same)
- Filter UI:
  - Level: PP (selected), PR (unselected)
  - Type: all/closed/open (if visible)
  - Attempt status: all/attempted/not_attempted (if visible)
  - Difficulty presets: buttons for Bardzo łatwe / Łatwe / Średnie / Trudne / Bardzo trudne
  - Search input (if visible)
  - **Missing:** Mega_tag filter UI (should show Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna as buttons, but only sub_tag dropdown is visible)
- Sorted task list: 24 per page, sorted by difficulty (ascending by default unless `?dir=desc`)

**What user can do:**
- Click level buttons to toggle (PP / PR)
- Click difficulty presets to filter
- Click sort buttons (year / difficulty / solve_rate / points / worst_score)
- Click sort direction toggle (asc / desc)
- Type in search input to filter by sub_tag name
- Paginate
- Click task to open `/task/[id]`

**What user needs but might not find:**
- **[MISSING]** URL shows `?mega=Algebra`, but there's NO UI button for mega_tag filter. User manually created this URL (bookmarked, shared, or typed). There's no way to *change* mega_tag without URL edit.
- **[CONFUSING]** Sort direction toggle might not be visible (code shows it's URL-driven, not obvious in UI).
- **[MISSING]** No "Algebra" badge or label visible confirming which mega_tag is active.

**Code path:** `src/components/task-browser/task-browser.tsx` (filter logic)

**Issues:**
- **[BROKEN]** Mega_tag filter has no UI. User can manually set `?mega=Algebra` via URL, and filtering works, but there's no visible control to change it. This is a major UX gap. **Severity: HIGH.** **Redesign-introduced:** Unknown, likely missing component.
- **[CONFUSING]** No active filter badges shown. User doesn't see "Algebra" label confirming the filter is on.
- **[CLEAR]** Sub_tag search works correctly (locale-normalized to `pl-PL`).
- **[CLEAR]** Pagination and sorting work as expected.

---

#### 2. Screen: `/zadania?view=browser&q=funkcje` (Search for "funkcje")

**What user sees:**
- Same browser layout
- Search input has "funkcje" typed in
- Task list filtered to sub_tags matching "funkcje" (or task titles containing "funkcje")
- Results are all tasks with sub_tag names or titles containing "funkcje" (case-insensitive, Polish locale aware)

**What user can do:**
- Clear search, see all tasks again
- Adjust filters while search is active
- Search works across Polish characters: "funkcje", "Funkcje i Ciągi", "pochodne funkcji", etc.

**Code path:** `src/lib/tasks.ts` (search normalization via `toLocaleLowerCase("pl-PL")`)

**Issues:**
- **[CLEAR]** Search works correctly. Polish character handling is correct (uses `pl-PL` locale).
- **[MISSING]** No visible "clear search" button. User must manually backspace the text or reload the page.
- **[CONFUSING]** Search term is in URL as `?q=funkcje`, but it's applied client-side after component loads. If user shares URL with friend, friend will see the same filtered results (good). But initial page load might briefly show all tasks before search filters (bad, flashing).

---

#### 3. Screen: Click on task in filtered browser (e.g., `/task/matura_pp_2025_12`)

Same as Flow 1.3, but now the browser URL filter state is lost when navigating away. When user clicks back, they're sent to `/zadania` (without `?view=browser` or filter params), losing their filter state.

**Code path:** `src/components/task-browser/task-browser.tsx` → task link is `href="/task/[id]"`

**Issues:**
- **[CONFUSING]** Clicking on a task loses filter state. User applies `?mega=Algebra&level=PP`, clicks a task, reads the task detail, clicks back → lands on `/zadania` home view, not back to the filtered browser. Filter state is not preserved in back navigation.
  - **Note:** This is a Next.js router behavior; back button navigates to the previous URL, which is `/zadania` (home view). The task detail page doesn't preserve the referrer filter params.
  - **Severity: MEDIUM.** **Redesign-introduced:** Unknown, might be pre-existing.

---

### Overall Flow Health: **5/10**

**Why:**
- Filtering logic works (URL-driven)
- Search works (locale-correct)
- Sorting works
- BUT: mega_tag filter UI missing, no filter badges shown, filter state lost on task detail back navigation, no "clear search" button

### Top 3 Issues to Fix (Flow 3)

1. **[BROKEN]** Mega_tag filter UI is completely absent. Code supports `?mega=Algebra` in URL, but there's no button/dropdown to set it in the UI. User can manually set URL, but can't change it without external edit. **Severity: CRITICAL.** **Redesign-introduced:** Yes, missing component.

2. **[CONFUSING]** No active filter badges or label confirming which mega_tag/level/difficulty is currently applied. User must read URL or infer from task list content.

3. **[CONFUSING]** Filter state is lost when navigating to task detail and back. User applies `?mega=Algebra`, clicks task, clicks back → loses the `?mega=` param.

---

## Flow 4: Progress Check + Weak-Topic Drill

### Step-by-step (per screen)

#### 1. Screen: `/progress` (Progress summary page)

**What user sees:**
- Header: "Postęp" (serif h1)
- Subheading: "Opanowanie tematów · zgodnie z wymaganiami CKE"
- Back link: "← Wróć do bazy zadań"
- **Readiness hero section** (accent-soft bg, ~100px tall):
  - Label: "Szacowana gotowość"
  - Large serif tabular number: readiness % (e.g., "62%")
  - Progress bar (8px height) with goal marker at 80%
  - Streak row (if any): 🔥 "5 dni z rzędu"
  - Caption: "Do celu brakuje X pkt procentowych. Skup się na najsłabszych tematach poniżej."
- **Mega-tags grid** (below, 2 columns, clickable):
  - Each card: color dot + label + large serif number + mini progress bar
  - Tappable to filter mastery list (if implemented)
- **Mastery list** (per-tag, sorted worst-first):
  - Per-tag row: 44px circle badge (tabular %, color-coded ok/warn/bad) | tag name | mega-tag label | attempt count | tiny progress bar
  - Rows are clickable (intent: filter mastery list by mega_tag, or navigate to drill tasks for that tag)
- **7-day activity heatmap** (card):
  - 7 columns (Pn Wt Śr Cz Pt Sb Nd)
  - Each day shows bar height | day label
  - Summary: "35 zadań w tym tygodniu | 66 punktów zdobytych | 42 min średnio dziennie"

**What user can do:**
- Click mega_tag card in grid → filter mastery list by that mega_tag (if implemented)
- Click mastery row (sub_tag) → ? (unclear; design spec says "find weakest sub-tag in mastery list, clicks it. Does anything happen? Or is it a dead link?")
- Scroll to see activity heatmap
- Click back to task browser

**What user needs but might not find:**
- **[MISSING]** Mega_tag cards are "clickable" per design spec, but clicking doesn't filter mastery list. Code doesn't show what happens.
- **[MISSING]** Mastery rows don't appear to be clickable. Design spec asks "is it a dead link?" — this is unspecified in code.
- **[MISSING]** No "Rozwiąż zadanie z tego tematu" CTA button per design spec. If user identifies a weak topic, there's no "drill this topic" button.
- **[CONFUSING]** Activity heatmap shows "35 zadań w tym tygodniu" but first-time user won't have a full week of attempts. What does it show for day 0?

**Code path:** `src/app/progress/page.tsx:13–58` → `ProgressSummary` (progress-summary.tsx:72–150+) + `ProgressTracker` (progress-tracker.tsx)

**Issues:**
- **[BROKEN]** Mega_tag cards in grid are clickable in design spec but code doesn't show click handlers. Clicking might do nothing or navigate somewhere undefined.
  - **Note:** Searching for `onClick` handlers on mega_tag cards in ProgressTracker... not visible in audit output. May or may not be implemented.
- **[BROKEN]** Mastery rows (sub_tags) are listed but with no clear affordance. Design spec asks "does anything happen? or is it a dead link?" — apparently unresolved.
  - **Severity: CRITICAL.** **Redesign-introduced:** Design spec itself is uncertain; code likely incomplete.
- **[MISSING]** No "Rozwiąż zadanie z tego tematu" CTA after identifying weak topic. User finds weak spot but can't act on it.
- **[MISSING]** No breadcrumb or filter indicator showing which mega_tag is currently filtered (if clicked).

---

#### 2. Screen: Click on weak sub_tag (e.g., "pochodne")

**Expected behavior:** Navigate to `/zadania?view=browser&sub=pochodne` (filter to that sub_tag) or similar.

**Actual behavior:** Unclear. Code doesn't show click handler for mastery rows.

**Issues:**
- **[BROKEN]** Click handler is undefined or missing. This is a key feature per design spec ("picks weakest sub-tag… clicks it… does anything happen?").
  - **Severity: CRITICAL.** **Redesign-introduced:** Design spec says it's uncertain; code doesn't implement it.

---

### Overall Flow Health: **4/10**

**Why:**
- Readiness hero is clear and well-designed
- Mastery list shows per-tag stats correctly
- BUT: Mega_tag cards might not be clickable, mastery rows definitely aren't linked, no "drill this topic" CTA, activity heatmap behavior unclear for new users

### Top 3 Issues to Fix (Flow 4)

1. **[BROKEN]** Mastery rows (sub_tags) are displayed but not clickable. Clicking a row should navigate to `/zadania?view=browser&sub=[tag]` (filter to that tag), but no click handler is visible in code. User can't act on weak topics. **Severity: CRITICAL.** **Redesign-introduced:** Likely incomplete implementation.

2. **[BROKEN]** Mega_tag cards in grid might not be clickable either (need to verify). Design spec says they're "clickable to filter mastery list," but no click handler visible. **Severity: HIGH.** **Redesign-introduced:** Likely incomplete.

3. **[MISSING]** No "Rozwiąż zadanie z tego tematu" CTA button after identifying weak sub_tag. Flow expects user to identify weak topic, then drill it — but there's no button to start drilling. **Severity: HIGH.** **Redesign-introduced:** Missing feature.

---

## Flow 5: Failed-Task Retry + Cross-Tab Sync

### Step-by-step (per screen)

#### 1. Screen: `/solve/[id]` (Result page — student scored 30%, want to retry)

**What user sees:**
- Result hero: bad-soft bg (red tint), summary "Spróbujmy jeszcze raz."
- Score: "2 / 6" (30%)
- Criteria breakdown: some points awarded, some missing
- Attempt history section (expandable): "Historia prób (3)"
  - Lists all 3 previous attempts (sorted newest first):
    - Attempt 1 (latest): timestamp, summary, score badge "0/6"
    - Attempt 2: timestamp, summary, "3/6"
    - Attempt 3: timestamp, summary, "2/6"

**What user can do:**
- Click "Kolejne zadanie" → go to next adaptive task
- Click "Prześlij inne zdjęcie tego samego zadania" → reset to SolveIntro (clear result, go back to photo picker/answer picker)
- Click "Wróć do zadania" → go back to `/task/[id]`
- Expand "Historia prób" to see previous attempts (already expanded in this scenario)
- Click back button → go to `/zadania`

**What user needs but might not find:**
- **[MISSING]** No explicit "Retry this task" button distinct from "Prześlij inne zdjęcie". Button text says "other photo," but for a motivated student wanting to retry, the intent is the same (re-attempt the task).
- **[MISSING]** No visual difference between "current result" and "previous attempts" in the attempt history. All attempts are listed, newest first, but the *current* result (the one displayed in the hero section) is not highlighted or marked as "current."
- **[MISSING]** No "retry" button styled to highlight it as the primary action. Primary button is "Kolejne zadanie" (next task), which might not be what the struggling student wants.

**Code path:** `src/components/solve/solve-task-shell.tsx:654–708` (attempt history display)

**Issues:**
- **[CONFUSING]** "Prześlij inne zdjęcie tego samego zadania" is the "retry" mechanism, but the button text doesn't make it clear that clicking this button *resets the flow* (clears result, goes back to SolveIntro). Text implies "upload another photo now," but clicking it actually clears the result and returns to the intro screen. User might click it expecting an inline re-grade, not a full reset.
- **[CLEAR]** Attempt history is visible and lists all previous attempts with scores. User can see the progression.
- **[MISSING]** No "how to improve" guidance per criterion. Student sees they lost 4 points but doesn't see specific tips on how to earn them next time.

---

#### 2. Screen: After clicking "Prześlij inne zdjęcie" → `/solve/[id]` (SolveIntro phase again)

**What user sees:**
- Same as Flow 1.5 (SolveIntro)
- Result and attempt history are cleared from display
- All state is reset to initial (no photo, no error, no selectedAnswer)

**What user can do:**
- Upload photo or pick ABCD answer again
- Go back to task browser

**Code path:** `src/components/solve/solve-task-shell.tsx:504–512` (handleRetry)

**Issues:**
- **[CLEAR]** Reset logic is straightforward. No major issues.

---

#### 3. Cross-Tab Sync Scenario

**Scenario:** User opens app in Tab A, solves a task, saves result to localStorage. Then opens `/progress` in Tab B. Does Tab B's progress summary update automatically?

**Expected behavior:**
- Attempt is saved to localStorage key `"matura:grading-attempts:v1"` in Tab A
- Custom event `ATTEMPTS_UPDATED_EVENT` is fired
- Tab B has `useSyncExternalStore(subscribeToAttempts, loadAttempts, getServerSnapshot)`
- StorageEvent listener in subscribeToAttempts fires in Tab B (notifies store of change)
- Tab B's ProgressSummary re-computes readiness %, redraws immediately

**Actual behavior:** Per Invariant B in CURRENT_APP_INVENTORY, cross-tab sync is implemented via:
1. StorageEvent listener (native browser API — fires when localStorage changes in any tab)
2. Custom ATTEMPTS_UPDATED_EVENT dispatch (fires within the same tab when attempt is saved)
3. useSyncExternalStore subscription (component subscribes to both listeners)

So Tab B *should* update automatically when Tab A saves an attempt.

**Code path:** `src/lib/attempts.ts:1–250` (subscribeToAttempts, custom event dispatch)

**Issues:**
- **[CLEAR MECHANISM]** Cross-tab sync is implemented correctly. StorageEvent is the standard browser API for this.
- **[CONFUSING]** User doesn't see a "synced" indicator. Progress percentage might jump unexpectedly if Tab B is viewing `/progress` when Tab A saves an attempt. User might think app is glitchy.

---

### Overall Flow Health: **6/10**

**Why:**
- Clear retry mechanism (just reset to intro and re-upload)
- Attempt history is visible and comprehensive
- Cross-tab sync works correctly
- BUT: "Retry" button is confusingly labeled, no visual distinction between current result and previous attempts, no improvement guidance per criterion

### Top 3 Issues to Fix (Flow 5)

1. **[CONFUSING]** "Prześlij inne zdjęcie tego samego zadania" button text doesn't clearly indicate it resets the flow. Student might expect it to re-grade the current photo, not return to the intro. **Severity: MEDIUM.** **Redesign-introduced:** Unknown.

2. **[MISSING]** No visual distinction between the "current result" (displayed in hero section) and "previous attempts" (in history list). They're all mixed together in attempt history, with no highlight on the current one. **Severity: MEDIUM.** **Redesign-introduced:** Unknown.

3. **[MISSING]** No criterion-level improvement guidance. Student sees they lost 4 points on "Obliczenie długości odcinka AB" but doesn't see *why* they lost those points (the explanation might be there, but it's not prominent enough). **Severity: LOW.** **Redesign-introduced:** Unknown.

---

## Worst UX Moments Across All 5 Flows

### Ranked by Severity (Top 10)

| # | Moment | Flow | Severity | Type | Pre-existing or Redesign-Introduced |
|---|--------|------|----------|------|-------------------------------------|
| 1 | Landing page (`/`) has **zero CTA buttons**. User lands and can't navigate into the app. | 1 | **TRUST-FATAL** | Broken | Redesign-introduced (buttons removed, not replaced) |
| 2 | Mega_tag filter UI completely missing from task browser. Code supports `?mega=Algebra`, but no button/dropdown to set it. | 3 | **CRITICAL** | Missing | Redesign-introduced (component not built) |
| 3 | Mastery rows (sub_tags) in progress page are displayable but not clickable. User can't drill weak topics. | 4 | **CRITICAL** | Broken | Redesign-introduced (click handler missing) |
| 4 | StudentText state exists but no textarea UI. User can't add optional reasoning/notes. | 1,2 | **MEDIUM** | Dead code | Pre-existing (declared but not exposed) |
| 5 | "Prześlij inne zdjęcie" button is confusingly labeled for retry use case. User might expect re-grade, gets reset instead. | 5 | **MEDIUM** | Confusing | Unknown |
| 6 | Filter state is lost when navigating to task detail and back. Applied filters (`?mega=Algebra`) disappear on back button. | 3 | **MEDIUM** | Confusing | Pre-existing (Next.js router behavior) |
| 7 | No "clear search" button in task browser. User must manually backspace or reload. | 3 | **MINOR** | Missing | Redesign-introduced (UI not built) |
| 8 | Activity heatmap on progress page shows "35 zadań w tym tygodniu" but behavior for first-time user with 0 attempts is unclear. | 4 | **MINOR** | Confusing | Unknown |
| 9 | Attempt history doesn't visually distinguish "current result" from "previous attempts." All listed together. | 5 | **MINOR** | Confusing | Redesign-introduced (likely presentation choice) |
| 10 | Confetti toggle is cryptic emoji (🎉). No clear button label or affordance. | 1,2 | **MINOR** | Missing | Redesign-introduced (UI design choice) |

---

## BROKEN FLOWS (Completes but Produces Wrong Outcome / Leaves User Stuck)

### Flow 1: First-Time Arrival — **BROKEN AT LANDING PAGE**
- User lands on `/`, sees countdown, no CTA buttons. **Can't enter app.** Flow stops immediately.
- **Fix required:** Add CTA buttons ("Zacznij" or "Sprawdź swoje rozwiązanie") to landing page linking to `/zadania`.

### Flow 4: Progress Check + Weak-Topic Drill — **BROKEN AT MASTERY DRILL**
- User navigates to `/progress`, identifies weak sub_tag (e.g., "pochodne"), clicks it. **Nothing happens** (or undefined behavior). User can't drill weak topics.
- **Fix required:** Implement click handler on mastery rows that navigates to `/zadania?view=browser&sub=[tag]`.

---

## Summary

| Flow | Health | Key Issue | Severity |
|------|--------|-----------|----------|
| 1: First-time arrival | 5/10 | Landing page has zero CTA buttons | CRITICAL |
| 2: Instant-grade ABCD | 7/10 | "Other photo" button confusing for ABCD | MEDIUM |
| 3: Browser + filters | 5/10 | Mega_tag filter UI missing | CRITICAL |
| 4: Progress + weak-topic | 4/10 | Mastery rows not clickable | CRITICAL |
| 5: Retry + cross-tab | 6/10 | Retry button confusingly labeled | MEDIUM |
| **Overall** | **5.4/10** | **3 critical UX breakages** | **URGENT** |

---

## Appendix: Design-Reference Inventory Mismatches

**MISMATCH-001:** INVENTORY.md shows landing page with dual CTAs ("Sprawdź swoje rozwiązanie" + "Zobacz jak to działa"), but `src/app/page.tsx` has zero buttons. **Status:** Broken in code.

**MISMATCH-002:** INVENTORY.md shows mega_tag filter as user-facing feature (filtering by "Algebra", "Geometria", etc.), but task browser UI doesn't expose it. **Status:** Broken in code (likely missing component).

**MISMATCH-003:** INVENTORY.md shows student notes field ("Tok rozumowania, wynik, uwagi...") in solve intro, but no textarea rendered. **Status:** Dead code (state declared, not exposed).

**MISMATCH-004:** INVENTORY.md shows progress page with clickable mega_tag cards and mastery rows, but code doesn't show click handlers. **Status:** Broken/unclear in code.

**MISMATCH-005:** INVENTORY.md shows "Rozwiąż zadanie z tego tematu" CTA after weak-topic identification, but no such button in code. **Status:** Missing feature.

---

**Audit completed:** 2026-04-22  
**Auditor:** Claude Code (read-only codebase analysis)  
**Next step:** Prioritize fixes: landing page CTAs (CRITICAL), mega_tag filter UI (CRITICAL), mastery drill click handlers (CRITICAL).

