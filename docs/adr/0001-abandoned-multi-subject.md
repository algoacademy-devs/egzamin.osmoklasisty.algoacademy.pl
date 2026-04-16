# ADR 0001 — Abandoning the multi-subject (physics) experiment

**Date:** 2026-04-15
**Status:** Accepted
**Supersedes:** n/a
**Superseded by:** n/a

## Context

An `experiment/multi-subject` branch started expanding the scraper + app to cover
physics (and ultimately other matura subjects) alongside mathematics. ~50 files
of partial work accumulated: dual-subject schemas, a speculative subject registry,
physics-specific extractors, duplicated UI routes.

The user's matura matematyka is in May 2026. At the time of this ADR there are
roughly six weeks left. The multi-subject work was not on the critical path for
that exam, and its scope (data acquisition, taxonomy design, grading rubric
sourcing for a second subject) is comparable to the effort already spent on
mathematics alone.

## Decision

**Drop multi-subject from the roadmap.** The product is matura matematyka only
until after the May 2026 exam.

- `experiment/multi-subject` is not merged.
- The uncommitted work was archived to `scratch/multi-subject-wip` (single
  commit snapshot) so it is preserved but clearly parked.
- Active work returns to `main` and focuses on data-quality polish, grading
  reliability, and deployment.

## Consequences

- No physics code, no subject registry, no generic "Subject" abstraction in
  schemas or UI.
- Taxonomy, difficulty formula, rubric pipeline stay math-specific.
- If multi-subject returns post-May-2026, it starts from a fresh spec, not
  from the archived branch — the archive is reference only.
- The matura-app directory structure stays flat (no `/subjects/math/...`).

## Notes

The user described the experiment as "pure procrastination and obviously
unreasonably out of scope." Recording the rationale so future sessions do not
re-litigate the scoping question.
