# Matura — Monorepo

Adaptive learning platform for Polish matura matematyka — a **product for students** preparing
for the exam, built by the team. Not a solo prep tool for any one person. May 2026 is the
**market window**: panic-studying starts in late April, so deploy, onboarding, landing, and
grading reliability all need to land before then. The app currently runs locally without auth
or a database (localStorage only); "single-user" describes the current infra state, not the
target audience. Ship fast, don't over-engineer.

## Agent setup protocol — `scripts/resync.sh` on fresh clone AND after every `git pull`

**One command covers every sync situation:**

```bash
bash scripts/resync.sh
```

This is idempotent (safe to re-run any time) and does everything that
`npm install`, `uv sync`, `pre-commit install --install-hooks`, and
`npm run sync-data` would do — wrapped so there's no chance of running
them in the wrong order.

### When you MUST run it (agent rule — no asking)

Run `scripts/resync.sh` **immediately, before any other work**, when ANY of:

1. **Fresh clone.** The `SessionStart` Claude Code hook auto-detects this
   (missing `node_modules`, missing `.venv`, missing `.git/hooks/commit-msg`,
   missing `matura-app/src/data/tasks/`) and injects an urgent instruction.
   Follow it.

2. **After `git pull` / `git merge` / `git rebase` / `git checkout <branch>`
   / `git reset --hard`** that changed any of:
   - `.pre-commit-config.yaml` (hook chain changed)
   - `matura-app/package.json` or `matura-app/package-lock.json`
   - `matura-scraper/pyproject.toml` or `matura-scraper/uv.lock`
   - `matura-scraper/data/processed/` (scraper JSON outputs)
   - `.claude/settings.json` (Claude Code hooks — **also requires session
     restart**, resync alone isn't enough for hook-level changes)

   The `PostToolUse` hook (`scripts/claude-hook-post-git-sync.sh`) detects
   these automatically and injects a targeted instruction with the actual
   changed file list. **Act on the instruction IMMEDIATELY** — running
   anything else first (edits, builds, tests) risks stale deps / broken
   hooks / stale data.

3. **User asks to "start the app", "run dev", "setup", or equivalent.**
   Run resync, then `cd matura-app && npm run dev`.

### When `scripts/resync.sh` alone is NOT enough

- **`.claude/settings.json` changed in the pull** → the current Claude Code
  session does NOT pick up new/changed hook definitions. Tell the user to
  restart the session (close + reopen Claude Code) so
  SessionStart/PreToolUse/PostToolUse/Stop reflect the updated config.

- **Environment variables changed** (new entry in `matura-app/.env.local.example`)
  → agent can't rewrite `.env.local` (it's gitignored and may contain
  secrets). Flag the diff to the user so they provision the new var.

### What resync.sh does, for reference

Steps are idempotent and ordered for correctness:

1. `cd matura-scraper && uv sync --extra dev` — Python venv + dev deps
2. `matura-scraper/.venv/bin/pre-commit install --install-hooks` — git
   hooks (both `pre-commit` stage AND `commit-msg` stage for the
   docs-discipline check)
3. `cd matura-app && npm install` — Node deps
4. `cd matura-app && npm run sync-data` — copy scraper JSON into app

**Only when working on the scraper pipeline** (regenerating JSON from PDFs):

```bash
cd matura-scraper && uv sync
# Download source PDFs (~190MB, one-time; PDFs are gitignored)
SSL_CERT_FILE=$(uv run python -c "import certifi;print(certifi.where())") \
  uv run matura-scraper download --level ALL
# Regenerate all 22 JSON outputs
uv run matura-scraper run --all --level ALL
# Sync regenerated JSON into the app
cd ../matura-app && npm run sync-data
```

**Only when working on the grading-eval fixture set** (sprawozdanie PNGs are gitignored, ~254 MB
when regenerated locally):

```bash
cd matura-scraper
# Regenerate all 828 student-solution PNGs from sprawozdania PDFs
for Y in 2015 2016 2017 2019 2021 2022 2023 2024 2025; do
  uv run python scripts/per_year/extract_sprawozdanie_${Y}.py
done
# 2018 + 2020 use Maisho's universal extractor:
uv run matura-scraper extract-sprawozdanie-solutions \
  --tasks-json data/processed/matura/pp_2018.json \
  --pdf data/raw/matura/sprawozdanie_2018.pdf
uv run matura-scraper extract-sprawozdanie-solutions \
  --tasks-json data/processed/matura/pp_2020.json \
  --pdf data/raw/matura/sprawozdanie_2020.pdf
```

Full doc: [matura-scraper/docs/SPRAWOZDANIE_EXTRACTION.md](matura-scraper/docs/SPRAWOZDANIE_EXTRACTION.md).

**Environment variables** (for AI grading — Phase 2):
- `OPENAI_API_KEY` — REQUIRED (`matura-app/.env.local`). OpenAI-only since
  `[HUMAN]` 2026-04-25 — Gemini was cut, OpenRouter is not in use.
- Without it, `/api/grade` returns 503; the rest of the app still builds & browses.

**Verification before shipping any app change:**
```bash
cd matura-app && npx tsc --noEmit && npm run lint && npm run build
```

## Session-start protocol (run on EVERY session — fresh or warm)

Before touching any code, every agent (and every returning human after a
`git pull`) executes this checklist. The Claude Code `SessionStart` hook
injects it into the first turn automatically, but the rules apply regardless.

1. **Read [`docs/state/current.md`](docs/state/current.md).** That's the
   30-second brief — what's in progress, blocked, next up, recently done,
   and which questions are waiting on a user decision.
2. **Open the relevant task file.** Every in-flight piece of work lives at
   `docs/tasks/active/<id>.md`. Read the whole thing before coding —
   especially **Stan pracy** (rolling log), **Edge cases / gotchas**, and
   **Next concrete step**. The point of the handoff notes is exactly so
   you don't start cold.
3. **If it's brand-new work:** copy [`docs/tasks/TEMPLATE.md`](docs/tasks/TEMPLATE.md)
   to `docs/tasks/active/YYYY-MM-DD-<slug>.md` and fill in **Cel** +
   **Dlaczego to się robi TERAZ** (intent + business value) BEFORE writing
   code. Also add a stub entry under **In progress** in
   [`docs/state/current.md`](docs/state/current.md).

### During work — capture milestones live, not at commit time

After **every milestone** (gotcha learned, approach pivot, sub-step done,
decision made), update the task file immediately — append to `Stan pracy`,
update `Edge cases / gotchas` if relevant, refresh `Next concrete step`.
Don't wait for commit. The `PostToolUse` hook nudges you every 3rd edit
to `src/**` without a `docs/tasks/` touch, but that's your safety net,
not your plan. Token cost of live-updating is explicitly accepted — the
payoff is commit-time zero-overhead and a handoff note that's always
usable if you walk away.

### When uncertain, ASK — don't silently pick

If you hit a real ambiguity about **scope**, **intent**, **tradeoff**,
or **spec gap**, stop and ask the user. Don't pick one interpretation
silently and proceed. Also mirror the question in the task file's
`Open questions / needs user input` section so it survives session
boundaries if not answered immediately.

### Source-of-truth hierarchy: `[HUMAN]` > `[AGENT]` > `[INFERRED]`

Every decision in `docs/tasks/**` and `docs/state/current.md` is
prefixed with a provenance marker (see
[`docs/tasks/README.md`](docs/tasks/README.md) § Provenance markers).
Rules:

- **`[HUMAN]` items have overriding authority.** The user / founder / CEO
  said it directly. Never silently overwrite. If your work conflicts
  with a `[HUMAN]` fact, surface the conflict in-chat before proceeding.
- **`[AGENT]` items are working defaults**, not ground truth. Before any
  significant downstream decision depends on one, re-confirm with the
  user.
- **`[INFERRED]` items are derived from other artifacts** and may be
  outdated. Verify the source before trusting.

When you record a new decision, prefix with the appropriate tag. When
the user confirms or refutes an `[AGENT]` or `[INFERRED]` item, upgrade
it to `[HUMAN]` (or remove it if rejected) explicitly — do not leave it
ambiguous.

### Commit time — docs are part of the commit, not an afterthought

Every commit that touches `matura-app/src/` or `matura-scraper/src/`
MUST also touch one of:

- `docs/tasks/**/*.md` — per-task handoff note (the usual path)
- `docs/adr/*.md` — architectural decision record
- `docs/state/current.md` — project-level state change
- `docs/changelog-daily.md` — daily prose log

Enforced by **pre-commit** (`scripts/check-docs-discipline.sh`, `commit-msg`
stage) AND **Claude Code `PreToolUse`** (`scripts/claude-hook-pre-commit.sh`).
Escape hatch for truly trivial non-src commits: append `[docs: trivial]`
to the commit message (only valid for non-src changes under 5 lines total).

See [`docs/adr/0005-handoff-first-docs-enforcement.md`](docs/adr/0005-handoff-first-docs-enforcement.md)
for the full rationale.

## Structure

```
matura/                          ← this repo (git root)
├── matura-scraper/              # Python pipeline: CKE PDFs → structured JSON
│   ├── data/processed/matura/   # 22 JSON files, 541 tasks (PP+PR 2015-2025)
│   ├── data/mappings/           # source registry, taxonomy, CKE code maps
│   ├── docs/                    # THE working contract — decisions, status, plan
│   └── src/matura_scraper/      # pipeline code
│
└── matura-app/                  # Next.js web app consuming scraper output
    ├── src/app/                 # App Router pages
    ├── src/lib/                 # types, data loader, presentation helpers
    ├── src/components/          # React components
    ├── src/data/tasks/          # synced JSON (gitignored, copied from scraper)
    └── scripts/sync-data.sh     # copies scraper JSON → app data dir
```

**Data flows one way:** scraper JSON → `sync-data.sh` → app reads at build time via server components.

## Sub-project CLAUDE.md files

Each sub-project has its own CLAUDE.md. **Read the relevant one before working in that area:**

- **[matura-scraper/CLAUDE.md](matura-scraper/CLAUDE.md)** — pipeline architecture, extractor flow,
  schema decisions, CLI commands, CI checks, current state (541 tasks, 191 CKE codes, 25 tags)
- **[matura-app/CLAUDE.md](matura-app/CLAUDE.md)** — app architecture, tech stack, coding conventions,
  phase plan, what to build next

## Business context docs (in matura-scraper/docs/)

The `docs/` directory is NOT optional documentation. It is the working contract:

- **[docs/DECISIONS.md](matura-scraper/docs/DECISIONS.md)** — locked scope, schema choices, taxonomy,
  what's NOT in scope. **Most important file.**
- **[docs/APP_PLAN.md](matura-scraper/docs/APP_PLAN.md)** — phased implementation plan for the app.
  Phases, architecture, data contract, what to build and in what order.
- **[docs/IMPLEMENTATION_STATUS.md](matura-scraper/docs/IMPLEMENTATION_STATUS.md)** — scraper progress
- **[docs/ARCHITECTURE.md](matura-scraper/docs/ARCHITECTURE.md)** — pipeline flow, modules, directory layout

## Project-level docs (in docs/)

- **[docs/product-vision.md](docs/product-vision.md)** — target audience, revenue model,
  feature roadmap, post-exam product work
- **[docs/deployment-roadmap.md](docs/deployment-roadmap.md)** — Dokploy (Docker) deploy,
  OpenRouter migration, auth/DB, teacher dashboard, Stripe phases
- **[docs/launch-readiness.md](docs/launch-readiness.md)** — day-0 operational checklist
  (monitoring, contact channel, kill switch, staging, changelog)
- **[docs/launch-decision-framework.md](docs/launch-decision-framework.md)** — "fix before"
  vs "ship and iterate" north-star framework: trust-fatal × irreversible axes, worked
  examples, premature-optimization traps to avoid
- **[docs/product-backlog.md](docs/product-backlog.md)** — flat living log discovered
  edge cases, optimizations, open decisions, active WIP cross-refs. Raw capture, not
  prioritized roadmap (that's launch-plan.md)
- **[docs/user-feedback-strategy.md](docs/user-feedback-strategy.md)** — critical pending
  decisions on user communication + feedback collection: inbound channels, outbound
  announcements, grading-quality feedback capture, response SLAs, incident comms. Living
  decision log — update status here first, implementation follows.
- **[docs/CONSTANTS.md](docs/CONSTANTS.md)** — all hardcoded values across both codebases
- **[docs/adr/](docs/adr/)** — architectural decision records

## Documentation discipline (CRITICAL — do not skip)

**Every edge case, business consideration, bug fix, and new feature MUST be recorded in a
markdown file in this repo before the work is considered done.** Conversations are ephemeral;
only what lands in a committed `.md` survives for the next session. If it isn't written down,
it will be forgotten and re-litigated — wasting hours and shipping inconsistent decisions.

**This applies every single time**, even when the detail feels small. Small edge cases compound
into silent bugs. A one-line note now saves a multi-hour re-investigation later.

**When to write:**
- Any new feature (before merging): document the flow, the intent, and the rejected alternatives.
- Any bug fix: document what went wrong, the root cause, the fix, and why that fix (not another).
- Any edge case discovered in data, UX, grading rubrics, or user behavior: document the case,
  how the system handles it, and any remaining risk.
- Any business-side consideration that affects code (pricing, exam rules, CKE quirks, teacher
  workflows, compliance): document the constraint and which code paths depend on it.

**Where to write** (pick the closest-matching existing file; create a new one only if no
existing file fits):

| Topic | File |
|-------|------|
| Scraper pipeline edge cases (PDF quirks, extraction failures, data anomalies) | `matura-scraper/docs/EXTRACTION_EDGE_CASES.md` |
| Locked scope / schema / taxonomy decisions for the scraper | `matura-scraper/docs/DECISIONS.md` |
| Cross-cutting architectural decisions (tech choices, deploy, auth, DB) | new file in `docs/adr/NNNN-short-title.md` |
| App feature flows (grading, upload, history) | `matura-app/docs/<FEATURE>_FLOW.md` or a new `matura-app/docs/<FEATURE>.md` |
| Business / product / exam-rule context | `docs/business-context.md` or `docs/product-vision.md` |
| Hardcoded values, magic numbers, thresholds | `docs/CONSTANTS.md` |

**Required entry format** (every entry, no exceptions):

```markdown
### <date YYYY-MM-DD> — <short title>

**What happened / what we're solving:** <one paragraph — the situation, the trigger, the
symptom>

**Why it matters:** <business or technical stakes — why this can't be ignored>

**Solution applied:** <what we actually did, with links to code/commits if relevant>

**Why this solution (and not another):** <alternatives considered and rejected, with reasons —
this is the most important part, it prevents the next agent from undoing the decision>

**Remaining risk / open questions:** <anything still unresolved, or a condition under which
this decision should be revisited>
```

**Rule for agents:** before closing out a feature or bug-fix task, write the entry and stage it
in the same commit (or an immediately-following commit) as the code change. If you are
uncertain which file to use, ask — do not skip the write.

## Commits

Do NOT include `Co-Authored-By: Claude` or any AI attribution in commit messages.

**Use Conventional Commits format for the subject line.** The git log is read by humans
weeks later and (eventually) by changelog tooling — keep it parseable.

- **Format:** `<type>(<scope>): <imperative subject ≤72 chars>`
- **Allowed types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`,
  `build`, `ci`, `revert`
- **Scope** is mandatory when the change is localized to one area; pick from: `scraper`,
  `app`, `solve`, `browser`, `grading`, `ui`, `taxonomy`, `claude`, `ci`, `deps`, or any
  obvious sub-area. Drop the scope only for cross-cutting changes (e.g. `docs: …`).
- **Subject** in lowercase, imperative ("add", not "added"/"adds"), no trailing period.
- **Body** (optional): wrap at 72 chars; explain *why*, not what (the diff shows what).
- **Breaking changes:** add `!` after type/scope (`refactor(scraper)!: …`) and a
  `BREAKING CHANGE:` paragraph in the body.

Examples that match the existing log style:
- `fix(scraper): extract zasady rubrics across page boundaries`
- `feat(solve): instant local grading for 1-pt ABCD tasks`
- `docs(claude): mandate markdown log for features, bugs, and edge cases`
- `style(scraper): ruff format + isort on zasady.py`
- `chore: add pre-commit hooks and multi-page rubric test`

Anti-examples (do not write commits like these):
- `update stuff`, `wip`, `fixes`, `more changes`, `Final commit` — vague, unparseable
- `Add new feature for the grading flow` — capitalised, past-tense, no type/scope
- `fix: bug` — no scope, no signal about what was fixed

## Branch names

Branch names follow the same grammar as Conventional Commits, one level up.

- **Format:** `<type>/<kebab-case-description>`
- **Allowed types:** same set as commits — `feat`, `fix`, `docs`, `refactor`, `perf`,
  `chore`, `test`, `style`, `ci`, `build`, `revert`.
- **Good:** `feat/mobile-solve-flow`, `fix/gemini-fallback`, `docs/launch-readiness`,
  `refactor/grading-single-step`, `chore/deps-april`.

**Hard rules** (matching the commit rules above):

1. **NEVER** `<person-name>/<anything>` — e.g. `Maciek/wip`, `Maciej-Mezyk/improve-ui`. The
   branch belongs to the repo, not to a person.
2. **NEVER** vague verbs without scope — `improve-X`, `update-Y`, `new-Z`, `better-W`. A
   reader two months later can't tell what changed.
3. **NEVER** `wip`, `tmp`, `test-branch`, `foo`, numbers-only. Branches that survive into
   git history are read later — their names must be self-explanatory.
4. **If GitHub auto-names a branch** weirdly on a PR, rename it with `git branch -m` or
   `gh pr edit` before merge. Don't let auto-branches land in history.
5. **Worktrees:** same convention — `git worktree add ../matura-feat-mobile-solve feat/mobile-solve-flow`.

## Public-page approval gate — HARD RULE

Any change to **publicly-accessible** pages — content visible without authentication —
requires **explicit user approval before commit or push**. No exceptions, even for
typo fixes or "obvious" improvements.

**In scope (requires approval):**

- Landing page at `/` (`matura-app/src/app/page.tsx`)
- `/changelog` page (when it ships)
- Any future `/about`, `/faq`, `/tos`, `/privacy`, legal pages
- SEO metadata (`<title>`, `<meta description>`, OG tags, `robots.txt`, `sitemap.xml`)
- Favicon, social card images, any other public visual asset
- Any public marketing copy, tagline, CTA wording

**Workflow:**

0. **Audit** — run the draft through the brand-playbook rubric
   ([`docs/brand-playbook/00-landing-page-audit-checklist.md`](docs/brand-playbook/00-landing-page-audit-checklist.md))
   and for any UI surface through the UI rubric
   ([`matura-app/docs/design-reference/rules-ui-audit-checklist.md`](matura-app/docs/design-reference/rules-ui-audit-checklist.md)).
   Attach the score + worst-performing section to the proposal. **Do not
   propose copy/design without a score.** Brief additions (1-line CTA tweak,
   typo fix) can skip the full audit but must still pass the "must-pass floor"
   subset (checklist's bottom table).
1. **Propose** — paste the draft copy, show the proposed diff, or describe the design shift
2. **Wait** for explicit approval (`ok`, `zatwierdzam`, `commit`, etc) — on the actual content
3. **Ship** — only after approval, run `git add` + `git commit` + `git push`

**Why:** public content is read by people who are not in this repo. Typos, wrong
claims, or messaging drift are visible to the world and signal product immaturity.
Unlike internal code where "iterate in next deploy" is fine, the public-facing
accountability bar is higher. The user explicitly wants eyes on every public
character before it goes live. The audit step is what catches the *invisible*
problems — positioning drift, missing proof, empty stakes — that an eyeball review
doesn't surface because they're failures of absence, not presence.

**Out of scope (normal commit cadence applies):**

- Internal docs (`docs/*.md`, `CLAUDE.md`, ADRs, memory)
- Authenticated app routes (`/zadania`, `/solve/*`, `/task/*`, etc.)
- API routes, scraper code, grading logic, tests, infrastructure configs
- Pre-commit hooks, CI, `.claude/*` agent setup

**If unsure** whether a change is in-scope or out-of-scope: treat as in-scope and ask.

## Auth model — HARD RULE (see [ADR 0006](docs/adr/0006-sso-via-algoacademy-better-auth.md))

`matura-app` **does not perform authentication.** Login happens on
`algoacademy.pl` main. A shared HMAC-signed cookie scoped to
`.algoacademy.pl` carries `user_id` + `name` across every subdomain. Our
app reads the cookie, verifies its signature, and trusts the contents.

**Locked rules (`[HUMAN]` 2026-04-24):**

1. **Never add in-app login.** No `next-auth`, no `@auth/drizzle-adapter`,
   no password forms, no magic links, no OAuth flow in this repo.
   Proposing any of these without first superseding ADR 0006 = reject.
2. **Never create `users` rows for anonymous visitors.** Anon users have
   zero DB footprint. Only verified cookie holders get upserted via
   middleware.
3. **AI grading is login-gated, manual self-grade is not.** `/api/grade`
   returns 401 + redirect hint to `algoacademy.pl` login when the cookie
   is missing or invalid. Self-grade stays client-side in localStorage
   (current behaviour unchanged).
4. **`users.id` is whatever string the cookie ships** — `TEXT` column,
   never generated by this app. Cookie is source of truth.
5. **HMAC verification MUST precede any DB write keyed on `user_id`.**
   Fail-closed: unverifiable cookie → treat as anonymous. Never fail-open.
6. **Required env vars**: `ALGOACADEMY_AUTH_SECRET` (shared HMAC secret),
   `ALGOACADEMY_AUTH_COOKIE_NAME` (cookie name), `DATABASE_URL` (Postgres
   connection). All three must be set in Dokploy; missing any = app
   refuses to serve authed routes.

**Why:** `algoacademy.pl` main already owns identity. Duplicating auth in
subdomain apps = double-login UX, two sources of truth, drift. This ADR
decision is the permanent lock; revisit only by writing a superseding
ADR and getting `[HUMAN]` approval.

**In scope (covered by this rule):** any code touching `/api/grade`,
middleware, `users` table, session handling, redirect-to-login flows,
cookie parsing.

**Out of scope (normal flow applies):** anything client-side that
doesn't depend on user identity (task browser, self-grade UI, progress
widget reading localStorage).

### Dev-mode auth bypass (local only — see [dev-mode guide](docs/dev-mode-guide.md))

The hard rule above is for **production**. In local dev, `algoacademy.pl`
usually isn't running, so there is no cookie to verify. The app has a
built-in escape hatch:

- When `NODE_ENV !== "production"` **and** `DEV_MOCK_USER_EMAIL` is set in
  `matura-app/.env.local`, `getUser()` and `middleware.ts` skip the SSO
  cookie check and treat the request as logged-in with a fixed mock user
  (UUID `00000000-0000-0000-0000-000000000001`, email = whatever you set).
- When the env is empty or `NODE_ENV === "production"`, auth goes through
  the real SSO cookie path — zero behaviour change versus prod.

**Agent rules:**

1. **Don't "reinvent" the bypass.** No NextAuth, no env-based passwords,
   no hardcoded tokens. The mock already exists — use it.
2. **Don't remove the `NODE_ENV !== "production"` guard.** It's duplicated
   across `get-user.ts` + `middleware.ts` on purpose (defense-in-depth);
   don't DRY it into a shared helper.
3. **Don't extend the bypass to prod** (no "staging mock user", no
   "admin override"). If you think you need that, write an ADR first.
4. **When writing auth-touching code, test both paths** — mock on (dev
   ergonomics) AND mock off with real SSO running on `localhost:3000`
   (prod-parity). Both must work.

Full guide: [`docs/dev-mode-guide.md`](docs/dev-mode-guide.md) — env list,
guardrails, what the bypass covers vs what it doesn't (Stripe, Discord,
AI providers all still need real keys).

## Observability — HARD RULE (see [ADR 0008](docs/adr/0008-observability-postgres-only.md))

All failure paths, edge cases, and suspicious behaviour get recorded as
rows in the Postgres `events` table. **That is the entire observability
stack.** Read the audit trail via Drizzle Gateway SQL.

**Locked rules (`[HUMAN]` 2026-04-25):**

1. **No Sentry / Datadog / New Relic / any external APM.** Not even a
   "free tier, just in case". If an agent proposes adding one, reject
   and point here unless the user explicitly overrides.
2. **No cron jobs watching `events` to fire alerts.** Pull-model only —
   we query the table when we want to know what's happening.
3. **No Discord webhook used for monitoring.** The existing
   `DISCORD_WEBHOOK_URL` is for **user-initiated** product features
   (feedback widget, "zgłoś błąd") — keep that. Using the same webhook
   (or any other) for automated error alerts is forbidden.
4. **No email / Slack / PagerDuty alerting.**
5. **No Grafana / Metabase / custom dashboards** — SQL via Drizzle
   Gateway is the read path.

**The one and only logging primitive:** `safeLogEvent(type, userId,
payload)` from [`matura-app/src/lib/events.ts`](matura-app/src/lib/events.ts).
Every API route uses it. It never awaits, never throws (console.error
fallback if DB is down).

**Sensitive-data policy for payloads:** NEVER log raw `photoDataUrl` /
`photoBase64` / `studentText` (student PII), email / name / imageUrl,
env var VALUES (only `Boolean(process.env.X)`), cookies, authorization
headers, prompt text from AI providers. Read the banner comment at the
top of `src/lib/events.ts` before adding new fields.

**Revisit conditions** listed in ADR 0008 — do not supersede this rule
without explicit `[HUMAN]` sign-off.

## Daily development log

[`docs/changelog-daily.md`](docs/changelog-daily.md) is the project's day-by-day prose log
— one entry per productive day, format **`## YYYY-MM-DD — <outcomes>` + one sentence of
context**. No bullets. No commit hashes. Purpose: glance-back view of "co się zmieniło w
ostatnim tygodniu" without reading `git log`. Header carries 80% of the info, sentence
is insurance against "what was that multi-path fix about" three months later.

**Agent rule:** at the end of any session that produced meaningful commits (fixes,
features, docs beyond typos) — read the day's commits, prepend a new entry to the *top*
of `docs/changelog-daily.md`, commit it together with (or immediately after) the final
work commit. One entry per date — if today's entry already exists, *edit* it to fold in
the new work; never create a second entry for the same date.

**Writing style:** header lists 2-4 concrete outcomes comma-separated (numbers when they
matter — "48 task audit fix", "49 geometry blind-spot"); sentence gives half-sentence
context per outcome separated by semicolons. Result, not effort. No commit subjects
verbatim — the file is for scanning with eyes, not for archeology.

Skip the update for: typo-only commits, CI noise, revert-of-revert loops, or sessions
that produced zero user-facing or developer-facing change.

**The repo has pre-commit hooks** (`.pre-commit-config.yaml`) that mirror CI. They run
automatically on `git commit` and block bad commits before they reach `main`. The hook chain:

- **scraper:** `ruff check --fix` + `ruff format` + `mypy` + `pytest` (only if Python files changed)
- **app:** `eslint` + `tsc --noEmit` + `vitest` (only if app files changed)

**Hard rules:**

1. **Never bypass the pre-commit hook.** Forbidden flags: `--no-verify`, `-n`, `SKIP=...`.
   If a hook fails, fix the underlying problem; do not commit broken code "to fix later".
2. **If pre-commit auto-fixes files** (ruff `--fix` modifies imports, formatting, etc.), stage
   the fixes (`git add -u`) and re-commit in the same logical commit.
3. **If pre-commit isn't installed yet** (fresh checkout), run the setup protocol above first.
   Do not commit without it; CI will catch failures and waste a round-trip.
4. **CI also runs `npm run build`** — pre-commit skips this for speed. If you change Next.js
   config, server components, or anything build-sensitive, run `npm run build` manually before
   pushing to avoid CI failures the local hook can't catch.

## Quick commands

```bash
# Scraper
cd matura-scraper
uv run matura-scraper run --all --level ALL   # regenerate all task JSON
uv run pytest                                  # tests (55 passing)
uv run ruff format --check --no-cache src/ tests/ && uv run ruff check --no-cache src/ tests/
uv run python -m mypy --no-incremental src/    # type check

# App
cd matura-app
npm run sync-data       # copy task JSON from scraper → app
npm run dev             # dev server on localhost:3000
npm run build           # production build (auto-syncs data via prebuild)
npx tsc --noEmit        # type check
npm run lint            # eslint

# App verification (run before finishing any app work)
cd matura-app && npx tsc --noEmit && npm run lint && npm run build
```

## Preferred Codex skills

Use the installed local skills before searching for more.

- **App work:** `next-best-practices`, `vercel-react-best-practices`, `frontend-design`,
  `playwright`, `webapp-testing`, `web-design-guidelines`
- **Scraper work:** `modern-python`, `pdf`, `property-based-testing`
- **API integration:** `openai-docs` when the grading flow uses OpenAI APIs
- **Conditional Next.js work:** `next-cache-components` only if `cacheComponents` is explicitly
  enabled in `matura-app/next.config.ts` (it is not enabled right now)

## Timeline & priorities

- **Market window:** May 2026 matura exam season. Students panic-study in the final 2–4 weeks,
  so the product must be live, phone-usable, and grading reliably **before late April**.
- **Shipped:** task browser (541 tasks, filter/sort/search); **AI grading flow** (Gemini
  preferred, OpenAI fallback, structured output) — acquisition killer feature; **progress
  tracking** (attempt history, per-tag progress on home page, score badges, worst-score sort,
  not-attempted filter, Elo adaptive next-task) — retention killer feature, co-equal with
  grading; S0/S1 extractor fixes from the 2026-04-20 data audit (commit `a44578c`); grading
  eval harness (`npm run eval:grading`).
- **Still on the pre-launch critical path:**
  - **Self-hosted deploy on Dokploy** (Docker, not Vercel) with API keys wired in — nothing
    else matters if students can't reach it. See
    [docs/deployment-roadmap.md](docs/deployment-roadmap.md) Phase 1. Needs a Dockerfile
    (Next.js standalone output).
  - **OpenRouter migration** for LLM calls (Phase 1b in the roadmap). Collapses the current
    direct-Gemini + direct-OpenAI dual path behind a single OpenAI-compatible client at
    `https://openrouter.ai/api/v1`. Cheapest-good-enough model picked via the eval harness.
    Can land in parallel with deploy.
  - **Landing page** with free-try CTA into the task browser (copy is in commit `8beb85c`).
  - **Geometry figure crops → multimodal grading** (Phase 1B). 49 geometry tasks (32% of the
    geometry corpus) are currently graded blind without the figure — trust-killer for real
    students. See
    [matura-scraper/docs/DATA_AUDIT_2026-04-20.md](matura-scraper/docs/DATA_AUDIT_2026-04-20.md) §7.
  - **Cost-efficiency eval pass** across OpenRouter-routed candidates (`google/gemini-2.5-flash`,
    `google/gemini-2.5-pro`, `openai/gpt-5-mini`, `anthropic/claude-haiku-4-5`) via the eval
    harness to pick the cheapest model holding ≥90% human-agreement (real users = real API
    bills).
  - **E2E verification with real keys** on a varied fixture set.
  - **Launch-readiness operational essentials** (see
    [docs/launch-readiness.md](docs/launch-readiness.md)): monitoring (Sentry + Plausible +
    anonymized grading-call logs), one visible contact channel with <1h response promise,
    kill switch + per-IP rate limit on `/api/grade`, staging Dokploy env, visible
    `/changelog`. These are pre-launch blockers, not "nice to have" — without them
    post-launch firefighting becomes un-survivable.
- **Post-launch (during/after market window):** Google OAuth + Supabase migration, teacher
  dashboard, Stripe paywall on `/api/grade`. See
  [docs/deployment-roadmap.md](docs/deployment-roadmap.md) Phases 2–4.

## Killer feature

CKE zasady oceniania contain per-task grading rubrics with exact point breakdowns, partial credit
conditions, common errors, and alternative solutions. This is a ready-made prompt for multimodal LLMs.

**Workflow:** student photo of handwritten solution → OpenAI Responses API → graded using
`grading_rubric` as the grading prompt → structured feedback with points.

Every task already has `grading_rubric` populated. The app now has the upload + API call + display
path; remaining work is refinement and the Phase 3-lite history/study layer.

## Key decisions

- **Tagging is deterministic** — CKE codes → `(mega_tag, sub_tag)` via static lookup, zero ML
- **25 sub-tags across 4 mega-tags** — Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna
- **Difficulty formula locked** — logit transform of CKE solve rate, PP/PR not directly comparable
- **No database until multi-user** — JSON files for tasks, localStorage for grading results
- **Polish language** in user-facing text, English in code/comments
- **Mobile-first** — students use phones
