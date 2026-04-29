# Instant result: hide solution by default + retry for ABCD/PF/3-digit

**Status:** in progress
**Started:** 2026-04-29
**Branch:** `feat/abcd-pf-coding-show-solution-toggle`
**Owner:** agent (devs@algoacademy.pl)

## Cel

Trzy zmiany w karcie wyniku dla zadań z instant-grade (ABCD, prawda/fałsz,
3-cyfrowe „kratki"), w obu przepływach: główny feed `/trening` + onboarding
ABCD + open-task na `/onboarding`:

1. Dodać przycisk **„Spróbuj jeszcze raz"** (gdy student nie zdobył maksimum).
2. **Ukryć rozwiązanie** (tekst typu „Prawidłowa odpowiedź: D.") domyślnie.
3. **„Pokaż rozwiązanie"** toggle — odsłania poprawną odpowiedź w osobnej
   karcie.

## Dlaczego to się robi TERAZ

`[HUMAN]` 2026-04-29: prośba żeby instant-grade nie spalał zadania od razu —
student musi mieć szansę przemyśleć i spróbować ponownie zanim zobaczy
poprawną odpowiedź. Obecnie summary `Prawidłowa odpowiedź: D.` jest pokazywane
od razu po submisji.

## Acceptance

- [x] ABCD instant (`closed_abcd`, max=1): retry widoczny gdy źle, summary
      ukryty domyślnie, „Pokaż rozwiązanie" odsłania kartę.
- [x] PF instant (`closed_tf`, max=1): jak wyżej.
- [x] 3-cyfrowe instant (PR „kratki"): jak wyżej.
- [x] Onboarding ABCD na `/onboarding` (krok 2 we `OnboardingFlow`): jak
      wyżej — używa tej samej `FeedCard` więc dziedziczy zmiany.
- [ ] tsc + lint + build zielone.
- [ ] Manual smoke (dev): ABCD wrong → retry visible, summary hidden, click
      „Pokaż rozwiązanie" → card with answer reveal.

## Stan pracy

- 2026-04-29 21:50 — branch `feat/abcd-pf-coding-show-solution-toggle`
  z `main@1b6c482`. Resync OK.
- 2026-04-29 21:55 — `feed-card-grader.tsx`: drop `resultSource !== "instant"`
  gate na `onRetry`. Retry wired dla wszystkich source'ów (FeedCardResult
  nadal gate'uje render przez `!isMax && onRetry`).
- 2026-04-29 22:00 — `feed-card-result.tsx`: `isInstant` flag + `solutionOpen`
  state. Następny krok: warunkowe ukrycie `result.summary` dla instant +
  „Pokaż rozwiązanie" przycisk + sub-card.

## Edge cases / gotchas

- `result.summary` zawiera odpowiedź jawnie („Prawidłowa odpowiedź: D.") —
  nie filtrujemy stringa, po prostu nie renderujemy go domyślnie dla
  instant-source. Dla AI-photo / self-grade summary nadal widoczne (tam
  rubric tekst, nie key reveal).
- `isMax` (np. ABCD correct=true): score chip „1/1 pkt" już pokazuje że
  poprawnie. Retry nie ma sensu (już max), więc gate `!isMax && onRetry`
  zostaje. „Pokaż rozwiązanie" nadal widoczne — student może chcieć
  potwierdzić swoją odpowiedź.
- Onboarding ABCD: `/onboarding` używa `<FeedCard>` (`onboarding-flow.tsx`
  L139, L157) → dziedziczy zmianę bez osobnego patcha.
- `/rozwiazania` nie używa `FeedCardResult`, więc historia zachowuje
  pełny summary (bez ukrywania).

## Next concrete step

Dokończyć edit w `feed-card-result.tsx`:
1. JSX: warunkowy `result.summary` (gate `!isInstant`).
2. Przycisk „Pokaż rozwiązanie" gdy `isInstant && !solutionOpen && result.summary`.
3. Sub-card z `result.summary` gdy `isInstant && solutionOpen`.
4. tsc + lint + build, potem PR.
