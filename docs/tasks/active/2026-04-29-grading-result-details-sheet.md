# Grading-result "Zobacz szczegóły" bottom-sheet

Branch: `feat/grading-result-details-sheet`. Owner: agent + `[HUMAN]` 2026-04-29.

## Cel

Po ocenie AI w feedzie student widzi tylko score + 1-2-zdaniowe summary.
Backend (`/api/grade`) zwraca dużo więcej (`criteria[].explanation`,
`key_mistake`, `score_rationale`, `matched_rubric_clause`,
`extracted_solution`, `mistakes_found[]`, `strengths[]`) — wszystko
zapisywane w localStorage + DB, ale niewyświetlane. Pełne uzasadnienie
żyje na osobnej stronie `/rozwiazania/[id]`, co dla studenta w trybie
"Ćwicz" oznacza wyrwanie z feedu.

Cel: dodać przycisk **"Zobacz szczegóły"** na karcie wyniku AI, który
otwiera **inline bottom-sheet** w tej samej dolnej części karty co
"Oceń samodzielnie" (rubryka). Z X w prawym górnym rogu sheeta wraca
się do widoku wyniku, swipe nadal działa do następnego zadania.

## Dlaczego to się robi TERAZ

`[HUMAN]` 2026-04-29: po fix-render-math (PR #131) student widzi że
AI ocenia po polsku i z LaTeX-em, ale brakuje "dlaczego". Bez tego
ocena AI wygląda jak czarna skrzynka — pierwszy trust-killer dla
nowego użytkownika. Trzeba to odsłonić bez wypychania go z feeda.

## Acceptance

- AI-graded result (`source === "ai-photo"`) pokazuje przycisk
  `Zobacz szczegóły` obok / pod `Oceń samodzielnie`. Instant + self-grade
  results ukrywają przycisk (nie ma czego pokazać).
- Klik → swap dolnej części karty na panel z komentarzem AI:
  - Podsumowanie (`summary`)
  - Kluczowy błąd (`key_mistake`)
  - Kryteria oceny (`criteria[]` z `explanation`, `points`)
  - Błędy / co było dobrze (`mistakes_found`, `strengths`)
  - Uzasadnienie punktacji (`score_rationale`)
  - Dopasowany punkt rubryki (`matched_rubric_clause`)
  - Odczytane przez AI (`extracted_solution`)
- X w nagłówku panelu wraca do `phase = "result"`. Klucz: ten sam
  wzorzec co self-grade `onCancel` → `setPhase("intro")`.
- Brak danych → "Brak dodatkowego komentarza dla tej oceny."
- LaTeX renderowany przez `MathText` (zgodnie z PR #131).
- tsc/lint/build clean.

## Stan pracy

- 2026-04-29 — V1 zmergowany w PR #132. Phase-swap approach
  (in-card panel zastępuje wynik). Feedback `[HUMAN]`: "wyjeżdża
  z dołu i scrollable" — czyli prawdziwy slide-up overlay,
  spójny TikTok-feel.
- 2026-04-29 — V2 branch `feat/grading-result-details-overlay`.
  Refactor `feed-card-result-details.tsx` → portal-rendered
  bottom-sheet overlay z framer-motion (`createPortal(..., document.body)`):
  - fixed inset-0, justify-end → sheet anchored to bottom
  - backdrop `bg-ink/40` (lower than modal — feed widoczny za)
  - `motion.div` slide-up (spring damping=32 stiffness=320)
  - drag y constraints, swipe-down past 120px / velocity 600 → close
  - drag handle (visual cue) + sticky header + X
  - max-h `85dvh`, scrollable inner z safe-area pb
  - Esc + body scroll-lock w useEffect
- Phase `"result-details"` zdjęty z `FeedGradePhase` /
  `feed-card.tsx` / `feed-shell.tsx` (V1 cruft). `FeedCardResult`
  trzyma local `showDetails` + renderuje overlay; `onShowDetails`
  prop usunięty. Gating "czy pokazać przycisk" przeniesiony do
  `FeedCardResult` (`hasAiDetails`: source ai-photo + nie-pusty
  jakikolwiek field z normalized result).
- tsc/lint/build clean (npx tsc + npx eslint na touched files +
  npm run build). Dev smoke skipped (denied — sandbox).
- Next: commit, push, PR do main.

## Edge cases / gotchas

- **Phase namespace coupling**: `FeedGradePhase` jest re-eksportowany do
  `feed-card.tsx` (prop `onPhaseChange`). Trzeba zaktualizować typ
  callbacku, inaczej tsc will yell.
- **Visual layering**: parent `feed-card.tsx` daje grader area
  `max-h-[58dvh] min-h-0 flex-col` (linia 166). Detail panel używa
  `flex min-h-0 flex-1 flex-col` + `min-h-0 flex-1 overflow-y-auto` —
  ten sam wzorzec co self-grade — żeby long content scrollował
  wewnątrz, nie wypychał karty.
- **Restoration path**: `restorePhase` (effect on mount) ustawia
  `phase = "result"` gdy stored result istnieje. Nie potrzebujemy
  rehydratować details panelu — student zawsze startuje na `result`,
  klika żeby zobaczyć szczegóły.
- **AttemptAnalysisClient pozostaje**: pełna strona `/rozwiazania/[id]`
  nadal istnieje i pokazuje to samo + zdjęcie + rating UI. Ten
  bottom-sheet to skrót w trybie feed.

## Next concrete step

Wire phase render w grader, then verify (tsc/lint/build).
