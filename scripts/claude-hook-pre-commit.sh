#!/usr/bin/env bash
# claude-hook-pre-commit.sh
#
# Claude Code PreToolUse hook — fires before any Bash tool call. We filter for
# `git commit` and enforce the same handoff-first discipline as the pre-commit
# git hook, but EARLIER in the loop (so the agent gets the block message
# before it pays the cost of git spawning the full hook chain).
#
# Input: Claude Code sends a JSON payload on stdin describing the intended tool
# call. We read `.tool_name` and `.tool_input.command`.
#
# Exit codes:
#   0  → allow tool call
#   2  → block tool call; stderr is shown to the agent so it can adjust

set -euo pipefail

payload=$(cat)

tool_name=$(printf '%s' "$payload" | jq -r '.tool_name // ""')
command=$(printf '%s' "$payload" | jq -r '.tool_input.command // ""')

# Only intercept `git commit`. Anything else (including git push, git status,
# git add, other shells) passes through untouched.
if [[ "$tool_name" != "Bash" ]]; then
  exit 0
fi
if ! printf '%s' "$command" | grep -qE '(^|[;&|[:space:]])git[[:space:]]+commit([[:space:]]|$)'; then
  exit 0
fi

# Amend is a separate beast — if the previous commit already has a handoff
# note, amending it is fine. Don't second-guess amend.
if printf '%s' "$command" | grep -qE '[[:space:]]--amend([[:space:]]|$)'; then
  exit 0
fi

STAGED=$(git diff --cached --name-only --diff-filter=ACMR 2>/dev/null || true)

if ! printf '%s' "$STAGED" | grep -qE '^(matura-app/src/|matura-scraper/src/)'; then
  # No src/ changes → no handoff requirement from this hook.
  exit 0
fi

if printf '%s' "$STAGED" | grep -qE '^(docs/tasks/|docs/adr/|docs/state/current\.md$|docs/changelog-daily\.md$)'; then
  exit 0
fi

# Try to pull the commit message out of the command for escape-hatch detection.
# Supports:   -m "..."   -m '...'   -m=...   heredoc (cat <<...EOF)
msg=""
if [[ "$command" =~ -m[[:space:]]+\"([^\"]*)\" ]]; then
  msg="${BASH_REMATCH[1]}"
elif [[ "$command" =~ -m[[:space:]]+\'([^\']*)\' ]]; then
  msg="${BASH_REMATCH[1]}"
elif [[ "$command" =~ -m=([^[:space:]]+) ]]; then
  msg="${BASH_REMATCH[1]}"
fi
if [[ "$msg" == *"[docs: trivial]"* ]]; then
  # Escape hatch present — defer to pre-commit hook to enforce the <5-line
  # constraint. This hook is just the early-warning layer.
  exit 0
fi

cat >&2 <<'EOF'
Blocked: git commit touches src/ but no handoff note was updated.

Before running `git commit` again, you must stage an update to ONE of:
  - docs/tasks/active/<task-id>.md   (per-task handoff note — usual path)
  - docs/adr/NNNN-*.md               (architectural decision)
  - docs/state/current.md            (project-level state change)
  - docs/changelog-daily.md          (daily prose log)

Required minimum for the task note:
  1. Which task does this commit belong to? (see docs/state/current.md)
  2. Append to "Stan pracy":  YYYY-MM-DD HH:MM — <what you just did>
  3. Update "Edge cases / gotchas" if you learned something the next person
     would not derive from the diff.
  4. Refresh "Next concrete step" — if you stopped right now, the next agent
     or human reading this file should know exactly what to do.

Why: the handoff note is the contract that lets the next session continue
without rediscovering what was already solved. See
docs/adr/0005-handoff-first-docs-enforcement.md.

Escape hatch (non-src, <5 lines): append [docs: trivial] to the commit
message. Not valid for src/ changes.
EOF
exit 2
