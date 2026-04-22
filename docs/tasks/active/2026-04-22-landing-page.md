---
id: 2026-04-22-landing-page
status: active
priority: P0
created: 2026-04-22
updated: 2026-04-22
blocks: [launch]
blocked-by: [dokploy-dockerfile]
owner: —
---

# Landing page — free-try CTA into task browser

## Cel
`/` serves a landing page optimised for "panic-study student on phone, 11pm"
— clear value prop in first 1.5s, one CTA into the task browser, no auth
wall. Meets Core Web Vitals on 3G-equivalent. Passes the brand-playbook
audit ([docs/brand-playbook/00-landing-page-audit-checklist.md](../../brand-playbook/00-landing-page-audit-checklist.md)).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Without a landing page the only entry point is `/zadania`, which drops a
cold user into a dense grid with no explanation. The page is the
acquisition funnel and the first moment of trust. Copy already exists at
[docs/landing-copy.md](../../landing-copy.md) — needs wiring + visual
polish. Public-page changes are **approval-gated** by CLAUDE.md — the
final copy/design must be explicitly approved by the user before any
commit/push lands on main.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. Landing copy exists at
  `docs/landing-copy.md`; rendered page may be partial (recent UI-redesign
  branch touched it). Inventory first.

## Edge cases / gotchas odkryte podczas pracy
- **Public-page approval gate is HARD**: see CLAUDE.md "Public-page approval
  gate — HARD RULE". Never commit/push landing-page changes without the user
  OK'ing the exact copy + visuals in-chat first. Typo-only fixes skip the
  full audit but must still pass the "must-pass floor" subset.
- Brand playbook scoring rubric is at
  `docs/brand-playbook/00-landing-page-audit-checklist.md` — run it BEFORE
  proposing, attach score + worst-section to the proposal.
- Polish language everywhere in UX copy (see
  [docs/adr/0004-product-for-students-not-solo-prep.md](../../adr/0004-product-for-students-not-solo-prep.md)).
- Mobile-first: design for 375px width, then scale up. Don't let a desktop
  mock sneak in without a phone sanity check.

## Decyzje podjęte w trakcie (inline)
- (none yet)

## Acceptance criteria
- [ ] `/` renders the new landing page (not the default placeholder)
- [ ] Brand playbook audit score attached to the PR/commit description,
      score floor met
- [ ] LCP < 2.5s on 3G mobile (Lighthouse)
- [ ] One primary CTA → `/zadania`
- [ ] Countdown / social proof / proof-of-work elements per
      `docs/landing-copy.md`
- [ ] Polish copy, no untranslated strings
- [ ] User (devs@algoacademy.pl) has explicitly approved the final copy +
      visual state in-chat BEFORE the commit lands on main
- [ ] Meta tags + OG image set (also approval-gated)

## Next concrete step (if I walked away right now)
1. Read `docs/landing-copy.md` top-to-bottom to see the current agreed copy.
2. Inventory current `matura-app/src/app/page.tsx` — what's there today.
3. Before writing any pixels, run the brand-playbook audit on a *draft*
   of the new page (even a text outline) and put the score at the top
   of the PR draft.
4. Propose the copy + wireframe in-chat and wait for user approval before
   any commit.

## Open questions / needs user input
- Is `docs/landing-copy.md` still the canonical copy, or has the user
  revised it elsewhere (Slack, email, Notion)?
- Countdown target date: "until matura 2026" (fixed) or a rolling "days
  until next exam"? Affects whether the component fetches / hardcodes.
- Desired first-fold: proof-driven (logos, stats) or emotion-driven
  (stakes, promise)? Landing-copy.md may already answer this.

## Research / sources actually used
- [docs/landing-copy.md](../../landing-copy.md)
- [docs/brand-playbook/](../../brand-playbook/) — especially
  `00-landing-page-audit-checklist.md`
- CLAUDE.md "Public-page approval gate — HARD RULE"
