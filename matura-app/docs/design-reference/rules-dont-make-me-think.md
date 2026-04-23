# UX rules from *Don't Make Me Think* (Steve Krug, 3rd ed. 2014)

Krug's whole book is one claim repeated: **reducing cognitive load wins,
everything else is secondary.** Every question mark the user's brain
generates while using your product (what is this? is this clickable?
what section am I in? is this the newest version? can I trust this?) is a
tax on completion. The job of UX is to eliminate those question marks,
not to be clever.

Krug's framing is especially load-bearing for matura.algoacademy.pl
because the target user is a **stressed high-schooler on a phone at 11pm
the night before a mock exam.** Cognitive capacity is already depleted
by the math. Any UI friction compounds with exam anxiety into abandonment.

---

## The 3 laws of usability

### Law 1 — "Don't make me think."

**Exact phrasing (Krug):** *"Every question mark adds to our cognitive
workload, distracting our attention from the task at hand."*

**Rule:** every page must be **self-evident** (no thought required) or
at minimum **self-explanatory** (a tiny amount of thought, with the
answer obvious from context). The gold standard is self-evident.

**What counts as self-evident:**
- I can tell what the page is.
- I can tell how to use it.
- I can tell what to click next.
- All three in < 1 second, without reading.

**Common violations to catch:**
- Clever / branded names for mundane things ("Arena" for "Browse tasks").
  Branded names make the user **stop and figure out** the mapping. Use
  the generic noun; brand elsewhere.
- Ambiguous icons without labels (unlabeled ⚙️ at the top-right vs.
  "Ustawienia" next to it).
- Links that look like buttons, buttons that look like text, text that
  looks like links. Inconsistent affordance = cognitive tax.

### Law 2 — "Number of clicks is irrelevant; thoughtlessness per click is what matters."

**Exact phrasing:** *"It doesn't matter how many times I have to click,
as long as each click is a mindless, unambiguous choice."*

**Rule:** optimize for *ease* of each click, not for *minimizing* click
count. 3 obvious clicks > 1 confusing click.

**Implication for matura.algoacademy.pl:** the debate between "task
picker → solve → grade" (3 steps, each obvious) and "everything on one
page with modes" (1 page, ambiguous modes) is settled — 3 steps wins
if each step is a no-brainer.

### Law 3 — "Get rid of half the words on each page, then get rid of half of what's left."

**Exact phrasing:** Krug's own formulation, literal.

**Rule:** every word on the screen must **earn its pixel.** Instructional
text, disclaimers, "welcome to X," subheadings that restate the heading,
tooltips describing the obvious — all cuttable.

**Tactic:** after writing any screen, cut word count in half. Read aloud.
Cut again. If the user still understands, the second cut was correct.

---

## "Facts of life" about web / app users

Krug's empirical observations from watching users for decades. These
are not opinions; they're load-bearing constraints on every UI decision.

### Fact 1 — Users don't read; they scan.

Users "glance at each new page, scan some of the text, and click on the
first link that catches their interest." They come in looking for *one
specific thing* and ignore everything else.

**Implications:**
- **Use headings ruthlessly.** Headings are signposts for scanners.
- **Short paragraphs.** Walls of text are scroll-past material.
- **Bullet lists, not prose**, where content is list-like.
- **Highlight keywords** (bold the 1–2 important words, not random ones).
- **Front-load meaning.** First 2 words of every paragraph / heading
  carry 80% of the scanner's attention budget.

### Fact 2 — Users don't make optimal choices; they satisfice.

"Satisfice" = satisfy + suffice. Users pick the **first reasonable
option** that looks like it might work. If the first clickable thing
might do it, they click. They don't compare alternatives.

**Implications:**
- **The first plausible path must be the right path.** Don't arrange
  navigation so the "better" option is 3rd from the left while the
  "okay" option is 1st.
- **The primary CTA must be unmistakably primary.** Visual hierarchy
  that makes "the right button" ambiguous = misclicks.

### Fact 3 — Users don't figure things out; they muddle through.

Users don't read documentation, don't watch onboarding videos, don't
explore. They use what appears to work, even if it's the wrong thing.
**They will keep using the suboptimal path forever** unless something
breaks.

**Implications:**
- **Onboarding that relies on "exploration" fails.** If a feature isn't
  obvious, it doesn't exist to most users.
- **You don't get a second chance at a confused first session.** If
  the first minute is muddled, retention collapses.

---

## Design for scannability — the concrete rules

### Rule A — Visual hierarchy mirrors conceptual hierarchy.

- Big / bold = important. Small / light = secondary.
- Similar things look similar; different things look different.
- Related things are visually grouped (proximity law).
- Each section has one and only one "most important" element.

**Check:** turn the screen to grayscale and squint. What pops? Is it the
right thing?

### Rule B — Break pages into clearly defined areas.

Users can then decide instantly what parts of the page to attend to and
what to skip. Ambiguous edges between sections = more scanning work.

### Rule C — Make clickable things obviously clickable.

Buttons look pressable (shadow, color, shape). Links are underlined or
colored consistently. Clickable cards have hover states. *The user
should never have to click something to find out if it's clickable.*

### Rule D — Minimize noise.

Three sources of noise (Krug's taxonomy):
1. **Shouting** — everything is bold, everything is a banner, everything
   is urgent. When everything is emphasized, nothing is.
2. **Disorganization** — alignments don't align, spacings don't space,
   groups don't group.
3. **Clutter** — content that doesn't earn its space (unused links,
   decorative images, empty sections).

**Rule:** every element must justify its existence. **Whitespace isn't
empty — it's doing work.**

### Rule E — Conventions exist — use them.

Web conventions are learned-once-used-forever: logo top-left, nav at
top, search box top-right, utility nav in the footer, primary CTA in a
colored rectangle. **Violating a convention for "differentiation" buys
nothing and costs onboarding.**

**Krug's exception:** **"Clarity trumps consistency."** If you can make
something *significantly* clearer by breaking a convention, break it.
But the bar is "significantly," not "slightly."

---

## Navigation — the trunk test

Krug's signature test. Imagine the user has been blindfolded and
dropped on a random page of your site. They open their eyes. Can they
answer these within 3 seconds?

1. **What site is this?** (site ID)
2. **What page am I on?** (page name)
3. **What are the major sections?** (nav)
4. **What are my options at this level?** (local nav)
5. **Where am I in the scheme of things?** (breadcrumbs / indicators)
6. **How can I search?** (search box)

**Rule:** every page passes the trunk test. If one answer is "I don't
know," fix before shipping.

**For matura.algoacademy.pl:** does `/solve/<task-id>` pass? Probably
partially — the task name is there, but "what section / where am I"
(e.g. "Zadanie 12 z arkusza majowego 2024, PP, geometria") might be
under-surfaced.

---

## Mobile-specific rules (added in the 3rd edition)

1. **Mobile is not desktop minus features.** The mental model is
   different: single-task, short-session, interrupted-any-second.
2. **The hamburger is a last resort.** It hides navigation; it turns
   the nav into a trip. Surface top 2–3 nav items directly where
   possible.
3. **Tap targets ≥ 44 × 44 pt** (Apple HIG minimum) or 48 dp (Google).
   Matura.algoacademy.pl users are mobile-first — every tap target
   must meet this or be expanded.
4. **One screen, one primary job.** If a mobile screen is trying to do
   two things, split it.
5. **Thumb zone matters.** The bottom half of the screen is the easy
   zone; the top is awkward. Primary CTAs belong in the bottom half
   on mobile.

---

## Forms — the specific pain

Krug is scathing about forms. Rules:

1. **Only ask what you *must* ask at this step.** Every field loses
   some % of users.
2. **One column, not two.** Two-column forms cause eye-jumping.
3. **Labels above fields, not beside.** Labels above = faster scan.
4. **Errors near the field, not at the top.** Top-of-form errors force
   re-scanning.
5. **Default values whenever you can guess.** Pre-filled year, plausible
   email domain, auto-detected language.
6. **Don't punish for format.** Accept " +48 123 456 789" and
   "123456789" equally — parse server-side, don't yell at the user.

---

## Usability testing — Krug's cheap version

Krug's most pragmatic chapter. The method:

- **3 users per session, once a month.**
- **Unscripted; real tasks; think-aloud protocol.**
- **Don't wait for "the right test"** — "testing one user early in the
  project is better than testing 50 near the end." Early + often beats
  late + thorough.
- **Facilitator role:** ask open-ended questions, encourage talking,
  **do not help** when they get stuck (that's the data you want).
- **Debrief over lunch.** Pick the top 3 fixes. Ship them next week.
- **Incentive:** $50–$100 for an hour; 35 min tasks + 10 min wrap.

**For matura.algoacademy.pl:**
- The modal user is a high-schooler; $50 + a free Uber Eats gift card
  is plenty.
- Run the test on a **phone**, not laptop. Prop a phone on a stand,
  record screen + face via separate camera.
- Test tasks to use:
  1. "Znajdź jakieś zadanie z geometrii z arkusza majowego 2024."
  2. "Rozwiąż je i daj sprawdzić."
  3. "Zobacz, na czym straciłeś punkty."
  If any of the 3 takes > 2 minutes or causes confusion → fix.

---

## Anti-pattern checklist (things Krug specifically flags as "just don't")

- **Splash pages / intro screens** — steal clicks, delay the task.
- **Tiny low-contrast type** — aesthetic justification ≠ readable.
- **Auto-play video or audio** — interruption without consent.
- **Animations that block interaction** — performative, not functional.
- **Popups before the user has seen anything** — newsletter / cookie /
  discount popups on first scroll are the single most-hated pattern.
- **"Are you sure?" on every action** — teaches users to click
  through warnings, so real warnings stop working.
- **Hamburger menu as the only way to navigate on desktop** — hides
  discoverability to save pixels.
- **Changing navigation between pages** — top nav should be identical
  across the app.

---

## Where this bites matura.algoacademy.pl

1. **Task browser (/zadania):** filter UI must pass Rule A (visual
   hierarchy). Currently the filter chips + sort + search share
   similar weight — consider which one is primary for the 80% case
   ("find a task in the topic I'm weak at"). Elevate that path.
2. **Solve view (/solve/[id]):** the upload photo button must be
   unmistakably primary. If the grading CTA is weaker than secondary
   nav elements, Fact 2 (satisficing) means users click the wrong
   thing.
3. **Grade result screen:** lots of data to convey (points lost,
   rubric, common errors). Law 3 applies ruthlessly — cut the words
   in half, use the rubric's own structure as the layout.
4. **Home / dashboard:** currently shows progress. Trunk test: does a
   returning user know *where they are* and *what to do next* in 3
   seconds? The "recommended next task" card must be the single
   primary affordance.
5. **Mobile tap targets:** audit every interactive element on the
   iPhone 14 viewport. Anything < 44pt tall is a silent conversion
   killer.
6. **Empty states:** when the user has zero attempts, what does the
   progress page say? Rule E says use convention — a clear empty
   illustration + one CTA pointing to the first task.

---

## Audit rubric — for any screen

| # | Check | Pass / Fail |
|---|---|---|
| 1 | Self-evident in < 1 sec (what / how / next) | |
| 2 | Every clickable looks clickable, unambiguously | |
| 3 | Visual hierarchy = conceptual hierarchy (squint test) | |
| 4 | Sections are clearly delineated | |
| 5 | No "shouting," disorganization, or clutter | |
| 6 | Conventions followed (unless clarity > consistency trade) | |
| 7 | Word count halved twice from first draft | |
| 8 | Headings carry scanning load; paragraphs short | |
| 9 | First plausible path = right path | |
| 10 | Primary CTA is unmistakably primary | |
| 11 | Trunk test passes (where am I / what can I do) | |
| 12 | Tap targets ≥ 44pt (mobile) | |
| 13 | Bottom half holds primary CTA (mobile) | |
| 14 | No blocking animations / popups on first view | |
| 15 | Form: only essential fields, labels above, good defaults | |

Below 12/15, don't ship. Run a 3-user test, fix the top 3 failures,
re-audit.

---

## Change log

### 2026-04-22 — Initial extraction

Sourced from *Don't Make Me Think, Revisited* (3rd ed., 2014). Mobile
rules lifted from the 3rd edition's added chapter.

Sources:
- [Don't Make Me Think summary — Blas](https://blas.com/dont-make-me-think/)
- [Book summary — ReadingRaphics](https://readingraphics.com/book-summary-dont-make-me-think/)
- [UX Design Insights — Ronins](https://www.ronins.co.uk/hub/dont-make-me-think-by-steve-krug/)
