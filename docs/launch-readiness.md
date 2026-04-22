# Launch Readiness — Day-0 Operational Checklist

> **Why this doc exists:** these are the five operational essentials without which post-launch
> iteration falls apart. Building them *before* launch costs hours; improvising them *after*
> launch (while you're firefighting real bugs at 2am on a tight budget) costs days and dignity.
> First-time founders routinely skip these because they feel like "nice to have" compared to
> features — they aren't. They're the infrastructure that lets you survive the first 2 weeks
> and learn from users instead of drowning.

This is a **pre-launch blocker checklist**, same priority as Dockerfile / landing / geometry
figures in the root [CLAUDE.md](../CLAUDE.md) Timeline section.

---

## 1. Monitoring from day 1

**What:** Real-time visibility into errors, usage, and grading-call payloads so you can see
what the product is doing in production without asking users to tell you.

**Why:** Without this you fly blind. Students won't report bugs — they'll silently leave.
You'll also have no idea if the grading quality is drifting until you read a frustrated
tweet.

**How (concrete):**
- **Errors → Sentry** (free tier, ~5 min to wire up). `@sentry/nextjs` SDK on both client and
  server. Alerts to Slack/Discord/email on any unhandled exception. Free tier covers ~5k
  events/month, plenty for Stage 0.
- **Usage → Plausible** (self-hostable on the same Dokploy instance, GDPR-friendly, no
  cookie banner needed). Track: landing page views, task-browser visits, `/api/grade`
  completions, "return next day" as a metric. PostHog is fine too if you want session
  replay, but Plausible is lighter.
- **Grading call logs (anonymized)** — this is the non-obvious one. Log every `/api/grade`
  request+response to a persistent store (DB table or a simple append-only file) with:
  `task_id`, `model`, `tokens_in/out`, `latency_ms`, `points_awarded / max_points`,
  `result_summary`, **no image**, **no user_id** (or hashed). Goal: when a student says
  "AI graded me wrong on task 23" you can look at exactly what AI wrote and iterate the
  prompt. This is where 80% of post-launch grading improvements come from.

**Verification before shipping:** trigger an intentional exception in dev — see it land in
Sentry. Open `/api/grade` with a real request — see it in the log store.

---

## 2. One visible contact channel

**What:** A single, obvious way for a student to reach you with bugs, questions, or "this is
broken." Mail, Discord, WhatsApp — doesn't matter, just *one* and *visible*.

**Why:** A student who can't find how to report a bug gives up. A student who reports a bug
and gets an answer within an hour becomes a cult advocate. The bug-report channel is also
your best product-research funnel — every message tells you what you got wrong, what they
need, what they expected.

**How (concrete):**
- Pick one channel. Recommendation: **email (support@algoacademy.pl or similar) + a Discord
  invite**. Email catches everyone, Discord catches the ones who want to chat.
- Put it in the site footer *and* on the `/solve` page near the grading result ("Coś nie
  tak z oceną? Napisz nam: …"). Not buried in a `/kontakt` page that nobody visits.
- **Commit to <1h response time for the first 2 weeks.** This is a hard commitment. If you
  can't do 1h, do 2h. But write it somewhere the student sees ("odpowiadamy w ciągu godziny,
  pn–nd 9:00–22:00"). The response-time promise matters as much as the response itself.
- After the first 2 weeks, relax to same-day. After a month, whenever.

**Verification before shipping:** ask a friend to email the support address. Confirm you
get it, confirm you can reply inside an hour.

---

## 3. Kill switch + rate limit on `/api/grade`

**What:** A single env var (e.g. `GRADING_DISABLED=true`) that disables the grading endpoint
without a redeploy, plus a per-IP rate limit so one bad actor can't bankrupt you overnight.

**Why:** LLM API bills can blow up silently. One viral TikTok, one scraper bot, one student
who runs 500 calls to test edge cases — any of these can turn a $30 daily budget into a
$800 bill while you sleep. You need to be able to pull the plug in 30 seconds, and prevent
the situation in the first place.

**How (concrete):**
- **Kill switch**: in `matura-app/src/app/api/grade/route.ts`, first line of the handler:
  ```ts
  if (process.env.GRADING_DISABLED === "true") {
    return NextResponse.json(
      { error: "Grading temporarily unavailable. Please try again later." },
      { status: 503 }
    );
  }
  ```
  Set via Dokploy env config, no redeploy needed to flip. Test it works before launch.
- **Rate limit**: start with `~30 grading calls per 24h per IP`. A real student almost never
  exceeds 30 graded tasks in a day; a bot or a curious abuser hits this in minutes.
  Implementation options:
  - **Simple**: in-memory Map of `{ip: [timestamps]}`, reset on restart. Fine for Stage 0.
  - **Proper**: Redis-backed or `@upstash/ratelimit`. Needed once you have multiple app
    instances or care about persistence across restarts.
- **Spend alert**: set a hard budget cap at the LLM provider level (OpenRouter lets you set
  spend limits per API key). $50/day during Stage 0 is probably plenty; adjust based on
  real usage after week 1.

**Verification before shipping:** flip `GRADING_DISABLED=true` in dev — confirm 503. Hit
`/api/grade` 31 times from the same IP — confirm 429 on the 31st.

---

## 4. Staging environment

**What:** A second Dokploy project running the same Dockerfile, fed from a `staging`
branch, with its own env vars (staging DB, sandbox API keys, different domain like
`staging.matura.algoacademy.pl`).

**Why:** In the first 2 weeks post-launch you'll be deploying hotfixes multiple times a day
in panic mode. Pushing straight to prod means every fix has a chance of breaking something
else for real students in real-time. Staging lets you smoke-test the fix against real-ish
data before promoting. This is the single biggest sanity-preserver of early launches.

**How (concrete):**
- **Branch strategy**: `main` → auto-deploys to prod, `staging` → auto-deploys to staging.
  Merge to `staging` first, verify, then merge `staging` → `main`.
- **Dokploy setup**: duplicate the prod project; point at the same repo but different
  branch. Different env vars: staging DB, staging OpenRouter key (or sandbox mode), staging
  domain.
- **Data**: staging can use a dump of prod DB (anonymized) or a seeded test dataset. For
  the first weeks, just a copy of your eval fixtures is enough.
- **Cost**: marginal — one more Docker container on the same box.

**Verification before shipping:** deploy a trivial change to staging (e.g. a banner saying
"staging"). Confirm it's live on staging URL but not prod. Merge staging → main, confirm
prod updates, banner disappears.

---

## 5. Visible changelog

**What:** A `/changelog` page (or a changelog section in the UI) where you publicly list
what was fixed or added each day. Dated, Polish, concrete.

**Why:** Two reasons.
- **Trust**: when a student reports a bug and sees it fixed in the changelog 3 hours later,
  they become an advocate for life. Silent fixes build zero trust; public fixes build cult
  loyalty.
- **Momentum**: writing a changelog entry forces you to articulate what you shipped. On
  days when it feels like nothing is moving, reading back 2 weeks of entries is visible
  proof of motion — this matters enormously for first-time-founder morale.

**How (concrete):**
- **Minimal version**: a markdown file `matura-app/src/content/changelog.md` rendered at
  `/changelog`. One section per day, newest on top. Polish. No fluff — "naprawiliśmy X,
  dodaliśmy Y, zmieniliśmy Z".
- **Better version**: same, plus a "Co nowego?" badge in the header that links to
  `/changelog` and shows a dot when there's something new. Drive discovery.
- **Cadence**: update it *every* time you deploy, even for tiny fixes. Consistency beats
  depth.
- **Tone**: write as if talking to a stressed 18-year-old the night before matura. No tech
  jargon. "Naprawiliśmy błąd gdzie AI czasem pomijał ostatni krok w zadaniach z
  geometrii" > "Fixed rubric parsing edge case in `grading.ts`".

**Verification before shipping:** write the first 3 entries (`Dzień 1 — launch`, plus any
day-0 hotfixes) before you announce. Never launch with an empty changelog — it looks dead.

---

## 6. Brand & UI audit before public launch

**What:** Run the landing page (and any public-facing surface) through the two audit
rubrics at least once before the public launch.

- Brand / messaging / copy: [`docs/brand-playbook/00-landing-page-audit-checklist.md`](brand-playbook/00-landing-page-audit-checklist.md)
  — 60 items across positioning (Dunford), narrative (StoryBrand), persuasion (Cialdini),
  copy (Schwartz), growth (Shapiro), customer research (Mom Test), stickiness (Made to Stick).
- UI / UX / visual craft: [`matura-app/docs/design-reference/rules-ui-audit-checklist.md`](../matura-app/docs/design-reference/rules-ui-audit-checklist.md)
  — 40 items across usability (Krug), habit loop (Eyal), visual systems (Refactoring UI).

**Why:** landing-page problems are problems of *absence*, not presence — a missing stakes
section, missing mechanism, missing social proof, ambiguous hierarchy. Eyeball reviews don't
catch absences because there's nothing there to see. Rubric audits surface them by making
every missing element a visible failed checkbox. First-time founders systematically
underestimate how weak "it looks fine to me" is as a review method.

**Thresholds:**
- Brand rubric: ≥ 50/60 pass = shippable; 40–49 = ship with gaps logged in
  `docs/product-backlog.md`; < 40 = rework first.
- UI rubric: ≥ 35/40 pass = shippable; 28–34 = ship with gaps logged; < 28 = rework.
- "Must-pass floor" subset (12 items in each rubric) — any fail = do not ship, regardless
  of overall score.

**Verification before shipping:** commit the completed scoring sheet into
`docs/brand-playbook/audits/YYYY-MM-DD-launch.md`. Same for UI audit.

---

## Execution order relative to other pre-launch work

These 5 items run **in parallel with** (not after) Dockerfile / landing / geometry / OpenRouter.
Rough effort and sequencing:

| Item | Effort | When |
|---|---|---|
| 1. Monitoring (Sentry + Plausible + grading logs) | ~3h | Pair with Dockerfile setup — infra hour |
| 2. Contact channel | ~30 min | Pair with landing page |
| 3. Kill switch + rate limit | ~2h | Pair with OpenRouter migration PR |
| 4. Staging env | ~2h | Pair with Dockerfile (same Dokploy session) |
| 5. Changelog | ~1h | Last thing before announcing |
| 6. Brand + UI audit | ~2h | Day before announce — catches absence-problems |

Total: roughly **one extra day of work spread across the launch prep**. In exchange you get
a launch where you can actually see what's happening, respond to students, throttle costs,
test fixes safely, and build visible trust.

## After launch

Refer back to this doc in the first 2 weeks post-launch. If you catch yourself thinking
"oh, I'll add monitoring later" or "staging isn't urgent" — come back here and read the Why
sections. Past-you wrote this because future-you will be tempted to skip it under pressure.
Don't.
