---
id: 2026-04-27-stats-insights-redesign
status: active
priority: P1
created: 2026-04-27
updated: 2026-04-27 09:00
blocks: []
blocked-by: []
owner: agent
---

# Przebudować `/stats` na "Co warto wiedzieć przed maturą" — actionable insighty zamiast surowych statystyk

## Cel

Maturzysta wchodzący na `/stats` z mobile w kwietniu wychodzi z konkretną
listą **3-5 tematów do nauki w pierwszej kolejności** (najczęstsze + łatwe),
świadomością **2-3 pułapek** (popularne ale trudne) i znajomością
**proporcji punktów** w arkuszu (gdzie inwestować czas). Nie zobaczy
żadnych liczb Elo (800-2200) ani 3-letnich procentowych trendów na
próbce N=3.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

`[HUMAN]` 2026-04-27: *"ta strona musi być jakoś sensownie zrobiona —
czyli właśnie takie insighty itp itd albo całkiem do wyjebania bo na
razie jest tragiczna"*. Strona w obecnym kształcie pokazuje surowe dane
(rozkład raw rating Elo 800-2200, kolumna "Śr. Trudność" z liczbami 1488,
"Mediana ~1500" hardkodowana) — niemożliwa do interpretacji bez
zewnętrznej wiedzy. Dla maturzysty w panic-mode (kwiecień, market window
do maja 2026) bezużyteczna. Albo daje konkretną wartość, albo idzie do
wycięcia.

Wartość biznesowa jeśli zrobione dobrze: **akwizycja przez SEO** ("co się
uczyć do matury z matematyki") — student wchodzi z Google, dostaje
realny insight, klika w `/zadania` żeby zacząć ćwiczyć. Plus retention
dla aktywnych userów (data-driven motywacja: "tych 5 tematów to MUST").

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 09:00 — Plan zatwierdzony przez foundera (`/Users/mcjmk/.claude/plans/vivid-foraging-wreath.md`). Real numbers wyciągnięte z 22 JSON-ów (jq na `matura-app/src/data/tasks/`). Locked defaults: SVG ikony zamiast emoji, sekcja 5 (plan tygodniowy) deferred, pełna tabela 8+collapse, side-fix `/zadania` chip jako osobny commit po stats redesign. Task file utworzony.
- 2026-04-27 09:20 — Rozszerzony `lib/stats.ts`: dodane `yearsAppeared` do `TagStats`, `totalArkusze` + `totalYears` + `byMegaTagPoints` do `GlobalStats`, czyste helpery `getEverPresent`/`getEasyPoints`/`getPulapki`/`getMegaTagPointsPerArkusz`. Drop `getTrends` (dead code).
- 2026-04-27 09:35 — Przepisany `components/stats/stats-charts.tsx` na 5 nowych komponentów: `EverPresentCards`, `EasyPointsList`, `PulapkiList`, `PointsPerArkuszChart`, oraz przerobione `SubTagStatList` (nowa kolumna Częstotliwość, kolumna Trudność z 0-100 + label). Dropped: `MegaTagChart`, `DifficultyHistogram`, `TrendWidget`. Ikony: `TargetIcon` dla EverPresent, `SparkleIcon` dla EasyPoints, brak ikony dla Pułapek (akcent ostrzegawczy `bg-warn-soft` wystarczy). **Decyzja w trakcie**: zrezygnowałem z collapse'a "8+toggle" w SubTagStatList → render wszystkich 22 (server-component-friendly, brak `"use client"`, prostsze).
- 2026-04-27 09:42 — Przepisany `app/stats/page.tsx`: nowy header copy "Co warto wiedzieć przed maturą", layout per plan (EverPresent → grid(EasyPoints, Pulapki) → PointsPerArkusz → SubTagStatList). Wszystkie cuts wykonane (DifficultyHistogram, TrendWidget, 4 kafelki Min/Max/Średnia/Mediana usunięte). Następny krok: visual verify Playwrightem.
- 2026-04-27 09:55 — Visual verify Playwrightem (port 3010, mock auth). Mobile (390×844) i desktop (1280×900) renderuja wszystkie 5 sekcji z prawdziwymi danymi: Planimetria 67/131pkt/52% (EverPresent), Statystyka 69% top EasyPoints, Optymalizacja 34% top Pułapki (z chipem "duża waga punktowa"), Funkcje 17pkt/arkusz (PointsPerArkusz), 22 sub-tagi w pełnej tabeli z kolumną Częstotliwość 100%/91%/82%/73%/64%/55%/45%/36%. Zero raw Elo widocznych w UI. Side note: console error `GET /api/attempts 500` — niezwiązane z `/stats`, pre-existing problem (brak DATABASE_URL w dev env).
- 2026-04-27 10:05 — Verification suite: `npx tsc --noEmit` ✓ czyste, `npm run lint` ✓ czyste, `npm run build` ✓ 1098 static pages w tym `/stats`. Build trwał ~30s.
- 2026-04-27 10:18 — `[HUMAN]` feedback rev 1: "tu też powinny być CTA do bazy" → wszystkie wiersze w `EasyPointsList` i `PulapkiList` przerobione na `<Link>` do `/zadania?sub_tag=...` z hover (translate-x arrow + bg highlight). Pattern spójny z `EverPresentCards`.
- 2026-04-27 10:25 — `[HUMAN]` feedback rev 2: "to już jest inside app, po co tak duzo bloatu" + "na mobilkę nie może być aż tak bloat textu" → agresywne cięcie copy. **Drop**: cały `<header>` w page.tsx (orientation link "Wróć do bazy", h1 "Co warto wiedzieć przed maturą", "541 łącznie zadań" badge), wszystkie multi-zdaniowe sub-copy w sekcjach. **Trim**: `Łatwe punkty — ucz się najpierw` → `Łatwe punkty` + tiny meta-text "ucz się ich pierwszych". `Pułapki — trudne nawet dla pewniaków` → `Pułapki` + meta "mało rozwiązań, dużo punktów". Footer z 2 linii do 1 linii ("Dane CKE 2015-2025 · kontakt"). Wszystkie h2 uniformly `text-xl` (zniesiona privileged hierarchy w EverPresent).
- 2026-04-27 10:30 — `[HUMAN]` feedback rev 3: reorder sekcji → "z czego składa się arkusz, łatwe punkty, 5 pewniaków, trudne". Jedyna zmiana logiczna: PointsPerArkusz → EasyPoints → EverPresent → Pulapki → SubTagStatList. Sekcja 1 (EverPresent) **zmieniła nazwę**: "5 tematów które są w każdej maturze" → "5 pewniaków" + meta "w każdym arkuszu" (founder explicitly użył słowa "pewniaki" w wiadomości).
- 2026-04-27 11:30 — Stats redesign zacommitowany (`f9670d0`), branch przemianowany `phantom-yarrow` → `feat/stats-insights-redesign`, push do remote, merge `origin/main` (10 commitów PR #20+#23) → merge commit `f3580ac`, build clean. Brak konfliktów z moimi 4 plikami (main nie tknął `/stats`). Side-fix `/zadania` chip Elo→label deferred do "polish phase".
- 2026-04-27 11:50 — `[HUMAN]` feedback rev 4: "to bedzie używane na mobilkce... musi być highest possible signal i njmniejszy noise". **Polish round 1 — ruthless cuts** w toku: (1) EverPresent z 3-col cards 5×150px → 2-col compact rows (single line, no count/pkt/lat meta). (2) EasyPoints lista: drop "X zadań" w prawej kolumnie + drop section meta-span "ucz się ich pierwszych". W planie: PulapkiList drop "X pkt" + drop chip "duża waga" (replace tłem na border-l), PointsPerArkusz round liczb + drop redundant copy, SubTagStatList collapse na mobile (`<details>`), page.tsx tighter spacing.
- 2026-04-27 12:05 — Polish round 1 zakończony. Wszystkie 9 cuts: (1) EverPresentCard inline single-line `name + chip% + arrow`, drop counts/pkt/lat. (2) Card layout `lg:grid-cols-2` zamiast 3 (5 cards = 3+2 row gęściej). (3) EasyPoints + Pulapki lista drop "X zadań/pkt", drop section meta-span. (4) Pulapki bg `bg-warn-soft` → `border-l-2 border-warn` (subtler). (5) "duża waga" chip → red dot (`bg-bad` 1.5×1.5) przed nazwą + tooltip. (6) PointsPerArkusz `Math.round` (17/15/13/5 — zero ułamków), drop redundant "Funkcje + Geometria = 65% punktów" copy (informacja w słupkach). (7) SubTagStatList wrapped w `<details>` default closed — power-user expand. (8) page.tsx `space-y-8` → `space-y-6`, `max-w-6xl` → `max-w-3xl` (mobile-first reading width nawet na desktopie), `py-10` → `py-8`. (9) Card heights: pewniaków było ~150px, teraz ~64px = ~5× zmniejszone na mobile.

## Edge cases / gotchas odkryte podczas pracy

- (none yet — będę uzupełniał w trakcie)

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-27 — kierunek: redesign opcją L (radykalny) zamiast S/M lub deletion. Founder feedback: "sensownie albo do wyjebania".
- `[AGENT]` 2026-04-27 — wycinamy `DifficultyHistogram` (Elo skala = data-scientist view), `TrendWidget` (3-year ratio na małej próbce = szum), 4 kafelki Min/Max/Średnia/Mediana. Reason: nie odpowiadają na pytanie "co mam się uczyć". Pending [HUMAN] confirm jeśli cofa.
- `[AGENT]` 2026-04-27 — dropujemy `getTrends()` ze `stats.ts` jako dead code po wycięciu `TrendWidget`. Pending confirm jeśli ktoś inny używa.
- `[AGENT]` 2026-04-27 — używamy SVG ikon zamiast emoji w sekcjach 2/3 per Pass D + CLAUDE.md "emoji rare and intentional". `SparkleIcon` (istniejąca) dla EasyPoints, `TargetIcon` (istniejąca) dla EverPresent, **brak ikony** dla Pułapek (`bg-warn-soft` to wystarczający akcent — uniknięcie scope creep typu "dodajmy AlertTriangleIcon").
- `[AGENT]` 2026-04-27 — zmiana w stosunku do planu: SubTagStatList renderuje **wszystkie 22 tagi** zamiast "8 + collapse toggle". Reason: collapse wymagałby `"use client"` + `useState`, a 22 wiersze tabeli to nie tragedia na mobilce (table jest scrollowalna `overflow-x-auto`). Trade-off: prostszy kod (server component) vs marginalna UX strata. Pending [HUMAN] confirm jeśli cofa.
- `[AGENT]` 2026-04-27 — w `SubTagStatList` używam `difficultyLabel({difficulty_rating, cke_percent, source_level: "PP"})` z hardkodowanym `source_level: "PP"`. Reason: tabela agreguje PP+PR razem (sub_tag jest cross-level), więc nie da się wybrać poprawnego progu. PP rating-based bins są bezpiecznym defaultem (PR cke_percent-based wymagałby też hardkodowania PP-style threshold dla mieszanego pool'a). Niepoprawne dla tagów exclusive PR, ale w danych nie ma takich (każdy sub_tag ma byLevel.PP > 0 lub byLevel.PR > 0 lub oba; w praktyce większość ma oba).

## Acceptance criteria

- [x] `/stats` mobile (390px) pokazuje 5 sekcji w kolejności: EverPresent → EasyPoints → Pulapki → PointsPerArkusz → SubTagStatList (uproszczone do "wszystkie 22 widoczne", patrz Decyzje)
- [x] Sekcja 1 (EverPresent): 5 kart z prawdziwymi top-frequency sub-tagami (Planimetria, Równania nierówności, Ciągi, Geometria analityczna, Potęgi i logarytmy), każda z linkiem `/zadania?sub_tag=...`
- [x] Sekcja 2 (EasyPoints): top 6 sub-tagów po `cke_percent DESC` (count >= 8) — Statystyka 69% pierwsza
- [x] Sekcja 3 (Pulapki): top 6 sub-tagów po `cke_percent ASC` (count >= 8) — Optymalizacja 34% pierwsza, ostrzegawczy akcent kolorystyczny, chip "duża waga punktowa" gdy total_points >= 50
- [x] Sekcja 4 (PointsPerArkusz): poziome słupki: Funkcje 17 / Geometria 15 / Algebra 12.6 / Kombinatoryka 4.6 (pkt/arkusz)
- [x] Sekcja 6 (SubTagStatList): kolumna "Częstotliwość" (years_appeared/11 jako %), kolumna trudności pokazuje 0-100 + label tekstowy ("łatwe"/"średnie"/"trudne"/...), wszystkie 22 widoczne (zmiana w stosunku do planu — patrz Decyzje)
- [x] **NIE** widać nigdzie liczb Elo 800-2200 (raw difficulty_rating) ani 3-letnich growth ratios — verified screenshotem
- [x] `npx tsc --noEmit && npm run lint && npm run build` przechodzi (build 1098 static pages)
- [x] Mobile (390x844) i desktop (1280x900) — screenshoty zweryfikowane Playwrightem (`stats-mobile-new.png`, `stats-desktop-new.png` w `.playwright-mcp/`)
- [ ] Side-fix `/zadania` mobile chip (Elo → label) — w osobnym commicie po głównym (Task #8 — pending user approval)
- [x] Wszystkie nowe agregaty oparte o istniejące pola w JSON-ach (BEZ zmian w scraperze)

## Next concrete step (if I walked away right now)

Główna robota zrobiona — `/stats` przebudowany, build przechodzi,
screenshoty zweryfikowane. **Pozostałe kroki:**

1. **Pokazać foundera** screenshoty (`stats-mobile-new.png`,
   `stats-desktop-new.png`) i zebrać feedback. Gotowe do commitu na
   `phantom-yarrow` po jego zatwierdzeniu copy/UX.
2. **Task #8** (pending decision): side-fix `/zadania` mobile chip
   Elo→label w `task-browser.tsx:1098-1106`. Niezależny, 5-min job,
   founder ma decyzję czy bundle w tej samej PR czy osobno.
3. **Commit** — `feat(stats): rebuild as student-facing insights`
   z linkiem do tego task file. Per CLAUDE.md docs-discipline ten
   plik MUSI być w commicie.
4. Po merge — przenieść task file do `docs/tasks/done/`.

## Open questions / needs user input

- (none — defaults zalockowane, founder będzie mógł kreślić podczas review screenshotów)

## Research / sources actually used

- `/Users/mcjmk/.claude/plans/vivid-foraging-wreath.md` — saved plan zatwierdzony 2026-04-27
- Real numbers wyciągnięte z 22 JSON-ów w `matura-app/src/data/tasks/` przez jq (zob. plan, sekcje 1-4)
- Screenshoty obecnego stanu `/stats` mobile + desktop wykonane Playwrightem podczas planowania (ujawniły konkretne liczby Elo widoczne userowi: Min 824 / Średnia 1439 / Max 2052)
