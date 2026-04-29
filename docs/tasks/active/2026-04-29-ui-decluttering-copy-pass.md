---
title: UI declutter — copy pass (zmiany 1–6)
status: in-progress
owner: Claude (Opus 4.7) + [HUMAN] founder
branch: feat/ui-decluttering-copy-pass
created: 2026-04-29
---

# UI declutter — copy/text pass (zmiany 1–6)

## Cel

Punktowa redukcja "bloatu" copy w 6 miejscach apki, z naciskiem na: krótsze
nagłówki, jaśniejsze CTA, usunięcie duplikatów i samo-wyjaśniającego się
metakomentarza. Każda zmiana = 1 commit, 1 comparison PNG, akcept przed
pójściem dalej. ZMIANA 7 (onboarding rewrite) eksplicite **POZA SCOPE**
([HUMAN] 2026-04-29 zmienił zdanie po pierwszej rundzie pytań).

## Dlaczego to się robi TERAZ

Pre-launch polish — kopia jest jednym z trzech najtańszych dźwigni przed majem
(obok Dockerfile + landing). [HUMAN] przesłał punktowy spec 2026-04-29 z
dokładnym workflow (before/after screenshoty, comparison PNG per zmiana,
zbiorczy PDF). Workflow narzucony przez foundera; agent wykonuje 1:1.

## Acceptance

- [ ] Wszystkie 6 zmian zaakceptowane przez [HUMAN] przez podgląd
      `comparison_zmiana_N.png`
- [ ] `tsc --noEmit && lint && build` zielone na końcu
- [ ] `all_changes.pdf` wygenerowany w `ui-changes/`
- [ ] Git log: 6 commitów z konwencją `style(ui): …` lub `refactor(ui): …`
- [ ] Public-page approval gate: ZMIANA 3 dotyka `/zadania` (publiczne per
      Shape A'). Approval = ten task brief od [HUMAN] 2026-04-29.

## Lista zmian (z lokalizacją)

| # | Komponent | Plik:linia | Akcja |
|---|-----------|------------|-------|
| 1 | Feed open-task intro | `matura-app/src/components/feed/feed-card-grader.tsx:~679` | "Rozwiąż na papierze, potem wybierz…" → "Rozwiąż na kartce i oceń." |
| 2 | Sidebar countdown | `matura-app/src/components/shell/sidebar-countdown.tsx:53` | "Do matury zostało" → "Do matury" |
| 3a | Task browser pagination header | `matura-app/src/components/task-browser/task-browser.tsx:757-765` | "Pokazujesz N-M · strona X z Y" → "N–M z {filteredCount}" (en-dash) |
| 3b | Task browser footer counter | `matura-app/src/components/task-browser/task-browser.tsx:562-571` | usuń `Pokazuje X z Y zadań` całkowicie |
| 3c | Pagination prev/next mobile | task-browser.tsx pagination | "← Poprzednia" / "Następna →" → same strzałki na mobile |
| 4 | Profil exam-level toggle | `matura-app/src/components/profil/matura-goal-toggle.tsx:27,28,47` | header "Przygotuj się do" → "Poziom matury"; labels "Matura podstawowa/rozszerzona" → "Podstawowa/Rozszerzona" |
| 5a | Premium card subtitle | `matura-app/src/components/solve/better-model-support-card.tsx:95` | usuń "Wykup konto premium i uzyskaj:" |
| 5b | Premium card "wsparcie" paragraf | `better-model-support-card.tsx:199-204` | wytnij całkowicie |
| 5c | Premium CTA | `better-model-support-card.tsx:214` | "Wesprzyj rozwój" → "Aktywuj Premium · 50 zł / rok" |
| 5d | Stripe note | `better-model-support-card.tsx:217` | "Bezpieczna płatność Stripe" → "Bezpieczna płatność BLIK" |
| 6 | Feed onboarding overlay | `matura-app/src/components/feed/feed-onboarding-overlay.tsx:43-46` | header "Twój feed zadań — Elo dobiera kolejne pod Twoje słabe miejsca." → dwie linie: "Twój feed" + "Algorytm dobiera zadania, które najszybciej podniosą Twój wynik na maturze." (instrukcja "Przesuń w górę…" zostaje per [HUMAN] 2026-04-29) |

## Workflow per-zmiana (narzucony przez foundera)

1. Screenshot BEFORE (390×844 mobile) → `ui-changes/screenshots/zmiana_N_before.png`
2. Edit + wait HMR
3. Screenshot AFTER → `ui-changes/screenshots/zmiana_N_after.png`
4. `node ui-changes/tools/compose.mjs` → `ui-changes/comparisons/comparison_zmiana_N.png`
5. Pokaż PNG → wait for `ok` / `lecimy dalej`
6. Commit z message `style(ui): zmiana N — <slug>`
7. Po zaakceptowaniu wszystkich 6: build PDF z spisem treści.

## Stan pracy

- 2026-04-29 — branch utworzony off `origin/main` (e36590e). Resync zrobiony,
  pdf-lib + sharp w deps, chromium w playwright cache. Helper scripty:
  `matura-app/scripts/ui-changes/screenshot.mjs` (Playwright Node, INIT_LS
  env do pre-seedingu localStorage) + `matura-app/scripts/ui-changes/compose.mjs`
  (sharp side-by-side). Dev server live na :3001.
- ✅ **ZMIANA 1 done** — `feed-card-grader.tsx:705` "Rozwiąż na papierze,
  potem wybierz, jak chcesz sprawdzić." → "Rozwiąż na kartce i oceń."
  Test URL: `/zadania/matura_pp_2025_31`. Screenshot before/after +
  comparison_zmiana_1.png zaakceptowane przez [HUMAN] 2026-04-29.
  Commit `03a9544`.
- ✅ **ZMIANA 2 done** — `sidebar-countdown.tsx:53` "Do matury zostało"
  → "Do matury". Sidebar widoczny ≥900px → screenshot przy
  desktop viewport (1280×900) z CLIP="8,308,240,200".
  Comparison_zmiana_2.png zaakceptowane przez [HUMAN] 2026-04-29
  ("zajebiscie"). Plus screenshot.mjs rozszerzony o VIEWPORT=desktop +
  CLIP env support; locator helper `_locate.mjs` (jednoraz). Commit `7f329d6`.
- ✅ **ZMIANA 3 done** — `task-browser.tsx`, commit `522a35c`. 3a top
  counter "Pokazujesz X-Y · strona K z N" → "X–Y z {filteredCount}"; 3b
  footer counter wycięty; 3c mobile prev/next pokazane jako arrows-only.
  **3c rollback** — `[HUMAN]` 2026-04-29 wybrał decyzję A: 7×44 page
  buttons + 2×44 arrows + gaps = ~446px > 390px mobile, dostawały 2
  wiersze. Cofnięto `inline-flex` na `hidden sm:inline-flex` na obu
  prev/next + restore "← Poprzednia" / "Następna →" tekstu. Mobile
  wraca do status quo (sama lista numerów strony, brak prev/next).
  Desktop 3a + 3b zostają. Decisions B/C odrzucone (B = scope creep
  refaktor mobile/desktop layoutów; C = naruszenie 44px tap target rec).
- ✅ **ZMIANA 4 done** — `matura-goal-toggle.tsx`. Header "Przygotuj
  się do" → "Poziom matury"; labels "Matura podstawowa/rozszerzona" →
  "Podstawowa/Rozszerzona". Comparison_zmiana_4.png zaakceptowane przez
  [HUMAN]. Commit `24a6bcf`.
- ✅ **ZMIANA 3c rollback** — commit `c677424`. Mobile pagination wraca
  do statusu quo (sama lista numerów strony, brak prev/next). Decyzja A
  potwierdzona przez [HUMAN] w realtime.
- ✅ **ZMIANA 5 done** — `better-model-support-card.tsx`. 4 edycje:
  5a usunięto `<p>` "Wykup konto premium i uzyskaj:"; 5b wycięto cały
  `<p>` "Jesteśmy małą grupą pasjonatów…" (4 linie); 5c CTA "Wesprzyj
  rozwój" → "Aktywuj Premium · 50 zł / rok" ([HUMAN] potwierdził
  `/api/payment` aktywuje Premium na rok); 5d "Bezpieczna płatność
  Stripe" → "Bezpieczna płatność BLIK". Karta krótsza ~150px.
  Component mounted TYLKO na `/profil`, nie w solve flow.
  Commit `82e6f3e`.
- ✅ **ZMIANA 6 done** — `feed-onboarding-overlay.tsx`. Body changed
  from "Twój feed zadań — Elo dobiera kolejne pod Twoje słabe miejsca."
  to "Algorytm dobiera zadania, które najszybciej podniosą Twój wynik
  na maturze." Header "Przesuń w górę, gdy skończysz" zachowany ([HUMAN]
  Q5). Pierwsza wersja miała sub-header "Twój feed" — wycięty po feedbacku
  [HUMAN] ("beznadziejny"). Final: 1 serif title + 1 muted body.
- ❌ **all_changes.pdf wycofane z scope** — [HUMAN] 2026-04-29 zmienił
  zdanie: "tylko po prostu te 6 screenów które mogę wkleić na discorda".
  Workflow narzucony w briefie wymagał PDF — odpada, fp 6 PNG-ów
  starczy. Helper scripty (`screenshot.mjs`, `compose.mjs`, `_locate.mjs`)
  per [HUMAN] również NIE mają być commitowane — finalny cleanup commit
  rm --cached + .gitignore.

## Edge cases / gotchas

- BEFORE/AFTER framing: anchor-based clip wymaga TEGO SAMEGO anchora
  w obu screenshotach. Jeśli BEFORE używa anchora który nie istnieje
  w AFTER (np. "Pokazujesz" w ZMIANIE 3a), trzeba przepiąć BEFORE na
  stable anchor (np. "Następna" obecne w obu). Workflow: `git stash`
  → BEFORE → `pop` → AFTER.
- Screenshot.mjs cwd: skrypty wymagają cwd=matura-app (gdzie żyje
  node_modules/playwright). Wywołania z root wkrzaczą się
  ERR_MODULE_NOT_FOUND.
- Filter target_level (PR default w localStorage przy pustym INIT_LS):
  daje filteredTasks.length=163, nie 541. To jest oczekiwane: spec
  ZMIANY 3 mówi "po filtrze, nie total" — czyli liczba w nowym counterze
  reaguje na aktywny filter.

## Edge cases / gotchas

- ZMIANA 1: copy istnieje TYLKO w `feed-card-grader.tsx`, nie w
  `solve-task-shell.tsx`. Feed jest teraz default widokiem zadania per
  `feat/feed-as-default-task-view` (mergowany w ostatnich commitach).
- ZMIANA 5: card pokazuje się DOPIERO po photo grading w solve flow.
  Trigger w dev: `/solve/<open-task-id>?exemplary=1` wstrzykuje mock attempt
  i pokazuje result view (z BetterModelSupportCard).
- ZMIANA 5c "Aktywuj Premium" jest legalne: [HUMAN] potwierdził 2026-04-29
  że `/api/payment` aktywuje teraz Premium na 1 rok (webhook flipuje
  `subscriptions.is_premium`). Przed tą zmianą route był voluntary-support;
  teraz jest premium activation = CTA może mówić "Aktywuj Premium".
- ZMIANA 5d "BLIK" zamiast "Stripe": prawda jest taka że Stripe Checkout
  obsługuje BLIK jako payment method w PL — user widzi BLIK jako opcję
  płatności w Stripe-hostowanej stronie. Powiedzenie "Bezpieczna płatność
  BLIK" jest produktowo prawdziwe (większość maturzystów woli BLIK).
- ZMIANA 6: feed onboarding pokazuje się tylko przy pierwszej wizycie
  (localStorage flag). Reset: `localStorage.removeItem` dla feed-storage
  flag → reload.

## Next concrete step

ZMIANA 1 — screenshot before na `/zadania/matura_pp_2025_31`, edit,
screenshot after, compose, present.

## Open questions / needs user input

(none active — Q1/Q2/Q3/Q4/Q5/Q6 wszystkie zaadresowane w pierwszej
rundzie pytań; ZMIANA 7 explicite skipped per [HUMAN])
