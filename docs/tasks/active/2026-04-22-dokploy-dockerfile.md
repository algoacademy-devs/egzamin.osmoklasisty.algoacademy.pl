---
id: 2026-04-22-dokploy-dockerfile
status: active
priority: P0
created: 2026-04-22
updated: 2026-04-22
blocks: [launch, landing-page, e2e-verification]
blocked-by: []
owner: —
---

# Dokploy deploy — Dockerfile + standalone Next.js build

## Cel
`matura-app` builds into a single Docker image (<250 MB) that Dokploy can
run. Image serves the app on port 3000 and includes everything the grading
flow needs (no missing native deps, no missing `public/`). End-state is a
working preview URL behind our Dokploy host.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Market window = **May 2026 matura exam**, panic-study peak late April →
the app must be reachable on phones weeks before that. Everything else is
irrelevant if students can't load the URL. Hosting target is **Dokploy
(self-host, Docker)**, not Vercel — see
[docs/adr/0003-dokploy-openrouter.md](../../adr/0003-dokploy-openrouter.md).
This task is the first gate — `feat/openrouter-migration`, landing, and
E2E all assume we can push a container.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. Root-level `Dockerfile` already exists
  on main (a recent commit added one) — inventory + verify that it matches
  the Dokploy + standalone-build shape before writing anything new.

## Edge cases / gotchas odkryte podczas pracy
_Seed the next agent — these are known pitfalls from prior research, not
yet hit in THIS task but documented so we don't re-learn them on-site._

- Next.js standalone output does NOT copy `public/` into
  `.next/standalone/public/` — need an explicit `COPY` in the Dockerfile.
  Same applies to `.next/static`.
- `sharp` (image optimiser) requires native bindings. In a multistage
  alpine build those can get dropped — may need `apk add vips-dev` in
  the final stage, or switch to slim Debian base.
- Grading route uses `openai` SDK; ensure Node >= 20 in the runtime stage
  (not 18) to match the app's runtime requirement.
- Dokploy expects the container to listen on `PORT` env var, not a
  hard-coded 3000. Pass through `-e PORT=3000` or respect `process.env.PORT`
  in `next start`.

## Decyzje podjęte w trakcie (inline)
- (none yet — first decision to make: alpine vs. debian-slim base, and
  whether to consolidate the root-level Dockerfile vs. `matura-app/Dockerfile`)

## Acceptance criteria
- [ ] `matura-app/next.config.ts` has `output: 'standalone'`
- [ ] Root or `matura-app/Dockerfile` verified multi-stage, final image <250 MB
- [ ] `docker build -t matura-app .` passes locally (clean checkout)
- [ ] `docker run --env-file .env.local -p 3000:3000 matura-app` serves `/`
- [ ] Grading route works end-to-end inside the container (fixture photo
      upload → structured response)
- [ ] Image runs on Dokploy staging, served over TLS via Traefik
- [ ] `.dockerignore` excludes `node_modules`, `.next`, `.env*`, test fixtures

## Next concrete step (if I walked away right now)
1. Read the existing root-level `Dockerfile` + `.dockerignore` on main
   (added recently) — figure out if it targets `matura-app` correctly or
   if it's a placeholder.
2. Open `matura-app/next.config.ts` — verify `output: 'standalone'` is
   set. If not, add it.
3. `docker build` locally and measure size.

## Open questions / needs user input
- Dokploy project already provisioned? If yes, what's the hostname pattern
  we'll use for staging vs. prod?
- Is there an existing `.env.production` template in Dokploy, or do we
  upload env vars via its UI per deploy?
- Node 20-alpine vs. node:20-slim (debian) — any preference?

## Research / sources actually used
- [docs/deployment-roadmap.md](../../deployment-roadmap.md) §Phase 1
- [docs/adr/0003-dokploy-openrouter.md](../../adr/0003-dokploy-openrouter.md)
