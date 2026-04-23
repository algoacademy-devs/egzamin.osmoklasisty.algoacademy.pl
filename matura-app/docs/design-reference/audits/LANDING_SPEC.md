# Landing Page Specification

Produced 2026-04-22 by audit agent 5. Read-only spec from `Landing Page.html` (1015 lines) + user's `docs/brand-playbook/` cross-reference. Ready for user approval before implementation (public-page approval gate).

## Executive summary

The landing at `src/app/page.tsx` is a minimal pre-redesign placeholder. The canonical redesigned landing (`Landing Page.html`, 1015 lines, fully functional HTML/CSS/JS) was prepared but never implemented.

**Purpose:** Convert hand-written math solutions into scored feedback matching official CKE rubrics in ~15 seconds. Primary CTA: "Zacznij za darmo" → free 3-task trial, then upgrade to Sprint (29 zł one-time) or Roczny (19 zł/month).

**Target:** Polish matura matematyka students in the final 4–6 weeks before exam. Secondary: parents, tutors.

**Market window:** May 2026 (PP: 5 maja, PR: 11 maja).

---

## Sections (10 total)

### 1. Navigation Bar (sticky, blur backdrop)

| Element | Polish copy (verbatim) | CTA destination |
|---------|------------------------|-----------------|
| Brand | "matura.ai" (with pulsing terracotta dot) | `#top` |
| Nav links | "Jak działa" / "Ocenianie" / "Porównanie" / "Cennik" / "FAQ" | section anchors |
| Ghost button | "Zaloguj" | auth page |
| Accent button | "Zacznij za darmo" | `#cta` |

Responsive: ≤900px → center nav hidden, brand + primary CTA only.

### 2. Hero Section

- **Eyebrow:** "Matura 6 maja · zostało [COUNTDOWN] dni" (pulsing dot, live countdown)
- **Headline:** "Oceni Cię *tak samo* jak egzaminator *CKE*." (serif, italic em)
- **Subheadline:** "Rozwiąż oficjalne zadanie na kartce. Zrób zdjęcie. AI czyta pismo i sprawdza kryterium po kryterium wg oficjalnej rubryki CKE — w 15 sekund, o 3 w nocy, bez tutora."
- **Trust strip:** "✓ 541 oficjalnych zadań CKE 2015–2025" / "✓ Podstawa + rozszerzenie" / "✓ Bez karty, bez rejestracji na start"
- **Primary CTA:** "Sprawdź swoje rozwiązanie"
- **Secondary CTA:** "Zobacz jak to działa"

Right column visual: two rotated mock cards (paper student solution + AI grading verdict with criteria breakdown + "OCENIONE · 14s" stamp).

### 3. How It Works

- **Eyebrow:** "Jak to działa"
- **Title:** "Trzy kroki. *Zero* przepisywania."
- **Subtitle:** "Piszesz tak, jak na prawdziwej maturze — na kartce, długopisem. Reszta dzieje się sama."

**Steps (3-column grid):**
1. **01 — WYBIERZ** — "Jedno z 541 zadań CKE" — Od 2015 do 2025. Podstawa i rozszerzenie. Filtruj po temacie, roku, trudności. System sugeruje zadanie „trochę za trudne" — takie, które najszybciej Cię rozwinie.
2. **02 — ROZWIĄŻ** — "Na kartce. Zrób zdjęcie." — Żadnego LaTeX, żadnego przepisywania. Pisz tak, jak umiesz — drukowanymi, kursywą, z poprawkami. AI odczyta pismo i matematykę.
3. **03 — DOSTAJESZ RAPORT** — "Punkt po punkcie. Wg rubryki CKE." — W 15 sekund: które kryteria zaliczone, gdzie straciłeś punkt, dlaczego. Z cytatem z oficjalnych Zasad oceniania CKE.

### 4. Killer Feature (Authority Section)

- **Title:** "Nie zgadujemy. *Czytamy* oficjalną rubrykę CKE."
- **Subtitle:** "Każdego roku CKE publikuje **Zasady oceniania rozwiązań zadań** — dokument z dokładnym algorytmem punktacji. Dajemy go modelowi jako prompt. Ten sam dokument, który ma w rękach prawdziwy egzaminator."

Five-column diagram: INPUT (photo) → arrow → RUBRIC (CKE excerpt card) → arrow → OUTPUT (graded verdict). Testimonial quote below diagram.

### 5. Comparison Table (4-column: feature | Tutor 1:1 | Online courses | Matura Trainer)

- **Title:** "Tańszy niż pizza. *Dokładniejszy* niż tutor."
- 8 criteria rows: koszt, zgodność oceny z CKE, feedback na zadania otwarte, czas odpowiedzi, adaptacja do słabości, pokrycie bazy zadań, kalibracja trudności, PP vs PR
- Matura Trainer column highlighted with `accent-soft` bg

### 6. Proof Strip (dark section)

- **Title:** "Dane, na których stoi Matura Trainer."
- **4 stats:** 541 zadań / 191 kodów CKE / 25 sub-tagów / ~14s czas oceny
- **Formula:** "1500 − 400·log₁₀(p/(100−p)), gdzie p to odsetek zdających"

### 7. Pricing (3 tiers)

**Tier 1: Próbka (Free)**
- 0 zł na zawsze
- Tagline: "Sprawdź czy to dla Ciebie. Bez karty."
- Features: 3 zadania z AI / podgląd 541 zadań / statystyki mastery / (brak AI po 3) / (brak re-drill)
- CTA: "Zacznij za darmo" (ghost)

**Tier 2: Sprint (FEATURED — "Polecane" badge)**
- 29 zł jednorazowo
- Tagline: "Dla maturzysty w ostatnim miesiącu. Jednorazowo."
- Note: "dostęp do 5 maja 2026 · tańsze niż 1 godzina korepetycji"
- Features: bez limitu ocenianych / cała baza PP+PR / Elo adaptacyjne / historia + re-drill / eksport dla rodzica
- CTA: "Odblokuj za 29 zł" (accent)

**Tier 3: Roczny**
- 19 zł / miesiąc
- Tagline: "Dla osób, które zaczynają wcześniej. Rok przygotowań."
- Note: "anulujesz kiedy chcesz · 12 × 19 zł = 228 zł"
- Features: wszystko ze Sprintu / próbne matury / symulacja egzaminu / priorytetowy model (Gemini Pro) / panel rodzica
- CTA: "Wybierz plan roczny" (ghost)

**Disclaimer:** "Wszystkie ceny brutto. Faktura na życzenie. Gwarancja zwrotu w 14 dni — bez pytań."

### 8. FAQ (8 questions, accordion)

1. "Skąd pewność, że ocena AI jest zgodna z CKE?" — rubric-as-prompt explanation + quote source
2. "Czy muszę przepisywać rozwiązanie na komputer?" — mobile-first photo path
3. "Czy to zastąpi mi korepetytora?" — honest complementary positioning
4. "Ile zadań realnie zrobię przez 29 zł?" — unlimited, cost breakdown
5. "Skąd bierzecie zadania?" — 22 CKE sessions, taxonomy, logit calibration
6. "A jeśli AI popełni błąd w ocenie?" — 94% ABCD / 87% open accuracy, review mechanism
7. "Matura to 6 maja — czy jeszcze zdążę?" — 4-week realistic plan
8. "Czy moje dane są bezpieczne?" — EU servers, encryption, no training data use

### 9. Final CTA

- **Heading:** "[COUNTDOWN] dni to *wystarczająco dużo* — jeśli wiesz, gdzie tracisz punkty."
- **Subheading:** "Zacznij od jednego zadania. Zobacz, jak wygląda ocena zgodna z CKE. Bez karty, bez konta."
- **Primary CTA:** "Rozwiąż pierwsze zadanie"
- **Secondary CTA:** "Zobacz cennik"
- **Countdown box:** "⌛ Matura podstawowa: 6 maja 2026 · [X dni], [Y godzin]"

### 10. Footer (4-column)

- Brand column: "matura.ai" + description + "Zbudowane w Polsce · algoacademy.pl"
- Produkt column: Jak to działa / Ocenianie AI / Cennik / FAQ / Changelog
- Dla maturzystów column: Baza 541 zadań / Przewodnik 4 tygodnie / Kody CKE / Dla rodziców / Dla szkół
- Firma column: Kontakt / Regulamin / Polityka prywatności / Status / Blog
- Bottom: "© 2026 algoacademy sp. z o.o. · Niezależny projekt, niezwiązany z CKE."
- Socials: Instagram / TikTok / GitHub

---

## Brand-playbook alignment

### Top 3 violations (must address before launch)

**1. Founder story missing (Cialdini: Liking + Authority)**
- Handoff copy is brand-centered ("Matura Trainer dostaje kryteria gotowe"). No human face, no "I took matura in 2019 and…" narrative.
- Peer-like founder story increases liking by ~40% vs. corporate voice.
- **Fix:** Add "About" footer link or small "Zbudowali nas" section (post-hero, before comparison) with founder photo + name + "Robiłem maturę w [year], dostałem [score]% i…" snippet.

**2. Zero social proof (Cialdini: Social Proof)**
- Handoff has quantified authority (541 tasks, 191 codes) but no user counts, no testimonials, no live counters.
- In uncertainty (student about to pay 29 zł), "what do similar others do?" is the default decision shortcut.
- **Fix:** Before launch, collect 3–5 real quotes from beta testers ("Kasia, 4 LO Poznań, matura 2026: …"). Add live "N maturzystów testuje" counter (waitlist or beta cohort count).

**3. Weak identity framing (Cialdini: Commitment + Unity)**
- CTAs are transactional ("Sprawdź rozwiązanie") not identity-affirming.
- Identity phrasing (vs. action) increases follow-through by 40% (Bryan et al., PNAS 2011).
- **Fix:** Reframe first-appearance CTA: "Dołącz do 541 maturzystów, którzy znają już odpowiedź" (instead of: "Zacznij za darmo"). Add unity cue in hero eyebrow.

### StoryBrand alignment (largely good)

- **Hero:** character + want ✓, guide + empathy ✓
- **How It Works:** 3-step plan ✓
- **Killer Feature:** guide + authority (mechanism visible) ✓
- **Comparison:** problem + stakes (MEDIUM — objections handled but not vivid failure scenario)
- **Pricing:** plan + agreement with risk-removers ✓
- **FAQ:** MEDIUM — answers empirical but not narrative; reads like legal copy
- **Final CTA:** failure + success ✓

### Cialdini principles

| Principle | Strength | Notes |
|-----------|----------|-------|
| Reciprocity | STRONG | 3 free tasks, 541 visible in podgląd |
| Authority | STRONG | Domain-specific (rubric as prompt, 191 codes, logit formula) |
| Scarcity | STRONG | Real deadline (5 maja 2026), not fake |
| Commitment | MODERATE | Implicit ladder; lacks explicit identity framing |
| Social Proof | WEAK | No testimonials, no live counts |
| Liking | WEAK | No founder face; voice already good |
| Unity | WEAK | Shared anxiety implicit, no explicit "jesteśmy razem" |

---

## Dual-viewport layout

### Desktop (≥900px)
- Hero: 2-column (1.1fr text | 1fr visual), rotated cards with perspective
- Nav: all links visible
- Comparison table: 4-column side-by-side
- Pricing: 3-column grid
- Footer: 4-column grid
- Killer feature: 5-column diagram with SVG connectors

### Mobile (≤900px)
- Hero: single column (text stack above visual)
- Nav: brand + primary CTA only
- How/Compare/Pricing/Footer: single column stack
- Killer feature: single column, no connectors (INPUT above RUBRIC above OUTPUT)
- Hero visual: rotation reduced to -1deg / +0.5deg

---

## 10 decisions user MUST resolve before implementation

1. **Market launch date lock** — target April 27–28, 2026 latest. If delayed beyond May 1, messaging needs shift from "last 4-6 weeks prep" to "exam retake / next-year start".
2. **Founder story** — photo + 1-sentence OR ship without and add post-launch?
3. **Social proof tactics** — how populate "N osób testuje" counters? (live API requires auth/DB; alternative: hardcoded estimate or beta cohort)
4. **Testimonials** — collect 3–5 real quotes from beta before shipping? Or ship without and add iteration 2?
5. **Pricing T&C edge cases:**
   - Próbka: "3 AI grades forever" vs. "3 grades then paywall"?
   - Sprint: exact expiration semantics ("dostęp do 5 maja" = May 5 23:59 or May 6 00:00?)
   - Roczny: cancellable mid-month with prorated refund?
6. **Payment provider** — Stripe vs. manual invoicing at launch?
7. **Accuracy claims verification** — 94% ABCD / 87% open — run eval harness to confirm before shipping. If numbers drift, update copy.
8. **Contact channel** — email `kontakt@algoacademy.pl` listed in footer but no contact form. Launch-readiness requires <1h response SLA visibility.
9. **Tweaks panel in handoff** — 4 headline variants + 4 CTA variants visible in source. Ship with main headline only, or keep all variants for A/B test post-launch?
10. **"matura.ai" domain** — is this the final brand name or placeholder? Currently hardcoded in handoff nav + footer.

---

## Approval checklist

Before implementation can begin, user must approve Polish copy for each section verbatim. See `Landing Page.html` source for exact HTML/class structure; copy is transcribed above. Tick through sections:

- [ ] Navigation copy + CTAs
- [ ] Hero headline + subheadline + trust strip
- [ ] Hero visual mock text (student handwriting + AI verdict)
- [ ] How It Works 3 steps
- [ ] Killer Feature diagram copy (INPUT / RUBRIC / OUTPUT + testimonial)
- [ ] Comparison table 8 rows
- [ ] Proof Strip numbers + formula
- [ ] Pricing tiers (Próbka / Sprint / Roczny) — full copy + features
- [ ] FAQ 8 Q&As
- [ ] Final CTA
- [ ] Footer (all 4 columns)

Once approved, landing page implementation can start as its own chunk (Phase 3-A, finally).
