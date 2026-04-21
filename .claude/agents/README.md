# Project subagents

Specialized agents with scoped tools and project-specific knowledge. Each one has its
**own context window** when invoked — only its final message returns to the main session.
Use them to keep the main conversation focused on decisions, not on implementation detail.

## How to invoke

From the main agent, call the `Task` tool with `subagent_type: <name>`:

```
Task({
  description: "short task",
  subagent_type: "ai-engineer",
  prompt: "self-contained brief — agent has no conversation history"
})
```

The prompt must be self-contained: the subagent hasn't seen the chat.

## Agents

| Agent | Use for | Avoid for |
|---|---|---|
| `ai-engineer` | Grading flow, prompt engineering, eval harness, multimodal, OpenRouter migration, model selection, cost/accuracy | UI work, infra deploys, product strategy |
| `infra-engineer` | Dockerfile, Dokploy deploy, env/secrets, Sentry/Plausible, rate limit, kill switch, CI, Postgres migration, pre-commit | Prompt tuning, design, copy |
| `product-founder` | Launch strategy, scope cuts, landing copy, pricing, fix-before-launch vs ship-and-iterate, feature prioritization | Code changes |
| `design-ux` | Visual craft — typography, color, distinctive aesthetics, CWV, a11y | Flow decisions, microcopy |
| `product-designer` | Flow / interaction / information architecture, "don't make me think," microcopy (PL), empty/loading/error/success states, friction audits | Visual polish (hand off to `design-ux`) |
| `observability-engineer` | Sentry, structured logging, Plausible events, grading-call logs, dashboards, alerts, cost visibility, incident postmortems | Deploys (→ `infra-engineer`) |
| `security-auditor` | Pre-launch audits, `/api/grade` abuse surface, prompt injection, image upload risks, GDPR/RODO, secrets leakage, dependency CVEs | Building features (audits the work, not the author) |
| `scraper-engineer` | `matura-scraper/**` — PDF extraction, CKE codes, taxonomy, JSON schema, figure crops for multimodal, pipeline CLI | App-side TS/React code |
| `qa-engineer` | E2E / integration tests (Playwright), critical-path coverage, mobile-viewport specs, regression suite, flakiness hunts | Unit tests (author's job) |

## Parallelism

Independent tasks go in one message with multiple Task calls. Example:

- `infra-engineer` drafts the Dockerfile
- `design-ux` polishes the landing hero
- both run in parallel, main session continues

## Context discipline

If a subagent needs to read 40 files to answer, that's fine — those reads live in **its**
context, not yours. You get back the final summary only.

Don't invoke a subagent for tasks the main agent can do in one or two tool calls. Overhead
isn't free: you pay for the subagent's system prompt and its own tool-call cycle.

## Editing an agent

Edit the `.md` file directly. Changes take effect on the next invocation. Keep system
prompts focused — bloated prompts eat the subagent's context budget before it starts.
