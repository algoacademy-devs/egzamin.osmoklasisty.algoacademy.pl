# Capacity + cost model — matura.algoacademy.pl

_Last meaningful update: 2026-04-22. Update in same commit as any pricing /
traffic / model decision._

This is the working cost + load analysis for launch. It's a **living
reference**, not a marketing doc. Numbers here are inputs into concrete
decisions (rate-limit strategy, freemium gate, when to add replicas,
when to migrate to Redis). Update the relevant row whenever a decision
moves, and add a dated entry at the top of each section if the math
fundamentally changes.

> **Why this lives in `docs/` and not in a task file:** multiple tasks
> reference the same numbers (rate limit, freemium, cost eval, deploy
> sizing). Putting them in one task would make every other task a
> satellite; putting them here keeps it a stable reference any task can
> link to.

---

## Audience & traffic estimate

**Total addressable audience:** ~250k Polish matura maths candidates per
year (CKE stats). Launch targets the May 2026 cohort.

**Realistic first-year reach:** 1–5% of cohort = **2.5k–12.5k unique
users** through the launch window (April–May 2026). Upper bound assumes
word-of-mouth + Twitter/Facebook post; lower bound assumes zero
marketing spend.

**Traffic shape (launch-week scenario, week 2026-W18 to 2026-W19):**

| Metric | Estimate | Source / assumption |
|---|---|---|
| Peak-week unique users | 1 000 – 4 000 | 30% of annual reach concentrates in the 2 weeks before exam, same shape observed in other exam-prep products |
| Peak-day unique users | 300 – 800 | ~20% of peak-week on the worst day (weekend + 1-week-to-exam) |
| Peak-hour unique users | 200 – 600 | Evening spike (19:00–22:00) during panic-study |
| Of peak-hour users actively grading | 30% = **60 – 240 graded calls/hour** | Browsing:grading ratio, generous |
| Peak req/s on `/api/grade` | **0.02 – 0.07 req/s** | 240 / 3600 |
| Concurrent in-flight grading calls | **1 – 5** | Each call ~5–20s LLM latency × ~0.07 req/s |

These are back-of-envelope, not forecasts. If we see 10× the estimated
peak day, ops numbers below still hold — the bottleneck shifts to
OpenRouter key tier and cost, not to the app.

---

## LLM cost per grading call

Default model at launch: **`anthropic/claude-sonnet-4-6`** via OpenRouter.
User call: "zajebiście ocenia — zwłaszcza na launch". Trust over cost
through the market window.

**Per-call token budget (rough):**

| Stage | Tokens |
|---|---|
| System prompt + CKE rubric | ~1 200 input |
| Task text + expected solution | ~800 input |
| Student photo (multimodal, 1–2 MP JPG) | ~1 000 equivalent input |
| Output (structured grading JSON with feedback) | ~500 output |
| **Total per call** | **~3 000 in / ~500 out** |

**Cost per call @ Sonnet 4.6 (OpenRouter pricing as of 2026-04-22):**

```
3000 × $3/M  +  500 × $15/M  =  $0.009  +  $0.0075  =  ~$0.016 / call
```

**Cost per call @ Gemini Flash (hypothetical post-eval swap):**

```
3000 × $0.30/M + 500 × $2.50/M = $0.0009 + $0.00125 = ~$0.002 / call
```

→ **Sonnet 4.6 is ~8× more expensive than Gemini Flash** on a typical
grading call. Same direction as the cheaper model landscape —
Haiku 4.5, GPT-5-mini fall between Flash and Sonnet.

---

## Freemium economics

**Current plan:** 30 free graded tasks per account, then paywall. Simple
account-level counter. Paywall implementation deferred (`ten produkt
w huj sie bedzie zmienial jeszcze pewnie` — user 2026-04-22).

**Cost per signup that takes all 30 free grades:**

| Model | Per-call | 30 calls | Comment |
|---|---|---|---|
| Sonnet 4.6 | $0.016 | **$0.48** | Launch default |
| GPT-5-mini (hypo) | $0.006 | $0.18 | Mid |
| Gemini Flash | $0.002 | $0.06 | Cheapest |

**1 000 signups fully burning the free tier:**

| Model | Total freemium cost |
|---|---|
| Sonnet 4.6 | **$480** |
| Flash | $60 |

**What this means for the 30-grade threshold:**

At Sonnet pricing, each freemium burnout is ~$0.48 of real money. That's
not apocalyptic but it scales linearly with unvalidated signups. **Abuse
vector:** one person creates N accounts, uses 30 free grades on each,
never pays. Must be mitigated:

- Email validation on signup (double opt-in) — makes mass signup painful
  but not impossible. MVP-suitable.
- Phone validation — higher friction, blocks casual abuse.
- Rate limit also at the account level, not just IP (one account ≤ 30
  grades per calendar month, say).

Recommended MVP: **email opt-in + per-account monthly cap**. Revisit if
we see abuse in actuals.

---

## Rate-limit sizing (at `/api/grade`)

**Decision landed 2026-04-22:** in-memory, single-replica, 30 req/hour/IP.

**Rationale:**

1. **Rate limit's purpose here is cost protection, not throughput.** An
   uncapped attacker at 1 req/s = 3 600/hour × $0.016 = **~$57/hour =
   ~$1 400/day** of your money. With the limit, one abusive IP caps at
   30 × $0.016 = **~$0.48/hour**. Order-of-magnitude difference.
2. **Memory footprint is a non-issue.** 10 000 unique IPs × ~100 B per
   bucket = 1 MB. Even at 100k IPs we're at 10 MB, still insignificant
   vs. the ~200 MB baseline of a Next.js standalone container.
3. **Traffic shape above says we'll see 0.02–0.07 req/s real load** —
   four orders of magnitude under any theoretical bottleneck.

**When the in-memory trade-off bites:**

- Container restart wipes counters. An active abuser timing attacks
  around redeploys gets "fresh budget" each restart. Unrealistic.
- Multi-replica deployment fragments counters. Each replica has its own
  Map, so an attacker gets N× budget. **This is the only real migration
  trigger** — adding replica #2 = switch to Redis. Not a user-count
  threshold, a deploy-topology threshold.

**Redis migration is ~2–4h of work** (`@upstash/ratelimit` with a
shared Redis), not a weeks-long refactor. Defer until we actually need
multi-replica.

---

## 🚨 PRE-LAUNCH CRITICAL — Traefik + `X-Forwarded-For`

**Trap:** Dokploy fronts the app with Traefik. Without explicit handling,
`req.socket.remoteAddress` in Node.js returns **Traefik's internal IP**
for every request. Our per-IP rate limiter keys on that → all users
bucket into one → the bucket fills in seconds → every real user blocked
after ~30 graded calls _total across the whole user base_ → launch day
looks like "the app is broken".

**Mitigation (implement as part of `launch-readiness-ops` task):**

```ts
// In /api/grade route (Next.js App Router)
const fwd = req.headers.get('x-forwarded-for') ?? ''
const clientIp =
  fwd.split(',')[0]?.trim() ||
  req.headers.get('x-real-ip') ||
  'unknown'
// Use `clientIp` as the rate-limit bucket key, NOT req.socket.remoteAddress
```

**Only trust `X-Forwarded-For` when traffic comes through Traefik.** If
`/api/grade` is ever exposed on a second path (e.g. debug port, direct
container exposure), an attacker can set `X-Forwarded-For: 1.2.3.4` in
their request and spoof IP identity. In the Dokploy setup, the container
is only reachable via Traefik → the header is trustworthy. But a future
"let me temporarily expose port 3000 to debug something" by an engineer
would break this assumption silently. Documented here so the
launch-readiness acceptance check verifies it end-to-end.

**Verification checklist:**

1. Two different real IPs (your laptop + phone on cellular) make requests
   to the rate-limited staging endpoint.
2. Each IP gets its own bucket (can make 30 each, not 15 total).
3. Traefik's IP (typically a `10.x.x.x` or `172.x.x.x` range inside
   Docker network) is never the extracted bucket key.
4. Log first-seen IPs for the first 24h of real traffic — if they all
   look like a private-range address, the header isn't being read.

**Silent-failure risk:** this bug looks fine in every pre-launch test
because you never hit the limit manually. It breaks under launch-week
concurrent load. By the time you notice, the first 50 users have been
blocked and moved on.

---

## Decision log (capacity / cost / deploy topology)

| Date | Decision | Reason |
|---|---|---|
| 2026-04-22 | Default model: Sonnet 4.6 | Quality > cost through launch window (user call) |
| 2026-04-22 | Freemium: 30 free grades / account | Simple MVP gate, product will change so don't over-engineer payment |
| 2026-04-22 | Rate limit: in-memory, 30 req/h/IP, single replica | Realistic peak is 0.07 req/s, Redis migration triggered by replica #2 not user count |
| 2026-04-22 | `X-Forwarded-For` extraction mandatory | Silent failure mode that would block all users on launch day |

---

## When to revisit this doc

Update **immediately** (same commit) when:

- A model swap lands and changes per-call cost by >30%.
- Real traffic data becomes available and estimates are off by >2×.
- Payment tier is added (freemium math changes).
- Deploy topology changes (single → multi replica, or vice versa).
- OpenRouter pricing materially changes (>20%).

Don't update for: per-launch-day jitter, minor model experiments,
speculative future plans.
