# UX rules from *Laws of UX* (Jon Yablonski, lawsofux.com + 2024 book)

Most "this feels off" moments in a product are not a mystery — they are
violations of one of ~10 well-named cognitive / perceptual laws. The
point of this file is to **give the violations names** so a reviewer can
say "this breaks Jakob's Law" instead of "this feels wrong," and the
fix becomes obvious.

For matura.algoacademy.pl this is especially load-bearing after launch,
when users will say *"nieintuicyjne"* or *"nie tak jak chciałem"* — the
words mask *which* specific mechanism broke. The laws below give you a
taxonomy to debug the complaint.

**How to use this file:**
- During audit (walk through a screen, check which laws are violated).
- During review (`product-designer` + `design-ux` agents reference this
  to diagnose flows beyond surface polish).
- During a bug triage with a real user — when they say *"wkurza mnie że
  X"*, translate into law → fix.

---

## 1. Jakob's Law — the convention law

**Statement:** *"Users spend most of their time on OTHER sites. This
means they prefer your site to work the same way as all the other
sites they already know."* (Jakob Nielsen, paraphrased by Yablonski.)

**Mechanism:** every unique interaction pattern in your product is a
**tax on the user's already-overloaded mental model.** The brain has
cached how websites work from ~10,000 hours on other sites. Deviations
require explicit re-learning.

**Diagnostic: "nie tak jak chciałem" almost always means Jakob violation.**
The user had an expectation from elsewhere — you broke it.

**Common violations to watch for in matura.algoacademy.pl:**
- **Back button that doesn't go back** (e.g. returns to home instead
  of previous filter state) — biggest convention break on the web.
  Fix: URL-based navigation so `history.back()` does the expected thing.
  (Task browser filters are already URL-based — keep it that way.)
- **Logo in top-left that doesn't link home.** Every site since 1995.
  Break only with a loud reason.
- **Search icon that doesn't open search when clicked** (in current
  shell the icon is broken/hidden — see commit `bd61ed9`). Either fix
  it to open search, or remove it. A dead icon is Jakob's Law on fire.
- **Primary CTA NOT in bottom-right on mobile** (the thumb zone that
  every modal/form on the web targets). Default to convention.
- **Close (×) in top-left** instead of top-right on a modal — Mac user
  habit, but web convention is top-right.
- **Dropdown that closes on hover-off** instead of click-off.
  Universally frustrating on touch devices.

**For matura.algoacademy.pl specifically:**
- Filter UI in `/zadania`: chips + dropdowns is conventional. Do not
  invent new filter metaphors (segmented controls with multi-select,
  accordions with pills — these break convention).
- Form inputs: labels above, validation below. Not floating labels, not
  labels-inside-the-input (minimizes rendering issues with Polish
  diacritics but also: convention).
- Photo upload: file input with camera capture. Do not invent a custom
  "swipe to submit" pattern. File input is what users expect.

**Fix heuristic:** before shipping any new pattern, ask *"does the user
already know this pattern from somewhere else?"* If no, ask *"is my
reason for deviating worth the cognitive cost?"* If no to both, revert
to convention.

---

## 2. Fitts's Law — the target-size and distance law

**Statement:** *Time to acquire a target is a function of the distance
to and size of the target* — `T = a + b × log2(D/W + 1)`.

**Mechanism:** bigger + closer = faster to tap / click. Smaller + farther
= slower and more error-prone. On touch devices with fat thumbs, error
rate spikes hard below ~44px.

**Diagnostic: "wkurza mnie że muszę się celować" = Fitts violation.**

**Mobile-specific rules:**
- **Minimum tap target 44×44pt** (Apple HIG) or 48dp (Material). Below
  this, mis-taps climb to 15–20% in field studies.
- **Thumb zone: bottom 2/3 of the screen** is reachable one-handed on
  modern phones. Top of screen = two hands or an awkward stretch.
  Primary CTA goes in the thumb zone.
- **Spacing between tap targets ≥ 8px** to avoid cross-tap.

**Desktop-specific rules:**
- **Corners and edges are infinite-width** because the cursor stops
  there. macOS menu bar, Windows taskbar exploit this. Web rarely does.
- **Close-to-previous-click-position** wins for sequential actions. A
  "Confirm" button right under a "Continue" pattern beats one in a
  floating toolbar.

**For matura.algoacademy.pl:**
- Audit every `<button>` and `<Link>` for minimum size. On solve/grade
  screens, the retry + next-task buttons need to be within thumb reach
  and ≥ 44pt.
- Filter chips in `/zadania`: currently possibly too dense. Each chip
  should have ≥ 8px gap and ≥ 36px height (acceptable for chips; CTA-
  grade buttons still need 44).
- Avoid UI patterns that require precision: tiny "×" to close a tag
  filter, small number-only pagination buttons.

**Fix tactics:**
- `min-h-11 min-w-11` (Tailwind: 44px) on every primary / frequent-tap
  button on mobile.
- Add `touch-target` padding on tap-only elements (icon buttons): the
  visible icon can be 24px, but the tappable area extends to 44px via
  padding.

---

## 3. Hick's Law — the choice-paralysis law

**Statement:** *Time to decide grows logarithmically with the number of
choices* — `T = b × log2(n + 1)`.

**Mechanism:** users don't "just pick"; they evaluate each option at
least superficially before deciding. More options = more time =
cognitive load = potential abandonment.

**Diagnostic: "za dużo opcji, nie wiem co wybrać" = Hick's violation.**

**Practical thresholds:**
- **≤ 5 options:** scannable at a glance. Ideal for navigation, filters,
  tag chips.
- **6–10 options:** need grouping (sub-headers, visual separation).
- **> 10 options:** need hierarchy (categories → sub-items), search,
  or progressive disclosure.

**For matura.algoacademy.pl specifically:**
- **Mega_tag / sub_tag filter:** 4 mega tags × 25 sub tags. 25 is far
  over the Hick threshold. Mitigation: **always group sub-tags under
  their mega-tag** (already partly done). Never flat-list all 25.
- **Year filter (2015–2025):** 11 options. Borderline. Group as
  "ostatnie 3 lata / 2018–2022 / 2015–2017" if it gets heavy.
- **Task type filter:** 3 options. Safe.
- **Difficulty presets:** 3–4 presets beat a continuous slider (which
  forces comparison against an unknown scale).
- **Home page — "what next?":** exactly ONE adaptive next-task card
  primary. Secondary: "pokaż 3 inne" only if the first doesn't fit.
  Don't dump 10 "recommended" tasks.

**Fix heuristics:**
- When a list has > 7 items, add a search field or category grouping.
- Pair a "see all" with a "top 3" default — Hick's stays low by default,
  exploration is optional.
- If you MUST show many options, sort by likelihood-to-pick (most
  common first).

---

## 4. Miller's Law — the working-memory law

**Statement:** *"The average person can hold about 7 (± 2) items in
working memory."* Subsequent research (Cowan, 2001) suggests the modern
number is closer to **3–4 chunks** for active processing.

**Mechanism:** information beyond the working-memory limit requires
re-reading, re-scanning, or external reference. Working memory degrades
under stress (and our user is stressed — matura exam).

**Diagnostic: "już zapomniałem co robiłem" = Miller violation.**

**Practical rules:**
- **Navigation: ≤ 5 primary items.** Currently the app has 3 (Zadania,
  Postępy, Profil?). Keep it that way.
- **Form: ≤ 5 fields visible at once.** Photo upload flow is already
  at 2 (file + optional text). Good.
- **List items: chunk into groups of 3–4** via spacing, headers, or
  visual separators.
- **Numeric ranges: show comparison points.** "Skuteczność 54%" is
  abstract. "Skuteczność 54% (CKE: 47%)" gives a reference chunk.

**For matura.algoacademy.pl:**
- **Grade result page:** the rubric breakdown can have many items (5–10
  rubric points). Chunk by "punkty przyznane" vs "punkty stracone" vs
  "niesprawdzone" — 3 chunks is memorable.
- **Progress by tag:** 25 sub-tags is a violation if flat. The home page
  already groups by mega-tag (4 chunks of 5–7 sub-tags). That's a
  Miller-compliant design.
- **Stats on home page:** don't show 8 metrics. Show 3 chunks:
  "Ostatnie 7 dni / Najsłabsze tagi / Następne zadanie." Each one
  chunkable.

**Fix tactic:** after building any info-dense screen, count the
*independent chunks*. If > 7, group further or progressively disclose.

---

## 5. Peak-End Rule — the emotional-memory law

**Statement:** *People judge an experience largely based on how they
felt at its peak (most intense moment) and its end, not by the sum of
every moment.* (Kahneman.)

**Mechanism:** emotional memory is not a running average — it's a
compressed summary. A 9-minute good experience ruined by a 30-second
terrible ending is remembered as "terrible."

**Diagnostic: "apka mnie wkurza" often traces to one bad peak + a
memorable failure at the end** (timed-out grading, error message, or
a crash on submit).

**For matura.algoacademy.pl — the critical peaks:**

| Moment | What it feels like now | What we want |
|---|---|---|
| Grading API timeout (peak) | Raw error text, orange screen | Humane "spróbuj ponownie" + note about CKE outage if applicable |
| Grading success (peak + end) | Score + rubric text dump | Score visible first, rubric below, **clear next action** |
| End of session (end) | Browser tab closed, no "end" | "Zrobione dzisiaj: 3 zadania, +2 pkt średnia. Następny raz: zacznij od tagu X." |
| First-grade ever (peak) | Generic grading + generic numbers | Celebrate the first grading — *"Twój pierwszy wynik! Poniżej co o nim myślimy..."* |

**Fix rules:**
- **Design the peak and the end explicitly.** What is the most intense
  moment on this screen? Is it satisfying? What is the last thing the
  user sees before closing the tab? Is it a hook or a cliffhanger?
- **Error states are peaks.** Don't undersell them — they define how
  the product is remembered. Invest in the error microcopy and recovery
  path.
- **The last "success" screen before logout / close** should reinforce
  progress, not end on neutral.

---

## 6. Doherty Threshold — the 400ms flow law

**Statement:** *Productivity soars when a computer and its users interact
at a pace (< 400ms) that ensures neither has to wait on the other.*

**Mechanism:** above ~400ms delay between action and response, the user
context-switches — stops thinking about the task, starts thinking about
the system. Flow is broken.

**Diagnostic: "apka jest wolna" or "zawsze muszę czekać" = Doherty
violation.**

**Practical targets:**
- **< 100ms:** feels instant. Click-to-visual-change.
- **100–400ms:** feels fast, user tolerates.
- **400ms–1s:** user notices, starts to doubt. **Show a loading state.**
- **1–10s:** user task-switches or checks phone. **Show progress with
  information** (not just spinner).
- **> 10s:** user will abandon. **Show estimated time + reassurance.**

**For matura.algoacademy.pl:**
- **Grading API: 5–15s** typical. Well over threshold. Must show:
  (a) explicit progress ("Wysyłanie... → Analizowanie... → Sprawdzanie
  z rubryką CKE..."), (b) estimated time on first load ("Ocenianie
  zajmie ok. 10 s"), (c) option to cancel if the student realizes they
  uploaded the wrong photo.
- **Filter application in `/zadania`:** must be < 400ms. Currently
  filters are client-side after initial load — good. Monitor that it
  stays fast as data grows.
- **Page navigation:** Next.js App Router prefetch helps, but verify
  LCP < 2.5s on mobile 3G.

**Fix tactics:**
- Optimistic UI for anything user-initiated (e.g. "Zapisano" appears
  before the network round-trip confirms).
- Skeleton screens for lists and cards while data loads.
- For > 1s operations: describe progress, don't just spin.

---

## 7. Aesthetic-Usability Effect — the "looks good = works good" bias

**Statement:** *Users often perceive aesthetically pleasing designs as
more usable, regardless of actual usability.* (Kurosu & Kashimura, 1995.)

**Mechanism:** aesthetic quality is a heuristic for trust and
competence. When the UI looks crafted, users assume bugs are their
fault and give the product benefit of the doubt. When it looks
amateur, users see every mismatch as a bug.

**Diagnostic: "nawet nie próbuję, wygląda słabo" = aesthetic-usability
failure before anyone reaches actual usability.**

**For matura.algoacademy.pl:**
- The **landing page** is the aesthetic first impression. Weak landing
  = users assume weak grading. Visible visual craft (Pass D: cream,
  serif, restrained terracotta) does real work here — it signals
  "someone cared."
- **Error states** are the inverse — users often assume a beautifully
  designed error message means "this is a normal thing, just try
  again," whereas a raw stack trace means "this app is broken, I'm
  out."
- **Typography discipline** (serif only for headings and math content,
  `tabular-nums` for numbers) is a signal of competence. Breaking it
  (arbitrary font-sizes, mismatched weights) signals dev-made-design.

**Caveat:** this effect is a **bias we use, not an excuse to skip
usability.** Pretty + broken is still broken — but the user will be
more forgiving. Ugly + functional still loses users.

---

## 8. Tesler's Law — the conservation of complexity

**Statement:** *Every application has an inherent amount of complexity
that cannot be reduced — it can only be shifted.* (Larry Tesler, Xerox
PARC.)

**Mechanism:** if a domain has complexity (and grading matura
solutions absolutely does — rubrics, partial credit, alternative
methods, math typography), someone has to handle it. Either:
(a) the **system** handles it (hidden from the user), or
(b) the **user** handles it (complexity surfaced as UI).

**Diagnostic: "czemu muszę sam X?" = Tesler shifted to user
unnecessarily.**

**For matura.algoacademy.pl:**

**Good system-absorbs-complexity examples:**
- CKE rubrics (complex) → hidden inside the grading prompt. User sees
  the grade, not the raw rubric.
- Elo rating (complex math) → hidden, surfaced as "trudniejsze zadanie
  dla Ciebie" not as a number.
- Tag taxonomy (25 sub-tags, bilingual labels) → deterministic lookup
  in code, not a "pick your tag" dialog.

**Risky user-absorbs-complexity scenarios to audit:**
- **Photo quality:** if a photo fails to grade, is it because the
  student took a bad photo, or because our OCR was bad? Currently the
  system doesn't explain. The user bears the complexity of figuring
  out "was it my fault?" Fix: show the parsed text alongside the
  grade — transparency shifts complexity BACK to the system's claim.
- **Retry pricing / rate limit:** if they retry too often, what
  happens? Silent block? 429? Error with humane message? Don't make
  the user guess.
- **"Open task PDF" vs "use built-in view":** if the task text on our
  site is truncated, we've made the user responsible for discovering
  the PDF. Fix: hint at the PDF inline when truncation detected.

**Fix heuristic:** ask of every complexity in the product — *"can we
absorb this, or are we making the user learn it?"* If making the user
learn it: is the investment worth it? (Sometimes yes — a power tool
teaches, a consumer tool absorbs.)

---

## Quick-reference table (for diagnosing a user complaint)

| User complaint | Probable law broken | First fix to try |
|---|---|---|
| "Nie tak jak chciałem" / "Coś nie działa jak zwykle" | **Jakob's Law** | Revert to web convention |
| "Muszę się celować / klikałem obok" | **Fitts's Law** | Enlarge target to ≥ 44pt, add spacing |
| "Za dużo opcji / paraliż" | **Hick's Law** | Group, progressively disclose, default sort |
| "Zapomniałem co robiłem" | **Miller's Law** | Chunk to ≤ 4 groups, add breadcrumbs |
| "Apka mnie wkurza" (affective) | **Peak-End Rule** | Find the peak bad moment; rewrite error states |
| "Apka jest wolna" | **Doherty Threshold** | Show progress, optimistic UI, skeletons |
| "Wygląda słabo, nie ufam" | **Aesthetic-Usability** | Typography + spacing discipline |
| "Czemu ja muszę X zamiast apka?" | **Tesler's Law** | Absorb complexity into system |

When reviewing a screen or a user complaint, start with this table.
Name the law. Then go to the section above for fix tactics.

---

## Relation to other files in this folder

- **`rules-dont-make-me-think.md` (Krug):** heuristics — *don't add
  cognitive load.* This file gives the **taxonomy** of cognitive loads
  Krug is generically warning against.
- **`rules-design-of-everyday-things.md` (Norman):** conceptual — *why
  a signifier works.* Laws of UX covers the **perception + memory +
  decision** side; Norman covers the **action + feedback** side.
- **`rules-refactoring-ui.md` (Wathan/Schoger):** pixel-level — *how to
  execute good visual craft.* Aesthetic-Usability Effect here is why
  RU matters.
- **`rules-hooked-model.md` (Eyal):** habit loops. Peak-End Rule is
  the bridge — each successful use-session should peak and end on a
  positive note to reinforce the habit.

---

## Change log

### 2026-04-22 — Initial assembly

Extracted 8 highest-leverage laws from lawsofux.com + Yablonski's book,
mapped each to matura.algoacademy.pl diagnostics. Intentionally skipped
laws that duplicate Krug/Norman (e.g., "Occam's Razor" — already implicit
in Krug's third law; "Law of Proximity / Common Region" — already in RU's
spacing system section).
