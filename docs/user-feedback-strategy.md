# User Feedback & Communication Strategy — Critical Decisions

> **Status: OPEN — decisions below are NOT yet made.** This doc exists because user
> explicitly flagged these as *critical* on 2026-04-21. Pre-launch must-resolve.
> Living document — update in place when a decision moves from "pending" to "decided".
>
> Companion to:
> - [`launch-readiness.md`](launch-readiness.md) §2 (one visible contact channel)
> - [`launch-plan.md`](launch-plan.md) §feedback channels
> - [`launch-decision-framework.md`](launch-decision-framework.md) (use 2-question test
>   when weighing options below)

## Why this is critical

A student who can't reach you after a bad grading experience *silently churns*. A student
who reaches you, gets an answer in an hour, and sees the fix in the changelog next day
becomes a cult advocate. The communication layer IS the product during first 2-8 weeks —
as important as the grading pipeline itself. Without clear decisions here:

- Users bounce on first confusion
- We don't know what's broken in production (can't see our own blind spots)
- Changelog commits happen but nobody knows we fix things
- WOM dies — nobody recommends an app they can't talk to

Every decision below should be made *before* launch or explicitly deferred with a
trigger ("we'll figure out Discord when we hit 50 users").

---

## 1. Inbound — how users reach us

### 1.1 Primary contact channel

**Decision:** email — `kontakt@algoacademy.pl` (or TBD actual inbox).
**Status:** ✅ decided (email as primary), ⏳ pending (real inbox setup).
**Open sub-questions:**
- Who monitors this inbox? (founder only? team rota?)
- Response SLA — confirmed <1h first 2 weeks per `launch-readiness.md`, but who covers it at 2am?
- Autoresponder content — "Dzięki, odpiszemy w ciągu godziny" template? Or silent?

### 1.2 Secondary channel — Discord? In-app widget? DM?

**Decision:** ✅ B + D (in-app widget + email) — decided 2026-04-23.
**Status:** implementacja active — see
[`docs/tasks/active/2026-04-23-feedback-widget.md`](tasks/active/2026-04-23-feedback-widget.md).
**Scope widgetu (MVP):** persistent bottom-right button na każdej stronie →
modal z textareą + optional email → POST do `/api/feedback` → Discord webhook.
Auto-kontekst: pathname, breadcrumb ostatnich 5 stron, viewport, user-agent,
anonymous sessionId. Target ~2h implementacji.
**Rejected alternatives:** Public Discord (moderation liability w exam crunch),
Instagram/TikTok DMs (fragmented, harder to action), email-only (capture rate
~0% bo wymaga że user znajdzie gdzie pisać i zwerbalizuje kontekst).
**Why B + D ostatecznie:** widget łapie feedback w momencie frustracji z
kontekstem którego user sam by nie podał; email zostaje jako fallback dla
ludzi którzy wolą własny mailer.

### 1.3 Emergency / urgent channel

**Decision:** PENDING.
**Context:** what if student hits critical bug 3 days before matura?
**Options:**
- WhatsApp with published number
- Twitter/X @mention
- Nothing — email fastest
**Recommendation:** none for Stage 0. Email response commitment handles urgency.

---

## 2. Outbound — how we reach users

### 2.1 Launch announcement

**Decision:** PENDING.
**Question:** who do we tell when we launch? Email list? Social? Friend network?
**Options:**
- **Organic WOM** — post in student Facebook groups, Discord servers, 2ch equivalents. Zero cost, slow ramp.
- **Paid micro-influencer** — one Insta/TikTok matura creator, ~500-2000 PLN. Faster.
- **Press release** — probably not, too formal.
- **All of above sequentially** — organic first, paid if traction.
**Recommendation:** organic first 2 weeks, evaluate, then consider paid.

### 2.2 Product update communication (new features, bug fixes)

**Decision:** PENDING.
**Options for reaching existing users:**
- **Public `/changelog` page** (already in `launch-readiness.md` §5). Pulls people in when they open app.
- **In-app banner "Co nowego?"** — visible next visit. High reach, potentially annoying.
- **Email digest** — weekly / monthly summary. Opt-in?
- **Discord announcement** (if exists)
**Recommendation:** `/changelog` + subtle in-app badge when new entries. Email digest opt-in post-launch once we have list.

### 2.3 Incident communication

**Decision:** PENDING.
**Scenario:** grading down for 3 hours, cost blowout triggered kill switch.
**Options:**
- Status banner in app (`Grading tymczasowo niedostępne`)
- Email to affected users
- Discord announcement (if exists)
- Just silence
**Recommendation:** status banner + changelog entry mandatory. Email opt-in only for major incidents.

---

## 3. Feedback collection

### 3.1 Grading quality feedback

**Decision:** PENDING. **Most critical decision** in this document.
**Why:** grading quality is the killer feature; bad grades = trust death; detecting bad grades requires structured feedback.
**Options:**
- **Thumb up/down on every grading result** — low friction, captures quality signal.
- **"AI graded me wrong" button** with required comment → email or log.
- **Nothing — rely on user-initiated emails** — zero capture rate in practice.
**Recommendation:** thumb up/down mandatory pre-launch. "Wrong grade" button with comment secondary. Both write to grading-call logs (per `launch-readiness.md` §1).
**Effort:** ~3h for buttons + log writes.

### 3.2 General product feedback

**Decision:** ✅ in-app widget — decided 2026-04-23 (user re-prioritized z "post-launch"
na "pre-launch ASAP"). Implementacja active — see
[`docs/tasks/active/2026-04-23-feedback-widget.md`](tasks/active/2026-04-23-feedback-widget.md).
Passive analytics (Plausible) zostają komplementarnie dla ilościowego sygnału —
widget daje jakościowy signal, Plausible quantitative.
**Rejected:** Typeform / Google Form (friction — user musi opuścić appkę),
email-only (capture rate ~0%), survey-based (za wolne dla "fix on-the-fly"
launch-week loop).

### 3.3 Feature requests

**Decision:** PENDING.
**Options:** dedicated channel (GitHub Issues? Canny? dedicated email?) vs bucket into general feedback.
**Recommendation:** bucket into general email for Stage 0. Too early to build a dedicated feature-request tool — we don't know what we don't know.

---

## 4. Community — do we have one?

### 4.1 Discord server

**Decision:** PENDING.
**Pro:** real-time feedback loop, student peer-support, sign of "active community", marketing venue.
**Con:** needs moderation (matura crunch = tense students), distracts from building, dead server looks worse than no server.
**Recommendation:** no Discord for Stage 0. Revisit at ~100 active students if there's signal of community want.

### 4.2 Social presence

**Decision:** PENDING.
**Options:** Instagram (visual, where students are), TikTok (high reach, short-form content), X (less relevant for PL HS students), LinkedIn (not audience).
**Recommendation:** Instagram + TikTok post-launch, one content series (e.g. "jak wbić 90% — z jakich zadań się uczy"). Not pre-launch — wait until product is real.

---

## 5. Response SLAs (what we commit to)

| Stage | Response time | Channel | Who monitors |
|---|---|---|---|
| **Launch week 1-2** | <1h, 9:00–22:00 | Email | Founder (primary) |
| **Launch week 3-4** | <2h, 9:00–22:00 | Email | Founder |
| **Month 2+** | Same-day best-effort | Email | Founder + whoever joins team |
| **Stage 1 (paid)** | <4h guaranteed | Email | Must staff this tier |

**Decision:** promises above are TENTATIVE until user approves. Publishing faster SLA than we can deliver is worse than slower honest SLA.

---

## 6. Decision matrix — what MUST be decided before launch

| Decision | Priority | Effort to decide | Effort to implement | Status |
|---|---|---|---|---|
| Email inbox setup + autoresponder | 🔴 MUST | 15min | 30min (MX, autoresp) | ⏳ pending |
| Grading-quality feedback buttons (thumb up/down) | 🔴 MUST | 15min | ~3h | ⏳ pending |
| `/changelog` page + 3 seed entries | 🔴 MUST | 10min | ~1h | ⏳ pending (already in `launch-readiness.md`) |
| Incident response template (status banner) | 🟡 SHOULD | 20min | ~1h | ⏳ pending |
| Discord yes/no | 🟢 COULD | 30min debate | 0 if no, ~2h if yes | ⏳ pending |
| Social launch plan | 🟢 COULD | 30min | ~2h content drafting | ⏳ pending |
| In-app general feedback widget | 🔴 MUST | decided 2026-04-23 | ~2h | ⏳ implementacja active — [task file](tasks/active/2026-04-23-feedback-widget.md) |
| Email digest opt-in | 🟢 COULD | 15min | ~3h (provider + template) | ⏳ post-launch |

Three 🔴 MUST items = **~4.5h total work** before launch. Doable in an afternoon.

---

## 7. Revisit cadence

- **Weekly during first 4 weeks** — look at feedback volume, response times, common themes. Update decisions if signal doesn't match.
- **Monthly after that** — adjust channels based on where users actually are.
- **Always** when changing anything that affects user touch-points, update this doc *first*, then implement.

## 8. Related

- [`launch-readiness.md`](launch-readiness.md) — day-0 ops (monitoring, kill switch, staging)
- [`launch-plan.md`](launch-plan.md) — 6-day pre-launch sequence
- [`launch-decision-framework.md`](launch-decision-framework.md) — trust-fatal × irreversible test
- [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md) §staged monetization — Stage 0/1/2 triggers affect SLA tier

---

## Decision log (append newest at top)

<!-- When a decision moves from pending to decided, move it here with date + rationale. -->

- *(none yet — all decisions still pending as of 2026-04-21)*
