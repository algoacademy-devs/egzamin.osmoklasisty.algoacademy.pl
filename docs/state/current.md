# Current state — what's in flight right now

_Updated: 2026-04-22_

> This file is the 30-second brief on what's happening. Every session should
> read this BEFORE touching code, and update it whenever in-progress / blocked /
> done / next-up state changes. It's the index into `docs/tasks/active/*.md`
> where the real detail lives.
>
> **Rule:** when a commit changes in-flight state (new task started, task
> moved to blocked, task finished), this file must be updated in the same
> commit. Enforced by `scripts/check-docs-discipline.sh`.

## In progress (active work)

_Tasks where at least one commit has landed or one working session has
started. Each line links to the per-task handoff note._

- _(none yet — enforcement system just bootstrapped; teams will populate
  as sessions start)_

## Next up (priority-ordered — pick top of queue)

**P0 pre-launch blockers (nothing ships without these):**

1. [`dokploy-dockerfile`](../tasks/active/2026-04-22-dokploy-dockerfile.md) —
   containerise `matura-app` so Dokploy can serve it. Gates everything else
   that requires a live URL.
2. [`openrouter-migration`](../tasks/active/2026-04-22-openrouter-migration.md) —
   collapse dual Gemini/OpenAI SDK path into one OpenRouter client. Can run
   in parallel with (1). Blocks the cost eval.
3. [`geometry-multimodal-crops`](../tasks/active/2026-04-22-geometry-multimodal-crops.md) —
   wire figure crops into grading for 49 blind geometry tasks. Trust-killer
   if skipped.
4. [`landing-page`](../tasks/active/2026-04-22-landing-page.md) —
   free-try CTA into task browser. **Public-page approval gate applies.**
   Blocked-by (1).
5. [`launch-readiness-ops`](../tasks/active/2026-04-22-launch-readiness-ops.md) —
   monitoring / contact / kill switch / rate limit / staging / changelog.
   Survivability bundle.

**P1 pre-launch must-haves:**

6. [`cost-efficiency-eval`](../tasks/active/2026-04-22-cost-efficiency-eval.md) —
   pick cheapest model holding ≥90% human agreement. Blocked-by (2) + (3).
7. [`e2e-verification`](../tasks/active/2026-04-22-e2e-verification.md) —
   Playwright critical-path spec against Dokploy staging with real keys.
   Blocked-by (1) + (2).

## Blocked

_(none right now — every blocker has a clear `blocked-by` chain above and
the unblocking task is already on the Next-up queue)_

## Recently done (7-day rolling window)

_Move closed tasks here with date + commit short-SHA. Older than 7 days →
the entry in `docs/changelog-daily.md` is the archive, and the full task
file lives in `docs/tasks/done/`._

- 2026-04-22 — `feat/docs-enforcement-system` (handoff-first docs +
  enforcement hooks) — this very commit. See
  [`docs/adr/0005-handoff-first-docs-enforcement.md`](../adr/0005-handoff-first-docs-enforcement.md).

## Open questions needing a user decision

_Things agents flagged as "don't pick silently". Move to a task's
'Decyzje podjęte w trakcie' once the user answers._

- **Monitoring stack** — Sentry cloud (EU) vs. GlitchTip self-hosted
  (see `launch-readiness-ops`).
- **Contact channel** — email vs. form vs. Linear public portal for the
  <1h SLA promise (see `launch-readiness-ops`).
- **Rate-limit backend** — Redis in Dokploy vs. in-memory single-replica
  (see `launch-readiness-ops`).
- **Default GRADING_MODEL at launch** — `google/gemini-2.5-flash` pre-eval
  or wait for eval output? (see `openrouter-migration`, `cost-efficiency-eval`).
- **Countdown target** on landing — fixed date vs. rolling "days until
  matura"? (see `landing-page`).

## How to use this file

**Agents at session start** — read this top to bottom. Then open the
relevant task file in `docs/tasks/active/*.md`. Don't start coding cold.

**Agents when in-flight state changes** — amend the relevant section
(move a task from Next-up to In-progress, from In-progress to Recently
done, etc.) in the same commit as the code change.

**Humans doing `git pull` after a break** — read this file, then the top
of `docs/changelog-daily.md` for the prose log of recent days, then the
task file(s) you're picking up.
