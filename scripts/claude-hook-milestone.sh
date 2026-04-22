#!/usr/bin/env bash
# claude-hook-milestone.sh
#
# Claude Code PostToolUse hook — fires after an Edit or Write tool call.
# When the edit was to a src/ path, we increment a per-session counter. Every
# N edits-in-a-row without touching docs/tasks/** we inject a soft reminder
# telling the agent to capture the milestone NOW — before details fade and
# long before commit time.
#
# When the agent touches docs/tasks/** the counter resets to 0, on the
# assumption that the milestone was just captured.
#
# State is held in $XDG_STATE_HOME (or /tmp) keyed by $CLAUDE_SESSION_ID so
# concurrent sessions don't stomp on each other.

set -euo pipefail

THRESHOLD=3  # nudge every Nth src/ edit without a docs/tasks/ touch

state_dir="${XDG_STATE_HOME:-/tmp}/matura-hooks"
mkdir -p "$state_dir"
state_file="$state_dir/milestone-${CLAUDE_SESSION_ID:-default}.count"

payload=$(cat)
tool_name=$(printf '%s' "$payload" | jq -r '.tool_name // ""')
file_path=$(printf '%s' "$payload" | jq -r '.tool_input.file_path // ""')

# Only Edit and Write carry a file_path we care about.
case "$tool_name" in
  Edit|Write|NotebookEdit) ;;
  *) exit 0 ;;
esac

if [[ -z "$file_path" ]]; then
  exit 0
fi

reset_counter() {
  echo "0" > "$state_file"
}

read_counter() {
  if [[ -f "$state_file" ]]; then
    cat "$state_file"
  else
    echo "0"
  fi
}

case "$file_path" in
  */docs/tasks/*)
    # Milestone was just captured — clear the counter.
    reset_counter
    exit 0
    ;;
  */matura-app/src/*|*/matura-scraper/src/*)
    count=$(read_counter)
    count=$((count + 1))
    if (( count >= THRESHOLD )); then
      reset_counter
      # Claude Code consumes this JSON from stdout and injects
      # `additionalContext` into the model's next turn.
      cat <<EOF
{
  "hookSpecificOutput": {
    "hookEventName": "PostToolUse",
    "additionalContext": "Milestone nudge: you have made ${count} edits to src/ without touching docs/tasks/. If you just hit a milestone (a gotcha learned, approach pivot, sub-step done, decision made), update docs/tasks/active/<task-id>.md NOW. Append to 'Stan pracy' (timestamp + what you did), update 'Edge cases / gotchas' if any, and refresh 'Next concrete step'. Doing this incrementally means commit-time is zero-overhead — the handoff note is already current, you can commit and walk away. Skipping this compounds: the next session will have to reconstruct context from diffs, which is what we are enforcing against."
  }
}
EOF
    else
      echo "$count" > "$state_file"
    fi
    exit 0
    ;;
  *)
    # edits outside both src/ and docs/tasks/ — don't touch the counter
    exit 0
    ;;
esac
