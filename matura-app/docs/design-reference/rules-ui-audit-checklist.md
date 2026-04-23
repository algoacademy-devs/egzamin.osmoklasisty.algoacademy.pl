# UI/UX audit checklist — master rubric

Synthesis of the five source files in this folder:
- [rules-dont-make-me-think.md](rules-dont-make-me-think.md) — usability heuristics (Krug)
- [rules-hooked-model.md](rules-hooked-model.md) — habit / retention mechanics (Eyal)
- [rules-refactoring-ui.md](rules-refactoring-ui.md) — visual-craft systems (Wathan & Schoger)
- [rules-design-of-everyday-things.md](rules-design-of-everyday-things.md) — affordances, signifiers, feedback, gulfs (Norman)
- [rules-laws-of-ux.md](rules-laws-of-ux.md) — named cognitive/perceptual laws (Yablonski)

**If the pain is a vague "feels off"**, start with
[audit-pocket-diagnosis.md](audit-pocket-diagnosis.md) — it maps the 15
most-common symptoms to the law they violate. This file is the full
40-item score rubric; the pocket diagnosis is the 5-minute triage.

Run this on any significant UI surface (home, solve, grade-result,
onboarding, settings, any new screen). Tallies work the same as the
brand-playbook rubric — pass / partial / fail → score → threshold.

**Thresholds (40 items total):**
- **≥ 35 / 40 pass** — shippable.
- **28 – 34 pass** — ship with gaps documented in `docs/product-backlog.md`.
- **< 28 pass** — rework before shipping.

---

## Section A — Clarity & cognitive load (Krug) — 15 items

| # | Check | P/P/F |
|---|---|---|
| 1 | Screen is **self-evident in < 1 sec** (what / how / next) | |
| 2 | Every clickable looks clickable, unambiguously | |
| 3 | Visual hierarchy matches conceptual hierarchy (squint test) | |
| 4 | Sections are clearly delineated (proximity / alignment) | |
| 5 | No "shouting," disorganization, or clutter | |
| 6 | Conventions followed (or clarity-over-consistency justification) | |
| 7 | **Word count halved twice** from first draft | |
| 8 | Headings do the scanning work; paragraphs are short | |
| 9 | First plausible path = right path (satisficing-safe) | |
| 10 | Primary CTA is unmistakably primary | |
| 11 | **Trunk test** passes (where am I, what are my options) | |
| 12 | Tap targets ≥ 44pt (mobile) | |
| 13 | Primary CTA in bottom half on mobile (thumb zone) | |
| 14 | No blocking animations / popups on first view | |
| 15 | Forms: essential fields only, labels above, good defaults | |

---

## Section B — Habit / retention (Eyal) — 10 items

Only apply to surfaces that are *intended* to drive return visits —
home, grade-result, notification / email, streak page, etc. Marketing-
only surfaces (landing) use the brand-playbook rubric instead.

| # | Check | P/P/F |
|---|---|---|
| 16 | Surface serves a **specific internal trigger** (not generic "learn") | |
| 17 | The next action is ≤ 2–3 taps and ≤ 20 seconds | |
| 18 | The reward is variable within a credible, honest range | |
| 19 | Reward type (tribe / hunt / self) matches the student context | |
| 20 | Reward serves the user's real goal (matura prep), not just DAU | |
| 21 | Investment step is ≤ 1 tap and compounds next session | |
| 22 | The surface **loads the next trigger** (schedules / leaves open loop) | |
| 23 | Passes the **manipulation matrix** — facilitator cell only | |
| 24 | Respects opt-in (no unconsented notifications / leaderboards) | |
| 25 | A habit-test plan is documented (how we'll know in 4 weeks) | |

---

## Section C — Visual craft (Refactoring UI) — 15 items

| # | Check | P/P/F |
|---|---|---|
| 26 | Spacing values all from the scale (4, 8, 12, 16, 24, 32, 48…) | |
| 27 | Type sizes from the defined set (no arbitrary values) | |
| 28 | Colors from a defined system — 8+ greys, 5+ primary shades | |
| 29 | Pure `#000` / `#fff` not used | |
| 30 | Hierarchy achieved through weight + color value first; size last | |
| 31 | Primary CTA emphasized; competing elements de-emphasized | |
| 32 | One shadow level per semantic layer; shadows signal elevation | |
| 33 | Whitespace generous — feels airy, not cramped | |
| 34 | Every element aligns to grid or consistent edge | |
| 35 | Ambiguous-spacing rule holds: outside group > inside group | |
| 36 | At most one "primary-weight" button per screen | |
| 37 | Text over images uses overlay / gradient / colorization | |
| 38 | Body copy ≥ 16px, line-height ≥ 1.5, measure 50–75 chars | |
| 39 | Icons paired with labels unless universally recognized | |
| 40 | Grayscale audit passed — hierarchy works without color | |

---

## Fast-path — "can we even ship" floor (12 items)

If time is tight, this subset must all pass. Any fail = rework.

| # | Item | Source |
|---|---|---|
| 1 | Self-evident in < 1 sec | Krug §1 |
| 2 | Every clickable looks clickable | Krug §2 |
| 10 | Primary CTA unmistakable | Krug §10 |
| 11 | Trunk test passes | Krug §11 |
| 12 | Tap targets ≥ 44pt | Krug §12 |
| 14 | No blocking popups on first view | Krug §14 |
| 17 | Next action ≤ 2–3 taps | Eyal §17 |
| 23 | Manipulation-matrix facilitator cell | Eyal §23 |
| 24 | Opt-in respected | Eyal §24 |
| 30 | Hierarchy via weight + color first, not size | RUI §30 |
| 33 | Whitespace generous (not cramped) | RUI §33 |
| 40 | Grayscale audit passed | RUI §40 |

---

## Surfaces in the app — cross-check which rubric applies

| Surface | Krug (15) | Eyal (10) | Brand playbook |
|---|---|---|---|
| Landing (`/`) | ✅ | — | ✅ |
| Changelog | ✅ | — | ✅ |
| Task browser (`/zadania`) | ✅ | ✅ (drives return) | — |
| Solve (`/solve/[id]`) | ✅ | ✅ | — |
| Grade-result | ✅ | ✅ | — |
| Home / dashboard | ✅ | ✅ | — |
| Progress / stats | ✅ | ✅ | — |
| Onboarding | ✅ | ✅ | partial (positioning) |
| Email / push | — | ✅ | ✅ (copy) |

---

## Usability testing cadence (Krug's cheap version)

Run monthly with 3 matura-student participants on mobile devices.

**Tasks for every round:**
1. "Znajdź zadanie z geometrii z 2024."
2. "Rozwiąż je i daj ocenić (zdjęcie)."
3. "Zobacz, na czym straciłeś punkty, i wybierz, co zrobisz dalej."

Any task taking > 2 min or triggering visible confusion = failure →
file as an issue → fix before next round.

**Logistics:**
- Mobile device on a stand, webcam on face, screen record on.
- $50 + snack budget. Session 45 min: 35 min tasks, 10 min debrief.
- 3 sessions in a morning; team debriefs over lunch; top-3 fixes are
  the next sprint's UI work.

---

## Change log

### 2026-04-22 — Initial assembly

Synthesis of the two UI rule files seeded today. Not yet run against
the live app — plan to do a first full audit after the landing
relaunch, then monthly testing rounds.
