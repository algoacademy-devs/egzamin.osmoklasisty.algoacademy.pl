---
id: YYYY-MM-DD-short-slug
status: active           # active | blocked | done | dropped
priority: P1             # P0 blocker for launch | P1 pre-launch must-have | P2 nice-to-have | P3 post-launch
created: YYYY-MM-DD
updated: YYYY-MM-DD HH:MM
blocks: []               # ids of other tasks / milestones this one blocks (use [] if none)
blocked-by: []           # ids of tasks / decisions this one waits on (use [] if none)
owner: —                 # who is actively pushing this (fine to leave "—" for unassigned)
---

# <One-line title — the what, not the why>

## Cel
_One sentence: what "done" looks like in observable terms._

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
_Why this, not another task — the business / user / risk reason this task is
on the active queue instead of the backlog. Should cite a concrete stake:
market window (May 2026), trust-killer for users, blocker for X feature,
revenue enabler, compliance. If you cannot state the stake, the task probably
isn't P0/P1._

## Stan pracy (rolling log — append, never rewrite history)
_Append one line at each milestone. Timestamp + what changed. Do NOT wait
for commit time — capture while context is fresh._

- YYYY-MM-DD HH:MM — <what was just done or discovered>

## Edge cases / gotchas odkryte podczas pracy
_Things the next person would NOT derive from the diff alone. Workarounds,
library quirks, non-obvious ordering constraints, data anomalies. The more
surprising, the higher the value of writing it down._

- (none yet)

## Decyzje podjęte w trakcie (inline)
_Session-level decisions that don't warrant a separate ADR. Format:
"`[PROVENANCE]` chose X over Y because Z". If it transcends one task
(stack, schema, hosting, pricing, scope), promote it to
docs/adr/NNNN-*.md instead._

_**Provenance markers** (see `docs/tasks/README.md`):_
- _`[HUMAN]` — user/founder confirmed directly. Do NOT silently overwrite._
- _`[AGENT]` — agent's call, pending user confirmation._
- _`[INFERRED]` — derived from CLAUDE.md / ADR / existing code; lowest_
  _confidence, verify if significant downstream dependency._

- (none yet)

## Acceptance criteria
_Observable conditions for marking this task done. Use checkboxes so the
state of each criterion is visible._

- [ ] <criterion 1>
- [ ] <criterion 2>

## Next concrete step (if I walked away right now)
_The next person reading this file should know EXACTLY what to do next —
file path, command, line, first question to answer. Refresh this every time
you update the rolling log. One paragraph maximum._

<placeholder — fill this on every session>

## Open questions / needs user input
_Uncertainties the agent hit but doesn't feel authorised to resolve alone.
The agent should surface these on-chat as they come up, AND mirror them
here so they survive session boundaries. When resolved, move the answer
into the "Decyzje podjęte w trakcie" section and delete the question._

- (none)

## Research / sources actually used
_Links, docs, experiments, eval outputs that informed a decision above.
Not "all prompts I read" — only what shaped the work. Keep short; deep
research that doesn't fit goes to docs/research/YYYY-MM-DD-<topic>.md._

- (none yet)
