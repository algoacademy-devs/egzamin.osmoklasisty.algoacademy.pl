# Matura App — Design Inventory

**Version:** Matura Ready + Landing Page handoff  
**Date:** April 2026  
**Primary source:** Matura Desktop.html (main app), Landing Page.html (marketing), supporting JSX prototypes

---

## 1. Design Philosophy & Overall Aesthetic

The design embodies **refined minimalism with mathematical precision** — every element serves a functional purpose. The aesthetic is characterized by:

- **Restrained color palette** (cream + dark ink + single accent terracotta), no gradients or decorative shadows
- **Serif typography for emphasis** (Instrument Serif) paired with clean sans (Inter) for body text
- **Monospace for technical content** (JetBrains Mono) — CKE rubric codes, difficulty scores, point values
- **Tabular numbers everywhere** (`font-variant-numeric: tabular-nums`) for alignment in grading results, progress scores, and statistics
- **Spacing and borders over visual effects** — thin 1px borders, consistent gap patterns, no shadows except functional depth on cards

The design is **not generic AI-slop**: it refuses gradients, rainbow tag colors, and decorative emojis. The only emoji moments are celebration-specific (🔥 for streaks, 💯 for achievements, ⚡ for speedrun). Hard corners and precise typography scream "exam-grade accuracy" to Polish high schoolers under deadline pressure.

**Multiple aesthetic explorations** exist in the bundle:
- **Matura Desktop.html** — primary "Ready" variant, most refined, production-aligned
- **Matura Ready.html** & **Matura Playful.html** — mobile alternative styles (both titled "Matura Ready"), playful variant with softer language ("Dobry kierunek" vs. "Spróbujmy jeszcze raz")
- **Landing Page.html** — standalone marketing site (CTA-heavy, hero section with grading demo, FAQ, pricing tiers)

**Recommendation:** Use **Matura Desktop.html** as the canonical app design; Landing Page can be a separate route. The "Playful" variant's warmer language suits stressed students but the visual system remains identical.

---

## 2. Design Tokens

### Color Palette (OKLCH, light mode + dark mode variants)

#### Neutral & Background
| Token | Light Value | Dark Value | Hex Approx (Light) | Purpose |
|-------|-------------|------------|-------------------|---------|
| `--bg` | `oklch(0.985 0.008 80)` | `oklch(0.16 0.010 80)` | `#fafaf8` | Page background, safe to paint |
| `--bg-2` | `oklch(0.975 0.010 80)` | `oklch(0.20 0.012 80)` | `#f5f4f2` | Secondary bg, slight contrast |
| `--surface` | `oklch(1 0 0)` | `oklch(0.22 0.012 80)` | `#ffffff` | Cards, elevated surfaces |
| `--ink` | `oklch(0.22 0.010 80)` | `oklch(0.96 0.008 80)` | `#1a1a1a` | Primary text |
| `--ink-2` | `oklch(0.42 0.010 80)` | `oklch(0.78 0.010 80)` | `#666666` | Secondary text, muted |
| `--ink-3` | `oklch(0.60 0.010 80)` | `oklch(0.58 0.012 80)` | `#999999` | Tertiary text, labels |
| `--line` | `oklch(0.92 0.008 80)` | `oklch(0.30 0.012 80)` | `#ebebeb` | Borders, hairlines |
| `--line-2` | `oklch(0.88 0.010 80)` | `oklch(0.36 0.014 80)` | `#e0e0e0` | Secondary borders |

#### Semantic Colors
| Token | Value | Hex Approx | Used For |
|-------|-------|-----------|----------|
| `--accent` | `oklch(0.68 0.15 55)` | `#c97a3a` | Primary CTA, progress bar fills, active states — **terracotta, never decorative** |
| `--accent-ink` | `oklch(0.38 0.10 55)` | `#6d4425` | Text on accent background |
| `--accent-soft` | `oklch(0.95 0.04 70)` | `#fae8dc` | Light accent background, hero gradients |
| `--ok` | `oklch(0.68 0.14 155)` | `#3fa96d` | Checkmarks, solved status, success |
| `--ok-soft` | `oklch(0.94 0.05 155)` | `#e8f5ed` | Light green background for solved |
| `--warn` | `oklch(0.78 0.13 80)` | `#d4a550` | Partial progress, warning state |
| `--warn-soft` | `oklch(0.96 0.06 85)` | `#fef8f0` | Light amber background |
| `--bad` | `oklch(0.62 0.18 25)` | `#c73e2a` | Failed status, missing points |
| `--bad-soft` | `oklch(0.95 0.05 25)` | `#fae8e5` | Light red background |
| `--info` | `oklch(0.62 0.12 230)` | `#4a7fc7` | Informational, secondary CTA |
| `--info-soft` | `oklch(0.95 0.04 230)` | `#e8f1fa` | Light blue background |

#### Mega-tag Category Colors (inline in data.jsx)
Used for section badges and progress dots. All are semantic OKLCH hues:
- **Algebra**: `oklch(0.70 0.14 55)` (terracotta) 
- **Funkcje i Ciągi**: `oklch(0.62 0.13 230)` (blue)
- **Geometria**: `oklch(0.65 0.14 155)` (green)
- **Dyskretna**: `oklch(0.60 0.15 310)` (purple/magenta)

### Typography

| Font Family | Token | Weight(s) | Usage | Source |
|-------------|-------|-----------|-------|--------|
| Instrument Serif | `--serif` | 400, 400 italic | Page headings (h1/h2), large scores, task text display, navigation branding | Google Fonts |
| Inter | `--sans` | 400, 500, 600, 700 | Body text, buttons, labels, UI chrome | Google Fonts, -apple-system fallback |
| JetBrains Mono | `--mono` | 400, 500 | CKE requirement codes, grading rubric excerpts, code blocks, difficulty/attempt counts | Google Fonts |

**Font Feature Settings (applied globally):**
```css
font-feature-settings: "ss01", "cv11";
```
Enables alternate stylistic sets in Inter for slightly tighter, more geometric letterforms.

**Typography Scale (CSS custom properties where specified, inline sizes for react-in-html):**

| Context | Font | Size | Weight | Line-Height | Letter-spacing | Notes |
|---------|------|------|--------|-------------|-----------------|-------|
| Page H1 | Serif | `clamp(42px, 5.4vw, 76px)` | 400 | 0.98 | -0.025em | Hero headline, responsive clamp |
| Page H2 | Serif | `clamp(32px, 4vw, 52px)` | 400 | 1.05 | -0.02em | Section titles |
| Page H3 | Serif | 24px | 400 | 1.0 | -0.01em | Card titles |
| Mobile H (serif) | Serif | 26-32px | 400 | 1.05-1.1 | -0.01em | Mobile screen headings |
| Body | Sans | 14-17px | 400 | 1.5-1.6 | normal | Main body copy |
| Label / Meta | Sans | 11-13px | 500 | 1.4-1.5 | 0.3-1px | Uppercase labels, section eyebrows |
| Button | Sans | 14-15px | 500 | 1.0 | normal | Button text |
| Mono (code/rubric) | Mono | 10-12px | 400-500 | 1.55-1.6 | normal | Rubric excerpts, requirement codes |
| Tabular numbers | any | — | — | — | — | Applied via `font-variant-numeric: tabular-nums` |

**Letter-spacing detail:** Serif fonts get `-0.01em` to `-0.025em` to feel refined; mono used in rubric gets default spacing for readability.

### Spacing Scale

| Token | Value | Used For |
|-------|-------|----------|
| xs | 4px | Micro gaps between inline icons and text |
| sm | 8px | Gaps between stacked elements, chip padding |
| md | 12px | Padding inside cards, section gaps |
| lg | 16px | Standard padding, larger gaps |
| xl | 24px | Section padding on desktop, large gaps |
| 2xl | 32px | Page max-width padding, hero section spacing |

Common patterns:
- **Card padding**: 12-16px
- **Button padding**: 10px 16px (vertical × horizontal)
- **Section padding**: 16px 18px (mobile), 32px (desktop)
- **Gap between items**: 6-8px (close), 10-12px (medium), 16-20px (large)

### Border Radii

| Token | Value | Used For |
|-------|-------|----------|
| `--r-sm` | 8px | Input fields, small chips, status badge corners |
| `--r-md` | 12px | Card corners, collapsible sections, buttons |
| `--r-lg` | 18px | Large cards, pricing tier boxes, hero sections |
| `--r-xl` | 24px | Extra-large cards, proof strip background |
| 9999px | pill shape | Chip background (background: var(--bg-2), border-radius: 9999px) |
| 50% | circle | Avatar circles, status dots, progress ring indicators |

**No max-radius like rounded-3xl.** Maximum is 24px.

### Shadows

All shadows use OKLCH color space with opacity falloff. No colored shadows.

```css
--shadow-sm: 0 1px 2px oklch(0.20 0.01 80 / 0.04), 
             0 2px 6px oklch(0.20 0.01 80 / 0.04);

--shadow-md: 0 2px 6px oklch(0.20 0.01 80 / 0.06), 
             0 8px 24px oklch(0.20 0.01 80 / 0.06);

--shadow-lg: 0 10px 40px oklch(0.20 0.01 80 / 0.12);
```

**Usage:**
- `--shadow-sm`: Card hover state, subtle elevation
- `--shadow-md`: Task browser cards on hover, detail cards
- `--shadow-lg`: Hero section visual cards (paper-card, result-card in landing page), modals
- **Default:** No shadow; use 1px border instead

### Motion & Animation

#### Durations & Easings
| Use Case | Duration | Easing | Notes |
|----------|----------|--------|-------|
| Hover state (button, card) | 150ms | ease | Quick feedback |
| Collapse/expand (FAQ, rubric) | 200-350ms | ease | Smooth reveal |
| Tab/filter switch | 150-200ms | ease | Visual confirmation |
| Loading states | 1400-1600ms per stage | linear | Grading progress stages |
| Scroll behavior | smooth | — | `scroll-behavior: smooth` on html |
| Pulse/breathing animation | 1-2s | ease-in-out | Loading spinners, hero eyebrow dot |

#### Keyframes (from Landing Page.html & Mobile JSX)
```css
@keyframes pulse {
  0% { box-shadow: 0 0 0 0 oklch(0.68 0.15 55 / 0.5); }
  70% { box-shadow: 0 0 0 8px oklch(0.68 0.15 55 / 0); }
  100% { box-shadow: 0 0 0 0 oklch(0.68 0.15 55 / 0); }
}
/* Used on hero eyebrow dot, loading spinner */

@keyframes scan {
  0% { top: 0 } 100% { top: 100% }
}
/* Scanning line during grading preview */

@keyframes nudge {
  0%,100% { transform: rotate(0deg) }
  50% { transform: rotate(-0.3deg) }
}
/* Paper shift during OCR preview */

@keyframes slideIn {
  from { opacity: 0; transform: translateY(4px) }
  to { opacity: 1; transform: translateY(0) }
}
/* Criteria rows appearing during grading */

@keyframes blink {
  50% { opacity: 0 }
}
/* Blinking caret in code preview */

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(6px) }
  to { opacity: 1; transform: translateY(0) }
}
/* Preview content transitions */

@keyframes dots {
  0% { content: '' }
  25% { content: '.' }
  50% { content: '..' }
  75% { content: '...' }
}
/* Ellipsis animation (e.g., "Sprawdzam...") */
```

#### Transition Patterns
- **Color/background transitions**: `.15s` to `.3s ease`
- **Transform (rotate, translate)**: `.2s ease`
- **Max-height (collapse)**: `.35s ease` (for max-height expansion)
- **Opacity**: `.3s` (often paired with transform)

---

## 3. Per-Screen Layout

### Screen A: Landing Page (Marketing Site)

**File:** Landing Page.html  
**Purpose:** Free-to-try CTA, conversion funnel, social proof. Standalone page, not part of the app.  
**Breakpoints:** Desktop (full width) → Mobile (≤900px): single column, hidden nav links, stacked footer

#### Layout Structure
1. **Fixed sticky nav** (top 0, z-50, glass blur effect `backdrop-filter: saturate(180%) blur(14px)`)
   - Left: Brand logo + dot (terracotta)
   - Center: nav-links (Jak to działa, Ocenianie, Porównanie, Cennik, FAQ)
   - Right: Zaloguj (ghost button) + Zacznij za darmo (accent button)
   - Scrolled state: border-bottom appears

2. **Hero section** (72px top, 80px bottom padding)
   - Left column (1.1fr): Eyebrow with pulsing dot, H1 headline with italic em-segments, lead text, dual CTA buttons, hero-trust strip (3 checkmarks)
   - Right column (1fr): Visual demo (two rotated cards: student solution + AI grading verdict, connected by arrow)
   - Responsive: switches to 1fr / 1fr on mobile, 40px gap instead of 64px

3. **How It Works section** (96px padding)
   - Title + subtitle
   - 3-column grid (1fr × 3, 16px gap): Step cards with mono step-n, serif h3, body p, on-hover lift (-2px translateY)

4. **Killer Feature section** (96px padding, bg-2)
   - Title emphasizing "Czytamy" (not guessing)
   - 5-column diagram: INPUT (photo) → SYSTEM PROMPT (rubric, accented border) → OUTPUT (verdict) with connectors
   - Below: Testimonial quote card with opening quote (serif, 64px)

5. **Comparison Table** (96px padding)
   - 4-column grid (1.4fr 1fr 1fr 1fr)
   - Head row: light bg-2, bold
   - "Matura Trainer" column (us): accent-soft highlight, accent-ink color on head
   - Symbols: ✓ (ok), ✕ (bad), ~ (tilde for "approximate")

6. **Proof Strip** (80px padding, dark bg-ink)
   - Inverse colors (ink bg, light text)
   - 4-column grid: large proof-num (serif, 52px) + proof-label (small, muted light)
   - Bottom: formula (mono, small, light) for difficulty calculation

7. **Pricing** (96px padding)
   - 3-column grid (pricing-grid): Próbka (free) | Sprint (featured, accent border + soft shadow) | Roczny
   - Tier structure: name, tagline, price (big serif num), note, feature list with checkmarks
   - Featured badge on Sprint tier (absolute -10px top)

8. **FAQ** (96px padding, bg-2)
   - Narrow wrap (max 880px)
   - Accordion: faq-item with border, on-toggle: plus rotates 45deg, max-height expands answer

9. **Final CTA** (120px top, 100px bottom)
   - Centered: H2 with countdown (days remaining to 6 maja), p, countdown bar (accent num)

10. **Footer** (64px top, 32px bottom, bg-surface)
    - 4-column grid: brand + description | Produkt | Dla maturzystów | Firma
    - Bottom: copyright, social links

#### Polish Copy Strings (Verbatim)
**Nav & Hero:**
- "Matura Trainer — AI korepetytor zgodny z CKE"
- "Oceni Cię *tak samo* jak egzaminator *CKE*."
- "Rozwiąż oficjalne zadanie na kartce. Zrób zdjęcie. AI czyta pismo i sprawdza kryterium po kryterium wg oficjalnej rubryki CKE — w 15 sekund, o 3 w nocy, bez tutora."
- "Sprawdź swoje rozwiązanie" (primary CTA)
- "Zobacz jak to działa" (secondary CTA)
- "541 oficjalnych zadań CKE 2015–2025"
- "Podstawa + rozszerzenie"
- "Bez karty, bez rejestracji na start"

**How It Works:**
- "Jak to działa"
- "Trzy kroki. *Zero* przepisywania."
- "Piszesz tak, jak na prawdziwej maturze — na kartce, długopisem. Reszta dzieje się sama."
- Step cards: "01 — WYBIERZ" / "02 — ROZWIĄŻ" / "03 — DOSTAJESZ RAPORT"

**Killer Feature:**
- "Dlaczego to działa"
- "Nie zgadujemy. *Czytamy* oficjalną rubrykę CKE."
- Input tag: "01 — INPUT"
- System prompt tag: "02 — SYSTEM PROMPT" (accented)
- Output tag: "03 — OUTPUT"
- Testimonial: "Generyczny „AI tutor" zgaduje. Matura Trainer *dostaje kryteria gotowe*. Różnica: ocena powtarza decyzję prawdziwego egzaminatora CKE — *z cytatem z dokumentu*, dzięki któremu wiesz, *co dokładnie* masz poprawić."

**Comparison:**
- "Porównanie"
- "Tańszy niż pizza. *Dokładniejszy* niż tutor."
- "Dlaczego nie wystarczy zwykły ChatGPT, generyczny kurs online, ani nawet dobry korepetytor."
- Row headers: Koszt, Zgodność oceny z CKE, Feedback na zadania otwarte, Czas odpowiedzi, Adaptacja do Twoich słabości, Pokrycie bazy zadań, Kalibracja trudności, PP vs PR

**Proof:**
- "Dane, na których stoi Matura Trainer."
- "541 oficjalnych zadań CKE z 22 sesji głównych"
- "191 unikalnych kodów wymagań CKE zmapowanych deterministycznie"
- "25 sub-tagów w 4 działach z oficjalnego informatora"
- "~14s średni czas oceny kryterium po kryterium"
- "Formuła trudności: 1500 − 400·log₁₀(p/(100−p)), gdzie *p* to odsetek zdających..."

**Pricing:**
- "Cennik"
- "Jedna pizza. Cała matura."
- "Bez subskrypcji-pułapki, bez karty na start. Zaczynasz z 3 darmowymi zadaniami."
- Próbka: "0 zł na zawsze" | "3 zadania z AI ocenianiem" | "Dostęp do bazy 541 zadań (podgląd)" | "Statystyki mastery per temat" | "Zacznij za darmo"
- Sprint (featured): "Polecane" | "Sprint · 4 tygodnie" | "Dla maturzysty w ostatnim miesiącu. Jednorazowo." | "29 zł jednorazowo" | "dostęp do 5 maja 2026" | "Bez limitu ocenianych rozwiązań" | "Cała baza 541 zadań, PP + PR" | "Adaptacyjne sugestie (Elo per-tag)" | "Historia prób, re-drill słabych" | "Eksport postępu dla rodzica" | "Odblokuj za 29 zł"
- Roczny: "Roczny" | "Dla osób, które zaczynają wcześniej. Rok przygotowań." | "19 zł / miesiąc" | "anulujesz kiedy chcesz · 12 × 19 zł = 228 zł" | Feature list with Gemini Pro, symulacja egzaminu, panel rodzica | "Wybierz plan roczny"
- "Wszystkie ceny brutto. Faktura na życzenie. Gwarancja zwrotu w 14 dni — bez pytań."

**FAQ (Questions):**
- "Czego się *zwykle* obawiacie."
- "Skąd pewność, że ocena AI jest zgodna z CKE?"
- "Czy muszę przepisywać rozwiązanie na komputer?"
- "Czy to zastąpi mi korepetytora?"
- "Ile zadań realnie zrobię przez 29 zł?"
- "Skąd bierzecie zadania?"
- "A jeśli AI popełni błąd w ocenie?"
- "Matura to 6 maja — czy jeszcze zdążę?"
- "Czy moje dane są bezpieczne?"

**Final CTA:**
- "16 dni to *wystarczająco dużo*—jeśli wiesz, gdzie tracisz punkty."
- "Zacznij od jednego zadania. Zobacz, jak wygląda ocena zgodna z CKE. Bez karty, bez konta."
- "Rozwiąż pierwsze zadanie"
- "Matura podstawowa: 6 maja 2026 · [dni], [godzin]"

---

### Screen B: Matura App — Desktop / Home

**File:** Matura Desktop.html  
**Purpose:** Home/dashboard for logged-in student; also serves as template for all interior screens  
**Breakpoints:** Desktop (900px+), Mobile (≤900px)

#### Layout Structure (Desktop)
1. **Sticky header** (small, 14px 32px padding)
   - Left: Brand logo (24px icon + text)
   - Center: (hidden on mobile)
   - Right: User menu (avatar, name, settings), Wyloguj

2. **Two-column layout (desktop)**
   - **Left sidebar** (280px fixed, sticky): 
     - Quick stats card (streak, tasks solved, total points)
     - Weak topics drill-down (list of 3-5 worst topics, clickable)
     - Recent activity (last 5 attempts with status dots)
   - **Main area** (flex 1): 
     - Progress summary hero (large %), goal marker on bar
     - Today's recommendation card (adaptive task, spark icon = "weak spot")
     - Mega-tag mastery grid (4 cols, one per category)
     - Task browser filters + results (default: all, sortable)

3. **Task browser** (sticky header above scroll)
   - Filter bar: Level (PP/PR segmented), Status (All/Unsolved/Partial/Solved), Search
   - Year-grouped collapsible lists (2025, 2024, ... 2015)
   - Each year row shows: Year · count · mini progress bar · expand/collapse toggle
   - Per-task row: number · difficulty badge (right) · title · type · points

#### Mobile Layout (≤900px)
- Collapses to single column
- Sidebar → bottom tab bar (Home | Browse | Progress | Profile)
- Header becomes top bar (sticky)
- All sections stack vertically

#### States Shown
- **Unsolved**: dashed border, no dot fill
- **Partial (warn)**: amber bg, dot fill
- **Solved (ok)**: green bg, dot fill
- Task expandable year rows show synthetic counts ("+ 18 więcej zadań...")

#### Polish Copy (Desktop App)
- "Cześć, [USER.name] · [exam]" (greeting)
- "Zostało *16 dni* do matury."
- "Cel: matura [level] z wynikiem [target]%"
- "SERIA" | "dni z rzędu"
- "WBITE" | "z 541 zadań"
- "PUNKTY" | "łącznie"
- "Na dziś · dobrane do Ciebie" (section)
- "Słabe miejsce" (chip)
- "Słabe tematy" (section)
- "[score]" (tabular) | "[attempts] prób · poniżej celu"
- "Ostatnio" (recent activity)
- "Baza zadań" (mobile list title)
- "Podstawa" / "Rozszerzenie" (level toggle)
- "Szukaj numeru lub treści…" (search placeholder)
- "Wszystkie" / "Nierozwiązane" / "Częściowo" / "Wbite" (status tabs)
- Task type: "Zamknięte ABCD" or "Otwarte"

---

### Screen C: Task Detail Page

**File:** screens-detail-solve.jsx  
**Purpose:** Full task metadata + solve entry point  
**Breakpoints:** Desktop (side-by-side) / Mobile (stacked)

#### Layout
**Header:**
- Back button + "Lista zadań"
- Chips: Task number | Year · Level | Type | Points

**Task Text:**
- Serif font, large (24px mobile, larger desktop)
- Pretty-wrap text

**Primary CTA:**
- `btn btn-accent`, full width, icon + "Rozwiąż i sprawdź z AI"
- Subtext: "Zrób zdjęcie swojego rozwiązania — ocena w ~15 sekund"

**Meta grid (2×2 on mobile, may be 2×2 or 1×4 on desktop):**
- Dział (mega-tag with color dot) + sub-tag
- Trudność (big serif num/100) + label (łatwe/średnie/trudne)
- Rozwiązało (solve %) + "uczniów CKE"
- Twoje próby (count) + "najlepiej X/Y pkt"

**Official Materials Section:**
- 3 clickable rows: Arkusz egzaminacyjny (PDF icon) | Zasady oceniania (book icon) | Sprawozdanie CKE (chart icon)
- Each has label + meta (page number / "rubryka" / "statystyki")

**CKE Requirement Card:**
- Badge: mono code (e.g., "I.3") + "Obszar I · Podstawa 2023"
- Body: requirement text (e.g., "Zdający stosuje własności pierwiastków...")

**Collapsible Sections (2 cards, can be expanded independently):**
1. "Odpowiedź i krótkie rozwiązanie" — expandable
2. "Pełna rubryka oceniania CKE" — expandable (longer content)

#### Polish Copy
- "Lista zadań" (back link)
- "Zadanie [num]" | "[year] · [level]" | "[type]" | "[points] pkt"
- "Dział" | "Trudność" | "Rozwiązało" | "Twoje próby"
- "/ 100" | "uczniów CKE" | "najlepiej X/Y pkt"
- "Oficjalne materiały CKE"
- "Arkusz egzaminacyjny" / "Zasady oceniania" / "Sprawozdanie CKE"
- "str. [N]" / "rubryka" / "statystyki"
- "Wymaganie z podstawy CKE"
- "Odpowiedź i krótkie rozwiązanie"
- "Pełna rubryka oceniania CKE"

---

### Screen D: Solve Flow (Multi-Step)

**File:** screens-detail-solve.jsx (SolveIntro, SolveCapture, SolveGrading, SolveResult)  
**Purpose:** Photo capture, AI grading progress, results breakdown  
**Breakpoints:** Mobile-first (full viewport 100% height)

#### Step 1: Solve Intro
- Back button + "Wróć"
- Heading: "Rozwiąż zadanie na kartce."
- Lead: "Gdy skończysz — zrób zdjęcie. AI oceni je zgodnie z oficjalną rubryką CKE i pokaże, gdzie tracisz punkty."
- Task card (white bg, border, rounded): chips + serif task text + button "Otwórz pełną treść w arkuszu — str. [N]"
- Tips card (3 rows with emoji + text):
  - "📄 Jedno zdjęcie = jedno zadanie. Nie łącz kilku."
  - "✏️ Pisz czytelnie. Drukowanymi, jeśli możesz."
  - "💡 Dobre światło, kartka w kadrze, bez pomiętej."
- CTA buttons: `btn btn-accent` "Zrób zdjęcie rozwiązania" (camera icon) + `btn btn-ghost` "Załącz z galerii"

#### Step 2: Solve Capture
- Full-screen camera interface (black background: #0a0a0a)
- Top bar (gradient fade): close button | "Zadanie [num] · [points] pkt" | spacer
- Main area: fake paper preview with perspective transform, hand-written text mockup
- Viewfinder overlay (4 corner brackets, white 2px)
- Bottom control bar: "Galeria" (text) | Big white shutter button (62px diameter) | "Flash" (text)

#### Step 3: Solve Grading (Loading)
- Full screen, bg-light, flex column center
- Large pulsing icon (accent-soft bg, accent icon, 96px)
- Heading: "AI ocenia Twoje rozwiązanie" (serif, 22px)
- Stages list (below, 100% max 300px):
  ```
  ● (complete) → ✓ Odczytuję pismo…
  ● (active) → ◌ Porównuję z rubryką CKE…
  ○ (pending) → ○ Sprawdzam kryterium za kryterium…
  ○ (pending) → ○ Gotowe.
  ```
  Each stage transitions every ~900ms
- Progress bar (small, 3px height, full width)
- Time remaining (mono): "~X s"

#### Step 4: Solve Result
- Hero section (colored background: ok-soft / warn-soft / bad-soft depending on % earned)
  - "Zadanie [num] · [year] [level]" (small)
  - "Świetnie, [NAME]!" or "Dobry kierunek." or "Spróbujmy jeszcze raz." (serif, 26px)
  - Score display: big serif tabular num (earned) / smaller (max)
  - Insight: "Geometria analityczna +7" (trend icon, bold tabular)
  - Explanation text (color-coded by outcome)

- Criteria breakdown section (titled "Oceniane kryteria — zgodnie z rubryką CKE")
  - Card with per-criterion rows (borders, expandable details "Dlaczego tak?")
  - Each row: colored badge (ok/bad) | label | points (tabular) | optional "why" explanation (indented, bg-2)

- Your solution card: small paper preview (76×? aspect) + "AI odczytało... Stuknij, żeby zobaczyć szczegóły →"

- Next task suggestion: similar card, "Podobny temat" chip, serif task text, "Zadanie X · [year] [level]"

- Action buttons:
  - `btn btn-accent` "Kolejne zadanie" (arrow icon)
  - `btn btn-ghost` "Prześlij inne zdjęcie tego samego zadania"
  - Text link "Wróć do zadania"

#### Polish Copy (Solve Flow)
- "Rozwiąż zadanie na kartce." (heading)
- "Gdy skończysz — zrób zdjęcie..." (lead)
- "Wskazówki żeby AI oceniło Cię dobrze" (section)
- "Zrób zdjęcie rozwiązania" (CTA)
- "Załącz z galerii" (CTA)
- "Zadanie [num] · [year] [level]" (camera top bar)
- "AI ocenia Twoje rozwiązanie" (grading heading)
- "Odczytuję pismo…" / "Porównuję z rubryką CKE…" / "Sprawdzam kryterium za kryterium…" / "Gotowe."
- "Świetnie, Maja!" (result hero)
- "Dobry kierunek." (partial result)
- "Spróbujmy jeszcze raz." (poor result)
- "Oceniane kryteria — zgodnie z rubryką CKE" (section)
- "Obliczenie długości odcinka AB" (criterion label)
- "Dlaczego tak?" (expandable)
- "Twoje rozwiązanie" (section)
- "AI odczytało Twoje pismo i porównało z rubryką. Stuknij, żeby zobaczyć szczegóły."
- "Następne zadanie — dobrane do Ciebie" (section)
- "Podobny temat" (chip)
- "Kolejne zadanie" (CTA)
- "Prześlij inne zdjęcie tego samego zadania" (CTA)
- "Wróć do zadania" (text link)

---

### Screen E: Progress / Mastery View

**File:** screens-progress-profile.jsx (MobileProgress)  
**Purpose:** Per-tag progress, overall readiness, weekly activity heatmap  
**Breakpoints:** Mobile-first

#### Layout
- Header: "Postęp" (serif, 26px)
- Subtext: "Opanowanie tematów · zgodnie z wymaganiami CKE"

- **Readiness hero** (card, accent-soft gradient bg)
  - Flex between: "Gotowość do matury" (label) | "cel [target]%" (right)
  - Big number (serif, 52px) + "%" + trending badge "Geometria analityczna +7" (trend icon, tabular)
  - Progress bar (8px height, accent fill) with goal marker (1px vertical line at target %)
  - Explainer: "Do celu brakuje [N] pkt procentowych..."

- **Mega-tags grid** (2×2, each clickable to filter)
  - Card per tag: dot color | label | big number (serif, 24px) + "%" | 4px progress bar

- **Mastery list** (sorted worst-first, optionally filtered by mega-tag)
  - Per-tag row: 
    - Left: large circle badge (44×44) with tabular num + "%" inside, bg-color by score (ok/warn/bad)
    - Middle: tag name (serif?) | mega-tag with color + attempt count | tiny progress bar with goal marker
    - Right: chevron

- **7-day activity heatmap** (card, 7 columns)
  - Each day: column of bar chart | day label (Pn Wt Śr...)
  - Today highlighted (accent color)
  - Below: summary row "35 zadań w tym tygodniu" | "66 punktów zdobytych" | "42 min średnio dziennie"

#### Polish Copy
- "Postęp" (heading)
- "Opanowanie tematów · zgodnie z wymaganiami CKE" (subheading)
- "Gotowość do matury" (label)
- "cel [target]%" (label)
- "Do celu brakuje [N] pkt procentowych. W najbliższych 16 dniach skupiamy się na pochodnych i stereometrii."
- "Działy" (section)
- "Wszystkie tematy" (section header)
- "od słabych" (suffix)
- "Ostatnie 7 dni" (section)
- "[day] — Poniedziałek" etc.
- "zadań w tym tygodniu" | "punktów zdobytych" | "min średnio dziennie"

---

### Screen F: Profile / Settings

**File:** screens-progress-profile.jsx (MobileProfile)  
**Purpose:** User settings, exam goal, streaks, achievements, logout  
**Breakpoints:** Mobile-first

#### Layout
- **Profile hero** (accent-soft gradient, center-aligned)
  - Avatar circle (76px, gradient bg, initial in serif)
  - Name (serif, 24px)
  - School + class (small, gray)

- **Exam goal card** (main card, highlighted)
  - Icon badge (52×52, bg-2) with big tabular num "16" + "dni"
  - Right: "Matura [LEVEL]" (serif, 18px) | "[exam] · cel [target]%"
  - Button: "Zmień" (small, accent-ink)
  - Tip box (bg-2): "Żeby osiągnąć cel, rozwiąż *średnio 8 zadań dziennie*..."

- **Streak + Tasks stats** (2-column grid)
  - Left: "SERIA" label + big num (tabular, serif, 32px) | "dni z rzędu" | 14-day bar chart (colored streaks)
  - Right: "ZADANIA" label + big num + "z 541 · [%]" + progress bar

- **Achievements** (horizontal scroll, circles with emoji)
  - Got achievements: full color, opaque
  - Locked: 0.35 opacity, dashed border
  - Each: emoji (22px) | label below

- **Settings list** (card rows, clickable)
  - Icons + labels | meta right
  - Rows: Cel i poziom matury | Przypomnienia | Podręcznik CKE | Eksport postępu

- **Footer actions** (card rows)
  - Pomoc i FAQ | O aplikacji | Wyloguj (danger color)
  - Version: "Matura Ready · wersja 1.4.2"

#### Polish Copy
- "[NAME] Kowalska" (name)
- "IV LO im. Marii Skłodowskiej · klasa 3c" (school)
- "Mój cel maturalny" (section)
- "dni" (label in goal badge)
- "Matura [LEVEL]"
- "[exam] · cel [target]%"
- "Zmień" (button)
- "Żeby osiągnąć cel, rozwiąż *średnio 8 zadań dziennie* — z czego co najmniej 3 z działów uznanych za słabe."
- "SERIA" | "dni z rzędu" | "rekord: 18 dni"
- "ZADANIA" | "z 541 · [%]" | "łącznie [N] pkt"
- "Odznaki" (section)
- "10 dni" / "100 zadań" / "Cel miesiąca" / "Speedrun" / "Mistrz PR" (achievement labels)
- "Ustawienia" (section)
- "Cel i poziom matury" | "[level] · [target]%"
- "Przypomnienia" | "18:00 codziennie"
- "Podręcznik CKE 2023" | "podstawa programowa"
- "Eksportuj postęp" | "PDF · CSV"
- "Pomoc i FAQ" | "O aplikacji" | "Wyloguj"
- "Matura Ready · wersja 1.4.2"

---

## 4. Component Catalog

### Reusable Components

#### Button Variants
| Name | Class | HTML | Props | States | Where |
|------|-------|------|-------|--------|-------|
| Primary | `.btn.btn-primary` | `<button>` or `<a>` | children, onClick, href | default, hover (darker bg) | Rarely used, prefer accent |
| Accent | `.btn.btn-accent` | button/a | children, onClick, href | default, hover (brightness 1.05) | Primary CTAs (Zacznij, Sprawdź, Kolejne zadanie) |
| Ghost | `.btn.btn-ghost` | button/a | children, onClick, href | default (light border), hover (bg-2) | Secondary CTAs (Zobacz jak..., Załącz z galerii) |
| Big | `.btn-big` modifier | button | padding 15px 26px, larger font | — | Landing page CTAs, large viewport buttons |
| Small | inline `padding: 7px 14px` | button | — | — | Nav buttons (Zaloguj) |

#### Chips / Pills
| Name | Class | HTML | Props | Variants | Where |
|------|-------|------|-------|----------|-------|
| Chip (outline) | `.chip` | span | children | default, solid, ok, warn, bad, accent | Task metadata (year, level, type, points) |
| Chip Solid | `.chip.chip-solid` | span | children | (dark bg, light text) | Task number, status badges |
| Chip Status | `.chip.chip-ok` / `warn` / `bad` | span | children | colored soft bg + matching text | Solution status, criterion verdicts |
| Chip Accent | `.chip.chip-accent` | span | children | accent-soft bg, accent-ink text | "Słabe miejsce", "Podobny temat" |

#### Cards
| Name | Class | HTML | Props | Variants | Where |
|------|-------|------|-------|----------|-------|
| Card | `.card` | div | children, onClick (optional) | default (white surface, border), padding varies | Every section container |
| Card (clickable) | `.card` on button | button | children, onClick, style override | hover: slight shadow/lift | Task rows, weak topic rows, recommendation |
| Card (collapsible) | `.card` | div | open state managed | (see Collapsible below) | Rubric, answer reveal |

#### Progress & Status Indicators
| Name | HTML | Props | States | Where |
|------|------|-------|--------|-------|
| Dot (inline status) | `<div class="dot dot-ok/warn/none">` | className | ok (green), warn (amber), none (gray) | Task list rows, activity feed |
| Status Badge (circle) | `<div style={{width: 14/22/32, height: ..., borderRadius: '50%', background: ...}}>` | size, color | ok/warn/bad/pending | Criterion verdict circles |
| Progress Bar (thin) | `<div style={{height: 3/4/8, borderRadius: ..., background: var(--line), overflow: hidden}}>` with inner fill | height, width %, accent color | default, with goal marker | Progress displays, year summaries |
| Mini Progress (inline) | Small bar inside year/topic row | width %, height 4px | ok/warn color fill | Task browser year rows, mastery list |
| Large Number Display | `<div className="font-serif tabular" style={{fontSize: ...}}>` | size (28px to 56px) | used with smaller "/ max" text below | Scores (2/3 pkt), readiness %, attempts |

#### Form Elements
| Name | HTML | Props | States | Where |
|------|------|-------|--------|-------|
| Segmented Control (PP/PR toggle) | Grid of 2 buttons, one active | onClick to setLevel, styles | active (surface bg, shadow) / inactive (transparent) | Task browser level toggle |
| Search Input | `<input placeholder="..."">` | value, onChange | outline: none, bg: transparent, color: ink | Task browser, task list search |
| Collapsible Accordion | `.card` wrapping button (title) + expandable div (content) | title, open state, onToggle | max-height: 0 → 400px, opacity fade | FAQ items, task detail rubric/answer |
| Status Filter Pills | Grid of small buttons (pill shape) | onClick, dotted border when selected | pill (border-radius: 9999px), toggle bg: ink / transparent, color toggle | Task browser status tabs |

#### Navigation
| Name | HTML | Props | Where |
|------|------|-------|-------|
| Sticky Header (desktop) | `<header sticky>` nav-inner with flex layout | brand, links, user menu | Top of every screen |
| Mobile Top Bar | Minimal header with back button, title | back callback, title string, right slot | Task detail, solve flow, screens |
| Bottom Tab Bar (mobile) | Fixed bottom, 5 buttons | activeTab, onTabChange | Mobile Home/List/Progress/Profile/Settings |
| Back Link | `<button>` with Icon.back + text | onClick callback | Task detail, solve flow, nested screens |

#### Modal / Dialog Patterns
| Name | HTML | Props | Usage | Where |
|------|------|-------|-------|-------|
| Expandable Section | `.card` with button + hidden content | open state, onToggle | Non-modal expand (no overlay) | Collapsible in task detail, result criteria |

### Less Common Components

#### Icon System
All icons are 20×20 SVG, stroke-based, `currentColor` filled. Minimal set:
- `Icon.camera`, `Icon.chart`, `Icon.user`, `Icon.grid`, `Icon.search`, `Icon.filter`
- `Icon.check`, `Icon.close`, `Icon.arrow`, `Icon.back`, `Icon.chevR`, `Icon.chevD`
- `Icon.plus`, `Icon.sparkle`, `Icon.fire`, `Icon.pdf`, `Icon.book`, `Icon.spark`, `Icon.trend`, `Icon.target`

#### Mega-tag Color Legends
Small dot + label, inline (3-4px dot, margin-right: 3-6px). Used in:
- Progress cards, mastery lists
- Task detail meta card
- Filter badges

#### Camera/Capture UI
- Viewfinder corners (4×20px brackets, 2px white stroke, positioned absolute at inset 18px)
- Shutter button (62px white circle, 4px border, glow shadow)
- Flash/Gallery text buttons (white, 12px, 0.8 opacity)
- Top gradient fade (linear-gradient(180deg, rgba(0,0,0,0.5), transparent))

#### Grading Progress Indicator
- Circular pulsing icon (96px, accent-soft, accent color center, animation: scale 1 → 1.08 → 1)
- Stages checklist with animated dots (steps show completed ✓, current ◌ pulsing, pending ○)
- Progress bar (3px, full width, accent fill transitions)

---

## 5. Navigation Model

### Top-Level Sections
1. **Home / Dashboard** (/)
   - Progress summary hero
   - Today's recommended task
   - Quick weak topics drill
   - Recent activity

2. **Task Browser** (/browse or /tasks)
   - Filters: Level (PP/PR), Status (all/unsolved/partial/solved), Search
   - Year-grouped collapsible lists
   - Per-task clickable rows (opens detail)

3. **Task Detail** (/task/[id])
   - Full metadata
   - "Solve & Check with AI" CTA (enters solve flow)
   - Collapsible answer + rubric
   - Link to PDF on CKE

4. **Solve Flow** (/solve/[id])
   - Multi-step: Intro → Capture → Grading (loading) → Result
   - Result page shows criteria breakdown, next task suggestion

5. **Progress / Mastery** (/progress)
   - Overall readiness %
   - Mega-tag summary grid
   - Per-tag mastery list (sorted worst-first)
   - 7-day activity heatmap

6. **Profile / Settings** (/profile or /settings)
   - User info, exam goal, streak, achievements
   - Settings list (reminder time, export, etc.)
   - Logout

### Desktop Structure
- **Sticky top nav** (brand + nav links)
- **Left sidebar** (sticky, 280px): quick stats, weak topics, recent activity
- **Main content area** (flex 1): all screens render here

### Mobile Structure
- **Top bar** (sticky): back button (if nested), title, right actions
- **Main content** (full width, scroll)
- **Bottom tab bar** (fixed): Home | Browse | Progress | Profile | (Settings integrated into Profile)

### No Authentication Screen in Designs
Landing page has "Zaloguj" and "Zacznij za darmo" CTAs, but actual login/signup flows are **not mocked**. Assume they exist elsewhere. First logged-in screen is Home (/).

---

## 6. Distinctive Visual Details Worth Preserving

### 1. **Hand-Written Font for Solution Mockups**
In landing page hero and solve capture preview, student solutions are rendered in `fontFamily: 'Caveat', 'Bradley Hand', cursive` (18px) to look like actual handwriting. This is **not** a fallback; it's intentional to show "write naturally, no LaTeX."

### 2. **Paper Texture Lines**
Background pattern in solution paper cards:
```css
background: repeating-linear-gradient(0deg, oklch(0.98 0.005 80), oklch(0.98 0.005 80) 22px, oklch(0.90 0.01 80) 22px, oklch(0.90 0.01 80) 23px);
```
Or smaller in grading preview:
```css
repeating-linear-gradient(0deg, oklch(0.98 0.005 80), oklch(0.98 0.005 80) 8px, oklch(0.90 0.01 80) 8px, oklch(0.90 0.01 80) 9px);
```
Creates a subtle ruled-paper effect. **Do not use opacity overlays;** bake it into the gradient.

### 3. **3D Paper Perspective**
Landing page hero visual cards use:
```css
transform: rotate(-2deg), perspective(800px) rotateX(3deg)
```
This tilts the cards slightly to suggest physical "papers on desk" rather than flat UI mockups.

### 4. **Rotated Card Stamp**
The grading verdict card has a rotated stamp (transform: rotate(8deg)) positioned absolutely at top-right, saying "OCENIONE · 14s" (mono font, 10.5px, dark bg, white text). This is a visual touch that reinforces the "exam grader" metaphor.

### 5. **Accent Color Restraint**
Terracotta (`oklch(0.68 0.15 55)` = roughly `#c97a3a`) is used **only** for:
- Primary CTA button backgrounds
- Progress bar fills
- Trending indicators in result cards
- Pulsing dot in hero eyebrow (animated)
- Active tab indicators
- Mega-tag accent border (when filtered)

Never used for decorative accents, tag colors, or highlights. Breaking this rule destroys the refinement.

### 6. **Blur Backdrop (Nav)**
```css
backdrop-filter: saturate(180%) blur(14px);
-webkit-backdrop-filter: saturate(180%) blur(14px);
background: oklch(from var(--bg) l c h / 0.78);
```
Creates a frosted-glass effect on the sticky nav. **Both the filter AND the semi-transparent background are necessary.** This is subtle but distinctive.

### 7. **Animated Dots in Loading States**
```css
.dots::after { content: ''; animation: dots 1.2s steps(4) infinite; }
@keyframes dots { 0% { content: '' } 25% { content: '.' } 50% { content: '..' } 75% { content: '...' } }
```
Used in "Sprawdzam..." loading messages. The dots animate character-by-character, not opacity. This feels more mechanical/precise.

### 8. **Criterion Validation Animation (slideIn)**
When grading result displays criteria, each row slides in with staggered delay:
```css
animation: slideIn .3s ease-out ${index * 0.15}s both;
@keyframes slideIn { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: translateY(0) } }
```
Not all at once; sequential entrance with short delays. This rhythm is part of the "methodical grading" story.

### 9. **Mono Font for CKE Codes**
Any CKE requirement code (e.g., "I.3", "R6.3", "VIII.2") is **always** rendered in monospace (JetBrains Mono), small (11-12px), dark on light badge background. This differentiates them visually from normal text and signals "official classification."

### 10. **No Rounded Corners on Text Inputs**
Search inputs and text inputs use `border-radius: 8px` or `border-radius: 10px`, but never rounded-full or 12px+. Keeps them tight and functional.

### 11. **Segmented Control Styling (PP/PR Toggle)**
The two-button level switcher uses:
```css
padding: 3px, background: var(--bg-2), border-radius: 10px, border: 1px solid var(--line)
Active: padding: 8px 10px, borderRadius: 8px, background: var(--surface), box-shadow: 0 1px 3px rgba(0,0,0,0.06)
```
Subtle shadow on the active button; no bold color change, just surface elevation + shadow.

### 12. **Eyebrow Labels (Monospaced, All-Caps)**
Section labels like "01 — WYBIERZ" or "02 — SYSTEM PROMPT" use:
```css
font-family: var(--mono); font-size: 10.5-11.5px; text-transform: uppercase; letter-spacing: 1px;
```
Mono + all-caps + letter-spacing gives them a technical, precise feeling. Used extensively on landing page.

### 13. **Collapsible Plus Icon Rotation**
FAQ items have a plus icon that rotates 45deg when open (transform: rotate(45deg), transition: .25s). This is a common pattern but worth noting because **the transition duration is 0.25s**, slightly longer than typical (0.15s), giving the rotation a deliberate feel.

### 14. **Quote Mark (Serif, Large)**
Testimonial quote on landing page opens with a large serif quotation mark (font-serif, 64px, color: accent, semi-transparent). This is pure typography, no icon. Distinguishes it from standard text.

### 15. **Day Abbreviations (Polish)**
Weekly activity chart uses Polish day abbreviations: Pn, Wt, Śr, Cz, Pt, Sb, Nd. **Not** Mon, Tue. Localization detail.

### 16. **Streak Bar Chart**
In profile card, the 14-day streak history uses a bar chart where each day is a thin bar (flex: 1, height: 4px). Completed days are accent color, incomplete are light gray. The **current day stands out** (full color, possibly slightly taller). This is not just a list; it's a visual history.

---

## 7. Open Questions / Ambiguities

### Missing / Underspecified
1. **Empty States**: What does the task browser show if no tasks match filters? What about progress page if the user has 0 attempts? Empty state design is not shown.

2. **Loading States (beyond grading)**: The grading flow is richly animated, but what about initial task list load? Task detail fetching? No spinners/skeletons designed.

3. **Error States**: What if photo upload fails? Grading API error? Network timeout? No error modal or inline error design is provided.

4. **Geometry Figure Attachments**: The CLAUDE.md notes that Phase 1B (49 geometry tasks) require figure crops. The design shows no image attachment/preview UIs for geometry figures. **Critical gap** for full implementation.

5. **Desktop Task Browser Details**: Matura Desktop.html shows the shell and styles but the actual task table rows are not fully mocked. Column order, sticky header behavior, pagination UI unclear.

6. **Mobile vs Desktop Solve Flow**: Is the solve flow (capture, grading, result) the same on desktop? Can you paste a photo URL instead of taking one? Not specified.

7. **Dark Mode Behavior Beyond Tokens**: Dark mode is switched via tweaks panel in Landing Page. Do all interior app screens have dark mode styling, or is dark mode landing-page only? Tokens are defined but full dark-mode app screenshots are missing.

8. **Notification / Toast Messages**: No toast/notification design for "Saved to history", "Shared attempt", etc. Assumed to be missing or handled by native OS alerts.

9. **Attempt History / Re-attempt Flow**: The progress page shows per-tag attempts count, but clicking "Prześlij inne zdjęcie tego samego zadania" is not fully specified. Does it loop back to capture, or is there a "previous attempts" view first?

10. **Keyboard / Accessibility**: No mention of focus states, tab order, screen reader labels, or A11y compliance. WCAG assumptions unknown.

11. **Animation Timing Consistency**: Individual animations (button hover, loading, transitions) are specified, but the overall "feel" of navigation transitions (page-to-page) is not designed. Does the app cross-fade, slide, or snap?

12. **Responsive Breakpoint Details**: The design notes "900px" as a cutoff, but exact behavior at intermediate sizes (600px, 768px) is not fully spelled out. Mobile-first is assumed but not guaranteed.

### Contradictions or Variants

13. **Two "Matura Ready" files**: Both `Matura Ready.html` and `Matura Playful.html` have the same title in `<title>` but different content tones. Which one is canonical? Recommend: "Ready" for the main app, "Playful" as a variant message tone (kept in the codebase but UI unchanged).

14. **Landing Page Pricing Tiers**: Three tiers (Próbka, Sprint, Roczny) are shown with full copy, but actual business model / user journey from free → paid is not specified. Do free users see all three, or is tier selection gated?

15. **Search Behavior**: Task list search is shown on mobile, but desktop task browser doesn't explicitly show a search box. Is it in the sidebar, or toolbar? Not clear.

### Data & API Contract Gaps

16. **Live Countdown (Matura Date)**: Landing page has a live countdown to 6 maja 2026 (computed in JS, updates every 60s). In the app, do all screens show the "X dni zostało"? Only home? Unclear.

17. **Difficulty Rating Scale**: Tasks show a numeric difficulty (0–100 scale). The proof strip mentions logit formula, but UI only shows the raw number. Are there visual tiers (bands) or just the raw score?

18. **Mega-tag vs Sub-tag Display**: Task detail shows both mega-tag (Algebra, Geometria, etc.) and sub-tag (Geometria analityczna, etc.). Task browser filters by mega-tag and sub-tag, but the filter UI is not fully shown for desktop.

---

## Recommendations Before Implementation

1. **Clarify Dark Mode Scope**: Decide if dark mode applies to the entire app or just marketing. Update token dark variants accordingly.

2. **Design Error & Empty States**: Create mockups for network errors, empty task lists, failed uploads, grading failures.

3. **Prototype Desktop Task Browser**: Mock a full table view with columns (number, title, type, points, difficulty, solve %, your status) and the exact filter/sort behavior.

4. **Add Geometry Figure UI**: Design the image preview/attachment UI for geometry tasks (Phase 1B blocker).

5. **Specify Mobile Capture Alternative**: Can users paste a URL or file instead of camera capture on desktop? Should there be two separate UIs?

6. **Document Page Transitions**: Define slide/fade/snap behavior for navigation between screens (mobile esp.).

7. **Accessibility Audit**: Run WCAG 2.1 AA checklist; add focus states, aria labels, keyboard shortcuts.

8. **Standardize Responsiveness**: Create a full breakpoint spec (375px, 640px, 768px, 900px, 1200px+) with exact layout changes at each.

---

**End of Inventory**

Generated from:
- `Landing Page.html` — Marketing site, hero visual, pricing, FAQ
- `Matura Desktop.html` — Main app chrome (not fully analyzed due to size; see note below)
- `screens-home-list.jsx`, `screens-detail-solve.jsx`, `screens-progress-profile.jsx` — Mobile screen components
- `data.jsx` — Mock data schema, task structure
- `icons.jsx` — Icon set
- `styles.css` — Design tokens, utility classes
- `browser-window.jsx` — Chrome frame component (used for mockups only, not in final app)

**Note on Matura Desktop.html**: This file (~31KB, 1366 lines) exceeded token limits when read in full. Analysis is based on HTML structure, CSS, and inline comments visible in partial reads and supporting JSX/CSS files. If pixel-perfect reproduction of the desktop task table is needed, read the full file separately and extract the `.task-row` or `<table>` structure.
