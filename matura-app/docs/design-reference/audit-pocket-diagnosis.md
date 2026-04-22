# Pocket audit — diagnose what's wrong, fast

When the founder or a user says *"apka mnie wkurza"* or *"to jest
nieintuicyjne"*, **the complaint is vague but the cause is one of ~15
named things.** This file maps symptoms to the law/heuristic they
violate and to the first fix to try.

**How to use:**
1. Walk through the screen (or listen to the user complaint).
2. For every *"this feels off"* moment, find the row in the table.
3. Open the linked source file for deeper tactics.
4. Apply the fix, verify the complaint is gone.

**Who uses this:** `product-designer` agent first (flows + microcopy);
`design-ux` agent second (visual polish). Founder can walk it alone.

---

## Symptom → diagnosis → fix (most-common 15)

| # | Symptom | Diagnosis | First fix | Deep-dive |
|---|---|---|---|---|
| 1 | *"Nie wiem, co mam kliknąć"* | Primary CTA not unmistakable | One primary button per screen; accent color + weight + size only on that one | [DMMT §1, §10](rules-dont-make-me-think.md) · [Norman §1 Discoverability](rules-design-of-everyday-things.md) |
| 2 | *"Nie widziałem, że to klikalne"* | Missing signifier (false affordance) | Add hover/cursor-pointer, underline, chevron, or elevation to clickable rows/cards | [Norman §5 Signifiers](rules-design-of-everyday-things.md) |
| 3 | *"Kliknąłem, nic się nie stało"* | Missing/delayed feedback | Immediate visual state change (<100ms); loading label if >400ms | [Norman §2 Feedback](rules-design-of-everyday-things.md) · [Doherty Threshold](rules-laws-of-ux.md#6-doherty-threshold) |
| 4 | *"Długo ładuje, nie wiem czy działa"* | Silent long operation | Explicit progress text ("Wysyłanie... → Analizowanie..."), estimated time | [Doherty](rules-laws-of-ux.md#6-doherty-threshold) |
| 5 | *"Klikałem obok, za małe"* | Tap target too small | Min 44×44pt; 8px gap between targets | [Fitts's Law](rules-laws-of-ux.md#2-fittss-law) |
| 6 | *"Za dużo opcji, nie wiem co wybrać"* | Choice overload | Group into ≤ 5 chunks; progressively disclose the rest; default-sort by likelihood | [Hick's Law](rules-laws-of-ux.md#3-hicks-law) · [Miller's Law](rules-laws-of-ux.md#4-millers-law) |
| 7 | *"Nie działa tak jak na innych stronach"* | Convention broken | Revert to web convention unless the break has a named reason | [Jakob's Law](rules-laws-of-ux.md#1-jakobs-law) |
| 8 | *"Back button nie zachowuje filtrów"* | State not URL-encoded | Move filter state to URL search params | [Jakob's Law](rules-laws-of-ux.md#1-jakobs-law) |
| 9 | *"Nie pamiętam jak tu doszedłem"* | No breadcrumb / context | Show "X z Y" count, add breadcrumb or visible filter chips | [Miller's Law](rules-laws-of-ux.md#4-millers-law) · [DMMT trunk test](rules-dont-make-me-think.md) |
| 10 | *"Zrobiłem coś i nie wiem, czy dobrze"* | Missing confirmation / result state | Explicit "success" state with next action; never silent success | [Norman §2, Gulf of Evaluation](rules-design-of-everyday-things.md) |
| 11 | *"Nie wiem, co znaczy ten wynik"* | Raw data without context | Show comparison point ("Ty: 54%, CKE: 47%"); explain deduction next to the rubric item missed | [Norman Conceptual Models](rules-design-of-everyday-things.md) · [Tesler's Law](rules-laws-of-ux.md#8-teslers-law) |
| 12 | *"Error mnie przerażił"* | Hostile error message | Humane Polish copy; name what happened; offer retry or contact | [Peak-End Rule](rules-laws-of-ux.md#5-peak-end-rule) · `product-designer` error-state rules |
| 13 | *"Za dużo tekstu, poddałem się"* | Cognitive overload (unread walls) | Halve the copy, twice; headers do the scanning work | [DMMT Law 3](rules-dont-make-me-think.md) |
| 14 | *"Wygląda słabo, nie ufam"* | Visual craft deficit | Pass D audit: spacing scale, one serif, tabular-nums, no gradient, no shadow-xl | [Aesthetic-Usability](rules-laws-of-ux.md#7-aesthetic-usability-effect) · [RU](rules-refactoring-ui.md) |
| 15 | *"Czemu ja muszę to robić, a nie apka?"* | Complexity shifted to user | Absorb into the system: deterministic defaults, smart parsing, good error recovery | [Tesler's Law](rules-laws-of-ux.md#8-teslers-law) |

---

## Quick-run audit (5 minutes per screen)

For any screen the founder says "feels off", walk this in under 5 min:

### Step 1 — The 1-second test
Open the screen. Close your eyes. Open again. Can you answer all three
in < 1 sec without reading?
- What is this page?
- What can I do here?
- What's the primary action?

**If no → violations: #1, #2, #7, #13.** Start there.

### Step 2 — The "squint test"
Squint until text blurs. Does the primary CTA still dominate? Are
sections still distinguishable?

**If no → violations: #1, #14.** Visual hierarchy failure.

### Step 3 — The "simulated click"
Point at each interactive element (without clicking). Can you predict
exactly what will happen? Does it match web conventions?

**If no → violations: #2, #7, #10.** Affordance/mapping failure.

### Step 4 — The "stress test"
Imagine a user on phone, at 11pm, 2 weeks before exam, stressed. Can
they do the primary task in ≤ 3 taps, ≤ 20s, without thinking?

**If no → violations: #5, #6, #9, #13.** Friction / cognitive load
failure.

### Step 5 — The "peak and end"
What is the most intense moment on this screen (peak)? Is it positive
or negative? What is the last thing the user sees before leaving (end)?
Do both reinforce "this product works"?

**If no → violation: #12 or #4 or #10.** Fix the peaks and ends first
— they define the emotional memory of the product.

---

## When to escalate beyond this file

- **Flow-level problem** (3+ screens involved, unclear sequence):
  invoke `product-designer` agent.
- **Visual craft problem** (typography, color, spacing, animation):
  invoke `design-ux` agent.
- **Unknown-cause problem** (user says "wkurza mnie" but you can't
  pin which row above): run [usability testing](rules-ui-audit-checklist.md#usability-testing-cadence-krugs-cheap-version)
  — 3 matura students, 45 min each, watch where they stall.

---

## Change log

### 2026-04-22 — Initial assembly

Written in response to founder feedback *"chodzę po apce, ciągle coś
mnie wkurza, nie tak jak chciałem."* Purpose: give the first-stop
diagnostic table so the pain becomes a named law, and the law points
to a fix. Shortest, highest-leverage file in this folder.
