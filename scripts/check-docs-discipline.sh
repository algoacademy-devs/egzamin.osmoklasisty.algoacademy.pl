#!/usr/bin/env bash
# check-docs-discipline.sh
#
# Runs at the `commit-msg` stage of pre-commit.
# Enforces the handoff-first docs discipline (see docs/adr/0005-handoff-first-docs-enforcement.md).
#
# Rule: any commit that changes matura-app/src/ or matura-scraper/src/ must also
# touch at least ONE of:
#   - docs/tasks/**/*.md           (per-task handoff note — the usual path)
#   - docs/adr/*.md                (architectural decision record)
#   - docs/state/current.md        (work-state snapshot)
#   - docs/changelog-daily.md      (daily prose log)
#
# Escape hatch: commit message contains the literal string "[docs: trivial]".
# That hatch is ONLY valid for commits that touch fewer than 5 total lines AND
# do not touch any src/ path — i.e. pure-docs or pure-config tweaks. Any src/
# change is non-trivial by definition, regardless of line count.
#
# Exit 0 → pass.
# Exit 1 → block, with an actionable message on stderr.

set -euo pipefail

COMMIT_MSG_FILE="${1:-}"
if [[ -z "$COMMIT_MSG_FILE" || ! -f "$COMMIT_MSG_FILE" ]]; then
  echo "check-docs-discipline: expected a commit-message file as the first argument" >&2
  exit 2
fi

# Files staged for this commit (Added/Copied/Modified/Renamed — skip Deleted).
STAGED=$(git diff --cached --name-only --diff-filter=ACMR || true)

src_changed() {
  echo "$STAGED" | grep -qE '^(matura-app/src/|matura-scraper/src/)'
}

handoff_touched() {
  echo "$STAGED" | grep -qE '^(docs/tasks/|docs/adr/|docs/state/current\.md$|docs/changelog-daily\.md$)'
}

has_escape_hatch() {
  grep -qF '[docs: trivial]' "$COMMIT_MSG_FILE"
}

is_trivial_scope() {
  # trivial = NOT touching src/ AND total staged line delta < 5
  if src_changed; then
    return 1
  fi
  local total
  total=$(git diff --cached --numstat 2>/dev/null \
          | awk '$1 != "-" && $2 != "-" { added += $1; removed += $2 } END { print added + removed + 0 }')
  if [[ "${total:-0}" -lt 5 ]]; then
    return 0
  fi
  return 1
}

# Short-circuit: commits that don't touch src/ pass freely.
# (Other pre-commit hooks still run format/lint/type/test.)
if ! src_changed; then
  exit 0
fi

# src/ touched → must also update a handoff path.
if handoff_touched; then
  exit 0
fi

# src/ touched, no handoff path → escape hatch is last resort.
if has_escape_hatch; then
  if is_trivial_scope; then
    exit 0
  fi
  cat >&2 <<'EOF'

check-docs-discipline: [docs: trivial] is not valid for this commit.

The escape hatch only applies when BOTH:
  (a) the commit does NOT touch matura-app/src/ or matura-scraper/src/, and
  (b) the total staged line delta is under 5 lines.

This commit touches src/ (or exceeds the line budget). That means a handoff
note is required — no shortcuts. Either:
  - split the trivial change out into its own commit, or
  - update docs/tasks/active/<task-id>.md with the milestone you just reached.

EOF
  exit 1
fi

# Hard block.
cat >&2 <<'EOF'

check-docs-discipline: src/ was changed but no handoff note was updated.

Every commit that touches matura-app/src/ or matura-scraper/src/ must come
with ONE of:

  docs/tasks/active/<task-id>.md   ← the usual path. Append to "Stan pracy",
                                     update "Edge cases / gotchas", refresh
                                     "Next concrete step".
  docs/adr/NNNN-*.md               ← a new/updated architectural decision.
  docs/state/current.md            ← when in-progress / blocked / done state
                                     changed at the project level.
  docs/changelog-daily.md          ← the day-level prose log.

How to fix this commit:

  1. Identify which task this commit belongs to.
     → If unsure, open docs/state/current.md and pick from "In progress" or
       "Next up". If it's brand-new work, copy docs/tasks/TEMPLATE.md to
       docs/tasks/active/YYYY-MM-DD-<slug>.md first.

  2. Edit docs/tasks/active/<id>.md and add, minimally:
     - one line under "Stan pracy" — YYYY-MM-DD HH:MM + what you just did
     - any new gotcha under "Edge cases / gotchas"
     - a fresh one-liner under "Next concrete step" — what the next person
       should do if you stopped right now

  3. git add docs/tasks/active/<id>.md && git commit --amend (or re-commit).

Escape hatch (for truly trivial non-src commits <5 lines): add the literal
string [docs: trivial] to your commit message. Not accepted for src/ changes.

Why this check exists:
  When a human or agent walks away mid-feature, the next person picking up
  must not have to reconstruct silent edge cases, rejected alternatives, or
  "what was the next step" from the diff alone. The handoff note is the
  contract — enforced, not optional. See docs/adr/0005-handoff-first-docs-enforcement.md.

EOF
exit 1
