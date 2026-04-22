# Daily Development Log

Jedna pozycja per dzień — **header + jedno zdanie**. Co *realnie* się wydarzyło,
nie lista commitów. Celowo płytsze niż CHANGELOG.md: scrollujesz tydzień w 5 sekund,
header robi 80% roboty, zdanie body daje ubezpieczenie na wypadek gdybyś chciał sobie
przypomnieć szczegół za miesiąc.

- **Append-only, newest-first** — nowe wpisy dodawane na górze, starych nie edytujemy.
- **Pisane przez AI** — Claude Code na koniec produktywnej sesji streszcza commity dnia
  po polsku. Dzień cichy / typo-only → bez wpisu.
- **Format:** `## YYYY-MM-DD — <outcome1>, <outcome2>, <outcome3>` + jedno zdanie kontekstu.
- **Bez bullet list, bez commit hashes** — grep po konkretach to `git log`. Ten plik
  jest do skanowania oczami, nie do archeologii.

---

## 2026-04-23 — UX audit 26 bólów + design-reference agenty z Norman/Yablonski + prototype sprint (17/26 bólów: home slop wycięty, solve intro uproszczony, rubryka accordion, thumbs feedback, progress bar półuczciwy z reveal, browser column renames)

Founder przeszedł apkę jako "biedny zmęczony uczeń" (home → baza → solve →
grade-result), każdy ból zmapowany na prawo (Jakob/Hick/Miller/Peak-End/Norman
gulfs) i zapisany w `matura-app/docs/ux-audit-2026-04-22.md`; 26 zdiagnozowanych
→ 17 naprawionych na `feat/ui-redesign-handoff` commit-po-commicie:
home top-of-fold to adaptive next-task (wycięte SERIA/WBITE/PUNKTY, countdown,
USP copy, duplikowane Home/Baza tabs), `/solve/[id]` straciło redundantny H1
"Rozwiąż na kartce" + 3-row tips card (compacted do one-liner przed upload) +
dwa upload buttons zlane w jeden, grade-result pokazuje accordion na
każdym criterium zamiast wall-of-CKE i chowa diagnostyczne pola
(extractedSolution / confidence / matchedRubric) za `NEXT_PUBLIC_SHOW_DIAG_FIELDS`,
grading loader zastąpiony single honest progress bar z red→amber→green
countdown + score reveal 0→punkty w 800ms + thumbs up/down feedback
z localStorage (pre-launch blocker dla prompt-quality monitoringu), baza
zadań dostała rename "Zdało"/"Twój wynik" i counter pod filter bar zamiast w
hero; zostało #7 tabela visual-craft, #9/10/11 parallel filter chips, #14
difficulty gradient, #4 PP/PR storage, #18 content embed. Nowe pliki
refernecyjne: `rules-design-of-everyday-things.md` (Norman), `rules-laws-of-ux.md`
(Yablonski), `audit-pocket-diagnosis.md` (symptom→law→fix table).

## 2026-04-22 — brand playbook (8 książek → 60-item audit rubric) + UI rules (3 książki → 40-item rubric) + pre-launch audit gate

Nowy `docs/brand-playbook/` (Dunford, Miller, Cialdini, Schwartz, Shapiro,
Fitzpatrick, Heath & Heath) i 3 pliki reguł UI w `design-reference/`
(Krug, Eyal, Wathan & Schoger) — każda książka jako checkliste falsyfikowalnych
reguł z konkretnym zastosowaniem do matura.algoacademy.pl, zassane z web
źródeł dla specyfiki (cytowania research u Cialdiniego, 5×5 awareness×
sophistication grid u Schwartza, CRO równanie Shapiro); CLAUDE.md
public-page approval gate wymaga teraz przebiegu rubryki *przed* propozycją
copy-changes, a `launch-readiness.md` dostaje nowy item #6 "Brand + UI
audit" jako pre-launch blocker obok monitoringu / kill switcha. Motywacja:
first-time-founder review przez eyeballing nie łapie *braków* (missing
mechanism, missing stakes, missing social proof) — rubryki robią.

## 2026-04-21 — docs reframe jako produkt + Dokploy+OpenRouter+Postgres direction + Gemini→OpenAI fallback + under-construction landing z countdownami + public-page approval gate

Masywny cleanup docsów (19 plików touched, 3 nowe ADRy, 15 nowych plików) reframe'ujący
projekt jako **produkt dla uczniów** z infra kierunkiem **Dokploy + OpenRouter + Postgres/JSONB**;
`launch-readiness.md` + `launch-decision-framework.md` + `launch-plan.md` jako north star
pre-launch; `fix(grading)` fallback chain zabezpiecza przed Gemini-only SPoF; branch naming
convention + obsolete `Maciej-Mezyk/improve-ui` skasowany; `docs/changelog-daily.md` jako
AI-curated dev journal (Wariant 2 format); **publiczny landing `/`** z dwoma live countdownami
(PP+PR), mission-framed copy ("Twój prywatny korepetytor w kieszeni, nawet o 3 w nocy"),
closer "Wyższy procent. Mniej stresu. Wymarzone studia."; task browser przeniesiony na
`/zadania`, middleware pozwala anonimowi zobaczyć landing ale route'uje zalogowanych
bezpośrednio do appa; **hard rule** dodana do CLAUDE.md — żadne public-page changes bez
explicit user approval przed commit/push.

---

## 2026-04-20 — grading single-step + scraper 48-task audit fix + eval harness + geometry flagged CRITICAL

Pipeline skolapsowany z dual-provider 2-step do single multimodal call z multi-path rubric
handling (142/232 zadań LLM ma ≥2 Sposoby); scraper audit 541 zadań złapał 38 OPEN
mis-classified + 10 garbage answer_keys (fixed w `a44578c`) oraz 49 geometry blind-spot
zadań (flagged CRITICAL, czekają na Phase 1B); eval harness (`npm run eval:grading`) +
fixtures + instant-grade dla 304 1-pkt ABCD shipped.

---

<!--
Nowe wpisy dodawane NA GÓRZE (najnowsze-pierwsze). Format:

## YYYY-MM-DD — <2-4 outcomes oddzielone przecinkami, konkret + liczby gdy są>

Jedno zdanie kontekstu — 1-3 półzdania oddzielone średnikiem. Najważniejszy *rezultat*,
nie najgłośniejszy *wysiłek*. Konkretne liczby (N zadań, M linii, N plików) gdy są. Bez
commit hashes — to plik do scrollowania, nie do archeologii.

---
-->
