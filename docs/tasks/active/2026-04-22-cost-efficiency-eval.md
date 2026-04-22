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

# Cost-efficiency eval — prove Sonnet 4.6 or find a cheaper model that holds quality

## Cel
Run the grading eval harness (`npm run eval:grading`) across the launch
default (`anthropic/claude-sonnet-4-6`) and 3 cheaper candidates on the
full golden fixture set. Either **confirm Sonnet 4.6 is worth the cost
premium**, or **identify a cheaper model that still holds ≥90% agreement
with human-graded verdicts** and swap it in post-launch.

Note: Launch ships with Sonnet 4.6 as default (user call — "zajebiście
ocenia"). This eval is a cost-optimisation pass, **not a blocker for
launch** — launching with the pricier model is a deliberate choice
(trust > cost through market window), we are just keeping the option to
downgrade visible.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Real students = real API bills. Sonnet 4.6 is ~10–15× more expensive per
graded call than Gemini Flash (~$0.016 vs ~$0.0025). At 30 free graded
tasks per account, freemium cost is **~$0.48 per signup on Sonnet**
vs ~$0.075 on Flash. If a cheaper model can hold 90% agreement with
human verdicts, swapping post-launch reclaims ~85% of the freemium cost
without hurting trust. See
[docs/capacity-and-cost-model.md](../../capacity-and-cost-model.md) and
[docs/grading-cost-model.md](../../grading-cost-model.md).

Accuracy floor of 90% is non-negotiable (trust). Cost below floor decides
the tie.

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
- [ ] Eval harness run against **`anthropic/claude-sonnet-4-6` (baseline,
      launch default)**, `google/gemini-2.5-flash`, `google/gemini-2.5-pro`,
      `openai/gpt-5-mini`, `anthropic/claude-haiku-4-5` — each 3+ runs on
      full golden set
- [ ] Report table: model × {human-agreement %, p50 latency, p95 latency,
      cost per graded task, cost per 1k students/month, cost per freemium
      signup at 30 free grades}
- [ ] Winner selected per rule: **if Sonnet 4.6 is the only model at ≥90%
      → keep it; else cheapest model at ≥90% wins**. Ties broken on p95
      latency, then trust-proximity to Sonnet baseline.
- [ ] `GRADING_MODEL` env var updated in Dokploy config if a swap is
      justified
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
