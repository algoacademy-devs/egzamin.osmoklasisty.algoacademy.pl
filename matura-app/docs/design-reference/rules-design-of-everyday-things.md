# Interaction rules from *The Design of Everyday Things* (Don Norman, rev. ed. 2013)

Norman's whole thesis can be compressed into one sentence: **when a person
fails to use a product correctly, the product is badly designed, not the
person stupid.** Every "user error" is a design defect — a missing
signifier, a broken feedback loop, a mental model the interface refused to
reveal.

Where Krug gives you **heuristics** ("don't make me think") and Refactoring
UI gives you **pixel mechanics** (spacing scales, type scales), Norman
works one level *beneath* both: he names **why an element tells you it is
clickable at all**, why feedback matters, why the gap between "what the
user wants to do" and "what the system lets them do" is the real source
of frustration.

For matura.algoacademy.pl this is load-bearing because the product is a
**novel interaction pattern** for most users: photograph a math solution,
hand it to an AI, receive graded feedback. The student has no
pre-existing mental model. Every decision in the solve flow — what the
camera button looks like, what happens after upload, how "grading..."
differs from "graded", how to retry — is Norman territory.

---

## The 7 fundamentals of design (Norman's own list)

Every interactive surface must do all seven. If any one is broken, the
user fails and blames themselves. The pre-launch audit of `/solve/[id]`
should walk this list literally.

### 1. Discoverability

**Rule:** a user can determine what actions are possible **without being
told.** If the user needs an instruction, a tutorial, or a tooltip to find
a feature, discoverability failed.

**Mechanism:** afforded actions become visible through signifiers
(arrows, labels, highlighting, shadows, motion). Hidden actions stay
hidden unless the user stumbles on them.

**For matura.algoacademy.pl:**
- "Sfotografuj rozwiązanie" button must be unmistakable on `/solve/[id]`
  load — no scroll, no expand, no hover.
- "Retry with different photo" after a bad grade must be visible, not
  buried in a menu. Students who lost points will retry only if the retry
  path is obvious.
- Previous attempts on `/task/[id]` must announce themselves — not a
  collapsed section that requires a click to discover.

### 2. Feedback

**Rule:** **every action produces an immediately-perceptible response.**
Silent actions break trust within 1–2 seconds.

**Mechanism:** visual (color change, spinner, progress bar), textual
(status message), haptic (vibration on mobile), auditory (sound — rare
on web). The feedback must be **informative** (what is happening) not
just **decorative** (generic spinner).

**For matura.algoacademy.pl:**
- Photo upload needs 3 distinct states: *uploading → sending to AI →
  analyzing*. One spinner labeled "Loading..." for 8 seconds is a
  feedback failure — the user thinks the app hung.
- Grading API call takes 5–15s. Show a progress indicator that advances
  (even estimated) rather than an indeterminate spinner.
- After grading: the score must be the first visible thing. If it renders
  "below the fold," feedback is buried.

**Anti-pattern to kill:** generic "Loading..." with no information.
Always label: *"Przesyłanie zdjęcia..."*, *"AI analizuje rozwiązanie..."*,
*"Zestawianie z rubryką CKE..."*.

### 3. Conceptual models

**Rule:** the interface must communicate **a mental model of what is
happening** that matches (or is a useful simplification of) the real
system behavior.

**Mechanism:** metaphors (folders, desks), progress indicators that
imply steps, layout that implies information hierarchy, language that
matches the user's domain.

**For matura.algoacademy.pl:**
- Current conceptual model we are teaching: *"Wysyłasz zdjęcie → AI
  sprawdza jak ludzki egzaminator → dostajesz punkty zgodnie z CKE."*
  Every screen should reinforce this model — not drift into *"AI-magicznie
  oceni"* or *"algorytm ocenia"*.
- The per-tag progress on home page teaches a model: *"Twoja matematyka
  = suma umiejętności w tagach."* If the tag names are technical (e.g.
  `Funkcje_i_Ciągi`), the model is broken. User-facing labels must be
  human Polish.
- Elo adaptive ranking needs a visible, honest model — not "AI wybrała
  dla Ciebie zadanie." Tell the student the *why*: *"Dobieramy zadanie
  trudniejsze bo ostatnio dobrze Ci poszło z tagami X i Y."*

### 4. Affordances

**Rule:** a physical / interactive possibility of an object **emerges
from its properties and the user's capabilities.** A button affords
pressing; a slider affords dragging; a link affords clicking.

**Nuance:** the affordance is a real relationship between object and
user, not a visual choice. The **signifier** (section 5) is what makes
the affordance visible.

**For matura.algoacademy.pl:**
- File input for photo upload affords "pick a file" *physically*. But
  on mobile, `capture="environment"` attribute changes the affordance to
  "open camera". Which affordance we surface depends on the device — and
  the signifier (icon + label) must match.
- The score badge on a task card affords "view this attempt". Make sure
  it IS clickable (and looks it) — otherwise we've created a false
  affordance.

### 5. Signifiers

**Rule:** signifiers are the **perceivable cues** that tell the user
an affordance exists. Arrows, labels, borders, color changes, hover
states — every explicit design choice that says *"you can do X here"*.

**Mechanism:** signifiers do the work that affordances cannot. A
button's affordance is "pressing"; the signifier is the shadow, border,
color, and label that tell you *this is a button*.

**For matura.algoacademy.pl:**
- Task cards in `/zadania` are clickable — so they need a hover state
  (cursor: pointer; slight elevation, outline, or background shift).
  Without a signifier the cards look like passive info blocks.
- The "previous attempts" list on `/task/[id]` — each attempt row is a
  link to the grade view. Needs explicit signifier (underline on hover,
  chevron at end, cursor change). Not just "cards look clickable".
- Icons without labels are broken signifiers unless universally
  recognized (magnifier = search, hamburger = menu, X = close). Anything
  specific to the domain (gear for settings, graph for stats) **must
  carry a label** on first encounter.

**Anti-pattern to kill:** "implicit click-ability" where whole rows are
clickable but nothing visually telegraphs it. Add a chevron, underline
the title on hover, or make the container a button.

### 6. Mappings

**Rule:** the **spatial and logical relationship between controls and
their effects** must be obvious.

**Mechanism:** a dimmer slider that goes *up* for "brighter" maps
correctly. A dropdown where clicking it makes items appear *below* the
trigger maps correctly. A "next task" button that's on the right (→) maps
correctly in left-to-right reading cultures.

**For matura.algoacademy.pl:**
- Progress-bar fill direction must match "progress" — left-to-right,
  empty → full. Shrinking-from-right fills would break mapping.
- Score reveal animation on grade-result: count *up* to the score, not
  down. Up maps to "earning".
- On-screen keyboard input vs handwriting photo: two controls that map
  to "submit answer". The mapping must make clear these are *alternatives*,
  not a sequence.

### 7. Constraints

**Rule:** **what the user cannot do** is as important as what they can.
Good constraints prevent errors before they happen.

**4 types of constraints:**
- **Physical** — a USB key only fits one way. Web equivalent: form
  inputs of `type="number"` reject letters.
- **Logical** — can't submit a form that's missing a required field.
  State machines enforce this.
- **Semantic** — can't hit "next task" before the current task has
  been graded (would lose context).
- **Cultural** — red = stop / error; green = go / success. Violating
  this forces the user to re-learn.

**For matura.algoacademy.pl:**
- Photo upload accepts only image MIME types — physical+logical constraint.
- "Submit for grading" button disabled until a photo is attached — logical
  constraint. Clear error message *why* it's disabled (semantic).
- Retry flow: can't retry a task while the current grading is in
  progress — semantic constraint (prevents double-charge on API).
- Color for "points lost" must be terracotta/red (semantic + cultural);
  "points gained" green-adjacent or neutral-positive. Reversing this
  would be a cultural-constraint violation.

---

## The two Gulfs — where every UX problem lives

These are **the** Norman concepts. Internalize them, and most UX
debugging becomes a matter of naming which gulf is broken.

### Gulf of Execution

**Definition:** the gap between *what the user wants to do* and *what
the system lets them do.*

The user has a goal ("I want to submit my solution and get a grade").
They must translate that goal into a sequence of actions the system
understands. If the system's required sequence is opaque, the gulf is
wide.

**Symptom in the wild:** user stares at screen, looking for the "how"
of their known-goal.

**Bridging tactics:**
- Label every control with the **user's word for the action**, not ours
  (*"Sprawdź moje rozwiązanie"* not *"Uruchom grading"*).
- Remove hidden steps. If the user must enable a setting before an action
  works, merge the setting into the action.
- Show a **preview / confirm** step before irreversible actions —
  narrows the gulf by letting the user check their translation.

**For matura.algoacademy.pl specifically:**
- Current solve flow: upload photo → (optional) add text → click "Sprawdź".
  Three steps. Each must be unambiguous. If the student hesitates at
  "optional text" (*"czy muszę to wpisać?"*), the gulf is too wide there.
  Resolution: default the text box to collapsed; offer as "Add a note
  (optional)" — making clear it is not required.

### Gulf of Evaluation

**Definition:** the gap between *what happened* and *what the user
perceives happened.*

After an action, the system produces a result. The user must interpret
it. If the result is silent, ambiguous, or incomprehensible, the gulf
is wide.

**Symptom in the wild:** user clicked, something changed, user doesn't
know if it worked or what changed.

**Bridging tactics:**
- **Immediate visible feedback** on every action.
- **Status information** during long operations (section 2: Feedback).
- **Final-state summary** — "Oceniono: 4 z 6 pkt. Brakuje kroku z
  wyznaczaniem dyskryminanty."
- **Undo** for reversible actions — reduces the cost of a
  misinterpretation.

**For matura.algoacademy.pl specifically:**
- After grading, the result view must tell the student: (a) what was
  graded (photo preview + parsed text), (b) what they got (points), (c)
  why (rubric breakdown with quoted rubric text), (d) what's next
  (suggested tag to practice).
- If the student doesn't see the connection between the rubric and the
  deduction, the evaluation gulf is wide. The grade-result screen
  should render *the rubric item that was missed* next to *the reason
  it was missed* — not two separate sections.

---

## Human error is a design failure

Norman's most-quoted claim: *"It is time to reverse the situation: to
cast the blame upon the machines and their design."*

**Rule:** when a user makes an error, treat it as a design bug. Ask:
- What signifier was missing that would have prevented this?
- What feedback was late or absent?
- What mapping was unexpected?
- What constraint should have blocked this action but didn't?

**Taxonomy of errors (Norman):**

### Slips — correct intention, wrong execution
The user knew what they wanted, but slipped on the execution (typo,
wrong button).

**Design countermeasures:**
- Confirmation for destructive actions.
- Undo / retry affordances prominent.
- Forgiving forms (accept variations of valid input).

**For matura.algoacademy.pl:** photo taken and uploaded, but it's
sideways / low-quality / wrong task. The student *intended* to submit
correctly. Design: confirm the photo is legible (show preview with a
check: *"Widzisz swoje rozwiązanie wyraźnie?"*) before the expensive API
call.

### Mistakes — wrong intention (wrong mental model)
The user formed the wrong goal because the system's conceptual model
didn't match reality.

**Design countermeasures:**
- Better conceptual model communication.
- Mental-model-matching onboarding.
- Error messages that explain *why* the intended action wouldn't work.

**For matura.algoacademy.pl:** student uploads a photo of the task
question instead of their solution, because the system didn't make
clear which is which. Design: on the photo upload screen, show the task
on the left and a placeholder on the right that says *"Tu załaduj
zdjęcie TWOJEGO rozwiązania"*.

---

## Practical checklist for reviewing any matura.algoacademy.pl surface

Walk this for every screen pre-launch. Any "no" = filed issue.

| # | Norman check | Pass/Fail |
|---|---|---|
| 1 | Primary action is **discoverable without instruction** | |
| 2 | Every action produces **immediate, informative feedback** | |
| 3 | The screen communicates a **clear mental model** of what it does | |
| 4 | Every clickable has a **visible signifier** (not just affordance) | |
| 5 | Spatial / logical **mapping** is natural (progress fills →, score counts ↑) | |
| 6 | **Constraints** prevent invalid actions with a clear reason | |
| 7 | **Gulf of execution** is narrow — user's word = system's label | |
| 8 | **Gulf of evaluation** is narrow — result tells the user what happened | |
| 9 | **Slip-prone** actions have confirmation / undo | |
| 10 | **Mistake-prone** flows have better mental-model explanation | |

Merge this into the master audit checklist when reviewing screens for
affordance-heavy flows (solve, grade-result, onboarding). For visual-
craft-heavy screens (landing, changelog), RU rules dominate.

---

## Change log

### 2026-04-22 — Initial assembly

Extracted the Norman concepts most relevant to an interactive-heavy
product with novel flows (photo-to-AI grading). Paired each concept
with a matura.algoacademy.pl-specific application. This file complements
rather than replaces `rules-dont-make-me-think.md` — Krug gives the
"what to do"; Norman gives the "why it works."
