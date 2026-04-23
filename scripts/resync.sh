#!/usr/bin/env bash
# resync.sh — bring local setup in sync with the current repo state.
#
# Safe to run any time. All steps are idempotent:
#   - `uv sync` is a no-op if lockfile hasn't changed
#   - `pre-commit install --install-hooks` is a no-op if hooks are up-to-date
#   - `npm install` is a no-op if package-lock hasn't changed
#   - `npm run sync-data` just re-copies files (always cheap)
#
# Run this after ANY of:
#   - cloning the repo (fresh checkout)
#   - `git pull` / `git merge` / `git rebase` / `git checkout <branch>` /
#     `git reset --hard` that changed one of:
#       .pre-commit-config.yaml
#       matura-app/package.json, matura-app/package-lock.json
#       matura-scraper/pyproject.toml, matura-scraper/uv.lock
#       matura-scraper/data/processed/ (scraper JSON outputs)
#       .claude/settings.json  (hooks take effect on next session restart)
#
# The Claude Code PostToolUse hook (scripts/claude-hook-post-git-sync.sh)
# detects these git commands + file changes and instructs the agent to run
# this script. The SessionStart hook also instructs on fresh-clone detect.

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

timestamp() { date '+%H:%M:%S'; }

# Section header with timestamp — easy to spot in agent logs.
hdr() {
  printf '\n▸ [%s] %s\n' "$(timestamp)" "$1"
}

hdr "Python (scraper) deps via uv — installs .venv + dev extras"
(
  cd matura-scraper
  uv sync --extra dev
)

hdr "pre-commit hooks (incl. commit-msg stage for docs-discipline)"
# --install-hooks ensures every stage in default_install_hook_types is
# present in .git/hooks/. Without it, a new stage added to
# .pre-commit-config.yaml is silently ignored on existing checkouts.
matura-scraper/.venv/bin/pre-commit install --install-hooks

hdr "App node_modules"
(
  cd matura-app
  npm install --silent
)

hdr "Sync scraper JSON → matura-app/src/data/tasks/"
(
  cd matura-app
  npm run sync-data --silent
)

printf '\n✓ [%s] Resync complete.\n' "$(timestamp)"
printf '\nReminders:\n'
printf '  - If .claude/settings.json changed in this pull, the CURRENT Claude Code\n'
printf '    session does NOT pick up the new hooks. Restart the session for the\n'
printf '    updated SessionStart / PreToolUse / PostToolUse / Stop hooks to fire.\n'
printf '  - If you are starting fresh dev work, next step is usually:\n'
printf '      cd matura-app && npm run dev     # http://localhost:3000\n'
