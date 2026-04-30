---
id: 2026-04-30-trening-exclude-mastered
status: active
priority: P1
created: 2026-04-30
updated: 2026-04-30 00:50
blocks: []
blocked-by: []
owner: Maciej
---

# `/trening` przestaje powtarzać zadania, które user już rozwiązał na max

## Cel

Zadanie z perfect score (`awarded === max`) nie pojawia się w `/trening` jako
"Powtórka — popraw swój wynik", chyba że *każde* zadanie w puli (zfiltrowanej
po `target_level`) też jest na max — wtedy fallbackowo wraca jako
"Utrwalenie", żeby feed nigdy nie był pusty.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Bug zgłoszony przez founder'a (mcj.mezyk@gmail.com / user 4c0a) z własnego
telefonu o 00:30 2026-04-30 po 129 ocenach: `/trening` podał mu zadanie,
które już zrobił na max. To trust-killer dla power-userów — a jako power
user, founder uderza w to *najszybciej* z całej populacji. Z perspektywy
launchu (May 2026 market window) to P1: nie blokuje deploya, ale każdy
zaawansowany student trafiłby na to w ciągu pierwszego tygodnia i odbiłby
się od retencji. Naprawa jest mała (~60 LOC + testy), nie ma sensu jej
odkładać.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-30 00:35 — bug analyzed via Explore agent. Root cause:
  `task-selection.ts:106-116` (selectNextTask) i `:220-233` (selectNextTasks)
  sortują attempted tasks ascending po score i zwracają najniższy bez
  upper-bound filter. `bestScore === 1.0` przeżywa sortowanie i wraca jako
  retry candidate.
- 2026-04-30 00:42 — plan w `~/.claude/plans/cheerful-twirling-key.md`
  zatwierdzony. Decyzje [HUMAN]: strict 1.0 threshold + demote-not-exclude
  fallback chain (unattempted → non-mastered retry → Utrwalenie refresher).
- 2026-04-30 00:48 — branch `fix/trening-exclude-mastered-tasks` z `origin/main`
  (e2d6392). Nie czekamy na PR `feat/feed-elo-repick-no-restore` — ten PR
  fixuje *restoration* side (stale grade na re-surfaced tasku), my fixujemy
  *trigger* side (sam re-surface). Ortogonalne.
- 2026-04-30 00:51 — `MASTERY_SCORE = 1.0` constant dodany do
  `task-selection.ts`. Reszta diff'u w toku.
- 2026-04-30 00:55 — `selectNextTask` w pełni przepisana: `masteredIds`
  + `lastAttemptByTask` derive'd po `bestScoreByTask` loop, per-sub_tag
  retry filtruje mastered i fall-through'uje gdy puste, post-loop
  fallback chain (A: any-unattempted "Nowe zadanie" → B: non-mastered
  retry-worst "Powtórka" → C: mastered least-recently-attempted
  "Utrwalenie — wszystko już zaliczone"). Brak zmian w shape
  `TaskSelection` — drop-in replacement dla wszystkich callsitów.
- 2026-04-30 01:00 — `selectNextTasks` (multi-suggestion) dostaje sam
  skip-mastered w retry block (bez "Utrwalenie" — multi-suggest po
  prostu zwraca mniej, oba callsity handlują length checks).
- 2026-04-30 01:03 — 3 nowe vitest cases dopisane do
  `task-selection.test.ts`: skips-mastered-falls-through (t4 unattempted
  z planimetrii), all-mastered-weakest-falls-to-non-weak (t6 partial
  zwraca "Powtórka"), all-mastered-pool zwraca "Utrwalenie" z
  least-recently-attempted (t1 < t4 timestamp). Helpery `makeMaxAttempt`
  + `makePartialAttempt` zlokalne w describe scope. Istniejące 6 testów
  audited — nie kolidują (mastery filter aktywny tylko gdy mastered
  zadanie istnieje w puli). Następne: ALGORITHMS.md.
- 2026-04-30 03:40 — post-review cleanup: 2 niezależne reviewery
  (`feature-dev:code-reviewer` + `pr-review-toolkit:silent-failure-hunter`)
  potwierdziły zero runtime bugs i zero regresji algorytmicznych. Jedna
  uwaga code-quality wzięta na pokład: `lastAttemptByTask` było budowane
  w osobnym for-loopie po pierwszej pętli `attempts`. Zfoldowane do
  pierwszego loopa razem z `bestScoreByTask` i `lastAttemptBySubTag` —
  jeden pass, brak ryzyka silent desync gdyby ktoś dodał filter w
  pierwszej pętli. Tests 9/9 nadal zielone, tsc czysty.
- 2026-04-30 03:42 — pre-commit hook w worktree wskazywał na zniknięty
  venv (`db-investigation-accounts-not-adding-despite-login` worktree
  został usunięty). `matura-scraper/.venv/bin/pre-commit install
  --install-hooks --hook-type pre-commit --hook-type commit-msg`
  z tego worktree naprawiło `INSTALL_PYTHON` na lokalny venv. Niezwiązane
  z fixem ale zablokowało amend. Zostawiam notkę w gotchas.
- 2026-04-30 03:55 — drugi turbo-review przez 4 niezależne agenty
  (`pr-review-toolkit:code-reviewer`, `pr-review-toolkit:pr-test-analyzer`,
  `superpowers:code-reviewer`, `qa-engineer`). Wnioski: 3 z 4 PASS bez
  zastrzeżeń, `pr-test-analyzer` znalazł realne luki w pokryciu testowym.
  Dorzucone 6 nowych testów: (a) strengthen istniejący skip-mastered o
  precyzyjne assercje na `subTag` + `reason`; (b) `4/5 jako non-mastered`
  (boundary lock); (c) `multi-attempt 3/5→5/5 → mastered` (Math.max
  semantics); (d) empty pool → null; (e) nowy `describe("selectNextTasks")`
  block z 3 cases pokrywającymi mastery filter w multi-suggest path
  (excludes-mastered, all-mastered-empty-array, fully-mastered-sub_tag-no-backfill).
  Vitest: 15/15 zielone (było 9). qa-engineer note: zero E2E coverage
  dla `/trening` w ogóle — separate launch-readiness concern, nie
  blocker dla tego fixa. Następne: amend + push.

## Edge cases / gotchas odkryte podczas pracy

- **Pre-commit hook w worktree może wskazywać na zniknięty venv innego
  worktree.** Hooks generowane przez `pre-commit install` mają hardcoded
  `INSTALL_PYTHON=...` ścieżkę. Jak ten venv zniknie (worktree skasowany,
  przeniesiony), hook leci `pre-commit not found`. Fix:
  `matura-scraper/.venv/bin/pre-commit install --install-hooks
  --hook-type pre-commit --hook-type commit-msg` z aktywnego worktree
  nadpisze `INSTALL_PYTHON` na lokalną ścieżkę. Trafiło 2026-04-30 podczas
  amenda — niezwiązane z fixem.

- **Picker reads localStorage only**, nie Postgres. `loadAttempts()` z
  `attempts.ts` czyta `matura:grading-attempts:v1`. DB-side mirror leci
  równolegle przez `hydrateAttemptsFromDb()` przy login — picker widzi
  zhydrowany LS, nie trzeba dodawać kolejnej ścieżki.
- **`extractScore` zwraca `{awarded, max}`** jako liczby (po walidacji
  `Number.isFinite` + `max > 0`). Test `awarded === max` jest dokładnie
  równoznaczny z `pct === 1.0` (4/4 = 1, 5/5 = 1, exact w IEEE754).
  Używamy `score >= MASTERY_SCORE` w kodzie, nie `awarded === max`,
  żeby zachować spójność z istniejącym `bestScoreByTask: Map<id, pct>`.
- **`selectNextTasks` (multi-suggestion) NIE dostaje "Utrwalenie"
  fallbacku** — jeśli wszystkie sub_tagi mają tylko mastered zadania,
  funkcja zwraca *fewer* niż `SUGGESTION_COUNT`. Oba callsity
  (`next-task-button.tsx:96` warunkowy render, `recommended-task-card.tsx:113`
  `slice(0,3)` + missing-task filter) handle to gracefully — sprawdzone.
- **Same-tag streak prevention** w `selectNextForFeed` (line 7
  `SAME_SUBTAG_RUN_LIMIT`) nie wymaga zmian — mastery filter cascaduje
  przez `selectNextTask` od dołu, streak guard nadal pracuje na poolu
  *przed* selectorem.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` Mastery threshold = strict 1.0. 9/10 NIE jest mastery — wraca
  jako retry. Powód: bezpieczna semantyka, ABCD/closed_tf już sa 0/1, więc
  ≥0.9 byłby równoważny ≥1.0 dla nich; różnica tylko dla open tasków,
  gdzie founder explicite wybrał "tylko perfect".
- `[HUMAN]` Pool exhaustion = mastered tasks DEMOTED, nie wykluczone na
  zawsze. Reason: feed nigdy nie pusty; user ze 100% pokryciem PP wciąż
  ma co robić ("utrwalenie").
- `[AGENT]` Spaced-repetition cooldown (np. "nie pokazuj przez 14 dni")
  ŚWIADOMIE pominięte. User powiedział "skip it later" → demote, nie time
  window. Cooldown wymaga per-task timestamp comparison + UI "wraca za N
  dni" — defer do real exhaustion patterns z launch traffic.
- `[AGENT]` `MASTERY_SCORE = 1.0` hardcoded, nie user-tunable. Future
  task może promować do user setting jeśli studenci zgłoszą "9/10 zapętla
  się".

## Acceptance criteria

- [ ] `selectNextTask` z weakest-subtag-mastered + non-weak-subtag-unattempted
      pool zwraca unattempted (test case 1).
- [ ] `selectNextTask` z weakest-subtag-mastered + non-weak-subtag-imperfect
      pool zwraca imperfect (test case 2).
- [ ] `selectNextTask` z all-mastered pool zwraca least-recently-attempted
      mastered task z reason "Utrwalenie — wszystko już zaliczone" (test 3).
- [ ] Wszystkie istniejące testy w `task-selection.test.ts` passują.
- [ ] `npx tsc --noEmit && npm run lint && npm run build` zielone.
- [ ] Manual repro na dev: po max'owaniu zadania w sub_tag → `/trening` nie
      podaje go z powrotem (chyba że cała pula jest mastered, wtedy
      "Utrwalenie" chip).

## Next concrete step (if I walked away right now)

Wracam do edytowania `matura-app/src/lib/task-selection.ts`. Constant
`MASTERY_SCORE = 1.0` już jest. Następne edity:

1. W `selectNextTask` po linii ~55 (koniec `for attempts` loop) dodać:
   `masteredIds: Set<string>` (skan po `bestScoreByTask`) +
   `lastAttemptByTask: Map<string,string>` (per-task max createdAt).
2. Zmienić blok 105-117 (per-sub_tag retry) — filtrować mastered, jeśli
   pusta lista to **fall through**, nie return.
3. Zamienić linie 120-146 (post-loop fallback) trzema gałęziami:
   anyUnattempted → "Nowe zadanie", nonMasteredAll retry-worst →
   "Powtórka", masteredList sorted by lastAttempt asc → "Utrwalenie".
4. Powtórzyć skip-mastered w `selectNextTasks` (linie 220-233), bez
   "Utrwalenie" branchu (multi-suggest może zwrócić mniej niż 4).

Potem testy, ALGORITHMS.md, current.md, changelog, verify, commit.

## Open questions / needs user input

- (none right now — wszystkie decyzje powyżej zlockowane)

## Research / sources actually used

- Bug report Discord 2026-04-30 00:30 (Polish) — feedback widget payload.
- Explore agent map of `/trening` picker — file paths + line numbers.
- `matura-app/docs/ALGORITHMS.md` — current task-selection contract.
- `matura-app/src/lib/task-selection.ts` (root cause), `:test.ts` (test
  patterns), `select-next-for-feed.ts` (wrapper layer ok jak jest).
- Plan: `~/.claude/plans/cheerful-twirling-key.md` (approved).
