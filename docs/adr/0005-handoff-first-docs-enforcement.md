# ADR 0005 — Handoff-first docs + enforcement hooks

**Date:** 2026-04-22
**Status:** Accepted (shipped in the same commit)
**Supersedes:** the "Documentation discipline" section of the root CLAUDE.md
(prose-only, unenforced). That prose is kept and updated in place to point
at the new mechanism.
**Superseded by:** n/a

## Context

Before this ADR, the repo had written documentation discipline (root
CLAUDE.md "Documentation discipline (CRITICAL — do not skip)" section)
that mandated a 5-section markdown entry for every feature, bug, and edge
case. In practice:

- The rule lived only in prose. There was no enforcement.
- When an agent or a human walked away mid-feature, the context in their
  head was lost. The next session had to reconstruct it from the diff.
- Business intent, rejected alternatives, and edge-case learnings ended up
  in conversation history, then in compaction, then gone.
- The existing `docs/product-backlog.md` was a flat log of discovered items
  without any "current state of work" view. `docs/changelog-daily.md` was
  a day-after-the-fact prose log, too coarse for handoffs.

The user explicitly asked for a system that (a) enforces capture of every
decision and every edge case via a hook, (b) keeps a current-state view
that's always up to date so `git pull` + read hands the next person full
context, (c) captures business intent / value at the moment of work not as
a retrospective.

## Decision

Adopt a **handoff-first docs system** structured around per-task files +
a state snapshot, enforced by multi-layer hooks.

### Layout

```
docs/
├── state/
│   └── current.md            snapshot: in-progress / blocked / next / recently-done
├── tasks/
│   ├── TEMPLATE.md           handoff-note skeleton
│   ├── README.md             how to use the task system
│   ├── active/               in-flight work, one file per task
│   ├── blocked/              waiting on a decision or another task
│   └── done/                 archived handoff notes (including dropped tasks)
├── adr/                      architectural decisions (this file is one)
└── changelog-daily.md        day-level prose log (unchanged)
```

### Handoff-note structure (per-task file)

Every active task carries a file with fixed sections (see `docs/tasks/TEMPLATE.md`):
frontmatter (id / status / priority / created / updated / blocks / blocked-by /
owner), then **Cel**, **Dlaczego to się robi TERAZ** (business intent +
value), **Stan pracy** (rolling log, append-only), **Edge cases / gotchas**,
**Decyzje podjęte w trakcie**, **Acceptance criteria**, **Next concrete
step** (the baton), **Open questions / needs user input**, **Research /
sources actually used**.

The test of a good handoff note: if I walked away right now, could a fresh
agent (after `git pull` + reading the file) continue without needing to
rediscover any of what's in my head?

### Enforcement — five layers

1. **Pre-commit git hook** (`scripts/check-docs-discipline.sh` wired into
   `.pre-commit-config.yaml` at the `commit-msg` stage).
   If a commit touches `matura-app/src/` or `matura-scraper/src/` it MUST
   also touch `docs/tasks/`, `docs/adr/`, `docs/state/current.md`, or
   `docs/changelog-daily.md`. Otherwise the commit is blocked. An explicit
   `[docs: trivial]` string in the commit message is an escape hatch for
   genuinely trivial non-src commits (<5 lines, not touching src/).

2. **Claude Code `PreToolUse` hook** on `Bash` tool calls that contain
   `git commit` (`scripts/claude-hook-pre-commit.sh`). Same check, fires
   BEFORE the git command runs. Faster feedback loop for the agent and a
   clearer error message than the underlying git hook.

3. **Claude Code `PostToolUse` hook** on `Edit` / `Write` / `NotebookEdit`
   (`scripts/claude-hook-milestone.sh`). Per-session counter: every 3rd
   edit to `src/` without a `docs/tasks/` touch emits a soft reminder into
   the agent's next turn — "capture the milestone now while it's fresh".
   Counter resets when the agent touches `docs/tasks/`.

4. **Claude Code `Stop` hook** (`scripts/claude-hook-stop.sh`). If the
   turn is ending with unstaged src/ changes and no unstaged
   docs-discipline files, emit a soft reminder for the next turn.
   Never blocks.

5. **Claude Code `SessionStart` hook** (`scripts/claude-hook-session-start.sh`).
   Injects the session-start checklist + the top of `docs/state/current.md`
   + the list of active task files into the model's first-turn context.
   Ensures the agent never starts cold.

### Provenance markers — `[HUMAN]` > `[AGENT]` > `[INFERRED]`

_Added 2026-04-22 after first decision-review round surfaced the gap:
without markers, the next session can't tell which facts to trust._

Every decision in a task file's **Decyzje podjęte w trakcie** section,
and every line in the **Decisions locked** section of
`docs/state/current.md`, is prefixed with one of three provenance tags:

- `[HUMAN]` — the user / founder / CEO said or confirmed this directly.
  Includes soft approvals ("tez seems", "lec"). **Overriding authority.**
  Agents must not silently overwrite a `[HUMAN]` fact; surface conflicts
  in-chat before proceeding.
- `[AGENT]` — an agent picked it without explicit human input. Working
  default, not ground truth. Re-confirm with the user before any
  significant downstream commit depends on it.
- `[INFERRED]` — derived from `CLAUDE.md`, an ADR, existing code, or
  another doc. May be outdated if the source has changed. Lowest trust;
  verify before treating as authoritative.

**Why not frontmatter-level confidence per file?** Granularity is wrong.
A single task file routinely mixes user-confirmed decisions with
agent-picked defaults with inferred context. Per-bullet marking lets
each fact carry its own authority.

**Why only three levels?** Earlier drafts proposed four or five
(agent-proposed-and-acked, agent-pure-picked, human-direct-statement,
human-implicit-approval). In practice, agents don't reliably distinguish
implicit vs explicit human approval mid-chat. The three-level system
compresses that reliably: if the user saw it and didn't push back,
it's `[HUMAN]`. If they never saw it, it's `[AGENT]`. If an agent pulled
it from somewhere else, it's `[INFERRED]`. Cognitive simplicity beats
theoretical precision when the classifier is another agent.

**Upgrade / downgrade path.** When the user confirms an `[AGENT]` or
`[INFERRED]` item in-chat, the agent rewrites the tag to `[HUMAN]`
and notes the date. When an earlier `[HUMAN]` decision is explicitly
revoked, it's rewritten with a strike-through + the replacement
decision below it. Never silently mutate a `[HUMAN]` item without
recording the change.

### What doesn't get a file

- Every user prompt does NOT get a research doc. We capture **intent and
  business value** inline in the task's "Dlaczego to się robi TERAZ"
  section, not raw prompts. Deep research that doesn't fit inline can go
  to `docs/research/YYYY-MM-DD-<topic>.md` (rare).
- Session-level decisions live inline in the task file ("Decyzje podjęte
  w trakcie"), not as separate ADRs. ADRs are reserved for decisions that
  transcend a single task (stack, schema, hosting, scope, pricing).

## Why this, not alternatives

**Alt: keep prose-only discipline, rely on CLAUDE.md reminders.**
Rejected — that's what we had. Agents forget, humans forget. Discipline
without enforcement decays, especially under time pressure approaching a
launch.

**Alt: one big `BACKLOG.md` with everything in it.**
Rejected — doesn't scale for handoff purposes. When task count is ~10
and several are in flight simultaneously, per-task files give agents a
clean diff boundary and make `git blame` actually useful (you can see who
changed which task's state when).

**Alt: ADR per session-level decision.**
Rejected — too heavy. ADRs should be for decisions that outlive the task.
Most "chose X over Y" is task-local — it belongs in the task file where
the reader can see it in context with the work.

**Alt: issue tracker (Linear / GitHub Issues) instead of markdown.**
Rejected for now — context on the same `git pull` is more valuable than
a web UI. We can always export to an issue tracker later; the files are
the source of truth. Also: no auth gate for contributors, no API rate
limit for agents.

**Alt: block every commit, no escape hatch.**
Rejected — the `[docs: trivial]` hatch for <5-line non-src commits is
what keeps the system usable for typo fixes, config tweaks, and hygiene
commits. Without it, contributors game the system by batching docs
updates into bigger commits, which defeats the purpose.

**Alt: only enforce via Claude Code hooks, not pre-commit.**
Rejected — humans committing from terminal should get the same guardrail.
Agent-only enforcement leaves a hole.

**Alt: only enforce via pre-commit, not Claude Code hooks.**
Rejected — the agent's feedback loop matters. A pre-commit block is
annoying to recover from (uncommit, re-stage, re-commit); a Claude
PreToolUse block lets the agent fix the issue before the commit is ever
attempted.

## Reversibility & remaining risk

**Reversible:**
Remove `scripts/check-docs-discipline.sh` from `.pre-commit-config.yaml`
and delete the `hooks:` block from `.claude/settings.json`. The directory
structure can stay — it's useful even without enforcement. No code has
been refactored around this, only added.

**Remaining risk:**

- Agents may spam `[docs: trivial]` to bypass enforcement. Monitored by
  eyeballing `git log` for a few weeks. If abuse is real, add a second-
  layer check that counts escape-hatch commits per week and flags agents
  at the Stop hook.
- Per-task files can drift out of sync with `docs/state/current.md`. The
  SessionStart hook's auto-index can mask this. Periodic manual review
  (weekly) to catch.
- `PostToolUse` threshold of 3 edits may be too noisy or too lax. First
  review point: after 1 week of use.
- The `CLAUDE_SESSION_ID` env var used for per-session milestone counter
  state may not be populated in every Claude Code version. If absent, the
  hook still works with a "default" shared state — slightly less accurate.
  Accepted trade-off vs. complicating the script.
- New contributors need to re-run `pre-commit install` to get the
  `commit-msg` stage (the root CLAUDE.md "Agent setup protocol" now does
  this automatically via `--install-hooks`).
