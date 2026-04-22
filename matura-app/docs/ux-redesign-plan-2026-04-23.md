# UX redesign — mega plan (prototype sprint)

**Data:** 2026-04-23
**Branch:** `feat/ui-redesign-handoff`
**Cel:** 26 zdiagnozowanych bólów → skoordynowany redesign → prototyp
widoczny na localhost:3000.

Diagnoza i laws-mapping: [`ux-audit-2026-04-22.md`](ux-audit-2026-04-22.md).
Ten plik = **blueprint implementacji** (target states + execution order).

---

## Principles (guiding every decision)

1. **Primary action first** — adaptive-next-task, grade, upload muszą
   być najbliżej user's goal (DMMT §1, Gulf of Execution).
2. **Cut noise ruthlessly** — każde słowo/piksel musi zarobić miejsce.
3. **Temporal mapping** — UI section order = user time order.
4. **Progressive disclosure hides INPUT, not motivation** — collapsed
   sekcja jest OK tylko gdy user wie po co ją rozwinąć.
5. **Peak-End investment** — peak moments get delight (score reveal);
   end moments get closure (feedback loop + next-task).
6. **Pass D visual system locked** — cream + serif + restrained
   terracotta accent; nie dodajemy nowych tokenów.

---

## Screen 1 — Home (`/`)

**Naprawia bóle:** #1 hierarchy, #2 gamification slop, #3 marketing
copy, #6 duplicated-Home tabs.

### Target state

```
┌─────────────────────────────────────────────┐
│                                             │
│  NA DZIŚ · wybrane dla Ciebie               │
│  ┌─────────────────────────────────────┐    │
│  │ Zadanie 14                          │    │
│  │ 2018 · PR · 6 pkt · Geometria       │    │
│  │ Trudność: wysoka                    │    │
│  │                                     │    │
│  │ [ Rozwiąż →  ]                      │    │
│  └─────────────────────────────────────┘    │
│                                             │
│  Twoje słabe tagi                           │
│  ● Trygonometria — 42%                      │
│  ● Funkcje kwadratowe — 58%                 │
│  ● Geometria analityczna — 61%              │
│                                             │
│  Zobacz całą bazę zadań →                   │
│                                             │
└─────────────────────────────────────────────┘
```

### Changes

- **Delete:** `dashboard-hero.tsx` (countdown + USP), `dashboard-stats.tsx`
  (Seria/Wbite/Punkty), `welcome-hint.tsx` (or trim to nothing),
  `page-tabs.tsx`
- **Promote:** `recommended-task-card.tsx` → hero-size variant at top
- **Compact:** `worst-topics-widget.tsx` → text-only list
- **Update route:** `/zadania?view=browser` → just `/zadania` (drop
  view param handling)

### Files

- `src/app/page.tsx` — restructure layout
- `src/components/task-browser/dashboard-hero.tsx` — DELETE
- `src/components/task-browser/dashboard-stats.tsx` — DELETE
- `src/components/task-browser/welcome-hint.tsx` — DELETE or empty
- `src/components/task-browser/recommended-task-card.tsx` — hero variant
- `src/components/task-browser/worst-topics-widget.tsx` — compact variant
- `src/components/task-browser/page-tabs.tsx` — DELETE
- `src/app/zadania/page.tsx` — drop `?view=browser` handling

---

## Screen 2 — Solve page (`/solve/[id]`)

**Naprawia bóle:** #16 H1 redundancja, #17 intro paragraph, #18 treść
urwana, #19 odwrócona temporal kolejność, #20 tipsy za późno, #21
upload buttons, #22 notatka motivation hidden.

### Target section order (temporal-correct)

1. **Meta** — `Zadanie 14 · 2018 PR · 6 pkt · Geometria · Trudność: wysoka`
2. **Treść zadania** — FULL inline, `max-h-[60vh] overflow-y-auto`
   (jeśli scraper JSON ma pełną treść — sprawdzić przed implem.)
3. **Pre-solve tip** — jedna linia:
   *"Zanim zaczniesz: pisz czytelnie. Gdy skończysz, zrób zdjęcie w
   dobrym świetle."*
4. **Upload section** — platform-aware:
   - Mobile: 2 przyciski (*"Zrób zdjęcie teraz"* + *"Z galerii"*)
   - Desktop: 1 przycisk (*"Wybierz zdjęcie rozwiązania"*)
5. **Notatka** — collapsed, motivation-visible label:
   *"Masz nieczytelne pismo lub użyłeś nietypowej metody? Dodaj
   notatkę →"*
6. **Submit** — *"Sprawdź rozwiązanie"*

### Changes

- **Delete:** hero *"Rozwiąż zadanie na kartce"*, paragraf intro
  *"Gdy skończysz — zrób zdjęcie. AI oceni..."*
- **Embed:** full task content inline (if scraper data supports; else
  iframe PDF embed as fallback)
- **Reorder:** tipsy → jedno zdanie PRZED upload, nie między content
  a upload
- **Conditional:** upload buttons rendered based on
  `matchMedia("(pointer: coarse)")`
- **Reword:** notatka label do use-case-driven

### Files

- `src/components/solve/solve-task-shell.tsx` — major reorder (~60 lines
  shifted)

---

## Screen 3 — Grade-result

**Naprawia bóle:** #23 fake multi-step loader, #24 verbosity, #25 brak
feedback, #26 diagnostic fields by default.

### Loading (pain #23)

- **Kill fake 5-stage timer.** Single smooth progress bar.
- Fill smoothly over expected duration (~12s for Gemini, ~8s for
  OpenAI fallback) asymptotic to 92% at 80% of expected time.
- Color shift: **red** (0-40% time) → **yellow** (40-80%) → **green**
  (80-100%) — konwencja timera.
- Rotating reassurance copy co ~3s:
  *"Analizuję zdjęcie..."* → *"Porównuję z rubryką CKE..."* →
  *"Sprawdzam punkty cząstkowe..."*
- Upfront info: *"Ocenianie zajmie ok. 10–15 sek"*.

### Score reveal (enhancement #23)

- Gdy response wraca, pasek szybko dofull do 100%.
- Score counter animuje 0 → `{points}` over 800ms (spring easing,
  subtle bounce).
- Percent follows score.
- Respects `prefers-reduced-motion`.

### Rubric (pain #24 — UI-only, PROMPT LOCKED)

- Top: core summary — score + tone color + jedno zdanie *"Kluczowy
  błąd"* / *"Świetnie"*.
- Per-rubric-item: **accordion**:
  - Collapsed: `✓/✗ + tytuł kryterium + punkty (np. "1/2 pkt")`
  - Expanded: pełny CKE text rubryki
- Wszystkie collapsed by default.
- Kluczowe insight (*"Co następnym razem"*) widoczny zawsze nad
  rubryką.

### Diagnostic fields (pain #26)

- Hide by default na produkcji: *"AI odczytał: [text]"*,
  *"Trafiona rubryka: X"*, *"Pewność modelu: 0.87"*
- Feature flag: `NEXT_PUBLIC_SHOW_DIAG_FIELDS` (default `false`)
- URL override: `?debug=1` zawsze pokazuje
- Thumbs-down z reason *"źle odczytał pismo"* → odsłania
  *"AI odczytał: [text]"* contextually (synergy with #25)

### Feedback loop (pain #25)

Detailed spec: [`prs/pr-i-feedback-loop.md`](prs/pr-i-feedback-loop.md).
TL;DR:
- Thumbs up / thumbs down pod rubryką
- 👎 → inline form: 5 radio reasons + optional free text
- LocalStorage now, backend later (Phase 2+)
- Dispatches `grading-feedback-submitted` custom event

### Files

- `src/components/solve/solve-task-shell.tsx` — rewrite loader, add
  reveal animation, convert rubric to accordion, feature-flag
  diagnostic fields
- `src/lib/grading-feedback.ts` — NEW (localStorage persistence)
- `src/components/solve/grade-feedback.tsx` — NEW (thumbs UI)

---

## Screen 4 — Task browser (`/zadania`)

**Naprawia bóle:** #7 tabela rozjebana, #8 search, #9 wielopoziomowe
klikanie, #10 chip spacing, #11 filter order, #12 CKE% label,
#13 Twój% label, #14 brak gradientu trudności, #15 counter na górze.

### Target state

```
┌─────────────────────────────────────────────────┐
│                                                 │
│  Baza zadań                                     │
│                                                 │
│  [Szukaj: numer, temat, tag...]  (or hidden)    │
│                                                 │
│  Temat: [Algebra][Geometria✓][Funkcje][Dyskretna]│
│  Sub:   [Gemetria analit.][Trygonometria]...    │
│  Poziom:[PP][PR✓]                               │
│  Trudność:[łatwe][średnie][trudne✓][b.trudne]   │
│  Rok:   [2025][2024]...[2015]                   │
│                                                 │
│  Pokazuje 3 z 541 · Wyczyść filtry              │
│                                                 │
│  ┌───────────────────────────────────────────┐  │
│  │ #  │ Zadanie       │ Pts │ Zdało │ Twój │ │  │
│  ├─────────────────────────────────────────── │  │
│  │ ▓  │ 14. Trójkąt.. │ 6   │ 23%  │  —   │ │  │ ← terracotta tint for hard
│  │ ▒  │ 5. Wielomian..│ 4   │ 54%  │ 75%  │ │  │ ← lighter tint
│  │ ░  │ 2. Równanie.. │ 2   │ 81%  │ 100% │ │  │ ← cream (easy)
│  └───────────────────────────────────────────┘  │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Changes

- **Filters → parallel chips, always visible** (replaces drill-down
  wizard). All 5 filter categories (Temat, Sub, Poziom, Trudność,
  Rok) jako multi-select chip groups.
- **Instant-filter** — każdy click natychmiast filtruje tabelę
  poniżej (żadnych ekranów pośrednich).
- **Chip spacing** — `gap-4` minimum w grupach sub-tagów.
- **Counter** — *"Pokazuje 3 z 541"* → **compact muted text under
  filter bar**, + *"Wyczyść filtry"* link gdy aktywne.
- **Delete** *"X z zapisanym wynikiem"* — to należy do `/progress`,
  nie tu.
- **Column renames:**
  - `CKE %` → `Zdało` + tooltip *"% maturzystów z 100% punktów
    (CKE, {year})"*
  - `Twój %` → `Twój wynik` (lub `Ostatnia próba` — zależnie od źródła)
- **Difficulty visualization** — background tint komórki wierszu
  (4-tier: easy cream → mid → hard → extreme terracotta).
  **Uwaga:** dopisujemy wyjątek do Pass-D spec *"functional data viz
  allowed for difficulty, not decorative"*.
- **Search** — decision: **implementuj z placeholder + instant-filter**
  (nie hide — user oczekuje search'a w bazie danych; dead UI gorsze).
  Placeholder: *"Szukaj po numerze, tagu lub temacie..."*.

### Files

- `src/components/task-browser/task-browser.tsx` — major filter
  rewrite, instant-filter logic
- (possibly new) `src/components/task-browser/filters-bar.tsx` —
  parallel chips component
- `src/components/task-browser/page-tabs.tsx` — delete (from Home #6)
- Column rename strings in JSX

---

## Cross-cutting decisions

### PP/PR preparation-level preference (pain #4)

- **LocalStorage key:** `"matura.prep-level"`
- **Values:** `"PP" | "PR" | "both"`, default `"both"`
- **Consumer:** home page (next-task filter), `/zadania` (filter
  default)
- **Setter:** dla prototypu brak UI (edit via DevTools). Proper UI
  later — profile page, lub modal pierwszej wizyty (post-launch).

### Search on /zadania (pain #8)

- **Decision: implement, don't hide.** User oczekuje search'a w bazie,
  hidden search wyglądałoby na brak feature'a.
- Instant filter — type → debounced 150ms → filter tasks by:
  - `number` startsWith
  - `sub_tag` contains (Polish-normalized)
  - `title` / content contains

### Polish copy dictionary (single source of truth)

| Kontekst | Copy |
|---|---|
| Home eyebrow | *"Na dziś · wybrane dla Ciebie"* |
| Home next-task CTA | *"Rozwiąż →"* |
| Home worst-tags heading | *"Twoje słabe tagi"* |
| Home "see all" link | *"Zobacz całą bazę zadań →"* |
| Solve meta line | *"Zadanie {N} · {year} · {level} · {pts} pkt · {tag}"* |
| Solve pre-tip | *"Zanim zaczniesz: pisz czytelnie. Gdy skończysz, zrób zdjęcie w dobrym świetle."* |
| Solve upload desktop | *"Wybierz zdjęcie rozwiązania"* |
| Solve upload mobile primary | *"Zrób zdjęcie teraz"* |
| Solve upload mobile secondary | *"Z galerii"* |
| Solve notatka label | *"Masz nieczytelne pismo lub użyłeś nietypowej metody? Dodaj notatkę →"* |
| Solve submit | *"Sprawdź rozwiązanie"* |
| Grading loader upfront | *"Ocenianie zajmie ok. 10–15 sek"* |
| Grading reassurance 1 | *"Analizuję zdjęcie..."* |
| Grading reassurance 2 | *"Porównuję z rubryką CKE..."* |
| Grading reassurance 3 | *"Sprawdzam punkty cząstkowe..."* |
| Feedback question | *"Czy ocena jest trafna?"* |
| Feedback thumbs up toast | *"Dzięki! To pomaga nam doskonalić AI."* |
| Feedback thumbs down toast | *"Dzięki, sprawdzimy to."* |
| Feedback reasons | *"Ocena za niska" / "Ocena za wysoka" / "Źle odczytał moje pismo" / "Błąd w rubryce, nie u mnie" / "Inne"* |
| Browser search placeholder | *"Szukaj po numerze, tagu lub temacie..."* |
| Browser column "Zdało" tooltip | *"% maturzystów którzy zdobyli 100% punktów (CKE, {year})"* |
| Browser counter | *"Pokazuje {n} z {total}"* + *"Wyczyść filtry"* |

---

## Execution order (prototype sprint)

Priorytet: **visible impact first**, infrastructure later.

1. **Home redesign** (30 min) — delete hero/stats/welcome/tabs,
   promote next-task. **BIGGEST visible win.**
2. **Solve temporal reorder** (15 min) — reorder sections in
   `solve-task-shell.tsx`. Small code, big perceived improvement.
3. **Grade-result rubric accordion + diagnostic hide** (20 min) —
   UI-only cleanup of verbosity + feature flag.
4. **Thumbs up/down feedback loop** (30 min) — per
   pr-i-feedback-loop.md spec.
5. **Loading bar honest + score reveal animation** (25 min) —
   peak moment polish.
6. **Task browser parallel filter chips** (50 min) — biggest code
   change, biggest screen improvement.
7. **Column renames + counter reposition + difficulty tint** (20 min).
8. **Solve content embed** (20 min) — check scraper JSON first.
9. **Microfixes batch** (15 min) — upload platform-aware, notatka
   label, PP/PR localStorage, search placeholder.

**Total estimated:** ~3.5–4h coding. Można zrobić w jednej sesji.

---

## Verification protocol

Po każdym bloku (1–9):
- Refresh `localhost:3000`, visual walkthrough ekranu
- `npx tsc --noEmit` — type check
- `npm run lint` — eslint
- Jeśli break'uje, rollback `git reset --hard HEAD~1` (but commits są
  per-block więc można cofnąć granularnie)
- Commit z Conventional Commits scope:
  - `feat(home): redesign hero...`
  - `fix(solve): temporal section reorder`
  - `feat(grading): thumbs feedback loop`
  - itp.

Po wszystkich blokach:
- `npm run build` — production build check
- Manual E2E: home → /zadania → klik zadania → /solve → upload →
  grade-result → thumbs → `/zadania`
- `chrome-devtools-mcp:a11y-debugging` + `debug-optimize-lcp` na
  głównych ekranach

---

## Risk / rollback

- **Pass D visual system** — nie naruszamy tokenów. Difficulty tint
  dopisany jako explicit exception do spec.
- **Grading prompt LOCKED** — zmiany w grade-result to UI-only.
  Żadnych zmian w `src/lib/grading.ts` poza ewentualnym eksponowaniem
  expected-duration dla loadera.
- **Per-block commits** — każdy blok można cofnąć osobno.
- **LocalStorage schema v1** — klucze `matura.grading-feedback.v1`,
  `matura.prep-level` z wersją w nazwie dla future migracji.
- **Scraper data dependency** — block #8 (solve content embed) może
  wymagać fallbacku na PDF iframe jeśli scraper JSON nie ma pełnej
  treści. Check before committing.

---

## Out of scope (post-launch)

- Backend pipeline dla feedback data (Phase 2+)
- Admin dashboard dla anomaly detection
- Real auth + user accounts
- Onboarding flow dla first-time user
- PP/PR preference UI (settings page)
- Landing page redesign (osobny commit po prototypie, per commit
  `8beb85c` draft)
- Profile page polish
- `/progress` page — nie audytowane, nie w scope prototypu

---

## Change log

### 2026-04-23 — Initial mega plan

Written after audit complete. Replaces over-engineered per-PR plan
file approach. One consolidated blueprint doc, screen-by-screen
target states, execution order. Keeps `pr-i-feedback-loop.md` as
detailed reference for thumbs up/down complexity.
