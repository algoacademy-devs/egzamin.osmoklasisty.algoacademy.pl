---
id: 2026-04-26-self-grade
status: active
priority: P1
created: 2026-04-26
updated: 2026-04-28
blocks: []
blocked-by: []
owner: —
---

# Self-grade dla zadań wielopunktowych — student sam przyznaje punkty

## Cel

Student na ekranie `/solve/[id]` zadania wielopunktowego (≥2 pkt, nie-instant)
widzi obok zielonego „📷 Sprawdź AI" drugi przycisk „✏️ Oceń samodzielnie".
Klik → form z chipami `0..max_points` + pełna rubryka CKE jako tekst +
opcjonalny solution box gdy `solution_short` istnieje + textarea notatki
≥20 znaków → submit zapisuje `StoredAttempt` ze `source: "self"` (LS dla anon,
LS + DB `provider='self'` dla logged-in). Wpis pojawia się na „Moje zgłoszenia"
i task detail z badge „✏️ Własna" (obok 🤖 AI / ⚡ Auto dla istniejących źródeł).
Self-grade NIE liczy się do AI quoty.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Bezpośrednia prośba CEO 2026-04-26: po wyczerpaniu AI quoty (anon=1, free=20,
premium=50/dzień per ADR 0010) student nie ma jak rejestrować swoich rozwiązań.
To psuje **Base Value Principle** (CLAUDE.md § Auth model): „app must be useful
first-visit even when AI layer fails. Base = baza + progress + self-grade +
AI grading". Self-grade jest czwartym elementem bazy obok task browser, progress,
manual instant ABCD — bez niego student bez quoty po prostu nic nie może
zarejestrować.

Market window: maj 2026, panic-study peak ostatnie 2-4 tygodnie. Studenci
wpadną do appki w czasie gdy free quota się wyczerpie szybko (20 zadań to
1 sesja nauki). Bez self-grade fallbacku: użytkownik traci możliwość trackowania
postępu = traci powód do powrotu = traci się akwizycja (która zalezy od trust =
„apka dziala nawet gdy AI fail").

P1 (nie P0) bo: nie blokuje launchu (instant ABCD już daje ścieżkę bez AI dla
1-pkt zadań, AI grading działa, postęp jest trackowany dla AI attemptów).
Ale must-have przed peak season — bez tego user który przyjdzie na 5-tą sesję
i nie ma już quoty wypada cicho.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 — Multi-etap collapse UI removed; 3 rubric entries rewritten.
  Founder reported: tasks `pr_2017_15`, `pr_2021_14`, `pr_2022_15` showed unwanted
  amber notice "Zadanie wieloetapowe" + collapsed `▶ Zasady oceniania` instead of
  the normal chip-strip + inline rubric flow. Root cause: `isMultiEtap` detection
  in `self-grade-form.tsx` (regex `^Pierwszy/Drugi/... etap` at line start) triggers
  for ANY entry with etap-header format — 18 of 220 entries total (15 pre-existing
  from LLM cleanup + 3 newly written in prev session).
  Fix A: removed `isMultiEtap` const + amber notice div + conditional `<details>`
  collapse from `SelfGradeFormInner` — all rubrics now always show inline. `RubricBody`
  already handles etap-header blocks as bold section dividers (unchanged).
  Fix B: rewrote 3 entries in `cleaned-rubrics-v2.json` from "Za N pkt zdający
  otrzymuje za: ..." (para blocks, no chip highlight) to clean `N pkt – opis`
  tier format (chip highlighting works): pr_2017_15 (8 tiers, max=7), pr_2021_14
  (7 tiers, max=6), pr_2022_15 (8 tiers, max=7). No etap headers in any of them.
  Fix C: updated `llm_cleanup_rubrics.py` — rule 7 added to `LLM_SYSTEM_PROMPT`
  (NEVER use etap headers, ALWAYS use tier format, include 0 pkt, self-check tier
  count); `audit()` extended with `etap_headers_in_cleaned` check (flags any entry
  with line-start etap header, which is now forbidden).
  Pre-existing 15 etap-header entries left unchanged — they render fine inline
  after the UI fix (bold etap section headers + tier highlights where present).

- 2026-04-28 — Bug fix: `BetterModelSupportCard` ("Chcesz dokładniejszą ocenę")
  was showing after self-grade results, not only AI grades. Root cause: condition
  was `!isInstantGrade` which is `true` for both AI photo grading AND self-grade.
  Fix: added `resultIsAiGrade` boolean state (default `false`), set to `true`
  only in the AI grading response handler, `false` in `handleSelfGradeSubmit` and
  `handleRetry`. Passed as `isAiGradeResult` prop to `SolveResultView`; condition
  changed from `!isInstantGrade` to `isAiGradeResult`. tsc clean.
  Edge case: if user uploads photo → grading fails → switches to self-grade,
  `lastSubmittedFile !== null` (hasPhotoContext) would be misleadingly true —
  that's why we track result source explicitly instead of relying on photo state.

- 2026-04-28 — Iteration #30: lowered self-grade gating from `max_points >= 2`
  to `>= 1` per founder bug report on `/solve/matura_pp_2024_26?from=progress`.
  1-pkt open tasks (no instant grade, no closed answer) had no grading path —
  AI gated by login + photo, instant grade requires closed_abcd/tf or 3-digit,
  self-grade required >= 2 chips. Result: stuck. Three sites changed:
  `self-grade-form.tsx:18`, `solve-task-shell.tsx:2022,2033`. For 1-pkt task
  chip strip shows just `0 / 1` which is still useful as binary self-judgement.
  No instant-grade task path is affected (closed_abcd/tf render differently,
  3-digit instant fires before self-grade UI). Followup: verify on /solve/pp_2024_26.

- 2026-04-27 — Iteration #28: revert emoji removal per founder. design-ux
  agent argued Pass D „emoji only celebration" rule, but ✏️ on secondary
  CTA + 📄 on PDF link were intentional UX (path differentiation z AI
  primary camera button + external-PDF affordance). Founder intent overrides
  agent design opinion. Restored both.
- 2026-04-27 — Iteration #27: thorough review pass via 3 specialized agents
  (code-reviewer, silent-failure-hunter, design-ux). Top fixes shipped:
  → 🔴 SHIP-BLOCKING: `/api/attempts` GET DTO was missing `source` field —
    after device-switch/reload, self-grades came back without source tag,
    LS backfill mis-classified them as 'instant' → badge showed ⚡ Auto
    instead of ✏️ Własna. Fix: derive `source` from `provider` in DTO mapper.
  → 🟠 attempts.ts:17 outdated comment „note ≥20 chars" — note now optional
    per founder 2026-04-26. Comment corrected.
  → 🟠 Disabled „Zapisz ocenę —/4" button copy ambiguous (looks like typo).
    Copy now: „Wybierz liczbę punktów" when no chip selected, swaps to
    „Zapisz ocenę N/max" after selection. Self-explaining state.
  → 🟠 Pass D rule: emoji only for celebration. Dropped `✏️` z secondary CTA
    + `📄` z PDF link footer. Cleaner, no generic-form aesthetic.
  Pre-existing concerns (LS↔DB drift observability, Pass D inline-hex
  erosion) → post-launch follow-up tasks; non-blocking.
- 2026-04-27 — Iteration #26: merge `origin/main` (10 commits — KaTeX +
  `/task` simplification + premium UI + matura-level select + zasady_pdf_page).
  5 conflicts resolved per founder consult:
  → `docs/state/current.md` — both entries (self-grade + katex)
  → `lib/attempts.ts` — kept backfill (mine), no functional conflict z hers
  → `task-attempts.tsx` — both imports (`AttemptSourceBadge` + `MathText`)
  → `task/[id]/page.tsx` — DELETE Odpowiedź/Rubryka/Wymagania collapsibles
    per main's „simplify" commit (2f53e69, deduplicated z PDF deeplink).
    Sidebar rubric preview używa fallback chain: `rubricForDisplay (KaTeX
    file) ?? CLEANED[task.id] ?? raw`.
  → `solve-task-shell.tsx` — 3 blocks: imports formatting (main's),
    `normalizeGradeResult` extracted to `lib/grade-result-normalize.ts`
    (main's refactor), task stem render simplified to always-image
    (mainowe — wywaliło accordion). Plus dorzucony `?? asString(raw.note)`
    fallback w `lib/grade-result-normalize.ts:85` żeby self-grade history
    nadal pokazywało notę studenta w summary slot.
  Source `grading_rubric` content NOT changed by main (tylko `zasady_pdf_page`
  field added) — cleaned-rubrics-v2.json wciąż valid. KaTeX upgrade
  (LaTeX markup w cleaned data) jako follow-up po merge — nie blokujemy PR.
- 2026-04-27 — Iteration #25: parser fix for empty-description tiers.
  Founder caught: pp_2019_32 chips show 0..4 but rubric body shows ZERO
  `N pkt` markers — only "Zdający obliczy k = 27" / "Zdający zapisze...". 
  Bug: my normalize wrote `4 pkt –\n\nDescription paragraph`, ale RubricBody
  parser regex `(.+)$` wymagał ≥1 znak description po dash. Empty desc
  → tier silently dropped → no marker visible.
  Fix: regex `(.*)` (zero-or-more), render conditionally `b.text && ...`.
  Tier headers wszędzie teraz widoczne nawet bez inline opisu, body paragraphs
  pokazują się jako continuation block.
- 2026-04-27 — Iteration #24: broader old-format normalize. Founder caught
  pp_2019_32 wciąż miał raw `Pokonanie zasadniczych trudności zadania
  ............ 3 p.` / `Rozwiązanie, w którym jest istotny postęp ........ 2 p.`
  / `Rozwiązanie, w którym postęp jest wprawdzie niewielki, ale konieczny...`
  Mój poprzedni regex był za wąski (wymagał `Pokonanie\s+trudności` bez
  `zadania` suffix, `postęp\s+(jest)?\s+(niewielki|istotny)` w ścisłym order).
  Broader pattern teraz catch'uje wszystkie warianty, 5 dodatkowych tasków
  znormalizowano. Final audit: **0 remaining old-format**.
- 2026-04-27 — Iteration #23: multi-sposób duplicate tier fix + per-etap
  (max N pkt) annotation. Founder caught:
  (1) `pr_2024_07` (4 pkt) pokazywał `4 pkt – ...` 3 razy + `(dla sposobu III/IV)`
      leak — multi-sposób miał wziąć FIRST block, ale multi-etap re-extraction
      pominęła intermediate `Zasady oceniania (dla sposobu)` headers. Re-extract
      14 multi-sposób tasków z STRICT end markers (drop second `Zasady
      oceniania` block).
  (2) `pr_2018_12` (6 pkt) miał Etap 1 (1pkt) + Etap 2 (4pkt) + Etap 3 (1pkt) =
      6 ale chip 0..6 czuł się weird bez per-etap annotation. Inject
      `(max N pkt)` w etap header gdy prose mówi „zdający otrzymuje N punkt".
      15 tasków annotated.
- 2026-04-26 — Iteration #22: full audit pass per founder request „przejrzyj
  jsony jeszcze raz". Comprehensive Python sweep znalazł 4 patterns:
  (1) Old format „Rozwiązanie pełne / Pokonanie zasadniczych trudności
      ........ N p." → normalize to `N pkt –` (6 tasks)
  (2) Number-first „N punkt(ów) zdający otrzymuje za:" → `N pkt –` (4 tasks)
  (3) Bare „Uwagi" lines without `[\s.:]` after → strip via stricter regex (19 tasks)
  (4) „Rozwiązanie (II sposób)" / „III sposób rozwiązania" tail blocks not
      caught by extractor end-marker → strip until match (7 tasks)
  Final state: 203/218 fully clean, 12 multi-etap z prose-only scoring
  (UI działa, tylko brak per-tier highlight), 3 minor edge cases.
- 2026-04-26 — Iteration #21: dwa fixy po founder caught pp_2020_26.
  (1) **isMultiEtap regex** za szeroki — łapał słowo „etap" w środku zdania
      (np. „zrealizuje pierwszy etap rozwiązania"), false-positive 11 tasków
      jako multi-etap. Tighter: `^...etap` z `re.M` (tylko line-start).
  (2) **Old format „Zdający otrzymuje ... N p. gdy:"** nie znormalizowany
      do `N pkt –` — LLM agent skupiał się na math, format pominął. Python
      pass: regex replace 11 tasków, plus re-apply max-first reorder
      (single-tier teraz po normalize, nie multi-etap).
  pp_2020_26 teraz: 2 pkt na górze, 1 pkt poniżej, normalna chip + rubryka.
- 2026-04-26 — Iteration #20: LLM-fix multi-etap inline fractions (re-dispatch
  z mniejszymi batchami after timeout). 5 paralelnych Sonnet subagentów ×
  8 tasków każdy = 40 multi-etap rubrics processed. Pierwsza próba batch 3+4
  miała unescaped Polish „...\" quotes → JSON corruption, fix regex
  `„([^"\n]{1,300})"` → `„...\"` (proper closing). Final 39 tasks updated
  z reconstructed inline fractions: `(m+8)/(2−m)`, `x = 8/3`, `(x₁−x₂)²`,
  `[(2(2m+1))/(2−m)]² −4⋅(m+8)/(2−m) ≤ 180`, etc.
  Multi-etap rubryki teraz czytelne wewnątrz collapsible.
- 2026-04-26 — Iteration #19: no spoiler-by-default. Founder: „wejście
  w niezrobione zadanie powinno otwierać tryb solve, nie historię ze
  spoilerem". Auto-result-jump (`solve-task-shell.tsx:683`) teraz gated
  na `hasMaxScore` (pointsAwarded === maxPoints). Bez max → stay intro.
  Wyjątek: `?attempt=<id>` w URL (explicit nav z /progress) override'uje.
  Plus: subagent LLM-fix multi-etap timeout'ował (10 min API limit, 40
  tasków × ~3KB każdy za dużo na single dispatch). To-fix-later: mniejsze
  batche lub manual pass na pojedyncze worst-offender tasks.
- 2026-04-26 — Iteration #18: tighten artifact regex (founder concern).
  Previous strip used `[\d\s+\-−⋅.,/×]{1,15}` which deleted lines like
  `100−4` / `25−` / `+4` from 76 single-tier tasks (potentially legitimate
  fragments). Restored from git, re-applied CONSERVATIVE regex `[\d\s.,]{1,12}`
  — only pure digits/dots/commas/spaces. Now: 856 lines stripped (was 932),
  0 single-tier tasks have operator-containing lines removed. Multi-etap
  broken-fraction reconstruction still pending LLM-fix subagent.
- 2026-04-26 — Iteration #17: multi-etap polish.
  → Etap headers (Pierwszy/Drugi/Trzeci etap...) renderowane jako BOLD
    z mt-5 + nowa linia (founder caught: były inline jako plain text).
  → 932 lone-number artefakty wycięte (PDF column extraction leftovers
    typu `2 4 2`, `1 2`, `3 13` na własnych liniach — denominatory ułamków
    których agent nie zreconstrukował). Strip regex: `^[\d\s+\-−⋅.,/×]{1,15}$`
    na własnej linii, drop. 218 tasków przeskanowanych, ~4-5 artefaktów per
    task w średniej.
- 2026-04-26 — Iteration #16: multi-etap UI fix. Founder: „uczeń przychodzi
  ma kliknąć od 0 do 4 i nagle ściana tekstu na 20 linii to dziwnie".
  Multi-etap rubryki (29/222 tasków) chowamy w `<details>` collapsed default,
  plus amber-color notice „Zadanie wieloetapowe — punkty sumują się
  z kilku etapów. Zaznacz łączną liczbę. Pełny podział w PDF".
  Single-tier (~189 tasks) bez zmian. RubricBody helper extracted
  z inline IIFE dla cleanliness.
- 2026-04-26 — Iteration #15: multi-etap rubric reconstruction + max-first
  reorder skip. Founder caught: pr_2025_11 (6 pkt task) showed only „1 pkt"
  + „0 pkt" — agent stopped at first „Uwaga." between Etap I and Etap II.
  Identified 37 multi-etap tasks (rubric has „Pierwszy/Drugi/Trzeci etap"
  prose markers OR multiple „Zasady oceniania" headers). Re-extracted with:
  (a) end marker = „Przykładowe rozwiązanie" only (skip inline „Uwaga.");
  (b) inline Uwagi blocks stripped between etaps; (c) NO max-first reorder
  for multi-etap (etap order is meaningful — Etap I/II/III/IV must stay).
  29 tasks updated, sizes grew 3-50x (e.g., pr_2025_11: 153 → 2046 chars).
- 2026-04-26 — Iteration #14: actions IMMEDIATELY after chips (founder:
  sticky-bottom = thumb stretch + iPhone safe-area issue). Order now:
  Header → Chips → [Anuluj | Zapisz] → Rubric → collapsed extras. Student
  picks chip → Zapisz right under thumb. Rubric below = reference for
  pre-decision validation. Removed duplicate sticky-bottom action bar.
- 2026-04-26 — Iteration #13: mobile-first declutter. Founder: „user na
  telefonie chce jak najmniej klikać/scrollować".
  → Notatka collapsed default („▶ Dodaj notatkę (opcjonalnie)") — większość
    userów nie pisze notatek, było visual noise.
  → Treść zadania (`<ArkuszTaskStemImage>`) collapsed default w self-grade
    phase (student widział na intro) — peek toggle „▶ Pokaż treść zadania".
  Net: ~40% short scroll, chips + rubryka + Zapisz w jednym viewport mobile.
- 2026-04-26 — Iteration #12: tier order normalized to MAX-FIRST (founder
  feedback: student wants to instantly check „did I get max?"). Python pass
  reorders 167/213 tasks to descending. Plus recovered 5 PR 2024-2025 outliers
  (multi-sposób tasks where batch 8 agent bailed) by extracting only the
  FIRST „Zasady oceniania (dla sposobu I i II)" block — most generic, covers
  popular methods. Final coverage: **218/222 = 98.2%**. 4 truly-truncated
  source rubrics (PR 2015-2018 zad 5/6) fall back to raw text.
- 2026-04-26 — Iteration #11: extended cleanup beyond SelfGradeForm. Founder
  found raw bloated rubric on `/task/[id]` page (`task/[id]/page.tsx` rendered
  raw `task.grading_rubric` w 2 miejscach: collapsible „Pełny tekst CKE" +
  preview „Kryteria oceniania CKE"). Switch obu na cleaned-rubrics-v2 z
  fallback do raw. Plus batch 5 corruption finally fixed (Polish quotes
  workaround) → all 8 batches merged: **213 non-empty / 222 multipoint open
  cleaned**. Remaining 9 truncated source rubrics fall back to raw text.
- 2026-04-26 — Iteration #10: LLM cleanup of all 222 rubrics via 8 paralelnych
  Sonnet subagentów. Każdy bierze batch arkuszy, czyta raw broken-PDF-extraction
  text z `data/tasks/*.json`, reconstruktuje math z context (broken superscripts,
  parallel fractions, binomial coefs, lim/Σ subscripts), output do
  `/tmp/cleanup-batch-N-output.json`. Merge → `data/cleaned-rubrics-v2.json`.
  SelfGradeForm switched z v1 (Python regex) → v2 (LLM-cleaned). Wynik:
  `x₁ = -2 oraz x₂ = 7`, `8/3` zamiast `8\n3`, etc. Original `data/tasks/*.json`
  untouched (AI grading prompt source-of-truth).
  Plus chip color iteration: tried per-value (red/yellow/green) — founder said
  too noisy, reverted do single green-when-selected.
- 2026-04-26 — Iteration #9: outlier fix (217→218). Added START markers
  „Schematy punktowania" (plural) + „Ogólne zasady oceniania". Fixed regex
  bug `Schemat[ay]` (mandatory) → `Schemat[ay]?` (optional). Pozostałe 4
  outliers (pr_2015 zad 6, pr_2016 zad 6, pr_2017 zad 5, pr_2018 zad 5) mają
  TRUNCATED rubryki w source JSON — scraper przy ekstrakcji PDF-a 2015-2018
  nie wyłapał scoring section. Poza scope tu (wymaga re-extraction w
  matura-scraper). Form fallback + PDF footer link jako escape hatch.
- 2026-04-26 — Iteration #8: cleaned-rubrics override approach. Founder
  feedback: bloat = Wymagania egzaminacyjne / Uwagi / Kryteria specyficzne /
  multi-sposób. ONLY „Zasady oceniania" section needed. Constraint:
  `grading_rubric` jest source-of-truth dla AI grading prompt — NIE psujemy
  oryginalnych JSON-ów. Approach: nowy plik
  `matura-app/src/data/cleaned-rubrics.json` (mapa `task_id → cleaned_text`),
  generated by Python script (143/222 = 64% multipoint open coverage,
  265KB content). SelfGradeForm: import json, fallback do `task.grading_rubric`
  gdy brak override'u. Render: bold „N pkt", italic „ALBO" markery,
  alternatives jako hanging indent bullety. Wywalono answer-hint box,
  parser-tier-list, card-per-tier — minimal vibe per founder request.
- 2026-04-26 — Iteration #7: bugfix po merge main (PR #14 check-task-images
  zmienił TaskStemAccordion `defaultOpen={isInstantGrade}` → po retry student
  miał prior submission → accordion default-collapsed → treść zadania znikała).
  Fix: `defaultOpen` na `true` zawsze. Plus rename retry button: „Rozwiąż
  ponownie" → „Spróbuj ponownie" (krócej, founder request).
- 2026-04-26 — Iteration #5 (clarified founder intent): revert merge z `bcf94a8`.
  Wracamy do Variant D oryginalnego: chip strip jako primary input (zawsze),
  pod spodem READ-ONLY tier list jako "Zasady oceniania CKE" (parser hit) lub
  collapsed `<details>` (parser fail). Selected chip podświetla matching tier dla
  visual link. Future option: swap PNG zasad CKE gdy parser fail. Founder feedback:
  „kafelki ile pkt + zasady oceniania pod spodem".
- 2026-04-26 — Iteration #4 (po live test): notatka **opcjonalna** zamiast
  required ≥20 znaków. Founder feedback: „absolutnie ridiculous jako
  wymagane". Fix: `noteValid` usunięte (canSubmit zależy tylko od
  selectedPoints), counter X/20 zniknął, label „Notatka (opcjonalnie)",
  placeholder skrócony. Server: `NOTE_TOO_SHORT` validation usunięte z
  `validation.ts`, tylko `NOTE_TOO_LONG` (>2000) jako sanity guard. Tests w
  `route.test.ts` zaktualizowane (3 NOTE_TOO_SHORT cases removed).
- 2026-04-26 — `AttemptSourceBadge` komponent zaimplementowany w
  `matura-app/src/components/ui/attempt-source-badge.tsx`: 3 warianty
  (ai/self/instant), dark mode, Tailwind arbitrary-value hex colors, tsc + lint
  zielone. Gotowy do importu przez `progress-recent-attempts.tsx` i
  `task-attempts.tsx`.
- 2026-04-26 EOD — brainstorming complete, decyzje Q1-Q4 + Variant D z user'a:
- 2026-04-26 — Task 7 done: `source: AttemptSource` field added to `StoredAttempt`
  interface; `AttemptSource` type + `SelfGradeResult` interface exported from
  `attempts.ts`; `backfillSource()` helper exported (pure, no mutation when
  nothing changed); `readRawAttempts()` extended with one-shot LS migration
  (backfill on first read → persist → subsequent reads hit cache, no re-write).
  Collateral fixes: `source` field added to all `StoredAttempt` literals in
  `solve-task-shell.tsx` (instant paths → `"instant"`, API path → `"ai"`),
  `score.test.ts`, `task-selection.test.ts`, `ratings.test.ts`.
  New test file `attempts.test.ts`: 11 tests covering `backfillSource` unit cases
  + `loadAttempts()` integration (migration runs once, cache prevents re-write).
  All 111 tests pass, tsc + lint green.
  - Q1=B (secondary CTA pod camerą), Q2=Variant D (chipy + rubryka tekst),
    Q3=B (required note ≥20 znaków), Q4 wszystko TAK
  - AI primary CTA zielony `#16a34a` (user request)
  - Spec napisany: `docs/superpowers/specs/2026-04-26-self-grade-design.md`
  - Mockupy w `.superpowers/brainstorm/57705-1777222121/content/`:
    `self-grade-flow.html` (full flow), `variants.html` (3 alternatywy A/B/C),
    `recommended-variant-d.html` (final pick z data evidence)
  - Data analysis: parser tier-radio coverage 63% multipoint open
    (90-96% dla 2021+, 30-45% dla 2015-2020). `solution_short` 12% multipoint
    open. Wniosek: chipy jako primary input, parser jako enhancement.
  - Pending: user review speca przed `writing-plans` invocation

## Edge cases / gotchas odkryte podczas pracy

- **Format rubryki pęknął w 2021** — nowe (2021+) używają „X pkt – opis",
  stare (2015-2020) używają „Zdający otrzymuje ... X p. gdy:" + multi-sposób
  („I sposób / II sposób") z osobnymi schematami punktowania per sposób.
  Parser musi łapać oba formaty. Stare rubryki to często długa proza —
  rendering jako `white-space: pre-wrap` z scroll'em (max-height ~160px).
- **`solution_short` jest dostępny tylko dla 12% multipoint open tasks**
  (28/227). Ale dla closed_abcd 99% (315/318) — czyli highlight box „Poprawna
  odpowiedź" pomocny głównie dla 1-pkt zadań (te i tak idą instant grade).
  Dla multipoint open box pojawi się rzadko. To OK — rubryka pod spodem zawsze
  zawiera info.
- **`StoredAttempt` nie miało pola `source`** przed tym tasksem. Backfill
  na `loadAttempts()`: `fileName==='' && fileSize===0` → `source='instant'`,
  inaczej → `source='ai'`. Backfill jednorazowy, persisted back to LS.
- **`provider` w DB schema już zarezerwowane na `'self'`** — `queries.ts` ma
  `WHERE provider <> 'self'` w COUNT funkcjach AI quota. Czyli zero zmian
  w quota logic.
- **Anon nigdy nie ma DB row** (ADR 0006) — anon self-grade zostaje LS-only,
  bez problemu (instant ABCD już tak działa).
- **Historical self-grade fallback: `summary` gap** — `normalizeGradeResult()` reads
  `raw.summary` for the detail panel; `SelfGradeResult` stores the note under `note`,
  not `summary`. Fresh in-session result is fine (`handleSelfGradeSubmit` maps `note →
  summary` in the `NormalizedGradeResult` it builds). Historical loads from LS (fallback
  path) will show an empty "Szczegóły oceny" section. Score badge is unaffected
  (`points_awarded` + `max_points` always present). Fix: add `raw.note` fallback in
  `normalizeGradeResult` `summary` extraction — one-liner, follow-up task.
- **Next.js App Router bans non-handler exports from `route.ts`** — tsc zgłasza
  TS2344 gdy `route.ts` eksportuje `validateSelfGradePayload`. Fix: pure helper
  wyeksportowany z `validation.ts`, importowany przez `route.ts` i `route.test.ts`.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-26 — Q1: pozycja przycisku = secondary CTA pod „Sprawdź AI"
  (Variant B z brainstorm round 1). Powód: nie zmienia happy path AI primary.
- `[HUMAN]` 2026-04-26 — Q2: form shape = Variant D (chipy 0..max + rubryka
  jako tekst + opcjonalny solution box). Powód: dane pokazały że tier-radio
  pokrywa tylko 63%, a slider gorszy dla 2-3 pkt. Chipy działają zawsze,
  parser jako enhancement.
- `[HUMAN]` 2026-04-26 — Q3: required note ≥20 znaków. Powód: zerowy
  proof-of-work to zaproszenie do oszustwa, lekka friction OK.
- `[HUMAN]` 2026-04-26 — Q4: anon TAK, multi-attempt TAK, immutable TAK,
  badges TAK.
- `[HUMAN]` 2026-04-26 — Color: AI primary CTA zielony `#16a34a` (Tailwind
  green-600). Self-grade outline neutral. Badges: AI niebieski / Self pomarańcz
  / Auto szary.
- `[AGENT]` 2026-04-26 — Solution box empty-state: hides when `solution_short`
  brak (zamiast pokazywać „CKE nie podaje" message). User pominął to pytanie
  w Q4-bundle — pick na podstawie „mniej UI = lepiej dla 88% zadań które
  by zobaczyły komunikat". Re-confirm na user review speca.
- `[AGENT]` 2026-04-26 — `result` JSONB shape różny per source w tej samej
  kolumnie (vs osobnej kolumny `self_grade_result`). Pick: tego samego pola.
  Re-confirm na user review.

## Acceptance criteria

- [ ] Spec [`2026-04-26-self-grade-design.md`](../../superpowers/specs/2026-04-26-self-grade-design.md)
      reviewed by user, approved
- [ ] Implementation plan napisany przez `writing-plans` skill
- [ ] Parser `grading-rubric-parser.ts` + test z corpus gate ≥60% hit rate
      (current: 63%)
- [ ] DB migration `note` + `rubric_tier_index` columns + provider check
      constraint update wgrane do Drizzle Gateway
- [ ] `SelfGradeForm` komponent renderuje chipy + rubrykę + (opcjonalnie)
      solution box + textarea + submit, z walidacją client-side
- [ ] `AttemptSourceBadge` komponent renderuje 3 warianty
- [ ] API `/api/attempts` POST przyjmuje `source: "self"`, waliduje note
      i points, persistuje do DB z `provider='self'`
- [ ] Solve-shell integration: secondary CTA pokazuje się dla tasków
      `!isInstantGrade`, klik prowadzi do phase `"self-grade"`, submit do
      `"result"`, anuluj wraca do `"intro"`
- [ ] Badges w `progress-recent-attempts.tsx` + `task-attempts.tsx`
- [ ] Manual E2E checklist (sekcja 9.3 speca) zielony
- [ ] Self-grade NIE pojawia się w AI quota counters (regression test
      w `queries.test.ts` lub manual w Drizzle Gateway: COUNT po
      `provider='self'` insert nie zmienia AI counters)
- [ ] `safeLogEvent('attempt.self_graded', ...)` dorzucone, treść notatki
      NIGDY nie loguje się (tylko length + parserHit boolean)
- [ ] Docs: task file → done, `current.md` updated, `changelog-daily.md`
      entry dla dnia mergu

- 2026-04-26 — Task 8 done: `SelfGradeForm` component implemented in
  `matura-app/src/components/solve/self-grade-form.tsx`. Client component, self-contained,
  no direct `saveAttempt` call. Renders chips 0..max_points (with parser-tier subtitles when
  tiers available), CKE rubric as scrollable `<pre>`, optional `solution_short` box,
  textarea with 20-char gate, counter, submit/cancel actions. `handleSubmit` builds full
  `SelfGradeResult` payload incl. `rubric_tier_index`. Defensive `max_points < 2` guard
  returns null. tsc + lint + 111 tests green.
- 2026-04-26 — Task 10 done: `POST /api/attempts` extended with `source="self"` validation
  + server-authoritative overrides. Gotcha: Next.js App Router forbids exporting non-handler
  names from `route.ts` files (tsc error TS2344 on `validateSelfGradePayload` export) — fixed
  by extracting the pure helper to `validation.ts` alongside `route.ts`, imported by both
  the route and the test file. Changes: `PostBody` type gets `source?` + `note?` fields;
  `source` resolved from top-level body (default "ai"); self-grade branch validates note
  length [20,2000] + pointsAwarded in [0,maxPoints] (integer), returns 400 with error code on
  failure; server overrides provider/model/confidence/needHumanReview/rejectionReason/tokens
  for source="self"; `safeLogEvent` updated with `source`, `parser_hit`, `note_length`
  (content never logged). 12 new unit tests in `route.test.ts` via `validation.ts`. 123
  tests total, tsc + lint green.
- 2026-04-26 — Task 11 done: `SelfGradeForm` wired into `solve-task-shell.tsx`.
  Changes: (1) Phase union extended with `"self-grade"`. (2) `SelfGradeResult` + `SelfGradeForm`
  imported. (3) `handleSelfGradeSubmit` handler added — mirrors instant-ABCD pattern: builds
  `NormalizedGradeResult` from `SelfGradeResult` (maps `points_awarded`/`max_points` directly,
  `note` → `summary` for fresh result; score badge works both fresh and from fallback path),
  saves `StoredAttempt` with `source: "self"`, triggers confetti on ≥80%, sets result + phase
  `"result"`. (4) `SolveIntro` extended with `onSelfGrade` prop; secondary CTA "✏️ Oceń
  samodzielnie" rendered below camera button, gated on `task.max_points >= 2` (same condition
  as `SelfGradeForm`'s own defensive guard). (5) Camera button recolored to `#16a34a` via
  `className` override on `Button` (`.btn-primary` base stays in globals.css). (6) Nav bar
  also shown for `phase === "self-grade"` so back link is always accessible.
  Gotcha: `normalizeGradeResult(attempt.result)` in the fallback/history path reads `summary`
  from `raw.summary` — but `SelfGradeResult` stores the note in `note`, not `summary`. For
  fresh self-grade the `result` state holds a fully-shaped `NormalizedGradeResult` (note is
  mapped to `summary`), so the result screen renders correctly. For historical loads from LS
  (fallback path), `normalizeGradeResult` won't find `summary` so the detail panel is empty —
  minor cosmetic gap, score badge still works. Filed as follow-up (see below).
  tsc + lint + 123 tests green, `npm run build` succeeds.
- 2026-04-26 — Task 12 done: `AttemptSourceBadge` dropped into both list components.
  `progress-recent-attempts.tsx`: badge placed alongside `<time>` in a flex row at the
  bottom-right of each row (score above, time+badge below). `task-attempts.tsx`: badge
  placed inline in the `<summary>` collapsed header, after the relative-time string in
  the title line. Bonus fix applied: `normalizeGradeResult` in `solve-task-shell.tsx`
  now falls back to `raw.note` when `raw.summary` is absent — one-line change, covers
  historical self-grade LS loads showing note in "Szczegóły oceny" panel.
  tsc + lint + 123 tests green.

- 2026-04-26 — Iteration after live test #2: parser cap 80→250 chars (no more mid-word cuts), solution
  box gets multi-tier fallback (solution_short → answer_key → top-tier description), label switches
  to "PEŁNE ROZWIĄZANIE (MAX PKT)" when falling back to parsed tier. Test updated: "caps at 80" →
  "caps at 250", longer fixture string to exceed 250. tsc + lint + 123 tests green.
- 2026-04-26 — UX fixes after live testing: (1) Rubric section in `SelfGradeForm` replaced wall-of-text
  `<pre>` with clean tier list when parser hits (highest-first, selected tier highlighted in emerald),
  collapsed `<details>` "Pełna rubryka CKE" below it; parser-fail path gets single collapsed `<details>`
  "Pokaż rubrykę CKE (długi tekst)". (2) `<ArkuszTaskStemImage>` added before `<SelfGradeForm>` in
  `solve-task-shell.tsx` — task stem stays visible during self-grade phase (was disappearing). (3)
  "Masz nieczytelne pismo" `<details>` moved to sit directly below AI primary CTA (was after both
  CTAs); "albo" divider (two `<hr>` + centered text) added between AI block and "Oceń samodzielnie"
  CTA; divider only rendered when `task.max_points >= 2` so it's never orphaned. Also removed stale
  `mt-2` from the self-grade button (parent spacing handles it). tsc + lint + 123 tests green.

- 2026-04-26 — Iteration #3: parser-hit case dostaje clickable tier-radio (zamiast chip strip +
  static tier-list = 2 widgety). Każdy tier = wide row "N pkt — full description", cały
  klikalny, selected = emerald border/bg. `parsedTiers` reversed (highest first). Parser-fail
  flow bez zmian (chipy + collapsed full rubryka). "Pełna rubryka CKE" `<details>` znika dla
  parser-hit (Uwagi/Kryteria specyficzne ignored per CEO request). "Punktacja CKE" section
  label usunięty — fieldset `<legend>` zastępuje. `tierByPoints` memoize usunięty (niepotrzebny).
  Net ~-30 LOC. tsc + lint green, 123 tests pass.
- 2026-04-26 — Iteration #6: result phase historic view — `Rozwiąż ponownie` primary CTA dla
  all-source historic view, photo-specific CTAs gated na `lastSubmittedFile !== null`. Detection
  condition: new `hasPhotoContext: boolean` prop on `SolveResultView` (defaults false), passed
  as `lastSubmittedFile !== null` from parent. Retry label now three-way: instant-grade →
  "Spróbuj jeszcze raz", photo session → "Rozwiąż jeszcze raz — nowe zdjęcie", historic/no-photo
  → "Rozwiąż ponownie". The photo-specific CTAs (handleRetrySamePhoto + handleChooseNewPhoto) live
  in SolveIntro error card, already gated via `canRetrySamePhoto` prop — those were already correct.
  The only broken copy was the retry button label in SolveResultView. Minimal 3-line change.

- 2026-04-26 — Iteration #29: KaTeX surgical wrap in `RubricBody` — wrapped 4 render
  points (`tier.text`, `etap`, `alt`, `para` blocks) in `<MathText>`. Plain text passes
  through unchanged so Unicode-only rubrics (the cleaned v2 corpus) render identically;
  `$...

 segments will get KaTeX-rendered when content evolves to use them. **Latent
  HTML-injection bug found in `MathText` while auditing**: plain-text segments were
  injected as raw HTML without escaping, and our cleaned rubrics contain `0<x<100` (no
  spaces) which would break HTML parsing. Hardened `MathText.renderMathLine` with
  HTML-escape for plain-text segments only — KaTeX output is safe under `trust: false`.
  Pre-existing bug across the 8 MathText callsites in main, but my wrap is what exposes
  the cleaned-rubric content to it. Net diff: +1 import in self-grade-form.tsx + 4
  render-point wraps; +escape helper +matchAll-based renderMathLine in math-text.tsx.

## Next concrete step (if I walked away right now)

**2026-04-28** UX polish (CEO request): 5 changes to SelfGradeForm + shells:
1. `onCancel` prop removed — "Anuluj" button removed from form; trening shell nav shows
   "Powrót" button → `setPhase("intro")` when in self-grade phase (instead of "Lista zadań" link).
2. "Dodaj notatkę" `<details>` section removed; `note` state removed, hardcoded `""` on submit.
3. "Pokaż treść zadania" `<details>` block removed from both shells' self-grade phase.
4. Rubric highlight changed from `=== selectedPoints` to `<= selectedPoints`
   (highlights all tiers up to and including selected).
5. tsc clean, PR to main pending.

Next: open PR to main.

Remaining before task closes:
1. **E2E manual checklist** (spec § 9.3) — verify the full flow on mobile viewport.
2. **`safeLogEvent('attempt.self_graded', ...)` gate** — currently API route logs it;
   confirm the shell path doesn't double-log for anon LS-only attempts.
3. **Docs closure**: update `current.md`, add `changelog-daily.md` entry, mark task done.

## Open questions / needs user input

- Solution box empty-state — hides (default) lub message „CKE nie podaje
  krótkiej odpowiedzi"? (zadane w chacie, user pominął — agent picked
  „hide", potrzebne re-confirmation)
- `result` JSONB shape — wspólne pole różny shape per source, czy osobna
  kolumna `self_grade_result`?

## Research / sources actually used

- `matura-scraper/data/processed/matura/*.json` — 541 tasks corpus,
  parser coverage analysis, `solution_short` availability stats
- [`docs/superpowers/specs/2026-04-26-self-grade-design.md`](../../superpowers/specs/2026-04-26-self-grade-design.md) — full design
- [`docs/adr/0006-sso-via-algoacademy-better-auth.md`](../../adr/0006-sso-via-algoacademy-better-auth.md) —
  anon LS-only, logged-in DB persist
- [`docs/adr/0010-three-tier-grading-quota.md`](../../adr/0010-three-tier-grading-quota.md) —
  self-grade NIE liczy do AI quoty (queries.ts już ma `WHERE provider <> 'self'`)
- Mockupy w visual-companion: `.superpowers/brainstorm/57705-1777222121/content/`
  (gitignored, nie persistowane do `docs/`)
