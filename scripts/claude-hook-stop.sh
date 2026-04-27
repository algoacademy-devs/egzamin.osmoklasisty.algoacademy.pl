#!/usr/bin/env bash
# claude-hook-stop.sh
#
# Claude Code Stop hook — fires when the model turn ends. Soft reminder only
# (never blocks): if the working tree has unstaged changes in src/ AND no
# unstaged changes in docs/tasks/, we tell the agent to update the handoff
# note before letting the turn finish.
#
# This is the safety net below the milestone hook (which fires during the
# turn) and above the commit hooks (which fire at commit time).

set -euo pipefail

status=$(git status --porcelain 2>/dev/null || true)
if [[ -z "$status" ]]; then
  exit 0
fi

src_dirty=$(printf '%s\n' "$status" \
  | grep -cE '^.{1,2} (matura-app/src/|matura-scraper/src/)' || true)
docs_dirty=$(printf '%s\n' "$status" \
  | grep -cE '^.{1,2} (docs/tasks/|docs/adr/|docs/state/current\.md|docs/changelog-daily\.md)' || true)

if (( src_dirty == 0 )); then
  exit 0
fi
if (( docs_dirty > 0 )); then
  exit 0
fi

# Emit a top-level systemMessage. Claude Code's Stop hook schema does NOT
# accept hookSpecificOutput.additionalContext (that field is only valid for
# PreToolUse/UserPromptSubmit/PostToolUse/PostToolBatch). systemMessage is
# the schema-valid way to surface a non-blocking warning at turn-end —
# visible to the user, never blocks the stop.
cat <<'EOF'
{
  "systemMessage": "Turn-end reminder: src/ has uncommitted changes but no docs/tasks/, docs/adr/, docs/state/current.md, or docs/changelog-daily.md update is staged or modified. Before the next handoff goes cold, update docs/tasks/active/<id>.md: (1) append to 'Stan pracy' what was just done, (2) capture any gotcha, (3) refresh 'Next concrete step'."
}
EOF
exit 0
