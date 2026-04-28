---
id: 2026-04-28-onboarding-exam-level-step
status: active
priority: P1
created: 2026-04-28
updated: 2026-04-28 14:00
blocks: []
blocked-by: []
owner: agent
---

# Onboarding: dodaj krok wyboru poziomu matury (PP/PR)

## Cel
Nowy krok 1 w onboardingu pyta użytkownika o poziom matury (Podstawowa PP / Rozszerzona PR), zapisuje wybór w localStorage, a overlay rozszerza się z 4 do 5 kroków.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Pierwsza wizyta jest decydującym momentem — jeśli od razu wiemy, że student szykuje się do PP a nie PR, możemy w przyszłości pre-filtrować bazę i rekomendacje. Pytanie na początku onboardingu to zero-koszt zbieranie intencji. Po założeniu konta dane powinny trafić do bazy danych (deferred).

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 14:00 — dodano `ExamLevel`, `loadExamLevel`, `saveExamLevel`, `clearExamLevel` do `src/lib/onboarding-state.ts`
- 2026-04-28 14:01 — tworzę task file i aktualizuję current.md
- 2026-04-28 14:05 — overlay przepisany: nowy krok 1 z PP/PR selector, Step type 1|2|3|4|5, `selectedLevel` state, `saveExamLevel` wywoływane w `next()` na kroku 1, Dalej disabled gdy brak wyboru, numeracja "X z 5"
- 2026-04-28 14:06 — fix: usunięto `focus-visible:outline` (konflikt z `focus-visible:outline-2` w TW v4) z nowego przycisku PP/PR
- 2026-04-28 14:15 — rebase na origin/main: jedyny konflikt w `docs/state/current.md` (nowe In-progress wpisy z maina) — zmerge'owane oba bloki
- 2026-04-28 14:16 — pivot: main ma już `src/lib/target-level.ts` z `writeTargetLevel` + `matura:target-level` key + cross-tab sync; overlay przełączony na `writeTargetLevel` zamiast własnego `saveExamLevel`; zbędne `ExamLevel/loadExamLevel/saveExamLevel/clearExamLevel` usunięte z `onboarding-state.ts`

## Edge cases / gotchas odkryte podczas pracy

- `ExamLevel` zapisuje się tylko gdy user wybierze PP lub PR i kliknie Dalej — zamknięcie onboardingu na kroku 1 (X lub Escape) nie zapisuje preferencji
- Jeśli użytkownik już przeszedł onboarding (flaga `matura:onboarded = 1`), overlay się nie otwiera → stary user nie ujrzy nowego kroku. To jest akceptowalne — pytanie można zadać innym mechanizmem w przyszłości.
- Przycisk "Dalej" na kroku 1 jest wyłączony dopóki nie wybrano PP lub PR (UX: nie można pominąć bez zamknięcia)

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` wybór PP/PR jest wymagany przed przejściem do kroku 2 (Dalej disabled) — ale można zamknąć overlay bez wyboru
- `[AGENT]` localStorage key: `matura:target-level` (z `target-level.ts`), wartości: `"PP"` | `"PR"` — NIE własny `matura:exam_level`; używamy `writeTargetLevel` żeby onboarding i reszta apki dzieliły jeden klucz
- `[AGENT]` sync do DB przy rejestracji konta: odłożone na później (poza scope tego PR); `user-target-level-persisted` task na mainie już to realizuje przez API endpoint
- `[AGENT]` w TW v4 `focus-visible:outline` i `focus-visible:outline-2` ustawiają tę samą właściwość CSS — używamy tylko `outline-2` (usuwa warning)

## Acceptance criteria

- [ ] Krok 1 wyświetla pytanie "Do której matury chcesz się przygotować?" z dwoma opcjami (PP i PR)
- [ ] Przycisk "Dalej" zablokowany dopóki nie wybrano opcji
- [ ] Po kliknięciu "Dalej" na kroku 1 wybór zapisuje się w localStorage pod kluczem `matura:exam_level`
- [ ] Poprzednie kroki przesunięte na pozycje 2–5
- [ ] tsc + lint + build zielone

## Next concrete step (if I walked away right now)

Edytuj `src/components/onboarding/onboarding-overlay.tsx`:
1. Zmień typ `Step` na `1|2|3|4|5`
2. Dodaj stan `selectedLevel: ExamLevel | null` (useState)
3. Dodaj krok 1 z wizualem PP/PR selector do `STEPS`
4. W funkcji `next()` na kroku 1: wywołaj `saveExamLevel(selectedLevel)` przed przejściem dalej
5. Numeracja kroków: "1 z 5", "2 z 5", ..., "5 z 5"
6. Dalej-button disabled gdy `step === 1 && selectedLevel === null`

## Open questions / needs user input

- (none)

## Research / sources actually used

- (none)
