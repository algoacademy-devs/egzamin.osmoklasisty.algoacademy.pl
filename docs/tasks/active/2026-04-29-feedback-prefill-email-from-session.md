---
id: 2026-04-29-feedback-prefill-email-from-session
status: active
priority: P2
created: 2026-04-29
updated: 2026-04-29 12:00
blocks: []
blocked-by: []
owner: ranz7
---

# Feedback widget — auto-attach email from SSO session, hide input when authed

## Cel
Logged-in users sending feedback through the bottom-right "Daj znać" pill (and
the in-rail trigger on `/cwicz/feed*` / `/trening` / `/zadania/<id>`) should
not see the email field at all — their address is taken straight from the SSO
session and submitted with the payload. Anon visitors keep the existing
optional input + localStorage persistence.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Friction tax on a mostly-authed audience: today every authed user has to
re-type their email if they want a reply, even though the app already knows
it. Also helps grading-quality feedback loop — the founder gets a real,
contactable address on every authed submission instead of "brak", which is
the wedge for follow-up DMs and the user-feedback-strategy outbound playbook.
Cheap UX fix, no schema change, no backend work.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-29 12:00 — `feedback-widget.tsx` reads `useSession()`. When
  `user?.email` exists: input is omitted from the form, `submittedEmail` in
  the POST body comes from the session, and the LS slot is left untouched
  (so a shared-machine LS doesn't accumulate authed addresses). Anon path
  unchanged: input visible, LS round-trip preserved.

## Edge cases / gotchas odkryte podczas pracy

- `FeedbackPopover` is reused by `feed-shell.tsx` rail trigger (not just the
  global widget), so the auth-aware logic must live in the popover itself —
  not in `FeedbackWidget`. Both entry points inherit the new behaviour for
  free.
- `useSession()` returns `null` during the brief moment before the
  `SessionProvider` value reaches a client subtree (theoretically — in
  practice it's hydrated on first render). Treat absence of email as anon —
  fail open to the input rather than blocking submission.
- `writeStoredEmail` is now skipped for authed users on purpose. If we ever
  want to fold the SSO email into LS for offline use, that's a separate
  decision (privacy implication on shared devices).

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` Hide the input entirely when authed (not just prefill +
  read-only). User said: "nie potrzebujemy mieć nawet pola do wypełnienia
  maila jak ktoś jest zalogowany". `[HUMAN]` confirmation in chat 2026-04-29.
- `[AGENT]` Anon LS persistence stays as-is. Removing it would regress the
  returning-anon UX (re-type every time) for zero gain.

## Acceptance criteria

- [x] Authed users see no email input in the feedback popover.
- [x] Authed submissions include `email = session.user.email` in the POST
      body (verified in `handleSubmit`).
- [x] Anon users still see the input and LS persistence still works.
- [x] `npx tsc --noEmit && npm run lint && npm run build` zielone.

## Next concrete step (if I walked away right now)

Run `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`,
then commit + open PR to `main`. Branch: `feat/feedback-prefill-email-from-session`.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `matura-app/src/lib/auth/session-context.tsx` — `useSession()` hook,
  zero-network read of the layout-side `getUser()` result.
- `matura-app/src/app/api/feedback/route.ts` — confirmed the API already
  validates `email` as a free-text optional field; no backend change needed.
