# Growth — rules from Julian Shapiro's *Startup Handbook* + Demand Curve

Shapiro's framework is the opposite of "growth hacking." His core move:
**harden the fundamentals before you scale a channel.** Most failed
startup marketing is a loud paid campaign pouring traffic into a leaky
landing / onboarding / retention funnel. Fix the funnel first; paid
growth then compounds instead of burning.

Shapiro's marketing operates on 3 pillars:
1. **Before growth:** validate desire (product-market fit proxies).
2. **Channels:** pick one (or at most two) primary channels matched to
   your startup type. Don't spray.
3. **Landing page CRO:** the equation **Purchase Rate = Desire −
   (Labor + Confusion).** Most optimization is cutting labor + confusion.

---

## 0. Before any growth — prerequisites

Shapiro's order of operations (non-negotiable):

1. **Market pull.** Is there measurable demand for the *category*? Use
   keyword volume, community activity (Reddit / subreddits / Discord
   channels / Facebook groups specific to the problem), competitor
   existence. No demand = no amount of growth tactics compensate.
2. **Minimum viable product.** Smallest thing that solves the problem
   well enough to prove repeat use.
3. **Narrow target, not broad.** Dominate one persona / one niche first.
   "Builds for everyone" = converts no one.
4. **Stickiness.** Retention (repeat usage) is the validation signal,
   not signup counts. If users don't come back, growth is set fire to
   money.

**Rule:** don't run paid until your organic retention cohort is
credible. Organic users forgive friction; paid users don't.

---

## 1. Channel selection — the ICE framework + type-matching

### Step 1 — prioritize with ICE

Rate each candidate channel on three 1–10 scales:

- **Impact** — how big the potential lift if it works.
- **Confidence** — how sure you are it will work for *you*.
- **Ease** — how little effort to test.

Average the three. Test the top 2–3 channels; do not parallelize more
than that in a startup.

### Step 2 — four-factor fit check per channel

For each channel, evaluate:

1. **Content match** — does your product message fit the channel's
   native format? (Long technical reads fit LinkedIn; 15-second
   transformations fit TikTok.)
2. **Targeting granularity** — can you reach your specific persona, or
   just "interest" blobs?
3. **Demographic match** — is your audience actually there? (Polish
   high-schoolers → TikTok, Instagram, YouTube. Not LinkedIn. Not X.)
4. **Device match** — mobile vs. desktop. (Matura students = almost
   purely mobile.)

### Step 3 — match the channel to the startup type

Shapiro's recommendations (from his handbook):

| Startup type | Channels to test first |
|---|---|
| B2C ecommerce | Instagram/FB, organic social, influencers, sponsorships, marketplaces |
| B2C mobile apps | Instagram/FB ads, Apple Search Ads |
| B2C SaaS | Facebook Ads, content marketing, product-led growth |
| Brick & mortar | Facebook Ads, Instagram Ads, Yelp Ads, PR |
| Niche B2B, high-ARPU | Outbound sales + content, webinars, partnerships, LinkedIn Ads |
| Broad B2B, medium ARPU | Ads + content > sales |
| Niche B2B, low ARPU | Uphill battle — word-of-mouth, community, PLG, content |
| Broad B2B, low ARPU | Content marketing, Google Ads, PLG |

**For matura.algoacademy.pl** (B2C, consumer, niche demographic, mostly
mobile): primary channels = **Instagram/TikTok organic + paid**, with
**SEO** as a secondary long-term bet (search volume on "matura
matematyka" is huge and predictable, but SEO is slow-payoff).
Influencer seeding with matura-adjacent creators (maturalne kanały na
YT / TikTok) is the cheapest early lever.

### Step 4 — CPA validation

Formula to validate each channel quickly:

```
CPA = cost per click ÷ landing conversion rate
profit per customer = LTV − CPA
```

A channel is viable only if **LTV > CPA** with margin for payback time
(how many months to recoup CPA).

**Worked example (Shapiro's):** $3 CPC × 1.25% conversion = **$240
CPA.** If LTV = $250, margin is $10/customer — too thin. If CPC rises
to $4.50 (totally plausible with ad auction dynamics), CPA = $360, and
the channel is unprofitable. **Conclusion:** channels with thin margins
are fragile.

**Rule:** never launch paid at scale on margins < 2× payback buffer.

---

## 2. Landing page — Shapiro's rules (the killer section)

### The master equation

**`Purchase Rate = Desire − (Labor + Confusion)`**

To raise conversion:
- **Raise desire** — stronger hero, better social proof, concrete
  outcomes, identity framing.
- **Lower labor** — fewer fields, fewer clicks, fewer decisions.
- **Lower confusion** — every sentence answers "what is it, who for,
  what do I do next."

### Page structure (7 elements, in order)

1. **Navbar** — minimal; logo + 2–4 links + primary CTA.
2. **Hero** — header + subheader + CTA + visual.
3. **Social proof** — logos, testimonials, numbers.
4. **Call to action** — the first CTA re-stated.
5. **Features + objections** — each feature as a value prop + image +
   objection-handling paragraph.
6. **Repeat CTA** — bottom of page.
7. **Footer** — links, legal.

Do not invent novel structures. This is a proven scaffold.

### Hero header rules

- **Must be fully descriptive.** Litmus test: **"If the visitor reads
  only this text, will they know exactly what you sell?"** If no —
  rewrite.
- **Avoid slogans.** "Improve your workflow," "Empower learning,"
  "Supercharge collaboration" → all fail the litmus.
- **Two hook patterns:**
  1. **Bold specific claim** — "dopamine hit of 'wow, I didn't know
     that was possible.'" Requires a real, specific claim.
  2. **Objection pre-empt** — address the biggest mental blocker in
     the header itself.
- **Inject specifics** — numbers, mechanism names, outcomes.

### Hero subheader rules

- **1–2 sentences. Not an essay.**
- Two roles: (a) explain *how* the product works, or (b) make the
  header's claim *believable* (proof / mechanism).
- Keep reading "breezy" — short words, active voice.

### Shapiro's 3-column copy framework

For generating value prop candidates, fill three columns with as many
entries as possible:

| Bad Alternative | Better Solution | Action Statement |
|---|---|---|
| "Ucz się z podręcznika, nie wiesz ile punktów dostaniesz" | "Sprawdzamy każde zadanie wg klucza CKE" | "Wrzuć pierwsze zadanie" |
| (and so on) | | |

Then mine the rows for the sharpest pairs. The *Better Solution*
column becomes candidate feature headers; the *Bad Alternative* column
becomes stakes copy; *Action Statement* becomes CTA variants.

### Social proof rules

- **Logos** of press coverage and/or best-known customers, if you
  have them.
- No known logos? **Give the product free to well-known people** (or,
  for matura.algoacademy.pl: well-known teachers, matura creators,
  prep companies) to generate them.
- Prefer **specific numbers** over adjectives: "2,847 zadań
  ocenionych w ostatnim tygodniu" > "thousands of students."

### Features & objections — 3-part pattern

Each feature block has three pieces:

1. **Header** — short value prop. Avoid vague language ("Empower your
   prep!"). Visitors should decide in 2 seconds whether it's relevant.
2. **Paragraph** — concisely describe the feature + handle the *most
   important* objection only. For edge cases, link out or use an
   expandable.
3. **Image** — modern, clear, pretty. **Show the product in action.**
   Stock photos / abstract imagery = useless. A real screenshot of a
   graded zadanie beats every piece of stock art.

### Running narrative rule

**Every feature block ties back to the hero's dominant value prop.**
If a feature doesn't chain back, either (a) cut it, or (b) rethink the
hero. Disjointed feature lists are the #1 reason long pages feel
bloated instead of persuasive.

### CTA rules

- Think of the CTA as **"the actionable next step to fulfilling the
  claim in your header."** Not a generic "Get started."
- **Avoid vague copy** like "Request a meeting," "Submit," "Continue."
- The CTA should feel like the natural continuation of the narrative.
  If the header claims "ocena w 30 sekund," the CTA is "Wrzuć zadanie →
  ocena w 30s," not "Sign up."

### Page length rule

- **Long is fine.** Visitors don't have short *attention* spans; they
  have short **consideration spans** (Shapiro's distinction).
- Solution: make the hero *incredible*. If the hero nails the pitch,
  the page earns the right to be long because the visitor has bought
  in.

### Objection-handling process

1. Survey real customers / users: **"What almost stopped you from
   buying?"** and **"Why do you think non-customers haven't bought?"**
2. Collate top 3–5 objections.
3. Address them **in the page**, not hidden in FAQ. FAQ is the junk
   drawer; objections are first-class content.

### Shapiro's 6-question feedback framework (for reviewing copy drafts)

Show the draft to 5 reviewers. Ask each:

1. **Conversion** — Would you sign up *now*? If not, what's needed?
2. **Interest** — Rate 1–10. What would you rewrite?
3. **Clarity** — What was unclear? What questions are unanswered?
4. **Expansion** — What do you want more detail on?
5. **Brevity** — What would you delete if cutting the page in half?
6. **Disbelief** — What triggered "scam" / "sales speak" reflex?

**Reviewer mix:** 3 people unfamiliar with your market (catch assumed
knowledge) + 2 people deep in your market (catch differentiation gaps
vs. competitors).

---

## 3. Retention — Shapiro's rules (summary)

Acquisition without retention = water in a bucket with holes. Retention
principles (from his broader work + Eyal's Hooked — see UI files):

- **Day-1 activation** — the single action that correlates with D30
  retention. For every product it's different. For us, it's likely
  **"first zadanie graded" or "first feedback read."** Instrument and
  optimize to that metric.
- **Weekly habit** — if weekly active use matters, give the user a
  reason to return weekly that doesn't depend on them remembering.
  Email / push with *personalized* content ("twoje słabe działy").
- **Investment loops** (see Hooked) — every session the user adds
  something to their record (attempted zadanie, streak, saved
  note) so the product becomes more valuable to them over time.

---

## 4. Growth team structure (when to hire)

Shapiro's rule: **don't hire a growth team before you have a working
channel.** A "Head of Growth" before channel-fit = expensive
exploration. Instead: founder owns growth until 1 channel is working
at positive CPA, *then* hire to scale it.

Hiring order once working:
1. Growth marketer (channel operator).
2. Growth designer (landing / CRO).
3. Growth engineer (instrumentation, A/B).
4. Growth PM (cross-functional).

---

## Where this bites matura.algoacademy.pl

1. **Channel pick: TikTok/Instagram organic-first, paid second.**
   Polish matura students live there. LinkedIn / X / email lists are
   noise. SEO is a slow-payoff parallel bet (long-tail keywords like
   "matura matematyka 2023 zadanie 25 rozwiązanie" — massive volume,
   low competition).
2. **Before paid, the landing must hit Shapiro's structure.**
   Current `docs/landing-copy.md` has the ingredients; the missing
   pieces to audit:
   - Is the **hero header fully descriptive** (litmus test)?
   - Is there a visible **mechanism** (CKE rubric) above the fold?
   - Is the **CTA action-next-step** or generic "spróbuj"?
   - Are the **features tied to the hero claim**?
   - Is there a **repeat CTA**?
3. **Social proof gap.** We don't have customer logos yet. Shapiro's
   fix: give the product free to known matura-prep creators → collect
   quotes → use as proof. Prioritize this 2–3 weeks pre-launch.
4. **CPA math before paid.** Our LTV is TBD (Stripe paywall is
   post-launch). Don't run meaningful paid spend until we know a
   credible LTV range. Until then: organic, influencer, community.
5. **Instrument D1 activation.** Pick *the* metric. My bet: "user
   received at least one full grade within first session." Everything
   above and below this metric should be optimized to move it.
6. **Landing review with Shapiro's 6 questions.** Do this before
   public launch. 5 reviewers, 15 minutes each. Catches what CRO
   tools cannot.

---

## Audit rubric — for any growth/landing decision

| # | Question | Pass if… |
|---|----------|----------|
| 1 | Have we validated market pull (demand data, not opinions)? | Yes, with evidence |
| 2 | Are we targeting a narrow persona first? | Yes, named |
| 3 | Is retention of early users credible? | ≥ 30% W4 retention or founder-confident signal |
| 4 | Have we picked ≤ 2 primary channels via ICE + fit? | Yes, documented |
| 5 | Does the CPA math support the channel? | LTV > 2× CPA (with payback buffer) |
| 6 | Does the landing hero pass the "only this text" litmus? | Yes |
| 7 | Is the mechanism visible above the fold? | Yes (if sophistication stage ≥ 3) |
| 8 | Subhead ≤ 2 sentences, breezy? | Yes |
| 9 | Feature blocks follow header+paragraph+image, each tied to hero? | Yes, 100% |
| 10 | Is the CTA an action-next-step, not generic? | Yes |
| 11 | Are top 3–5 objections addressed in-page, not just FAQ? | Yes |
| 12 | Has the draft passed Shapiro's 6-question review by 5 people? | Yes, last 30 days |
| 13 | Is D1 activation metric defined + instrumented? | Yes, with number |

Below 10/13, delay paid spend. Below 8/13, rework landing first.

---

## Change log

### 2026-04-22 — Initial extraction

Sourced from Julian Shapiro's *Startup Handbook* (julian.com/guide/
startup/), specifically the growth-channels and landing-pages chapters,
and supporting Demand Curve material.

Sources:
- [Julian Shapiro — Startup Handbook intro](https://www.julian.com/guide/startup/intro)
- [Julian Shapiro — Landing Page Copywriting](https://www.julian.com/guide/startup/landing-pages)
- [Julian Shapiro — Customer Acquisition Channels](https://www.julian.com/guide/startup/growth-channels)
- [Demand Curve Growth Playbooks](https://www.demandcurve.com/playbooks)
