#!/usr/bin/env bash
# claude-hook-session-start.sh
#
# Claude Code SessionStart hook — fires once at the start of every session.
# Injects the current state snapshot + active-tasks index into the model's
# context so the agent doesn't start cold.
#
# Output JSON on stdout: Claude Code reads `hookSpecificOutput.additionalContext`
# and prepends it to the next model turn.

set -euo pipefail

state_file="docs/state/current.md"
active_dir="docs/tasks/active"

# ----------------------------------------------------------------------
# Setup freshness check — detect missing artifacts that indicate a fresh
# clone or an unreconciled pull. If any are missing, we prepend an urgent
# instruction to run scripts/resync.sh as the agent's first action.
# ----------------------------------------------------------------------

setup_missing=()
if [[ ! -d "matura-app/node_modules" ]]; then
  setup_missing+=("matura-app/node_modules missing (npm install not run)")
fi
if [[ ! -d "matura-scraper/.venv" ]]; then
  setup_missing+=("matura-scraper/.venv missing (uv sync not run)")
fi
if [[ ! -f ".git/hooks/commit-msg" ]]; then
  setup_missing+=(".git/hooks/commit-msg missing (pre-commit --install-hooks not run — docs-discipline check is INACTIVE)")
fi
if [[ ! -d "matura-app/src/data/tasks" ]]; then
  setup_missing+=("matura-app/src/data/tasks missing (npm run sync-data not run)")
fi

setup_alert=""
if (( ${#setup_missing[@]} > 0 )); then
  setup_alert="🚨 SETUP NOT SYNCED — run \`scripts/resync.sh\` as your FIRST action before any other work. The script is idempotent and safe. Missing artifacts:
"
  for item in "${setup_missing[@]}"; do
    setup_alert+="  - ${item}
"
  done
  setup_alert+="
Without a synced setup:
  - pre-commit hooks won't run → docs-discipline won't enforce on commit
  - TypeScript compile will fail (no node_modules)
  - Scraper operations will fail (no .venv)
  - App build will fail (no synced task JSON)

Run this NOW, before reading further context:

    bash scripts/resync.sh

"
fi

context="${setup_alert}Handoff-first docs system (enforced — see docs/adr/0005-handoff-first-docs-enforcement.md):

SESSION START CHECKLIST (do this before touching any code):
  1. Read docs/state/current.md — that is your 30-second brief on what is in
     progress, blocked, next up, and recently done.
  2. If the user asks you to work on something, look for the matching task
     file in docs/tasks/active/*.md and read it fully — especially the
     'Stan pracy' rolling log, 'Edge cases / gotchas', and 'Next concrete step'.
  3. If it is brand-new work, copy docs/tasks/TEMPLATE.md to
     docs/tasks/active/YYYY-MM-DD-<slug>.md and fill in Cel / Dlaczego /
     Acceptance BEFORE you start coding.

WHILE WORKING:
  - After each milestone (gotcha discovered, approach pivot, sub-step done,
    decision made), update the task file IMMEDIATELY. Do not wait for commit.
  - If you hit a real uncertainty about scope / intent / tradeoff, STOP and
    ask the user. Do not silently pick one interpretation.

SOURCE-OF-TRUTH HIERARCHY (read docs/tasks/README.md § Provenance markers):
  Every decision in docs/ is tagged with provenance:
    [HUMAN]    — user/founder confirmed directly. OVERRIDING AUTHORITY.
                 Never silently overwrite. If your work conflicts, STOP
                 and surface the conflict in-chat before proceeding.
    [AGENT]    — agent picked without explicit human confirmation. Treat
                 as working default; re-confirm with the user before any
                 significant downstream commit depends on it.
    [INFERRED] — derived from CLAUDE.md / ADRs / existing code. Lowest
                 confidence. Verify the source is still current before
                 trusting it.
  When you record a new decision, prefix it with the appropriate tag. When
  the user confirms or refutes an [AGENT] or [INFERRED] item, upgrade or
  downgrade it explicitly (do not leave it ambiguous).

COMMIT TIME:
  - Every commit that touches matura-app/src/ or matura-scraper/src/ MUST
    also touch docs/tasks/, docs/adr/, docs/state/current.md, or
    docs/changelog-daily.md. Both a pre-commit git hook and a Claude Code
    PreToolUse hook enforce this — there is no way around it without an
    explicit [docs: trivial] escape hatch (only valid for non-src <5-line
    changes).

"

if [[ -f "$state_file" ]]; then
  state_snippet=$(head -80 "$state_file")
  context+="CURRENT STATE SNAPSHOT (top of docs/state/current.md):

${state_snippet}

"
fi

if [[ -d "$active_dir" ]]; then
  active_list=$(find "$active_dir" -maxdepth 1 -name '*.md' -type f | sort)
  if [[ -n "$active_list" ]]; then
    context+="ACTIVE TASK FILES (read the relevant one(s) before coding):
"
    while IFS= read -r f; do
      # Pull the 'status' frontmatter and the first H1/H2 for a terse index line.
      status_line=$(grep -m1 '^status:' "$f" 2>/dev/null | tr -d '\n' || true)
      title_line=$(grep -m1 -E '^#[[:space:]]' "$f" 2>/dev/null | sed 's/^#\+[[:space:]]*//' | head -c 100 || true)
      context+="  - ${f}  [${status_line:-status: ?}]  — ${title_line:-(no title)}
"
    done <<< "$active_list"
    context+="
"
  fi
fi

# Emit the hook payload. jq handles JSON escaping for the (multi-line) string.
jq -n --arg ctx "$context" '{
  hookSpecificOutput: {
    hookEventName: "SessionStart",
    additionalContext: $ctx
  }
}'
