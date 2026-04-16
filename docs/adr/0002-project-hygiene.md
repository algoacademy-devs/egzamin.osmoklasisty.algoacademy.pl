# ADR 0002 — Project hygiene baseline

**Date:** 2026-04-15
**Status:** Accepted

## Context

Before this ADR the repo had:
- No written commit convention.
- No branch strategy document.
- A minimal `.gitignore` that did not cover Python caches, Node build output,
  Playwright artifacts, or env files.
- No CI pipeline — lint/type/test had to be run locally, by hand, with no gate
  against regression on `main`.
- Ad-hoc decisions ("no AI attribution in commits", "mobile-first", "Polish in
  UI text") lived only in `CLAUDE.md` prose, not in a contributor-facing file.

With implementation about to accelerate (data-quality polish plan + deployment
push), the cost of landing these basics is lower now than later. The user
explicitly asked to do "chore boring stuff" before proceeding.

## Decision

Land four hygiene changes as a single initiative on
`chore/project-hygiene`:

1. **`CONTRIBUTING.md`** — Conventional Commits types, allowed scopes, branch
   strategy (`main` / `feat/*` / `fix/*` / `chore/*` / `refactor/*` / `docs/*`
   / `experiment/*` / `scratch/*`), PR rules, no-AI-attribution rule.
2. **`.gitignore` expansion** — `.env*` (with `.env.example` allowlist), Python
   caches, `node_modules`, `.next`, Playwright reports, logs, screenshots
   (with `matura-app/public/**` allowlist for tracked assets).
3. **GitHub Actions CI** (`.github/workflows/ci.yml`) — two jobs:
   - *scraper*: `ruff format --check`, `ruff check`, `mypy`, `pytest` on
     Python 3.12 via `uv`.
   - *app*: `npm run sync-data`, `tsc --noEmit`, `npm run lint`, `npm test`
     (vitest), `npm run build` on Node 20.
   - `permissions: contents: read` for least-privilege on `GITHUB_TOKEN`.
   - `concurrency` group cancels superseded runs on the same ref.
   - Triggers: `pull_request` and `push` to `main` only (not
     `pull_request_target` — keeps forked-PR code sandboxed).
4. **This ADR directory** (`docs/adr/`) — so future architectural decisions
   have a home.

## Consequences

- PRs must pass CI before merge (enforced in GitHub UI as a follow-up;
  branch protection is configured out-of-repo).
- Commits that do not follow Conventional Commits are a `CONTRIBUTING.md`
  violation but not mechanically rejected — no commitlint yet, by design
  (solo project, low cost of occasional slip).
- The CI job installs dependencies on every run (no matrix caching yet). If
  wall time becomes a problem, add `actions/cache` for `~/.cache/uv` and
  `node_modules` — deferred until it actually hurts.
- `.env.example` is still a placeholder; it is allowlisted so we can commit
  one when the app starts reading env vars in earnest (Gemini key, OpenAI
  key, future auth secrets).

## Alternatives considered

- **commitlint + husky:** rejected for now — pre-commit infra cost exceeds
  value at current scale.
- **Pinning actions to SHA:** rejected — the security hook flagged this, but
  for a solo repo with pinned major versions (`@v4`, `@v5`) the marginal
  security gain is small vs. the maintenance cost (Dependabot churn on
  every action release). Revisit if the repo gains external contributors.
- **Branch-name enforcement via GitHub Actions:** rejected — documented in
  `CONTRIBUTING.md` is enough; hard enforcement is busywork for a solo
  workflow.
