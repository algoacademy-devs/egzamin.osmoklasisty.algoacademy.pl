---
id: 2026-04-27-feedback-widget-ios-zoom
status: done
---

# Fix: iOS auto-zoom on feedback widget inputs

## Cel
Prevent iOS Safari from auto-zooming when user taps "Daj znać co myślisz" and the popover opens.

## Dlaczego to się robi TERAZ
User reported on mobile that tapping the feedback trigger causes the viewport to zoom in, hiding the bottom nav bar. Forces manual re-zoom — bad UX.

## Acceptance
- Tapping "Daj znać co myślisz" on iOS opens the popover without triggering browser auto-zoom.
- Visual appearance unchanged on desktop (text stays `text-sm` at ≥640px breakpoint).

## Edge cases / gotchas
- **Root cause:** iOS Safari auto-zooms any `<input>` or `<textarea>` with `font-size < 16px` on focus. The fields had `text-sm` (14px).
- **Fix:** Changed to `text-base` (16px) on mobile, `sm:text-sm` (14px) on ≥640px. Minimal visual difference.
- Both `textarea` and `input[type="email"]` needed the fix — either one focusing would trigger zoom.

## Stan pracy
- 2026-04-27 — Fixed both inputs in `feedback-widget.tsx`: `text-sm` → `text-base sm:text-sm`. TypeScript clean. PR opened.

## Next concrete step
DONE — merged to main.
