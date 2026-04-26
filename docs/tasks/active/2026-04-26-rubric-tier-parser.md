---
id: 2026-04-26-rubric-tier-parser
status: active
priority: P1
created: 2026-04-26
updated: 2026-04-26 19:25
blocks: [2026-04-26-self-grade-form]
blocked-by: []
owner: claude
---

# Rubric tier parser for self-grade form (sub-task 5)

## Cel
Pure-function TS parser that extracts tiered scoring lines ("X pkt – opis ...")
from CKE grading rubrics, gated by a Vitest corpus test (≥60% hit rate on
multipoint open tasks, ≥85% on 2021+ subset).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Self-grade form (`SelfGradeForm`) is the pre-launch base-value pillar that
keeps students productive after AI quota is exhausted. The parser is the
*enhancement* layer that turns plain "N pkt" chips into chips with rubric
subtitles — when the parser succeeds. When it fails, chips render bare and
rubric text shows verbatim (designed null-fallback). Without this gated
parser, the SelfGradeForm work in task #8 would either over-fit one rubric
shape or hardcode a brittle heuristic.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-26 19:15 — read self-grade design spec §6 + §9.1; sampled
  modern (2021+) and older (2015-2020) rubric shapes from corpus.
- 2026-04-26 19:18 — implemented `parseTieredRubric` in
  `matura-app/src/lib/grading-rubric-parser.ts` per spec pseudocode;
  added defensive `Number.parseInt` + `Number.isFinite` guards (strict
  mode + `noUncheckedIndexedAccess` requires explicit undefined checks
  on regex group indices).
- 2026-04-26 19:21 — wrote 18 tests covering guards, modern format,
  older format with "albo" splitting, mixed format precedence, and a
  4-test corpus gate. All pass.
- 2026-04-26 19:21 — corpus measurement: 139/222 = 62.6% overall;
  2021+ subset 95/102 = 93.1%. Margin above the spec floors (60% / 85%)
  is comfortable but not so wide that future regex tweaks won't notice
  a regression.
- 2026-04-26 19:22 — `npx tsc --noEmit`, `npm run lint`, `npm run build`,
  `npm run test` all green (97 tests across 9 files).

## Edge cases / gotchas odkryte podczas pracy
- Old format ("Zdający otrzymuje ... X p. gdy <opis>") sometimes spans a
  newline between the points marker and the "gdy" clause; the regex
  tolerates `\n?` between them.
- Some 2015-era rubrics use "albo" as an alternative-solution separator.
  Splitting the description on `\balbo\b` keeps the chip subtitle
  focused on one variant rather than a smashed-together blob.
- 2021+ misses (~7%) are typically tasks where the rubric uses
  "Schemat oceniania" prose rather than "X pkt –" lines (e.g.
  matura_pr_2021_11/14/15). Acceptable; null fallback handles them.
- `noUncheckedIndexedAccess` makes `m[1]` / `m[2]` possibly-undefined.
  Explicit guards added.

## Decyzje podjęte w trakcie (inline)
- `[AGENT]` Cap description at 80 chars (per spec) using `slice(0, 80)`
  rather than a token-budget approach. Single-line subtitle is the
  designed UI; truncation is acceptable.
- `[AGENT]` First-match-wins on duplicate point values (both within and
  across formats). Modern format runs first, so when a rubric mixes
  both, the structured "X pkt –" line wins over the prose
  "Zdający otrzymuje" line.

## Open questions / needs user input
- (none — spec was complete)

## Next concrete step
Task #5 done. Hand off to task #8 (SelfGradeForm) which consumes this
parser. Parser API surface frozen at `parseTieredRubric(rubric, maxPoints)`
returning `RubricTier[] | null`.

## Files touched
- `matura-app/src/lib/grading-rubric-parser.ts` — NEW (~80 lines)
- `matura-app/src/lib/grading-rubric-parser.test.ts` — NEW (~210 lines)
