---
id: 2026-04-29-landing-redirect-to-zadania
status: done
priority: P1
created: 2026-04-29
updated: 2026-04-29
blocks: []
blocked-by: []
owner: devs@algoacademy.pl
---

# Logged-in `/` redirects to `/zadania` (Baza zadań), not `/trening`

## Cel
Authed user landing on `/` lands in Baza zadań (`/zadania`), not the
endless feed (`/trening`).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
`[HUMAN]` 2026-04-29 — CEO request. Default landing for returning users
should be the task browser (Baza zadań), where they pick what to study.
The endless feed (`/trening`) is one mode among several, not the
default surface. Sending users straight to it on every visit overrides
their intent and makes navigation feel narrower than it is.

## Stan pracy
- 2026-04-29 — `matura-app/src/middleware.ts:176` flipped from
  `/trening` → `/zadania`. Only the redirect target changed; the
  session-check + dev-mock branches above it untouched. tsc/lint/build
  green pre-commit.

## Edge cases / gotchas
- Anonymous users still see the public landing page at `/` — only
  `isLoggedIn` branch was modified.
- `/` redirect runs middleware-side, before page render — preserves
  the existing UX (no flash of landing for authed users).

## Decyzje podjęte w trakcie
- `[HUMAN]` Default authed landing = `/zadania` (Baza zadań), not
  `/trening`. Endless feed remains accessible from nav, just isn't
  the default destination after login.

## Next concrete step
Merge.
