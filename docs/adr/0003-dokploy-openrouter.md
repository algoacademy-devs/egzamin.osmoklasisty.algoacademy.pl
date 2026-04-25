# ADR 0003 — Self-host on Dokploy + route LLM calls through OpenRouter

**Date:** 2026-04-21
**Status:** Partially **SUPERSEDED** by [ADR 0009](0009-openai-direct-only.md) on 2026-04-25 — OpenRouter half only; Dokploy deploy half remains valid (see `docs/tasks/active/2026-04-22-dokploy-dockerfile.md`)
**Supersedes:** partial — supersedes the Vercel-first framing in earlier `docs/deployment-roadmap.md` Phase 1 and the direct-SDK wiring in `matura-app/src/lib/grading.ts`
**Superseded by:** partially by [ADR 0009](0009-openai-direct-only.md) (OpenRouter half only)

## Context

`docs/deployment-roadmap.md` originally had Vercel as the Phase 1 target and a direct
Gemini (preferred) + OpenAI (fallback) wiring in the grading code. Two reasons to change:

1. **Hosting.** Vercel's pricing scales per-seat and per-GB of bandwidth once the product
   has real students. We already have a server running Dokploy (Docker-based PaaS with
   Traefik + Let's Encrypt built in). Self-hosting costs are flat and we keep full control
   over runtime, egress, and data residency.
2. **LLM provider.** The current dual-provider code doubles the SDK surface, duplicates the
   structured-output plumbing, and complicates the cost-efficiency eval pass because every
   candidate model is a different integration. OpenRouter exposes an OpenAI-compatible chat
   completions endpoint across Google, OpenAI, Anthropic, and open-weight models under one
   key, one billing surface, and one client SDK. Swapping models based on eval results
   becomes a config change rather than a code change.

## Decision

- **Hosting target:** self-hosted **Dokploy**, containerised via a Dockerfile using Next.js
  standalone output. Not Vercel. Traefik handles TLS (Let's Encrypt) and routing.
- **LLM routing:** all grading calls go through **OpenRouter**
  (`https://openrouter.ai/api/v1`) with the existing `openai` SDK reconfigured
  (`baseURL`, `apiKey: OPENROUTER_API_KEY`). Not direct Gemini/OpenAI SDKs.
- **Cost-efficiency eval candidates** are specified as OpenRouter model IDs
  (`google/gemini-2.5-flash`, `google/gemini-2.5-pro`, `openai/gpt-5-mini`,
  `anthropic/claude-haiku-4-5`, etc.), not direct-SDK model IDs.

## Consequences

- `docs/deployment-roadmap.md` Phase 1 rewritten around Dockerfile + Dokploy. New Phase 1b
  added for the OpenRouter migration. Roadmap decisions section rewritten.
- Root `CLAUDE.md`, `matura-app/CLAUDE.md`, and `docs/product-vision.md` pre-launch punch
  lists updated to reference Dokploy + OpenRouter, not Vercel + direct SDKs.
- Implementation prerequisites for Phase 1:
  - Add `output: "standalone"` to `matura-app/next.config.ts`.
  - Write a multi-stage Dockerfile (deps → build → runtime).
  - Confirm the Dokploy target server has capacity and network reachability.
- Implementation prerequisites for Phase 1b:
  - Add `OPENROUTER_API_KEY` (+ optional `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`) to
    `.env.local` and Dokploy env config.
  - Collapse `src/lib/grading.ts` dual-provider code once the eval set shows at-parity
    responses via OpenRouter.
  - Confirm multimodal support on the chosen default model (needed for Phase 1B geometry
    figure crops).
- `docs/CONSTANTS.md` should eventually register the OpenRouter env var names and default
  model once the migration lands; deferring until the PR so the values reflect reality.

## Notes

This ADR is prospective — neither the Dockerfile nor the OpenRouter wiring exists yet.
Purpose is to prevent any new infra/grading work from being written against the old
Vercel + direct-SDK assumption between now and the migration PR.

Related memory entry: `~/.claude/.../memory/project_infra_direction.md`.
