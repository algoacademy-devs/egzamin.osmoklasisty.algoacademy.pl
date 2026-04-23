# Visual design — rules from *Refactoring UI* (Adam Wathan & Steve Schoger, 2018)

Where Krug gives you **heuristics** ("make the primary CTA unmistakable"),
Refactoring UI gives you **pixel-level mechanics** ("use font weight 600+
and a darker text color; keep size the same — don't just make it bigger").
It's the book for technical founders who can code an interface but can't
*make it look right*.

**Core thesis:** good UI design isn't about taste. It's about a small set of
learnable systems — **spacing scale, type scale, color system, hierarchy,
depth** — applied consistently. Without those systems, you land in
"designed-by-dev" territory (everything works, nothing feels crafted). With
them, you can ship interfaces that feel professional without a design
background.

For matura.algoacademy.pl: the app already has real functionality. The
next wave of work (pre-launch polish, landing page, grade-result screen) is
where this book pays for itself. Krug + Hooked tell you *what* to build;
Refactoring UI tells you *how the result looks*.

---

## The 5 core systems

Pick values for each once; apply them everywhere. **The consistency is the
craft.** Ad-hoc decisions at each screen are where dev-design dies.

### 1. Spacing scale

**Rule:** do not pick spacing values arbitrarily. Pick a **non-linear
scale with ~25% relative jump** between adjacent values.

Recommended scale:
```
4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 640, 768
```

- Small end (icons, button padding): few-pixel differences matter → dense
  granularity (4, 8, 12, 16).
- Large end (section margins): few-pixel differences invisible → bigger
  jumps (128 → 192 → 256).

**Why non-linear:** linear scales either over-deliver tiny-but-invisible
options at the large end, or coarse-and-crude options at the small end.
The 25% jump is the sweet spot for *perceptible* differences.

**Implementation:** Tailwind's default spacing scale is built on this
logic. Don't fight it; use it.

**For matura.algoacademy.pl:** audit existing components. Every
`padding`, `margin`, and `gap` should be from the scale. Any arbitrary `17px`
or `23px` is a rewrite target.

---

### 2. Type scale

**Rule:** **hand-pick 10–12 font sizes**, not a modular scale. Modular
scales (multiply by golden ratio) produce fractional pixels and
aesthetically-off values.

Recommended set:
```
12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72
```

- Body text: 16px minimum on mobile, 18px for generous read.
- Units: use `px` or `rem`. **Never `em`** — cascading sizes are a
  debugging nightmare.
- Line-height: smaller sizes need *more* line-height (1.5–1.7); larger
  headlines need *less* (1.1–1.3).

**Rule:** limit the number of sizes *actually used* on any one screen to
3–4. More than that = visual noise.

**For matura.algoacademy.pl:** a Polish matematyka UI has math content
embedded (LaTeX renders). The type scale must accommodate math rendering
cleanly — body text at 18px reads better when adjacent math expressions
can render at a comparable x-height.

---

### 3. Color system — 8–10 greys, 5–10 primaries, 5–10 accents

**Rule:** a 5-color palette is not enough. You need **many shades** of
each meaningful color, because UI elements live at different *elevations*
of emphasis.

Recommended depth:

- **Greys: 8–10 shades.** Use for text (dark shades), borders (mid
  shades), backgrounds (light shades), subtle surfaces (near-white). You
  will use greys more than any other color.
- **Primary: 5–10 shades.** Your brand color, but available in lighter
  and darker variants for hover / active / disabled / backgrounds.
- **Accent colors: each 5–10 shades.** For success (green), warning
  (amber), error (red), info (blue).
- **Supporting: 1–2 extra palettes** for data visualization or
  secondary branding.

**Use HSL format**, not hex. HSL lets you adjust saturation and lightness
intuitively (same hue, lighter = lift saturation slightly; darker = drop
lightness, often drop saturation too).

**Anti-pattern:** pure `#000` black. Too harsh. Use a near-black like
`#111827` or equivalent HSL. Similarly, near-whites over pure white.

**Rule:** don't introduce color until **after the greyscale version
works.** See next section.

---

### 4. Hierarchy — size is the crudest tool; use weight + color first

Refactoring UI's signature insight: **novice designers make primary content
bigger. Good designers make primary content *bolder* and *darker*, and
**de-emphasize secondary content** with lighter weight and lighter greys.

**Tools for hierarchy, ranked by subtlety (use lightest first):**

1. **Color value** — darker greys for primary, lighter for secondary.
   Often this alone is enough.
2. **Font weight** — 600–700 for emphasis; 400–500 for normal; 300 is
   usually *too* light on body text.
3. **Size** — last resort. A 2–4px size bump is almost always better than
   a 8px bump.
4. **Position / proximity** — grouping related things visually.

**Rule of thumb:** you should rarely need sizes larger than 2× body for
section headers. If a heading needs to be 48px to feel important, the
*rest of the page* is probably too emphasized.

**De-emphasis beats emphasis.** If the primary element isn't standing
out, don't make it louder — make its competitors *quieter*. Grey out
tertiary nav. Desaturate background elements. Primary naturally rises.

---

### 5. Depth — shadows do layer-work, not decoration

**Rule:** shadows signal **elevation on a virtual z-axis** — higher
elevation = higher priority / active / floating. Use **5 discrete shadow
levels** across the app, not arbitrary per-component:

```
sm   — buttons, cards at rest        (subtle lift, barely visible)
md   — hover states, dropdowns       (clearly elevated)
lg   — modals, floating panels        (distinctly above page)
xl   — menus, notifications           (strongly detached)
2xl  — key focus elements (rare)      (dominant)
```

**Two-shadow technique (the "real shadow" trick):**

Real objects have two shadows:
- A **tight dark shadow** directly underneath (ambient occlusion).
- A **larger soft shadow** offset downward (key light).

Combining them looks more natural than a single blur. Tailwind's default
shadow utilities ship this pattern out of the box.

**Rule:** shadows should increase *with elevation*, not decoration.
Don't shadow everything "because it looks nicer" — you lose the semantic
signal of "this thing is on top."

---

## The 10 top-level rules (from the book, prioritized)

Beyond the 5 systems, these are the operational rules most-cited from
Refactoring UI:

### 1. Start with a feature, not the layout

**"An app is fundamentally a collection of features."** Don't design the
shell first (nav, logo, sidebar). Design **one working feature** first —
the one that's most important. The surrounding layout emerges from what
that feature needs.

**For matura.algoacademy.pl:** the killer feature is "photo → graded
result." Design that end-to-end before polishing nav / home / settings.

### 2. Design in grayscale first

**Rule:** get the layout, hierarchy, and spacing right **before adding
any color.** Color becomes a crutch for fixing bad hierarchy otherwise.

**Protocol:**
1. Draft in pure greyscale.
2. Show it. Does the important stuff stand out? Is the scan path clear?
3. Fix hierarchy using weight + color *value* (light grey to dark grey).
4. Only now introduce brand / accent colors.

### 3. Don't use pure black

Pure `#000` text on `#fff` background = harsh, high-contrast to the point
of eye fatigue. Use near-black (`#1F2937`, `#111827`) on off-white
(`#F9FAFB`). The softer contrast feels *more premium*, not less readable.

### 4. Embrace whitespace (more than you think)

First-draft designs almost always lack whitespace. **Double the spacing.**
Then look at it. Still cramped? Double again.

A cramped design feels "app-like" in the bad sense (busy, transactional).
A spacious design feels considered.

Whitespace is doing work — reading the next element's location, making
groups distinct, letting eyes rest. It's never wasted pixels.

### 5. Alignment is non-negotiable

Everything aligns to a grid — either a hard grid (columns) or a soft grid
(consistent left-edges across elements). Misaligned edges (even by 3px)
communicate "sloppy" at a subliminal level.

**Tactic:** use a grid overlay in dev tools during review. Anything that
doesn't align, fix.

### 6. Hierarchy through weight + color, not size (repeat)

As above — this is the most-violated rule among dev-designed UIs. Repeat
it in code review.

### 7. Ambiguous spacing problem

**Problem:** when margin *between* groups equals margin *within* groups,
the groups don't feel like groups. The eye can't tell where one thing ends
and another begins.

**Rule:** margin around a group > margin inside the group. Always. If
items within a card have 16px between them, the space around the card
should be at least 24–32px.

**For matura.algoacademy.pl:** audit every card-like component. Is the
padding inside the card ≥ the gap to neighboring cards? If yes, the
grouping fails.

### 8. Emphasis through de-emphasis

Already covered under hierarchy — but stated as a rule:

**If the primary element isn't prominent enough, soften competing
elements rather than strengthening the primary one.**

Softening techniques:
- Drop opacity to 60–80%.
- Move the color closer to neutral grey.
- Reduce font weight from 500 to 400.
- Reduce visual contrast with background.

### 9. Images — never trust user-supplied or uncontrolled content

**Rule:** never place text directly on uncontrolled photography. The
underlying colors determine contrast, and you don't control them.

**Fixes:**
- **Semi-transparent overlays** (dark overlay with 40–60% opacity over
  image → white text readable).
- **Lower image contrast** (desaturate, gradient-fade into the text area).
- **Colorize** (apply a color multiply / blend so background is
  predictable).

Also: **"Bad photos will ruin a design."** Use high-quality sources
(Unsplash, etc.) or hire. A mediocre original can't be saved.

### 10. Iterate and refine — don't ship version 1

First drafts always have spacing, hierarchy, and color issues invisible
to their own designer. Build in a **24-hour cool-off** between draft and
ship for any significant UI. When you return fresh, you'll see the
problems the tapper-state hid.

---

## Component-level rules

### Buttons

- Primary button: filled, brand color, strong contrast.
- Secondary button: outlined or lower-contrast filled.
- Tertiary button: text-only (looks like a link), lowest visual weight.
- **Never have 2 equally-emphasized primary buttons on a single screen.**
- Button text: 2–4 words, action verbs. "Wrzuć zdjęcie" > "Kontynuuj."
- States: hover (slightly darker), active (flatter, slightly smaller),
  disabled (desaturated), loading (spinner + disabled state).

### Forms

- Label above the field, not beside.
- Placeholder ≠ label — don't use placeholder as the only label.
- Required fields marked once, consistently (`*` after label is fine).
- Errors inline, near the field, in red — with *why* and *how to fix*.
- Success states: subtle green tick near the field, not a popup.
- **Minimum of fields** (Krug + Shapiro agree).

### Cards

- Padding inside > gap between cards (ambiguous-spacing rule).
- Single shadow level for the class of card.
- Rounded corners: 4–8px (subtle) or 12–16px (playful). Pick one across
  the app, not both.
- Clickable cards: entire card is the hit target; hover state visible.

### Icons

- Simple, recognizable shapes — Heroicons, Lucide, or equivalents.
- Pair with a label unless the icon is universally understood
  (magnifying glass, X-close, hamburger — fine alone; everything else —
  label).
- Size: match the x-height of adjacent text (24px icon next to 16px
  text; 16px icon next to 14px text).

### Typography rules for long-form reading

For body copy that will be actually *read* (feedback text, explanations,
blog):

- Measure (line length): 50–75 characters per line, max.
- Line-height: 1.5–1.7× font size.
- Font weight for body: 400. Semi-bold (500–600) for emphasis words
  *within* prose. Avoid italics for emphasis; use weight.
- Paragraph spacing: 0.75–1× line height. Visible breaks.
- Color: near-black on off-white; soften to 70% opacity for "note" /
  "caption" text.

---

## The grayscale audit protocol

Before any UI ships, run this:

1. Screenshot the screen in greyscale (CSS: `filter: grayscale(100%)`).
2. Show it to someone who hasn't seen it before. Ask:
   - "What's the most important thing on this screen?"
   - "What would you click first?"
   - "Where does your eye go last?"
3. Compare answers to your intent.

If "most important" isn't what you meant to emphasize → hierarchy is
broken. Fix with weight + color value *before* re-introducing colors.

---

## The "does this feel designed?" checklist

A fast pre-ship sanity check:

- [ ] Spacing values are from the scale (4, 8, 12, 16, 24, 32, 48…).
- [ ] Type sizes are from the set (12, 14, 16, 18, 20, 24, 30, 36…).
- [ ] Colors are from a defined system — no one-off hex values.
- [ ] Hierarchy achieved through weight + color first, size last.
- [ ] One shadow level per semantic layer; no arbitrary shadows.
- [ ] Pure `#000` / `#fff` do not appear.
- [ ] Whitespace generous — feels airy, not cramped.
- [ ] Every element aligns to a grid or consistent edge.
- [ ] Groups have more outside space than inside (ambiguous-spacing
      rule passes).
- [ ] Primary CTA is emphasized; competing elements de-emphasized.
- [ ] No two buttons on the screen share the "primary" weight.
- [ ] Text over images uses overlay, gradient, or colorization.
- [ ] Body copy is ≥ 16px, line-height ≥ 1.5.
- [ ] Measure (line length) is 50–75 chars for long-form.
- [ ] Icons paired with labels unless universally recognized.

≥ 13/15 = shippable. < 13 = needs another pass.

---

## Where this bites matura.algoacademy.pl

1. **Spacing scale audit.** The current component library likely has
   ad-hoc padding / margin. Define the scale (Tailwind default is fine)
   and enforce via code review. One pass of renaming arbitrary values →
   scale values will immediately tighten the app.
2. **Type scale for math content.** LaTeX-rendered math inside body
   copy needs to feel same-weight as adjacent Polish text. Test body
   at 18px, math inline at matching x-height. If math feels like it
   "pokes out," adjust either body size or KaTeX rendering options.
3. **Color system expansion.** If the app currently uses 1 brand color
   + 1 grey, expand to 5–8 greys and 5 shades of the primary. Components
   that need subtle variation (hover, disabled, background tints) will
   now have the materials to feel crafted.
4. **Grade-result screen is the top-priority grayscale audit candidate.**
   It carries the most information (points, rubric rows, errors, next
   suggestions) — it's the screen most likely to suffer from "everything
   is emphasized" syndrome. Run the grayscale protocol.
5. **Landing page** is the second-highest-priority. Krug + Shapiro tell
   you *what* content; Refactoring UI tells you *how it looks*. The HTML
   files in `matura-app/docs/design-reference/Landing Page.html` etc. are
   the design handoff — they should be audited against the 15-item
   checklist before implementation starts.
6. **Mobile tap targets.** Refactoring UI doesn't emphasize mobile as
   heavily as Krug, but its spacing scale naturally handles it — 44pt
   tap targets = 48px in the scale, consistent with Apple HIG.

---

## Change log

### 2026-04-22 — Initial extraction

Sourced from *Refactoring UI* (Adam Wathan & Steve Schoger, 2018) and
supporting summaries. Sits alongside Krug (heuristics) and Hooked (habit
mechanics) as the visual-craft layer.

Sources:
- [Top 20 key points — Medium](https://medium.com/design-bootcamp/top-20-key-points-from-refactoring-ui-by-adam-wathan-steve-schoger-d81042ac9802)
- [Refactoring UI complete book summary — HowToes](https://howtoes.blog/2025/07/04/refactoring-ui-complete-book-summary-all-key-ideas/)
- [Refactoring UI — official site](https://refactoringui.com/)
