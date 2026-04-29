---
id: 2026-04-29-render-math-in-grading-feedback
status: active
priority: P1
created: 2026-04-29
updated: 2026-04-29 08:40
blocks: []
blocked-by: []
owner: —
---

# Render `$...$` LaTeX in AI grading feedback (feed result + attempt analysis)

## Cel
Każde pole tekstowe komentarza AI (summary, kluczowy błąd, kryteria, błędy,
mocne strony, uzasadnienie punktacji) renderuje matematykę w `$...$` przez
KaTeX zamiast pokazywać surowe `$a_1$` / `$P(A|B)$`.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
[HUMAN] 2026-04-29 — user zgłosił dwa zrzuty (`tmp/Screenshot 2026-04-29 at
10.36.06.png` + `10.36.16.png`) gdzie feedback AI w feedzie i na stronie
analizy próby pokazuje `$a_1$`, `$q$`, `$P(A|B)$` jako tekst. Trust-killer
przed launchem (May 2026): student widzi "zepsute" znaki dolara zamiast
wzoru. Komponent `MathText` już istnieje (`src/components/math-text.tsx`)
i jest używany w rubryce / self-grade / task-attempts — tu po prostu
zapomniany na dwóch powierzchniach.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-29 08:40 — zidentyfikowano dwa miejsca: `feed-card-result.tsx`
  (summary w feedzie po ocenie) + `rozwiazania/attempt-analysis-client.tsx`
  (`AiCommentsSection`: summary, keyMistake, criteria.criterion +
  explanation, mistakesFound, strengths, scoreRationale).
- 2026-04-29 08:40 — owinięto wszystkie pola w `<MathText text={...} />`,
  zaimportowano komponent w obu plikach. Pozostałe powierzchnie
  (`feed-rubric-body.tsx`, `self-grade-form.tsx`, `task-attempts.tsx`,
  `task/[id]/page.tsx`) już używały MathText — zero zmian.

## Edge cases / gotchas odkryte podczas pracy

- `MathText` używa `dangerouslySetInnerHTML`; tekst nie-mathowy jest
  escape'owany (`escapeHtml`), więc znaki `<`/`>`/`&` w summary nie
  złamią renderingu.
- Regex w `MathText` to `\$([^$\n]+)\$` (single-line, no nested) — jeśli
  AI wygeneruje wieloliniowy blok mathowy, fallbackuje na surowy tekst.
  Akceptowalne — w praktyce LLM wypluwa krótkie inliny.

## Decyzje podjęte w trakcie (inline)

- [AGENT] nie używamy `preserveNewlines` w `attempt-analysis-client.tsx`:
  pola summary / keyMistake / scoreRationale to pojedyncze paragrafy
  (`<p>`), nie pre-wrap. `whitespace-pre-wrap` jest tylko na `note`
  (self-grade), które celowo zostawiamy bez MathText — to surowy notatnik
  studenta, nie output AI.

## Acceptance criteria

- [x] `feed-card-result.tsx` renderuje `result.summary` przez `MathText`.
- [x] `attempt-analysis-client.tsx` `AiCommentsSection` renderuje wszystkie
      pola tekstowe AI przez `MathText`.
- [ ] `npx tsc --noEmit && npm run lint && npm run build` zielone.
- [ ] PR otwarty do `main`, opisuje zmiany + screeny przed/po (linkujemy
      do `tmp/Screenshot 2026-04-29 at 10.36.*.png`).

## Next concrete step (if I walked away right now)

Odpalić `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`,
potem commit + push + `gh pr create`. PR title: `fix(ui): render $...$
math in AI grading feedback`.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `src/components/math-text.tsx` — istniejący komponent KaTeX inline.
- `tmp/Screenshot 2026-04-29 at 10.36.06.png` — surface 1 (analiza próby).
- `tmp/Screenshot 2026-04-29 at 10.36.16.png` — surface 2 (feed result).
