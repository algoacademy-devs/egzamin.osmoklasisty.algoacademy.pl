# Daily Development Log

Jedna linia prozy per dzień — co *realnie* się wydarzyło w projekcie, nie lista commitów.
Celowo płytsze niż CHANGELOG.md: patrzysz raz, scrollujesz tydzień w 5 sekund.

- **Append-only** — nigdy nie edytujemy starych wpisów, nowe dopisuje się na górze.
- **Pisane przez AI** — Claude Code na koniec produktywnej sesji streszcza commity dnia
  w jedną linię po polsku. Jeśli dzień był cichy / bez commitów user-facing → bez wpisu.
- **Format:** `## YYYY-MM-DD — <1-2 zdania prozy>` + (opcjonalnie) bullet list 2-4
  najważniejszych szczegółów które warto wyłowić z szumu commitów.
- Po pełną historię → `git log` albo GitHub.

---

## 2026-04-21 — Cleanup docsów + framework decyzyjny + pipeline polish przed launchem

Wielkie porządki w dokumentacji (19 plików touched, 3 nowe ADRy, 15 nowych docsów)
reframe'ujące cały projekt jako **produkt dla uczniów** (nie solo-prep), blokujący
infra kierunek na **Dokploy + OpenRouter + Postgres/JSONB**. Scraper ugościł kilka
drobnych fixów (PDF chrome stripping, PP 2021 labeled versions, +2 answer_key
overrides). Gemini→OpenAI fallback chain żeby 502 nie ubijał sesji. Launch-readiness
checklist + launch-decision-framework jako north star. Branch `Maciej-Mezyk/improve-ui`
skasowany, konwencja naming ustalona.

- `fix(grading): fall back to OpenAI when Gemini errors at runtime` — koniec z
  single-point-of-failure
- Nowe docsy: `launch-readiness.md`, `launch-decision-framework.md`,
  `WPISZ_CYFRE_INSTANT_GRADE_PLAN.md`, ADR 0003 (Dokploy+OpenRouter), ADR 0004
  (produkt-dla-uczniów)
- `fix(scraper): 4 targeted answer_key overrides (Sprint A #3)` — semantyka
  `_ANSWER_KEY_OVERRIDES` zmieniona z "fill empty" na "always wins" + 2 nowe entries
- Branch naming convention dodana do CLAUDE.md — więcej `Maciej-Mezyk/improve-ui` nie
  będzie

---

## 2026-04-20 — Data audit 541 zadań + grading pipeline single-step + eval harness

Pełny audit wszystkich 541 zadań ujawnił **38 OPEN błędnie sklasyfikowanych jako
closed_abcd**, 10 zadań z garbage answer_key, 4 PR wpisz-cyfrę z niekompletną rubryką
oraz **49 zadań geometrycznych ocenianych na ślepo bez rysunku** (trust-killer oznaczony
jako CRITICAL). Scraper załatał S0/S1 bugi (38+10+4 zadań). Równolegle grading pipeline
przeszedł refactor z dual-provider 2-step na **single multimodal call** z multi-path
rubric handling (142/232 zadań LLM ma ≥2 Sposoby). Zbudowany eval harness + fixtures do
cross-machine reproducibility.

- `feat(solve): instant local grading for 1-pt ABCD tasks` — zero-cost grading dla
  304 closed_abcd tasków
- `fix(scraper): extract zasady rubrics across page boundaries` — wcześniej rubryki
  ucinane na stopce "Strona X z Y"
- `refactor(grading): single-step pipeline + multi-path rubric fix` — prompt wymusza
  wybór Sposobu I/II/III + `matched_rubric_clause` w schemacie
- `feat(eval): grading harness with run + compare modes` — `npm run eval:grading`
  + `:compare`
- `fix(scraper): resolve S0/S1 findings from 2026-04-20 data audit` — commit `a44578c`
  zamyka 48 mis-classification/garbage-answer zadań

---

<!--
Nowe wpisy dodawane NA GÓRZE (najnowsze-pierwsze). Format:

## YYYY-MM-DD — krótki tytuł charakteryzujący dzień

1-2 zdania co realnie się wydarzyło. Najważniejszy *rezultat*, nie najgłośniejszy
*wysiłek*.

- Kluczowy commit lub zmiana #1
- Kluczowy commit lub zmiana #2
- (opcjonalnie jeszcze 1-2)

---
-->
