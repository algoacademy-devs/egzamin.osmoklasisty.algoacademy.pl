# ADR 0008 — Observability via Postgres `events` table only

**Date:** 2026-04-25
**Status:** Accepted `[HUMAN]`
**Supersedes:** n/a
**Superseded by:** n/a

## Context

matura-app needs to observe its own failures — AI grading errors, Stripe
webhook issues, DB connection problems, auth edge cases. Standard industry
options: Sentry / Datadog / New Relic / Grafana + Loki / custom Discord
webhook alerts / email alerts, etc.

CEO directive on 2026-04-25 (verbatim):

> "wgl dostalismy takie polecenie ze nie robimy crona na webhooki na
> discorda tylko po prostu piszemy do events i sobie sprawdzamy w db co
> sie dzieje"

Rationale behind the directive:

1. **Shipping speed** — pre-launch (May 2026 window), every extra
   integration is a distraction. Adding Sentry means keys, quotas,
   source-maps, DSN env vars, SDK updates over time.
2. **Zero vendor lock-in** — Postgres is already self-hosted on Dokploy.
   Events are ours. No "what do we do when Sentry price doubles" problem.
3. **Single source of truth** — everything business-relevant (users,
   attempts, payments) lives in Postgres. Put failures there too so the
   whole story is one SQL query away.
4. **Alert fatigue prevention** — automated alerts tend to flood Slack/
   Discord with noise. We prefer pull-model: query when we want to know.

## Decision

**Observability = INSERT rows into the `events` table via `safeLogEvent`
(src/lib/events.ts). Nothing else.**

Locked rules:

1. **No Sentry / Datadog / New Relic / any external APM.**
2. **No cron jobs that watch `events` and fire alerts.**
3. **No Discord webhook used for monitoring.** The feedback widget's
   Discord webhook (`DISCORD_WEBHOOK_URL`, used by `/api/feedback` and
   `/api/grading-dispute`) is a **user-initiated product feature** — the
   user clicks "feedback" / "zgłoś błąd", we forward to our Discord so a
   human reads it. This is allowed and remains. Using the same pattern
   for monitoring (e.g. "cron checks events, pings Discord on spike") is
   what's forbidden.
4. **No email alerts, no Slack integrations, no PagerDuty.**
5. **No Grafana / Metabase / custom dashboard** — reading is via Drizzle
   Gateway SQL directly.

When we want to know "what's breaking in prod right now":

```sql
SELECT created_at, type, payload->>'error' as error,
       payload->>'route' as route, user_id
FROM events
WHERE created_at > NOW() - INTERVAL '1 hour'
  AND type NOT IN ('grading.requested', 'grading.succeeded',
                    'attempt.saved_from_client', 'stripe.checkout.created',
                    'attempts.fetched_anon')
ORDER BY created_at DESC;
```

## Consequences

**Accepted tradeoffs:**

- **No automatic alerting.** If prod is on fire at 3am, nobody gets
  paged. Detection happens when we manually check the table or a user
  reports via the feedback widget. This is a product-stage tradeoff:
  solo / small team, no 24/7 coverage, no SLA with end users yet.
- **No auto-grouping** of identical stack traces. We group manually via
  `type` + optional `payload->>'error'` WHERE clauses.
- **No source maps** for client-side errors. Client errors that reach
  the server are logged via request context; pure client-side JS crashes
  are flagged in the feedback widget's auto-context (breadcrumb, JS
  errors) if the user submits feedback.
- **No performance monitoring** (p95 latency, slow queries). We added
  `duration_ms` to `grading.succeeded` payload so basic queries are
  possible, but no automatic flagging.

**Protected benefits:**

- Zero extra vendor, zero extra env var, zero ongoing integration maintenance.
- Entire failure history queryable with SQL, JOINable with users /
  attempts / payments tables.
- GDPR / data residency trivial — it's our own Dokploy Postgres.

## Revisit conditions

This ADR should be reconsidered (and superseded by a new ADR) only
when ANY of the following becomes true:

- First production incident we would have caught N-hours earlier if we
  had automatic alerts (measure the gap → if > acceptable, revisit).
- Event volume exceeds what we can reasonably skim manually — e.g. > 5k
  error events/day at steady state.
- Team grows to 3+ engineers and we need shared dashboards.
- Business-hours coverage becomes a product-stage concern (post-launch).

Until then: **if an agent / engineer proposes adding monitoring,
alerting, or external observability — point them to this ADR and get
explicit `[HUMAN]` override.**

## Implementation pointers

- Emitter: [`matura-app/src/lib/events.ts`](../../matura-app/src/lib/events.ts) — `safeLogEvent`, `requestContext`, `errorPayload`.
- Storage: `events` table in `matura-app/src/db/schema.ts` (4th table of
  V1 schema; indexes on user+time, type+time, created_at, GIN on payload
  + idempotency_key unique for Stripe retry dedup).
- Read access: Drizzle Gateway admin UI at `db.algoacademy.pl`.
- Sensitive-data policy for payloads: see header banner in `src/lib/events.ts`.
