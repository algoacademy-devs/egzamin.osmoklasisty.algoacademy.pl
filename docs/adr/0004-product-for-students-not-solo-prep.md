# ADR 0004 — Reframe project as a product for matura students, not solo exam prep

**Date:** 2026-04-21
**Status:** Accepted
**Supersedes:** n/a
**Superseded by:** n/a

## Context

The root `CLAUDE.md` opened with *"Adaptive learning platform for Polish matura matematyka
exam prep. Single user (the repo owner) preparing for May 2026 matura."* Several downstream
docs (`matura-scraper/docs/APP_PLAN.md`, `docs/product-vision.md`, `matura-app/CLAUDE.md`)
inherited the same framing: pre-exam / post-exam, "user's matura matematyka in May 2026",
"single-user pre-MVP".

This framing is wrong and has caused repeat errors. The repo owner is the **builder**, not
the **user**. The product is built for Polish matura matematyka students preparing for the
May 2026 exam. "Single-user" was an infra statement (no auth, no DB, localStorage only), not
a product statement. Agents reading the docs fresh have consistently concluded the scope
should optimise for the owner's personal score; the owner pushed back on this.

## Decision

Reframe all docs to the product lens:

- **"May 2026 matura"** is the **market window**, not a personal deadline. Students
  panic-study from late April, so the product has to be live, phone-usable, and grading
  reliably by then.
- **"Pre-exam / post-exam"** split becomes **"pre-launch / post-launch"**. What was called
  post-exam (Vercel deploy, landing, Google OAuth + Supabase, teacher dashboard, Stripe) now
  sits on or immediately after the pre-launch critical path, because capturing student
  demand in April–May requires all of it.
- **"Single-user"** still describes today's infra (no auth, localStorage, localhost only)
  but is explicitly not a statement about target audience.

## Consequences

- Pre-launch critical path is: deploy → landing → cheapest-good-enough grading model →
  geometry figure crops → E2E verification with real keys. Post-launch: OAuth, DB,
  dashboard, payments.
- `CLAUDE.md` files at all three levels (root, `matura-scraper/`, `matura-app/`) updated
  2026-04-21 to reflect this.
- `matura-scraper/docs/APP_PLAN.md`, `matura-scraper/docs/IMPLEMENTATION_STATUS.md`,
  `docs/product-vision.md` dates and framing updated in the same sweep.
- `matura-scraper/docs/DATA_AUDIT_2026-04-20.md` §2–§4 and §6 stamped as resolved in
  `a44578c` so the next agent doesn't redo the S0/S1 classifier fixes.
- ADR 0001 ("Abandoning multi-subject") remains accurate as a historical record — the
  *decision* to drop physics stands regardless of framing. The "user's matura matematyka in
  May 2026" phrasing in its Context section is left untouched to preserve the historical
  record; read through this ADR for current framing.

## Notes

Agent memory entry `~/.claude/.../memory/project_nature.md` also records this so fresh
sessions without this ADR in their context still pick up the correct framing.
