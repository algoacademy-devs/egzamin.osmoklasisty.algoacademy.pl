# matura-app

Next.js 16 web app for the matura matematyka trainer. Part of the `matura` monorepo; consumes
structured task JSON from the sibling `matura-scraper/` pipeline.

- **Agent-facing project instructions:** [`./CLAUDE.md`](./CLAUDE.md) — tech stack, conventions,
  shipped phases, remaining pre-launch work.
- **Visual system spec:** [`./docs/superpowers/specs/2026-04-16-pass-d-visual-system-design.md`](./docs/superpowers/specs/2026-04-16-pass-d-visual-system-design.md)
- **Grading flow architecture:** [`./docs/GRADING_FLOW.md`](./docs/GRADING_FLOW.md)
- **Algorithms (Elo, adaptive task selection, localStorage schema):** [`./docs/ALGORITHMS.md`](./docs/ALGORITHMS.md)
- **Deployment:** [`../docs/deployment-roadmap.md`](../docs/deployment-roadmap.md) — self-hosted
  Dokploy (Docker), **not** Vercel. See ADR 0003.

## Local dev

```bash
npm install
npm run sync-data    # copy task JSON from ../matura-scraper/data/processed/matura
npm run dev          # http://localhost:3000
```

Grading requires `GEMINI_API_KEY` and/or `OPENAI_API_KEY` in `.env.local`. After the OpenRouter
migration (ADR 0003 Phase 1b), this becomes `OPENROUTER_API_KEY`.

## Verify before shipping

```bash
npx tsc --noEmit && npm run lint && npm run build
```

## Grading evals

```bash
npm run eval:grading              # run current provider on evals/grading/golden.json
npm run eval:grading:compare      # diff previous vs latest run
```
