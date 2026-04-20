# Launch Decision Framework — "Fix before" vs "Ship and iterate"

> **Why this doc exists:** first-time product launches die from one of two opposite mistakes.
> Either you ship something obviously broken and destroy user trust on day one, or you polish
> endlessly and never ship at all. Both come from the same root cause: no clear rule for
> deciding *which* imperfections must be fixed pre-launch and which are fine to iterate on.
> This doc gives that rule, in a form you can apply under time pressure when you're tired and
> everything feels urgent.
>
> Companion to [launch-readiness.md](launch-readiness.md): that one tells you *what* to have
> before day 1. This one tells you *how to decide* whether a given issue qualifies as a
> blocker or not.

## The framework: two axes

For every pending issue or half-finished feature, score it on two axes:

### Axis 1 — Trust-fatal vs recoverable

- **Trust-fatal:** the first user who encounters this concludes "this product is broken /
  dishonest / not for me" and doesn't come back. One encounter is enough. Trust lost this way
  is extremely expensive to rebuild — often impossible, because they never return long enough
  to see the fix.
- **Recoverable:** the user notices, maybe grumbles, but keeps using the product. They might
  even report it (which is a gift). You can fix it in the next deploy with no lasting damage.

### Axis 2 — Irreversible vs reversible

- **Irreversible:** if this goes wrong, you can't undo it. Lost user data. A six-figure API
  bill you already paid. A public promise you can't walk back. A security breach that exposes
  students' photos. Trust-destroying social media posts that stay searchable forever.
- **Reversible:** fixable in the next deploy. Refundable. Re-issuable. Editable. Still under
  your control.

## The rule

> **Trust-fatal OR Irreversible → fix before launch. No exceptions.**
>
> **Recoverable AND reversible → launch, iterate.**

This is the entire framework. Everything below is worked examples and application.

## Worked examples applied to matura.algoacademy.pl

| Issue | Trust-fatal? | Irreversible? | Verdict |
|---|---|---|---|
| Scraper misclassifies OPEN as ABCD, displays "A" as official answer for complex proof tasks | **Yes** — student sees nonsense answer, concludes the app is junk | No (JSON regen) | **Fix before** (done in `a44578c`) |
| Geometry figures (49 HIGH-risk tasks) graded blind without the image | **Yes** — LLM gives wrong partial credit on 32% of geometry corpus; student catches the mistake on day 1 | No | **Fix before** |
| Multi-path rubric prompt (142 tasks with Sposób I/II/III) mixes paths, awards points for both conditions | **Yes** — grading is obviously wrong when AI awards 5/3 points by treating both methods as valid simultaneously | No | **Fix before** |
| No kill switch / rate limit on `/api/grade` | Not to user (503 is recoverable) | **Yes** — runaway API bill is real money you can't unspend | **Fix before** |
| No auth → localStorage only → user loses 6 weeks of progress on device swap | **Yes** — retention is a core killer feature; broken retention = core product broken | **Yes** (data is gone) | **Fix before** |
| No GDPR / ToS page explaining that photos go to Gemini/OpenRouter | **Yes** for parents/schools concerned about data | **Yes** (legal liability) | **Fix before** — minimum ToS + privacy paragraph |
| UI not yet in the "new visual system" you're planning | No — students grumble "brzydkie" but keep using | No | **Ship, iterate** |
| Landing page is minimal (hero + demo + CTA, no features grid) | No — lower conversion, but still converts | No | **Ship, iterate** |
| No teacher dashboard | No — feature doesn't exist, nobody expects it | No | **Ship, iterate** (Stage 2) |
| Edge case: weird handwriting / crooked photo breaks OCR | No — student retries or types answer | No | **Ship, iterate** |
| Polish error copy is "Wystąpił błąd" instead of polished message | No | No | **Ship, iterate** |
| No Stripe yet (Stage 0 is free uncapped, per plan) | No | No | **Ship without** |
| No onboarding tour / tooltips / empty-state polish | No | No | **Ship, iterate** |
| Performance not at Lighthouse 95+ (sits around 75-85) | No — page loads in a couple seconds, that's fine | No | **Ship, iterate** |
| Grading latency is ~20s instead of ~8s | Marginal — students accept waiting for handwriting analysis | No | **Ship, iterate** |

**Pattern across the table:** grading quality + data integrity + cost control = fix before.
Everything aesthetic, UX-polish, or feature-scope-related = iterate post-launch.

## Applying the framework when you're uncertain

If you can't tell whether something is trust-fatal, imagine **the first student who encounters it
has no patience, no forgiveness, and will tell their class**. Then ask:

- Does this make them stop using the product? (Trust-fatal test.)
- Can I still save them if I find out about it tomorrow? (Reversibility test.)

If both answers are "yes" (stops use AND can't save them) → fix before.
If either answer is "no" → iterate.

## Premature-optimization traps to actively avoid pre-launch

These are things that *feel* important pre-launch but are actually premature optimization for
a pre-market-fit product. Launch without them; if signal says you need them, iterate.

- **Rewriting the UI to the "new visual system" before launch.** What's shipped (Pass-D) is
  good enough. Rewrites are a post-launch prerogative, once real usage tells you which
  components actually matter.
- **Swapping Elo → Glicko-2 / TrueSkill.** Elo works, the numbers are reasonable, no user
  will ever see the formula. Never change a working mathematical model pre-launch.
- **Building the teacher dashboard.** Stage 2 feature — doesn't exist until 3-5 tutors are
  organically using the product and asking for it.
- **Multi-subject expansion (physics, chemistry).** See ADR 0001. Don't even consider until
  matematyka is profitable.
- **A/B testing landing copy.** A/B tests need traffic. Pre-launch you have no traffic. Ship
  the first version based on judgment, A/B after you have a baseline.
- **Chasing Lighthouse 95+.** 70+ is fine. The biggest performance wins are from Next.js
  defaults (images, fonts) that you already get for free.
- **Full test coverage.** One smoke test on the grading flow plus 1-2 integration tests on
  critical paths is enough. Add tests post-launch for the paths that actually matter *in
  practice*, which you can only know after real usage.
- **Product-tour onboarding with tooltips.** A "zacznij" button and one arrow saying "zrób
  zdjęcie rozwiązania" is enough. Students are sharp; the product is simple.
- **Custom email templates for magic-link auth.** Supabase/NextAuth defaults work. Pretty
  emails are Stage 2.
- **Dark mode.** Explicitly out of scope in Pass-D spec. Revisit post-launch if user research
  shows demand.
- **Polishing every Polish error message.** You'll see which errors students *actually*
  encounter in the first 2 weeks. Polish those 3-5; leave the rest.
- **Multi-stage Docker with 6 cache layers.** One straightforward Dockerfile (deps → build →
  runtime) is enough. Optimize when build times actually hurt.
- **k8s / microservices / load balancer.** Single Docker container on Dokploy is fine to
  well past 100 active students. Dokploy handles scaling.
- **Full-featured admin panel.** A SQL console + Sentry dashboard covers 95% of ops needs
  for Stage 0.
- **Gamification beyond score badges.** Confetti on high scores is already there. Everything
  else (streaks, leaderboards, achievements) is speculative and can go post-launch if signal
  supports it.

**Why avoid these:** each one costs 0.5–3 days of work and delays launch. Even if individually
they feel "just one more thing," the cumulative delay of 5-6 of them pushes launch past the
market window. Meanwhile they provide zero pre-launch value because the only thing that
matters pre-launch is *getting real users in front of the product*.

## The two-question gut check

When tired and uncertain, just ask yourself these two questions about the issue:

1. **"Does the first student who encounters this stop trusting the product?"**
2. **"If it goes wrong, does it cost me money, data, or reputation in a way I can't undo?"**

If either is "yes" → fix before launch.
If both are "no" → ship and iterate.

That's it. That's the framework.

## How to use this document

- **When planning the week before launch:** walk through open issues and score each. Anything
  you're tempted to "just polish a bit more" — run the test. Most will turn out to be
  ship-and-iterate.
- **When something breaks in the first weeks post-launch:** same framework. If it's
  trust-fatal OR irreversible, stop everything and fix. Otherwise, add to the backlog and
  keep shipping.
- **When a teammate / AI agent / advisor says "we should also do X before launch":**
  apply the framework to X. If both tests are "no," X waits. This is the defense against
  scope creep driven by well-meaning but vague concerns.

## Related

- [launch-readiness.md](launch-readiness.md) — the day-0 operational checklist (monitoring,
  contact channel, kill switch, staging, changelog). Those five items are all trust-fatal or
  irreversible; they're the framework applied to ops.
- Root [CLAUDE.md](../CLAUDE.md) — current pre-launch critical path list. Every item there
  was selected through this framework.
