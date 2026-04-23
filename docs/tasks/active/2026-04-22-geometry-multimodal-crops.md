---
id: 2026-04-22-geometry-multimodal-crops
status: active
priority: P0
created: 2026-04-22
updated: 2026-04-22
blocks: [launch, cost-efficiency-eval]
blocked-by: []
owner: —
---

# Geometry figure crops → multimodal grading

## Cel
All 49 geometry tasks that currently ship without a figure have a cropped
PNG (or SVG) attached to their JSON, and the grading prompt feeds that
image into the multimodal call alongside the student's handwritten
solution. No geometry task is graded blind.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
**49 geometry tasks = 32% of the geometry corpus** currently graded with
only the text of the problem. The figure is the problem in many cases —
without it the model hallucinates a triangle or a coordinate setup that
isn't actually in the task. First live student who hits one of these and
gets a 0/4 "the diagonal doesn't cross B" response will never come back.
This is a **trust-killer** bug, discovered in the 2026-04-20 data audit
(commit `a44578c`). See
[matura-scraper/docs/DATA_AUDIT_2026-04-20.md](../../../matura-scraper/docs/DATA_AUDIT_2026-04-20.md)
§7.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-22 — task file created. Figure-clip scaffolding exists at
  `matura-scraper/src/matura_scraper/task_figure_clip.py` and
  `task_region_crop.py` (landed 2026-04-22 on main). Wiring into the app's
  grading path is the open end.
- 2026-04-22 — **SCOPE AMBIGUITY DISCOVERED:** user mentioned "na mobilce
  po prostu miec tresci tych zadan w jpg i po prostu je cale pokazywać
  zamiast jak na pc linkowac do arkusza". That is a DIFFERENT feature
  from this task. Two related-but-distinct needs:
    (a) **Grading multimodal input** (THIS TASK) — figure cropped from
        the CKE PDF passed into the grading LLM call for 49 blind
        geometry tasks. Fixes trust-killer where model grades without
        seeing the figure.
    (b) **Mobile task display** (likely `feat/mobile-task-images`
        branch) — whole task rendered as JPG shown inline on phones,
        replacing the "link to the CKE arkusz PDF" that works on
        desktop but is awful on mobile.
  Both probably share extraction infra (same scraper output, different
  consumers). User to confirm: is this task really (a), is it really
  (b), or is it BOTH now? See Open questions.

## Edge cases / gotchas odkryte podczas pracy
- Figures sometimes span a page break in the source PDF. The crop logic
  must handle both single-page and two-page bounding boxes.
- Some tasks have MULTIPLE figures (e.g. "before" + "after"). Schema must
  support a list of crops per task, not a single `figure_url`.
- Not every geometry task has a figure in the source — algebra-of-lines
  tasks can read text-only. The audit flagged the specific 49 — don't
  assume geometry tag ⇒ figure exists.
- File size discipline: crops at display resolution, not print resolution.
  Budget ~50–150 KB per PNG. Multimodal token cost scales with resolution.
- When OpenRouter migration lands, multimodal image-part encoding differs
  per upstream — verify the chosen model accepts the crop payload as-is
  or needs re-encoding.

## Decyzje podjęte w trakcie (inline)
- (none yet — first decision: raster PNG vs. vector SVG. PNG is
  model-friendly and simple; SVG scales better but models handle PNG more
  reliably.)

## Acceptance criteria
- [ ] Crop pipeline produces a PNG for each of the 49 flagged tasks
- [ ] Task JSON schema has a `figure_crops: string[]` field (relative
      paths)
- [ ] `npm run sync-data` copies crops into the app's public/static space
- [ ] Grading prompt builder includes the crop(s) in the multimodal call
      when present
- [ ] Eval fixtures updated to include at least 3 geometry tasks with
      crops, expected outputs rebaselined
- [ ] Spot-check: human grader agrees with model verdict on 5 sampled
      tasks at ≥4/5 rate

## Next concrete step (if I walked away right now)
1. Read `matura-scraper/src/matura_scraper/task_figure_clip.py` to see
   what's already implemented.
2. Check `matura-scraper/docs/DATA_AUDIT_2026-04-20.md` §7 for the exact
   list of 49 blind-geometry task IDs.
3. Pick one task (e.g. `2022__pp__<id>`) and run the clip pipeline end-to-end
   on it — verify the PNG renders correctly, verify it ends up in the
   right JSON field.

## Open questions / needs user input
- **SCOPE: is this task (a) grading-only, (b) mobile-display-only, or
  (c) both, sharing infra?** If (c), either (i) rename this task to cover
  both and close `feat/mobile-task-images`, or (ii) keep this task at
  (a) and open a sibling task for (b). My recommendation: (ii), because
  the acceptance criteria and blast radius differ — grading = blind
  fix, mobile UX = quality bump, different priorities for launch.
- Output format for grading input: **PNG** (model-friendly, default) —
  locked unless reason emerges.
- Crops location: `matura-app/public/task-figures/<year>/<id>.png`,
  served statically. Locked.
- Is there a "task has figure but it's a generic shape (protractor,
  coordinate axes)" category where we can SKIP figure in grading to save
  tokens? Worth a second-pass audit post-launch, not a launch blocker.

## Research / sources actually used
- [matura-scraper/docs/DATA_AUDIT_2026-04-20.md](../../../matura-scraper/docs/DATA_AUDIT_2026-04-20.md)
- `matura-scraper/src/matura_scraper/task_figure_clip.py`
- `matura-scraper/src/matura_scraper/task_region_crop.py`
