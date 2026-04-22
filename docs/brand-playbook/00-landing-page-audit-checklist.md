# Landing-page audit checklist — master rubric

Run this every time the landing page (or any large copy surface — ads,
onboarding, pricing) changes. It's a synthesis of the five book-specific
files in this folder, collapsed into a single scoring sheet.

**How to use:**
1. Walk through every row. Score pass (✅) / partial (⚠️) / fail (❌).
2. Tally pass count.
3. Thresholds (60 items total):
   - **≥ 50 / 60 pass** — shippable, proceed.
   - **40 – 49 pass** — ship with known gaps documented in
     `docs/product-backlog.md` and a plan to close.
   - **< 40 pass** — do not ship. Fix the lowest-scoring sections first.
4. Fails / partials → link to the source file's rule for the reasoning
   and the specific fix.

**Ownership:** founder runs it pre-launch. After launch, re-run whenever
positioning, category, pricing, or primary copy changes. Quarterly at
minimum.

---

## Section 1 — Positioning (Dunford) — 10 items

Source: [01-positioning-obviously-awesome.md](01-positioning-obviously-awesome.md)

| # | Check | Pass / Partial / Fail |
|---|---|---|
| 1 | Competitive alternative is named in customer's own words | |
| 2 | Unique attributes (3–5) are factually true *today* | |
| 3 | Each attribute chains to a specific customer value | |
| 4 | Each value is backed by visible proof on the page | |
| 5 | Target is a *situation*, not a demographic | |
| 6 | Named exclusions exist (who it's not for) | |
| 7 | Market category is clear in the hero zone | |
| 8 | "It's like X, but for Y" would land with a target user | |
| 9 | 3 teammates give the same elevator pitch | |
| 10 | None of Dunford's 5 warning signs active | |

---

## Section 2 — Messaging / narrative (StoryBrand) — 14 items

Source: [02-messaging-storybrand.md](02-messaging-storybrand.md)

| # | Check | P/P/F |
|---|---|---|
| 11 | Grunt test at 5 sec passes (what / why-me / what-next) | |
| 12 | Hero is the customer, not the brand | |
| 13 | Exactly one specific *want* is named | |
| 14 | External + internal + philosophical + villain, ≥ 3 of 4 visible | |
| 15 | Villain is a proper-noun concept, not an adjective | |
| 16 | Empathy before authority | |
| 17 | Authority signals are quantified (numbers or concrete proof) | |
| 18 | 3-step process plan present (verb + object each) | |
| 19 | Agreement plan (risk-removers) near the CTA | |
| 20 | Direct CTA text is identical byte-for-byte across the page | |
| 21 | ≥ 1 transitional CTA exists for cold visitors | |
| 22 | 2–3 vivid failure scenarios named | |
| 23 | Success vignette is earned (references the plan) | |
| 24 | Every page section maps to an SB7 slot | |

---

## Section 3 — Persuasion (Cialdini) — 11 items

Source: [03-persuasion-cialdini.md](03-persuasion-cialdini.md)

| # | Check | P/P/F |
|---|---|---|
| 25 | Primary conversion blocker diagnosed (pain/gain/comfort/anxiety) | |
| 26 | 2–3 principles chosen deliberately, not shotgunned | |
| 27 | Reciprocity: genuine value before any ask | |
| 28 | Commitment: tiny first yes before the big ask | |
| 29 | Social proof: specific reference group + numbers | |
| 30 | Authority: credentials are domain-relevant + specific | |
| 31 | Liking: voice sounds like a peer of the target | |
| 32 | Scarcity: every claim is *real* (no fake timers) | |
| 33 | Unity: group-identity cue above the fold | |
| 34 | Pre-suasion: the frame *before* the CTA primes the identity | |
| 35 | Ethics gate: every tactic would survive a transparency test | |

---

## Section 4 — Copywriting (Schwartz) — 10 items

Source: [04-copywriting-breakthrough-advertising.md](04-copywriting-breakthrough-advertising.md)

| # | Check | P/P/F |
|---|---|---|
| 36 | Mass desire named, customer-framed (not product-framed) | |
| 37 | Awareness state (1–5) of modal traffic is identified | |
| 38 | Sophistication stage (1–5) of market is identified | |
| 39 | Headline template matches the state × stage cell | |
| 40 | ≥ 1 specific number in H1 or subhead | |
| 41 | Headline contains ≥ 3 of {emotion, image, logic, promise} | |
| 42 | If stage ≥ 3, a credible novel mechanism is named above the fold | |
| 43 | Every claim has nearby proof (number / testimonial / screenshot) | |
| 44 | Copy voice = prospect's inner monologue, not brand tone | |
| 45 | Ad traffic's awareness state matches the landing's assumption | |

---

## Section 5 — Growth & CRO (Shapiro) — 5 items

Source: [05-growth-julian-shapiro.md](05-growth-julian-shapiro.md)

| # | Check | P/P/F |
|---|---|---|
| 46 | Hero header passes the "only this text" litmus | |
| 47 | Feature blocks follow header + paragraph + image, all tied to hero | |
| 48 | CTA is an action-next-step, not generic | |
| 49 | Top 3–5 objections handled in-page (not buried in FAQ) | |
| 50 | Draft has passed Shapiro's 6-question review by 5 reviewers | |

---

## Section 6 — Customer research prerequisite (Mom Test) — 5 items

Source: [06-customer-research-mom-test.md](06-customer-research-mom-test.md)

| # | Check | P/P/F |
|---|---|---|
| 51 | ≥ 10 Mom-Test-compliant interviews with target users in the last 90 days | |
| 52 | Copy uses customers' actual words from interviews (not founder paraphrase) | |
| 53 | Top 3 pains on the page match the top 3 pains from interview synthesis | |
| 54 | ≥ 3 real commitments collected (time / reputation / money) before launch | |
| 55 | Pricing anchored in *what users already spend*, not willingness-to-pay surveys | |

---

## Section 7 — Stickiness (Made to Stick) — 5 items

Source: [07-messaging-made-to-stick.md](07-messaging-made-to-stick.md)

| # | Check | P/P/F |
|---|---|---|
| 56 | Commander's intent (single core idea) stated in one sentence | |
| 57 | Message opens a curiosity gap or violates a schema | |
| 58 | Every claim has a concrete anchor (number / image / name) nearby | |
| 59 | Sinatra proof or specific expertise-detail backs the main claim | |
| 60 | At least one real, specific story (not archetype) somewhere on the page | |

---

## Scoring sheet template (paste into a new review doc)

```markdown
# Landing-page audit — <date>

**Reviewer:** <name>
**Surface:** <URL or file path>
**Version / commit:** <hash>

## Score
- Passes: __ / 50
- Partials: __
- Fails: __

## Worst-performing section
<which of 1–5 scored lowest?>

## Top 3 fixes to unblock ship
1.
2.
3.

## Notes / anomalies
```

Commit each audit into `docs/brand-playbook/audits/YYYY-MM-DD-<label>.md`
so we can see positioning / copy drift over time. Create the
`audits/` folder the first time you run one.

---

## Minimum viable landing page — the "can we even ship" floor

If time is tight (eg. we want to relaunch this week), the **must-pass**
subset is 12 items. If any of these fail, the landing is not viable —
no amount of polish on other items compensates:

| # | Item |
|---|---|
| 7 | Market category clear in the hero |
| 11 | Grunt test passes at 5s |
| 12 | Hero is the customer, not the brand |
| 13 | One specific want named |
| 17 | Authority signals quantified |
| 18 | 3-step process plan |
| 20 | Consistent CTA text |
| 32 | No fake scarcity |
| 35 | Ethics gate (no manipulation) |
| 42 | Mechanism visible (if sophistication ≥ 3) |
| 46 | Hero passes "only this text" litmus |
| 48 | CTA is action-next-step |

Any fail on these → block ship.

---

## Integration with other project docs

- **`docs/launch-decision-framework.md`** — "fix before" vs "ship and
  iterate" judgment. Rule of thumb: positioning/messaging fails
  (sections 1–2) are "fix before"; persuasion polish (section 3) and
  CRO micro-optimization (section 5) are "ship and iterate."
- **`docs/launch-readiness.md`** — operational checklist (monitoring,
  rate limiting, etc.). Orthogonal to this rubric — both must pass.
- **`docs/product-backlog.md`** — partials and fails that don't block
  ship go here with acceptance criteria.

---

## Change log

### 2026-04-22 — Initial assembly

Seeded as a synthesis of the 5 source files. Not yet run against the
current landing page — founder to run first audit before the next
public-facing change.
