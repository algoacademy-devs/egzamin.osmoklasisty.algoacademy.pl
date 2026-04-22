---
id: 2026-04-22-cost-efficiency-eval
status: active
priority: P1
created: 2026-04-22
updated: 2026-04-22
blocks: [launch]
blocked-by: [openrouter-migration, geometry-multimodal-crops]
owner: —
---

# Cost-efficiency eval — pick cheapest model ≥90% human agreement

## Cel
Run the grading eval harness (`npm run eval:grading`) across 4 OpenRouter
model candidates on the full golden fixture set, pick the cheapest model
that holds ≥90% agreement with human-graded verdicts, and make that the
default `GRADING_MODEL` for launch.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Real students = real API bills. See
[docs/grading-cost-model.md](../../grading-cost-model.md) for the
per-user / per-month economics. Currently the grading flow uses whatever
direct-SDK provider happens to respond; picking the right model at launch
keeps the unit economics survivable. Accuracy floor of 90% is non-negotiable
(trust). Cost below floor decides the tie.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. Eval harness exists at
  `matura-app/evals/grading/`. Can't run meaningful cross-model comparison
  until OpenRouter migration lands.

## Edge cases / gotchas odkryte podczas pracy
- Structured output support is model-dependent via OpenRouter. If a
  candidate can't do JSON schema response format, parse-quality scores
  will be worse for reasons unrelated to grading ability — document and
  account for this.
- Multimodal geometry crops must be in the fixtures before the eval is
  meaningful — otherwise all candidates look equally bad on those tasks
  for the wrong reason (see `geometry-multimodal-crops` task).
- Token cost is not uniform across models — some charge per output token
  far higher. Total cost per-graded-task is the metric, not $/1M tokens.
- Cache warm vs. cold affects latency, not cost. Tune eval to measure cold.
- Run each candidate ≥3 times to get variance. Don't pick based on a
  single run.

## Decyzje podjęte w trakcie (inline)
- (none yet — candidate set locked in ADR 0003; default tie-break rule
  still TBD)

## Acceptance criteria
- [ ] OpenRouter migration landed (precondition)
- [ ] Geometry crops wired into multimodal grading (precondition)
- [ ] Eval harness run against `google/gemini-2.5-flash`,
      `google/gemini-2.5-pro`, `openai/gpt-5-mini`,
      `anthropic/claude-haiku-4-5` — each 3+ runs on full golden set
- [ ] Report table: model × {human-agreement %, p50 latency, p95 latency,
      cost per graded task, cost per 1k students/month}
- [ ] Winner selected per rule: cheapest model at ≥90% agreement. Ties
      broken on p95 latency.
- [ ] Default `GRADING_MODEL` env var set to the winner in Dokploy config
- [ ] Report committed to `docs/eval-reports/<date>-grading-cost.md`

## Next concrete step (if I walked away right now)
1. Confirm OpenRouter migration + geometry crops are landed (check
   `docs/state/current.md`).
2. Run a single-model smoke eval (`GRADING_MODEL=google/gemini-2.5-flash
   npm run eval:grading`) on the current golden set to sanity-check the
   harness end-to-end.
3. Only then run the full matrix.

## Open questions / needs user input
- Is 90% human agreement floor the right number, or should it be 85% /
  95%? ADR 0003 says "≥90%" but it's worth re-confirming before we let
  cost decide.
- If no candidate hits 90%, what's the plan — ship at the best available
  and disclose, or delay?
- Should the eval include adversarial fixtures (photos of terrible
  handwriting, mid-problem smudges) or only golden ones? Suggest: both,
  but weight golden higher in the final score.

## Research / sources actually used
- [docs/adr/0003-dokploy-openrouter.md](../../adr/0003-dokploy-openrouter.md)
- [docs/grading-cost-model.md](../../grading-cost-model.md)
- `matura-app/evals/grading/golden.json`
