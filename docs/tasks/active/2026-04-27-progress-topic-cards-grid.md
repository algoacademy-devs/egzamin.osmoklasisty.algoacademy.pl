---
id: 2026-04-27-progress-topic-cards-grid
status: done
priority: P2
created: 2026-04-27
updated: 2026-04-27 00:00
blocks: []
blocked-by: []
owner: —
---

# Progress "Wg tematu" — sub-tag cards layout as auto-fill grid

## Cel
Sub-tag cards (articles in ProgressTracker) use CSS auto-fill grid so they pack as many
columns as fit with a sensible min-width, and stretch to fill the row.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Founder feedback: cards should sit side by side on wider screens, not always full-width
stacked. More content visible at a glance → better progress review on tablet/desktop.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 — `div.space-y-3` around sub-tag articles changed to
  `grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-3`. TypeScript: clean.

## Edge cases / gotchas odkryte podczas pracy

- Task tile strip inside each card already uses its own auto-fill grid (`minmax(6.5rem,1fr)`),
  so it adapts correctly as card width changes — no inner layout change needed.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` min-width 17rem (272px) — enough for ~3 tiles per row inside the card, looks OK
  on 375px mobile (1 column), ~2 columns on tablet, 3-4 on desktop.

## Acceptance criteria

- [x] On desktop (≥1000px) sub-tag cards render side by side (2+ per row)
- [x] Cards stretch to fill remaining row space (no orphan narrow columns)
- [x] On mobile (375px) still 1 column — sensible
- [x] TypeScript clean

## Next concrete step (if I walked away right now)

Done. PR merged into main.

## Open questions / needs user input

- (none)

## Research / sources actually used

- (none)
