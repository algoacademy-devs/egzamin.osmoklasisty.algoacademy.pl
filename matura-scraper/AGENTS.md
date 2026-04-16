# Agent Instructions

## Read This First

This file is the repo-level entrypoint for future agents.

Do not treat the Markdown docs in `docs/` as optional notes. They are part of the working contract
of the repository. Before making or reviewing meaningful changes, read this file and then use the
linked Markdown docs as required context.

Minimum required docs to consult:

- `docs/DECISIONS.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/SWARM_STATUS.md`

If the task is taxonomy, outputs, grading, or architecture related, also read the relevant focused
doc in `docs/`.

## Documentation Is Part of the Work

When an important corner case, gap, product decision, schema decision, pipeline behavior, or
implementation constraint affects the code or data contract, record it in Markdown immediately.
Do not leave important context only in chat.

Preferred locations:

- `docs/DECISIONS.md` for durable product/schema/pipeline decisions.
- `docs/IMPLEMENTATION_STATUS.md` for current done/in-progress/not-implemented state.
- `docs/SWARM_STATUS.md` for active multi-agent coordination state.
- More specific docs, such as `docs/TAXONOMY_SEMANTIC_REVIEW.md`, when the decision belongs to a
  focused topic.

This is a hard requirement, not a nice-to-have. If you change the code/data contract and do not
reflect it in the relevant Markdown, the work is incomplete.

If docs and code disagree, stop and reconcile them instead of assuming code is the whole truth.
