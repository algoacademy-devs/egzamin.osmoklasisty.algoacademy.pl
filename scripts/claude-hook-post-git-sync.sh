#!/usr/bin/env bash
# claude-hook-post-git-sync.sh
#
# Claude Code PostToolUse hook on Bash — fires after a Bash tool call that
# runs a HEAD-moving git command (pull / merge / rebase / checkout / reset).
# If the move brought in changes to setup-relevant files, we inject an
# immediate instruction to run `scripts/resync.sh` before doing anything
# else.
#
# Setup-relevant files are:
#   .pre-commit-config.yaml                     (hook chain changed)
#   matura-app/package.json | package-lock.json (npm deps changed)
#   matura-scraper/pyproject.toml | uv.lock     (python deps changed)
#   matura-scraper/data/processed/              (scraper output changed →
#                                                need sync-data)
#   .claude/settings.json                       (Claude Code hooks changed →
#                                                needs session restart,
#                                                not just resync)
#
# The hook is scoped to commands that *move HEAD*, not to every git call.
# `git status`, `git diff`, `git log`, etc. pass through untouched.

set -euo pipefail

payload=$(cat)
tool_name=$(printf '%s' "$payload" | jq -r '.tool_name // ""')
command=$(printf '%s' "$payload" | jq -r '.tool_input.command // ""')
exit_code=$(printf '%s' "$payload" | jq -r '.tool_response.exit_code // 0')

# Only Bash tool calls are interesting here.
if [[ "$tool_name" != "Bash" ]]; then
  exit 0
fi

# Only HEAD-moving git commands.
# Deliberately NOT matching: git fetch (doesn't move HEAD), git status / diff /
# log / show (no working tree changes).
if ! printf '%s' "$command" | grep -qE '(^|[;&|[:space:]])git[[:space:]]+(pull|merge|rebase|checkout|reset)([[:space:]]|$)'; then
  exit 0
fi

# If the command itself failed, don't pretend everything changed.
if [[ "$exit_code" != "0" ]]; then
  exit 0
fi

# `git checkout -- <file>` or `git checkout -p` is a file-scoped operation,
# not a branch switch. Skip those.
if printf '%s' "$command" | grep -qE 'git[[:space:]]+checkout[[:space:]]+(--|-p|-b[[:space:]]+[^[:space:]]+$)'; then
  # `git checkout -- …` and `git checkout -p` don't move HEAD.
  # `git checkout -b newbranch` moves HEAD to a new branch at same commit,
  # so files are identical to before — no resync needed.
  if ! printf '%s' "$command" | grep -qE 'git[[:space:]]+checkout[[:space:]]+-b'; then
    exit 0
  fi
  # `-b newbranch` at same commit: HEAD didn't effectively move, skip.
  # (If -b has a start-point, the diff below will be empty anyway.)
fi

# Compare previous HEAD (before this command) to current HEAD.
# HEAD@{1} in the reflog is the ref position immediately before the most
# recent HEAD-moving operation.
changed=$(git diff --name-only HEAD@{1} HEAD 2>/dev/null || true)
if [[ -z "$changed" ]]; then
  # No-op pull, already-up-to-date merge, checkout to same commit, etc.
  exit 0
fi

# Filter down to setup-relevant paths.
setup_changed=$(printf '%s\n' "$changed" | grep -E '^(\.pre-commit-config\.yaml$|matura-app/package(-lock)?\.json$|matura-scraper/pyproject\.toml$|matura-scraper/uv\.lock$|matura-scraper/data/processed/|\.claude/settings\.json$)' || true)

if [[ -z "$setup_changed" ]]; then
  # HEAD moved but no setup-relevant files changed — agent can proceed
  # without re-syncing.
  exit 0
fi

# Build the file list for the context message (cap at 10 lines).
files_msg=$(printf '%s\n' "$setup_changed" | head -10 | sed 's/^/    - /')

# Separate .claude/settings.json — requires session restart, not just resync.
settings_changed=""
if printf '%s' "$setup_changed" | grep -q '^\.claude/settings\.json$'; then
  settings_changed="yes"
fi

settings_note=""
if [[ -n "$settings_changed" ]]; then
  settings_note="

ADDITIONAL: .claude/settings.json changed — the CURRENT Claude Code session does NOT pick up new/modified hooks. Complete the resync, then warn the user that a session restart is needed for new hooks (SessionStart / PreToolUse / PostToolUse / Stop) to take effect."
fi

cat <<EOF
{
  "hookSpecificOutput": {
    "hookEventName": "PostToolUse",
    "additionalContext": "A HEAD-moving git command just changed setup-relevant files. You MUST run \`scripts/resync.sh\` IMMEDIATELY as your next action, before any other work. The script is idempotent and safe.\n\nFiles changed by the sync:\n${files_msg}\n\nRun this now:\n    bash scripts/resync.sh${settings_note}"
  }
}
EOF
exit 0
