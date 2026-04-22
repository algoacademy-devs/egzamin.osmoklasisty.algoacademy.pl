# Dual-viewport token taxonomy

Produced 2026-04-22 by audit agent 6. Read-only research to inform future "Playful on mobile, Desktop variant on desktop" implementation.

**⚠️ Ambiguity flag:** This agent extracted tokens from Matura Desktop.html and labeled its theme as **"Studious"** (black accent `#1c1a17`). Earlier `INVENTORY.md` (design cartographer) described Desktop.html as having **terracotta accent** (`oklch(0.68 0.15 55)`). Desktop.html likely contains multiple theme blocks (Playful + Studious + possibly a neutral). **Before implementation, verify which theme-block Matura Desktop.html actually renders as its canonical default** — the user said they liked "Matura Desktop.html" specifically, not "Ready" (which is explicitly the studious/black variant).

---

## Summary

**Tokens that must SWAP between viewports (Desktop vs Playful):** 41 tokens
**Tokens that STAY CONSTANT across viewports:** 12 tokens

**Recommended font loading approach:** Load both Nunito (via `next/font/google`) and a serif stack (Charter/Instrument Serif system fallbacks), switch via CSS variable at 1024px breakpoint.

**Top 3 implementation risks:**

1. **Font-load cost.** Nunito (mobile-first) preloaded globally; adding desktop serif stack creates two-pass font strategy. Mitigate: `font-display: swap`, measure LCP before/after.
2. **Chunky shadow collapse at breakpoint.** Playful buttons use `--shadow-btn: 0 4px 0 0 var(--green-dark)`; Desktop shows only subtle card borders. Breakpoint swap causes layout shift + button spacing reflow. Mitigate: test click targets at 1024px, ensure `:active` state compresses predictably.
3. **Color token conflict — warn vs accent.** Playful maps `--warn: orange` separately from `--accent: green`; Desktop "Studious" uses `--accent: #1c1a17` (black). A grep of current components using `color-warning` or `.btn-warning` will silently break if aliases aren't preserved. Mitigate: exhaustive grep for `text-warning`, `bg-warning`, `border-warning`, `shadow-*` before Phase 0 swap.

---

## Tokens that SWAP (41 total)

| Token | Desktop (Studious) | Playful (Mobile) | Category | Notes |
|-------|---|---|---|---|
| `--bg` | `#fcfbf8` (cream) | `#ffffff` (pure white) | bg | Studious = warm cream; Playful = bright white (Duolingo) |
| `--bg-2` | `#f4f2ec` | `#f7f7f7` | bg-secondary | Slight warm/neutral difference |
| `--surface` | `#ffffff` | `#ffffff` | surface | Identical—no swap needed |
| `--ink` | `#1c1a17` (warm brown) | `#3c3c3c` (neutral gray) | text | Desktop serif-friendly warm tone |
| `--ink-2` | `#56524c` | `#777777` | text-muted | Desktop = warm brown, Playful = neutral gray |
| `--ink-3` | `#908b82` | `#afafaf` | text-subtle | Desktop warm, Playful neutral |
| `--line` | `#e8e5de` (warm) | `#e5e5e5` (neutral) | border | Warm vs neutral aesthetic |
| `--line-2` | `#cdc8bd` (warm) | `#cfcfcf` (neutral) | border-strong | Same pattern |
| `--accent` | `#1c1a17` (black) ⚠️ | `#58CC02` (Duolingo green) | accent | **DISPUTED: earlier inventory said terracotta** |
| `--accent-dark` | `#000000` | `#46a302` (dark green) | accent-dark | Companion to `--accent` |
| `--accent-soft` | `#f4f2ec` (cream) | `#e5f8d3` (light green) | accent-bg | Background tint |
| `--accent-ink` | `#1c1a17` | `#2d6b00` (dark green) | accent-text | Text on accent backgrounds |
| `--font-display` | `Fraunces, Instrument Serif` (serif) | `Nunito, Inter` (sans) | typography | Major font family swap |
| `--font-sans` | `Inter, system-ui` | `Nunito, Inter, system-ui` | typography | Mobile Nunito first |
| `--radius` | `6px` (tight, minimal) | `16px` (chunky) | border-radius-md | Studious = restrained; Playful = rounded |
| `--radius-sm` | `4px` | `12px` | border-radius-sm | Reflects variant philosophies |
| `--ok` | `#15803d` (green) | `#58CC02` (Duolingo bright) | status-ok | Desktop subdued; Playful vivid |
| `--ok-soft` | `#f0fdf4` | `#e5f8d3` | status-ok-bg | Companion soft bg |
| `--warn` | `#a16207` (amber-brown) | `#FF9600` (bright orange) | status-warn | Desktop restrained; Playful energetic |
| `--warn-soft` | `#fefce8` | `#fff1dc` | status-warn-bg | Soft versions track |
| `--bad` | `#b91c1c` (maroon) | `#FF4B4B` (bright red) | status-bad | Desktop muted |
| `--bad-soft` | `#fef2f2` | `#ffe5e5` | status-bad-bg | Track together |

**12 tokens that stay constant** (undefined in Desktop or functionally identical):
- `--font-serif` (Fraunces stack shared)
- `--font-mono` (JetBrains Mono shared)
- `--surface` (both `#ffffff`)
- `--shadow-sticky`, `--shadow-modal` (not in Desktop)
- `--info`, `--info-soft` (defined in current globals, not in Desktop)
- `--blue`, `--blue-dark`, `--blue-soft` (brand colors)
- `--purple`, `--yellow`, `--gold` (Playful-only)

---

## Typography Strategy

**Proposed dual-viewport CSS structure:**

```css
/* Mobile-first (Playful) */
@theme inline {
  --font-sans: var(--font-nunito), "Nunito", "Inter", system-ui, sans-serif;
  --font-serif: var(--font-fraunces), "Fraunces", "Charter", Georgia, serif;
}

/* Desktop override at 1024px */
@media (min-width: 1024px) {
  :root {
    --font-display: "Instrument Serif", "Charter", Georgia, serif;
    --font-serif: "Charter", "Instrument Serif", Georgia, serif;
    --font-sans: "Inter", system-ui, -apple-system, sans-serif;
  }
}
```

**Font load implications:**
- Both `next/font/google` calls in `layout.tsx` remain active.
- Google Fonts: Nunito (~300KB gzipped, 4 weights) + Fraunces (~250KB, 2 weights) = ~550KB total.
- Desktop fallback to system Instrument Serif + Charter reduces web font dependency.
- `font-display: swap` on both to avoid CLS during font load.

---

## Shadow Strategy

| Context | Playful | Desktop | Implementation |
|---------|---------|---------|-----------------|
| Primary button | `0 4px 0 0 var(--green-dark)` (chunky, compresses on `:active`) | No shadow—flat button with border | Override `.btn-primary` at `@media (min-width: 1024px)`, remove `box-shadow`, add `border: 1px solid var(--ink)` |
| Card default | `0 2px 0 0 var(--line)` (subtle underline) | Minimal—border only | Same — border-only at both breakpoints |
| Modal/overlay | Not in Playful.html | `0 8px 24px -8px rgba(28,25,23,0.18)` | Define `--shadow-modal` outside `@theme`, apply at breakpoint |

---

## Radii Strategy

| Token | Playful | Desktop (Studious) | Recommendation |
|-------|---------|---|---|
| `--radius-sm` | `12px` | `4px` | Swap: Mobile chunky, desktop minimal |
| `--radius-md` | `16px` | `6px` | Swap: Same philosophy |
| `--radius-lg` | `20px` | N/A | Keep mobile value; desktop doesn't need explicit lg |
| `--radius-pill` | `9999px` | `9999px` | No swap — constant |

**Pass D rule for desktop:** max 2 visible radii per view. Studious uses `4px + 9999px`; Playful relaxes to `12px + 16px + 9999px`.

---

## Component-level implications

Files that will need `lg:` utility overrides or `@media (min-width: 1024px)` class toggles:

1. **`src/components/ui/button.tsx`** — `.btn-chunky` Duolingo shadow always applied. Needs: remove shadow at 1024px+, add border.
2. **`src/components/ui/card.tsx`** — Border color tied to `--line`. Variable swap handles it; test visual contrast.
3. **`src/components/task-browser/task-browser.tsx`** — Filter chips use `--radius-sm` (12px mobile). Desktop wants 4px. Add breakpoint override for chip radius.
4. **`src/components/progress/progress-summary.tsx`** — Hero background `--accent-soft` (light green → cream on desktop). No code change; token swap handles it.
5. **`src/components/shell/sidebar.tsx`** — Only renders ≥1024px. Uses desktop tokens natively.
6. **`src/app/globals.css`** — `.btn-primary`, `.btn-secondary`, `.chip`, `.dot-*` defined once in `@layer components`, overridden via `@media (min-width: 1024px)` for breakpoint-dependent sizing/shadow.

---

## Implementation blueprint for globals.css

```css
@import "tailwindcss";

/* ─── MOBILE-FIRST (Playful) BASE TOKENS ─── */
@theme inline {
  /* Palette */
  --color-ground: #ffffff;
  --color-ground-2: #f7f7f7;
  --color-surface: #ffffff;
  --color-ink: #3c3c3c;
  --color-ink-muted: #777777;
  --color-ink-subtle: #afafaf;
  --color-border: #e5e5e5;
  --color-border-strong: #cfcfcf;
  --color-chip: #f7f7f7;

  /* Accent (Duolingo green) */
  --color-accent: #58cc02;
  --color-accent-dark: #46a302;
  --color-accent-soft: #e5f8d3;
  --color-accent-ink: #ffffff;

  /* Status palette */
  --color-ok: #58cc02;
  --color-ok-soft: #e5f8d3;
  --color-warn: #ff9600;
  --color-warn-soft: #fff1dc;
  --color-bad: #ff4b4b;
  --color-bad-soft: #ffe5e5;

  /* Fonts */
  --font-sans: var(--font-nunito), "Nunito", "Inter", system-ui, sans-serif;
  --font-serif: var(--font-fraunces), "Fraunces", "Charter", Georgia, serif;
  --font-mono: ui-monospace, "JetBrains Mono", monospace;

  /* Radii */
  --radius-sm: 12px;
  --radius-md: 16px;
  --radius-lg: 20px;
  --radius-pill: 9999px;

  /* Shadows */
  --shadow-btn: 0 4px 0 0 var(--color-accent-dark);
  --shadow-btn-secondary: 0 2px 0 0 var(--color-border-strong);
}

/* ─── DESKTOP OVERRIDE (1024px+) ─── */
@media (min-width: 1024px) {
  :root {
    /* Desktop palette (Studious) */
    --color-ground: #fcfbf8;
    --color-ground-2: #f4f2ec;
    --color-surface: #ffffff;
    --color-ink: #1c1a17;
    --color-ink-muted: #56524c;
    --color-ink-subtle: #908b82;
    --color-border: #e8e5de;
    --color-border-strong: #cdc8bd;
    --color-chip: #f4f2ec;

    /* Desktop accent (black/studious) — ⚠️ DISPUTED with INVENTORY.md terracotta claim */
    --color-accent: #1c1a17;
    --color-accent-dark: #000000;
    --color-accent-soft: #f4f2ec;
    --color-accent-ink: #1c1a17;

    /* Desktop status (muted, scholarly) */
    --color-ok: #15803d;
    --color-ok-soft: #f0fdf4;
    --color-warn: #a16207;
    --color-warn-soft: #fefce8;
    --color-bad: #b91c1c;
    --color-bad-soft: #fef2f2;

    /* Desktop fonts */
    --font-sans: "Inter", system-ui, -apple-system, sans-serif;
    --font-serif: "Charter", "Instrument Serif", Georgia, serif;

    /* Desktop radii (minimal, refined) */
    --radius-sm: 4px;
    --radius-md: 6px;

    /* Desktop shadows (flat) */
    --shadow-btn: none;
    --shadow-btn-secondary: none;
  }
}

/* ─── COMPONENT LAYER ─── */
@layer components {
  .btn-chunky {
    transition: transform 60ms ease-out, box-shadow 60ms ease-out;
  }

  .btn-primary {
    background-color: var(--color-accent);
    color: var(--color-accent-ink);
    box-shadow: var(--shadow-btn);
  }
  .btn-primary:hover:not(:disabled) { filter: brightness(0.95); }
  .btn-primary:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 2px 0 0 var(--color-accent-dark);
  }
  .btn-primary:disabled { box-shadow: none; }

  @media (min-width: 1024px) {
    .btn-primary {
      background-color: var(--color-accent);
      color: white;
      border: 1px solid var(--color-border-strong);
      box-shadow: none;
    }
    .btn-primary:active:not(:disabled) { transform: scale(0.98); }
  }

  .btn-secondary {
    background-color: var(--color-surface);
    color: var(--color-ink);
    border: 2px solid var(--color-border);
    box-shadow: var(--shadow-btn-secondary);
  }
  .btn-secondary:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 0 0 0 var(--color-border);
  }
}
```

---

## Next step before implementation

Resolve the **⚠️ accent ambiguity**:
- Read Matura Desktop.html's CSS variable block directly (first ~200 lines).
- Confirm which `--accent` value is used as the file's canonical default.
- If multiple theme blocks exist in the file, identify which one the file's visible preview actually renders.
- Ask the user to confirm if needed.

Then this blueprint can be applied as Phase 4a-v2.
