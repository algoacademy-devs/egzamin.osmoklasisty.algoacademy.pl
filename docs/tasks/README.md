# docs/tasks — per-task handoff notes (enforced)

This directory is the **handoff-first work log**. Every active piece of work
lives in its own file here, and every commit that touches `matura-app/src/`
or `matura-scraper/src/` MUST update the relevant file. The enforcement is
wired into pre-commit and Claude Code hooks — see
[`docs/adr/0005-handoff-first-docs-enforcement.md`](../adr/0005-handoff-first-docs-enforcement.md).

## What these files are (and aren't)

A task file is a **handoff contract**, not a ticket. The target reader is
"the next person (human or AI agent) picking up this work cold, after a
`git pull`, without access to your mental model". Everything they need to
continue without re-discovery goes into the file, ideally while the detail
is still fresh in your head, not at the end right before commit.

A task file is:

- A **rolling log** of what's been tried and learned, with timestamps.
- A **gotcha catalogue** — the stuff that's not in the code and not in
  the diff, but that the next person will re-hit if you don't capture it.
- An **inline decision record** for tradeoffs made while working on this
  specific task (cross-task architectural decisions go to `docs/adr/`).
- A **next-step baton** — "if I stopped typing right now, the next person
  should start here".

A task file is NOT:

- A ticketing system with backlog grooming, sprints, points.
- A blow-by-blow diff of every line you wrote (the git log has that).
- A place to paste user prompts verbatim. Capture **intent** and
  **business value** in prose — one-liner is fine.
- A formal ADR. Those live in `docs/adr/`.

## Directory layout

```
docs/tasks/
├── TEMPLATE.md      # copy this when starting a new task
├── active/          # tasks in progress right now
├── blocked/         # tasks waiting on a decision / another task / external
└── done/            # archived — kept so history isn't lost
```

**Move files between dirs as status changes.** Don't just edit the frontmatter;
physically `git mv` the file from `active/` to `blocked/` or `done/`. That
way a quick `ls docs/tasks/active/` is an accurate count of in-flight work
and `docs/state/current.md` can be generated from the filesystem if we ever
automate that.

## Creating a new task

1. `cp docs/tasks/TEMPLATE.md docs/tasks/active/YYYY-MM-DD-<slug>.md`
2. Fill in the frontmatter (id, status, priority, created, blocks, blocked-by).
3. Write **Cel** and **Dlaczego to się robi TERAZ** — at minimum, these
   must be real before the first code edit. The other sections can start
   empty and grow as you work.
4. Add a stub entry to `docs/state/current.md` under **In progress**.

## Updating during work

After every milestone (see below), append to **Stan pracy** with a
timestamped one-liner. Don't wait until commit time. The Claude Code
`PostToolUse` hook will nudge the agent every 3 edits to `src/**` without
a `docs/tasks/` touch — that's your safety net, not your plan.

A "milestone" worth logging:

- You tried an approach and it worked / didn't work.
- You discovered a gotcha (library quirk, data anomaly, ordering constraint).
- You pivoted to a different approach.
- You finished a sub-step (one acceptance criterion flipped).
- You made a judgement call between options.

A rule of thumb: if the next person reading the diff would have a "why did
they do THAT" moment, log it.

## Closing a task

1. Tick the last **Acceptance criteria** box.
2. Summarise what shipped in the final **Stan pracy** entry with the commit
   short-SHA.
3. `git mv docs/tasks/active/<file>.md docs/tasks/done/<file>.md`
4. Update frontmatter: `status: done`.
5. Update `docs/state/current.md` — move the line from **In progress** to
   **Recently done** with the date + commit short-SHA.

## Provenance markers — where a fact came from (read before editing a task)

Not every line in a task file carries the same trust. A decision that the
founder explicitly made has overriding authority. A guess the agent made
between edits should be re-checked before a launch depends on it. We mark
provenance inline so the next session can tell them apart:

- **`[HUMAN]`** — the user / founder / CEO said or confirmed this directly,
  verbally or in chat. Includes "tez seems" / "ok" / "lec" style implicit
  approvals of an agent proposal, because the human saw and didn't push
  back. **Treat as ground truth. Do NOT silently overwrite.** If work is
  pushing against a `[HUMAN]` call, stop and surface the conflict to the
  user in-chat before proceeding.

- **`[AGENT]`** — an agent (this Claude, a sub-agent, or a previous
  session) picked it without explicit human input. Useful default for
  "had to pick something to keep moving". Not ground truth. If a
  significant downstream decision depends on it, re-confirm with the user
  before acting.

- **`[INFERRED]`** — derived from other artifacts (CLAUDE.md, an ADR,
  existing code, the product-backlog, prior commits). May be outdated if
  the source has changed since. Lowest confidence. Verify the source is
  still current before treating it as authoritative.

### Where to use markers

**"Decyzje podjęte w trakcie"** (every task file) — **always** prefix
each bullet with one of the three. If you can't tell, it's probably
`[INFERRED]`.

**"Stan pracy" rolling log** — not required, but use when a log entry
captures a decision as well as a status (e.g. "switched approach from X
to Y because the library exploded — `[AGENT]` call unless user weighs in").

**`docs/state/current.md` "Decisions locked" section** — required, mark
each.

**Acceptance criteria** — not required, but if one criterion is a judgement
call by the user (e.g. "launches before 2026-05-01" is `[HUMAN]` because
deadline is business-side), marking helps.

### Example

```markdown
## Decyzje podjęte w trakcie (inline)
- [HUMAN] Default grading model: `anthropic/claude-sonnet-4-6`. User said
  "zajebiście ocenia, zwłaszcza na launch" 2026-04-22.
- [AGENT] Deprecate `GEMINI_API_KEY` / `OPENAI_API_KEY` env vars as hard
  break rather than fallback. No existing prod users → no migration cost.
  User has not weighed in; re-confirm if a third party depends on the
  old env shape.
- [INFERRED] Rate limit set at 30 req/hour/IP. Derived from the cost
  model in docs/capacity-and-cost-model.md assuming Sonnet pricing; if
  cost-efficiency-eval swaps the model, this number should be re-checked.
```

### The meta-rule agents follow

> **Source-of-truth hierarchy:** HUMAN > AGENT > INFERRED. Never silently
> downgrade a `[HUMAN]` fact to something you think is better. Always
> upgrade confidence when the user explicitly confirms an `[AGENT]` or
> `[INFERRED]` fact (re-mark to `[HUMAN]` and note the date). If in
> doubt, ask.

## Dropping a task

If you decide a task isn't worth doing (wrong priority, superseded, out of
scope for launch):

1. Add a final **Stan pracy** entry: `YYYY-MM-DD — dropped, reason: <…>`.
2. `git mv` to `done/`, set `status: dropped` in frontmatter.
3. Remove from `docs/state/current.md` entirely.

The point of keeping dropped-task files in `done/` is that six months later
someone may ask "why didn't we do X?" — the file answers it.
