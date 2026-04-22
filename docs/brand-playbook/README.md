# Brand playbook — audit rubrics for positioning, messaging, copy, growth

High-signal rules extracted from the canonical marketing books, compressed into
**falsifiable checklists** you can run landing pages, ads, onboarding emails, and
pricing pages against.

This is not a reading summary. Every rule is written so you can answer *yes / no /
partial* against the current draft — if you can't, the rule is too vague and should
be rewritten.

## How to use

1. **Before shipping any public-facing copy** (landing, changelog, emails, ads),
   walk through `00-landing-page-audit-checklist.md`. It's the master rubric — the
   5 book-specific files are the *why* behind each check.
2. **When you get stuck on a section**, jump to the source file. Each has a
   "Where this bites matura.algoacademy.pl" section with specific application.
3. **Add, don't replace.** When a new insight lands (from a YC talk, a teardown, a
   failed launch), append to the relevant file with a dated entry. Books are the
   seed, not the cap.

## Files

| # | File | Book | Used for |
|---|------|------|----------|
| 00 | [landing-page-audit-checklist.md](00-landing-page-audit-checklist.md) | synthesis | Master rubric — run every landing/copy change through this |
| 01 | [positioning-obviously-awesome.md](01-positioning-obviously-awesome.md) | Obviously Awesome (Dunford) | "What are we, for who, vs. what alternative" |
| 02 | [messaging-storybrand.md](02-messaging-storybrand.md) | Building a StoryBrand (Miller) | Narrative spine of the landing page |
| 03 | [persuasion-cialdini.md](03-persuasion-cialdini.md) | Influence (Cialdini) | Specific persuasion triggers on buttons, testimonials, pricing |
| 04 | [copywriting-breakthrough-advertising.md](04-copywriting-breakthrough-advertising.md) | Breakthrough Advertising (Schwartz) | Headline rules + matching copy to market awareness |
| 05 | [growth-julian-shapiro.md](05-growth-julian-shapiro.md) | Julian Shapiro's Growth Handbook | Acquisition channels, landing-page CRO discipline |
| 06 | [customer-research-mom-test.md](06-customer-research-mom-test.md) | The Mom Test (Fitzpatrick) | Interview discipline — stop getting lied to by users |
| 07 | [messaging-made-to-stick.md](07-messaging-made-to-stick.md) | Made to Stick (Heath & Heath) | SUCCESs rubric — make messages *memorable*, not just correct |

## Companion UI files (app-local)

- [matura-app/docs/design-reference/rules-dont-make-me-think.md](../../matura-app/docs/design-reference/rules-dont-make-me-think.md) — Krug's usability heuristics
- [matura-app/docs/design-reference/rules-hooked-model.md](../../matura-app/docs/design-reference/rules-hooked-model.md) — Eyal's habit loop
- [matura-app/docs/design-reference/rules-refactoring-ui.md](../../matura-app/docs/design-reference/rules-refactoring-ui.md) — Wathan & Schoger's visual-craft systems
- [matura-app/docs/design-reference/rules-ui-audit-checklist.md](../../matura-app/docs/design-reference/rules-ui-audit-checklist.md) — synthesis rubric

## Suggested future additions

Books ranked by gap-closing value. Not yet extracted; add on demand.

**Tier A (strong complements to current set):**
- **"Thinking, Fast and Slow" — Daniel Kahneman** — System 1 / System 2.
  Foundation under Cialdini + Eyal. Explains *why* the tactics work.
- **"Laws of UX" — Jon Yablonski** — Fitts's, Hick's, Jakob's, Miller's,
  Peak-End Rule. Companion to Krug. Free online at lawsofux.com.
- **"Traction" — Weinberg & Mares** — 19 channels + bullseye framework.
  Complement to Shapiro (channel testing method).

**Tier B (niche / overlapping):**
- "Ogilvy on Advertising" — classic but Schwartz + Shapiro cover the same
- "Atomic Habits" — consumer habit theory; ~85% overlap with Hooked
- "The Design of Everyday Things" — Norman — foundational, abstract
- "Great Leads" — Makepeace — 6 lead types for opening copy (niche but sharp)

## Rule of thumb when books conflict

They will. Example: Cialdini says "use scarcity"; StoryBrand says "keep urgency
about the stakes the customer faces, not manufactured timers." Resolution:
**StoryBrand wins for brand-level narrative; Cialdini wins for specific tactics
inside that narrative.** Never let a Cialdini tactic contradict the
customer-as-hero framing.

If two rules genuinely contradict for your situation, document the conflict and
the pick in a new entry in the relevant file. Don't silently pick one.
