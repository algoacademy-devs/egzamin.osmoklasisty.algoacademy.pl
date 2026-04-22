# Product rules from *Hooked* (Nir Eyal, 2014)

Eyal's thesis: **habit-forming products succeed because users return
without thinking about it** — the product has attached itself to an
internal emotional trigger, and the loop of trigger → action → reward
→ investment compounds into a habit over weeks.

For matura.algoacademy.pl, retention is a **critical launch question**.
Grading is the acquisition killer feature (one-shot wow); **tracking /
return-for-next-session is the retention killer feature** (the thing
that actually moves students from 40% → 70% over 6 weeks). Without
a habit loop, grading becomes a one-time novelty.

**Ethics gate first:** Eyal himself wrote *Indistractable* (2019) in
part because Hooked was abused by attention-exploitation products
(Instagram, TikTok, slot-machine mobile games). **The habit we want
to build is *study-to-grade-to-learn*, which is good for the user.**
Don't import habit mechanics that addict the user to the app at the
cost of actually preparing for the exam (streaks that incentivize
shallow attempts, notification spam, dark patterns). Test every
mechanic against: *if the student followed this habit for 6 weeks, would
they be more prepared for the matura?*

---

## The Hook — 4 phases

The habit-forming loop Eyal extracted from studying successful products
(Facebook, Instagram, Pinterest, Slack, etc.):

```
    [External trigger]
            │
            ▼
   Trigger (internal)  ←──────┐
            │                 │
            ▼                 │
         Action               │
            │                 │
            ▼                 │
    Variable reward           │
            │                 │
            ▼                 │
       Investment ────────────┘
         (loads the next trigger)
```

Each loop deepens the habit. After ~3–6 loops, the **external trigger
drops away** and the user returns because of the internal trigger
alone.

---

## Phase 1 — Trigger

### External triggers

Outside cues that prompt a user to act. Four types:

1. **Paid triggers** — ads, paid influencers. Expensive; only justified
   for activation, not retention.
2. **Earned triggers** — press, viral content. Unreliable.
3. **Relationship triggers** — a friend tells you about the app. Most
   powerful and most organic; engineer conditions for this (share
   moments, referral flows).
4. **Owned triggers** — push notifications, emails, app icon on home
   screen. **You have repeated access to the user's attention.**
   Highest-value trigger type for habit building.

**Rule:** optimize for relationship + owned triggers. Paid is for top
of funnel only; earned is a bonus.

### Internal triggers — the endgame

Emotions, especially **negative emotions** (boredom, loneliness, fear,
confusion, anxiety, self-doubt), that the user associates with the
product after repeated exposure. The habit is formed when the user
feels the emotion and reaches for the product *automatically*.

**Rule:** identify *one specific internal trigger* your product
resolves. Generic ones ("when you want to learn") don't work — they're
too weak. Specific ones ("when you feel unsure whether you're actually
prepared for this week's mock exam") work because they're concrete and
recurring.

**For matura.algoacademy.pl — candidate internal triggers:**
- "Nie wiem, czy jestem gotowy" — the panic-Sunday-night feeling.
- "Nie mam pomysłu, co teraz ćwiczyć" — directionless-study feeling.
- "Strach, że zostało za mało czasu" — countdown anxiety.

**The habit claim:** when a student feels any of these, they open
matura.algoacademy.pl without thinking. To get there, the loop must
run 3–6 times in the first 2 weeks.

### How to ladder from external → internal

1. Deploy an external trigger (email / push / ad) that coincides with
   the internal trigger's likely moment. "Niedziela 20:00 — ile
   zadań dzisiaj?" push fires at the canonical anxiety peak.
2. The user acts → gets a reward → invests → next session the same
   emotion surfaces, and the memory of last session's reward is
   enough. The external trigger is dropping away.
3. After ~6 successful loops, the external is redundant.

---

## Phase 2 — Action

The behavior done in anticipation of the reward. Must be **as easy as
possible** — ability matters more than motivation in the moment.

### The Fogg Behavior Model — B = MAT

**Behavior = Motivation × Ability × Trigger.** All three must be
sufficient simultaneously. Raise any one → more behavior.

Three motivators (Fogg):
1. **Pleasure / pain** (seek pleasure, avoid pain).
2. **Hope / fear** (seek hope, avoid fear).
3. **Social acceptance / rejection** (seek in, avoid out).

Six ability factors (Fogg) — lower the burden on each:
1. **Time** — how long does it take?
2. **Money** — how much does it cost?
3. **Physical effort** — how much work?
4. **Brain cycles** — how much thinking?
5. **Social deviance** — how weird is it to do this?
6. **Non-routine** — how far from the user's normal behavior?

**Rule:** lowering ability-burden is usually **5–10× more effective
than raising motivation.** Trying to motivate a tired student to
"study harder" fails. Shrinking "photo-upload + grade" to 2 taps
succeeds.

### Design implications

- **Kill every unnecessary step.** Every tap between trigger and
  reward is a drop-off point.
- **Sensible defaults** — don't make users configure before they
  can use.
- **Familiar UI patterns** — reduce brain cycles.
- **One clear action per screen** — removes decision cost.

**For matura.algoacademy.pl:**
- First session action: photo → grade. *Two taps.* If we add account
  walls, topic pickers, or "tell us about yourself" before the
  first grade, we're inserting ability-burden that doesn't chain to
  reward.
- Returning session action: open app → see "next recommended task"
  → tap. Elo-recommendation on home is doing the right thing — it
  removes the "what do I do" decision cost.

---

## Phase 3 — Variable reward

The user performs the action → gets a reward. But **not every time the
same reward, and not the same size.** Variability (unpredictable
outcome) is what drives the dopamine response Eyal/Skinner/Zeigarnik
all highlight.

Predictable rewards saturate (refrigerator light effect). Variable
rewards keep the loop hot.

### Three types of variable rewards

#### 1. Rewards of the tribe (social)

Social approval, belonging, acceptance. Likes, comments, replies,
mentions, feedback from peers, rank on a leaderboard relative to
peers.

**For matura.algoacademy.pl:**
- Risky — high-schoolers comparing scores can backfire into shame
  loops. Use cautiously.
- Safer tribal rewards: "X maturzystów rozwiązało to zadanie w tym
  tygodniu — średni wynik: Y." Collective, not individual ranking.
- **Avoid:** public leaderboards, streak-shaming, social pressure to
  study.

#### 2. Rewards of the hunt (resource)

The search / surprise-discovery pattern. Scrolling Pinterest, pulling
a slot machine, refreshing a feed. The reward is the *next thing*
you haven't seen yet.

**For matura.algoacademy.pl:**
- Variability in **which task is next** (Elo + tag weakness) creates
  a mild hunt loop. "Co mi dziś podrzucą?" is a good feeling.
- **Avoid:** infinite scroll of tasks. Each task should feel like
  a deliberate unit, not fodder.
- **Use:** the grading output is variably rewarding — sometimes the
  student nailed it, sometimes lost 2 points they didn't expect.
  The uncertainty of exactly how many points the grader gives is
  a *productive* hunt reward.

#### 3. Rewards of the self (mastery)

Internal satisfaction from progress, completion, mastery. Duolingo's
streak, exercise rings, fitness PRs, badge unlocks.

**For matura.algoacademy.pl — strongest reward type for us:**
- **Per-tag mastery progression** ("Geometria: 40% → 52% w 2 tygodnie")
  — variable because the student doesn't know the exact increment.
- **Score badges** (already shipped) — each attempt yields a badge.
- **Elo increase** — each attempt updates the student's rating
  relative to matura difficulty.
- **Weakness → strength visualization** — "to był twój najsłabszy
  dział, teraz jest środkowy."

**Rule of variability:** the reward must be **unpredictable but not
random**. Students must believe the progression reflects real skill,
not a lottery. Fake progress bars destroy trust.

### Guardrails on variability

- Variability must serve the **user's stated goal** (pass the matura),
  not just engagement.
- Avoid variability that triggers anxiety (random drops in perceived
  mastery, unexpected difficulty spikes).
- Reward the action, not the outcome alone — a student who tried hard
  on a hard task should be rewarded even if the score is low.

---

## Phase 4 — Investment

After the reward, ask the user to invest in the product. Investments
make the **next loop easier and more rewarding** — they *load the
next trigger*.

Eyal's insight: unlike a sales funnel (which ends), a hook ends with
an investment that begins the next hook. The product *gets better with
use*, creating a switching cost and increasing perceived value.

### What counts as investment

1. **Time** — every session deepens familiarity.
2. **Data** — answers given, preferences expressed, content uploaded.
3. **Effort** — configuring, customizing, learning features.
4. **Social capital** — invited friends, shared content, joined
   community.
5. **Money** — paid subscription, purchased content.
6. **Reputation** — ratings, rankings, professional presence.

### Rules

- **Investment must happen *after* the reward,** not before. Asking
  for investment before reward = friction without payoff.
- **Investment should compound value.** Each attempt adds to a
  personal record that becomes more useful over time.
- **Small, painless investments compound.** Asking to tag tasks by
  difficulty ("za łatwe / w sam raz / za trudne") after grading is a
  tiny investment that personalizes the next session.

### For matura.algoacademy.pl — investment mechanics to build

1. **Attempt history** (shipped) — every grading becomes a record.
   The record personalizes "recommended next." Compounds with use.
2. **Tag-level mastery** (shipped) — each session refines it.
3. **Self-reported difficulty / confidence** after each attempt — 1
   tap ("łatwe / średnie / trudne") — feeds Elo recalibration.
4. **Pinned weak zadania** — student marks a zadanie to revisit.
   Investment (curating a list) loads next session's trigger
   ("czas wrócić do przypiętych").
5. **Goals** — "Chcę zdać na ≥ 60% w maju." Stated at onboarding;
   referenced every session. Massive investment with one typed
   number.
6. **Streak** — but framed as **days studied ≥ X min**, not as
   punishing a miss. Duolingo's streak anxiety is the anti-pattern
   we avoid.

### Load the next trigger

The last act of each session should **set up the next session**. Two
mechanics:

- **Schedule the trigger.** "Następna sesja: jutro 20:00 — pchniemy
  ci zadanie z geometrii." User consented to a future notification,
  which is the next external trigger.
- **Create an open loop.** Leave something unfinished. "Jeszcze 2
  zadania do ukończenia zestawu" ≠ spam; it's Zeigarnik effect in
  action.

---

## Building habit-forming products — Eyal's manipulation matrix

Eyal's ethical filter. For every habit you're building, ask two
questions:

1. **Would I (the designer) use this product?**
2. **Does it materially improve the user's life?**

This yields four cells:

| | User's life improved | User's life unchanged / worse |
|---|---|---|
| **I'd use it** | **Facilitator** (build confidently) | **Entertainer** (okay, with care) |
| **I wouldn't use it** | **Peddler** (rethink — you don't believe in it) | **Dealer** (don't build) |

**For matura.algoacademy.pl:** we're a **facilitator** *if* the habit
is "study-to-grade-to-learn" and the student is more prepared for the
exam at the end. We become an **entertainer** (okay but watch it) if
the habit becomes "scroll the app for dopamine without real learning."
We become a **peddler / dealer** if we optimize for DAU at the cost
of actual prep — e.g., incentivizing shallow quick-attempts over
deep ones because shallow drives more sessions.

**Rule:** test every proposed mechanic against the matrix. Kill
dealer-cell mechanics before they ship.

---

## The Habit Testing method — how to know if it's working

Eyal's 3-step test for whether your product is habit-forming:

1. **Identify "habit users"** — users who meet your definition of
   engaged (e.g. "used the product ≥ 3 times a week for 2 weeks").
   Quantify what % of signups become habit users.
2. **Codify their behavior.** What did the habit users *do* in their
   first 2 weeks that non-habit users didn't? Look for a concrete,
   identifiable first-week action pattern.
3. **Modify the product** to drive *all* new users toward that first-
   week pattern.

**For matura.algoacademy.pl:**
- **Step 1:** define habit user = ≥ 10 graded attempts in the first 2
  weeks. (Arbitrary starting point; refine with data.)
- **Step 2:** track which first-session actions correlate with that
  outcome. Hypothesis: students who open ≥ 3 different topic areas in
  their first session retain better than students who stay in one.
  Test.
- **Step 3:** if the hypothesis holds, encourage multi-topic
  exploration in the first session (e.g. recommend 3 varied zadania,
  not 1).

**Rule:** don't guess. Measure the habit-user pattern and steer new
users into it.

---

## Anti-patterns to avoid

1. **Streaks that punish missing a day.** Duolingo's streak anxiety is
   the anti-pattern; it drives shallow engagement to preserve the
   streak. We want days-studied ≥ X without shame spiral.
2. **Notification spam.** Each external trigger must deliver value or
   trust erodes. > 1 push/day without a reason is over-line.
3. **Public leaderboards without opt-in.** Turns tribal rewards into
   tribal punishment for the bottom half.
4. **Fake progress.** Progress bars that don't reflect real
   improvement destroy trust when the student realizes.
5. **Gamification tacked onto unsolved UX.** Badges don't fix confusing
   flows; they amplify the confusion.
6. **Commitment asks before reward.** "Create account to see results"
   after the grade has run = betrayal. Give reward first, then invite
   to invest.

---

## Where this bites matura.algoacademy.pl

1. **Internal trigger candidate = Sunday-evening panic / directionless-
   study feeling.** The product must *resolve* that feeling in the
   first session — fast path: photo → grade → "here's what you're
   weakest on, start here tomorrow."
2. **External triggers = push + email after first session.** Both
   opt-in. Cadence = 1× weekly digest ("twój tydzień") + 1–2 targeted
   nudges (only when genuinely useful).
3. **Action-phase simplicity = 2-tap grading.** If we slip a 3rd tap
   (login, choose category, accept terms) before the first grade, we
   slash activation.
4. **Variable reward = per-tag mastery progression** (rewards of the
   self) as the primary reward. Secondary: collective social proof
   ("X uczniów"). Avoid individual leaderboards in v1.
5. **Investment loop = attempt history + pinned weak zadania + goal
   number.** Each loads a future trigger. Already partially shipped.
6. **Habit test at 4 weeks post-launch.** Identify habit-user
   definition, codify the first-week pattern, modify onboarding.
7. **Manipulation matrix: stay in facilitator cell.** Every time we
   add a retention mechanic, test "would a student be more prepared
   for matura after 6 weeks of this?" If unclear, cut.

---

## Audit rubric — for any new retention / engagement feature

| # | Check | P/F |
|---|---|---|
| 1 | Is there a specific internal trigger this serves? | |
| 2 | Is the action ≤ 2–3 taps / 20 seconds? | |
| 3 | Is the reward variable (unpredictable within a credible range)? | |
| 4 | Is the reward type (tribe / hunt / self) matched to the user's context? | |
| 5 | Does the reward serve the user's real goal (passing matura)? | |
| 6 | Is the investment small + compounding future sessions? | |
| 7 | Does the investment load a specific next trigger? | |
| 8 | Does the feature pass the manipulation matrix (facilitator cell)? | |
| 9 | Does it respect opt-in (no notification spam, no unconsented public ranking)? | |
| 10 | Is there a habit-test plan (how we'll know in 4 weeks if it works)? | |

Below 8/10, don't build. Below 6/10, the feature risks becoming a
dealer-cell mechanic — reject.

---

## Change log

### 2026-04-22 — Initial extraction

Sourced from *Hooked* (Nir Eyal, 2014) and supporting summaries
(Nir and Far, Amplitude, Mindtools, ProductPlan). Manipulation matrix
from chapter 8 of the book; habit testing protocol from chapter 7.

Sources:
- [How to Manufacture Desire (Nir and Far)](https://www.nirandfar.com/how-to-manufacture-desire/)
- [The Hook Model — Amplitude](https://amplitude.com/blog/the-hook-model)
- [The Hook Model — Mindtools](https://www.mindtools.com/aapqtdb/the-hook-model-of-behavioral-design/)
- [Hooked book summary — ReadingRaphics](https://readingraphics.com/book-summary-hooked-how-to-build-habit-forming-products/)
