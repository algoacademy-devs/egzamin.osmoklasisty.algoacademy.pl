# Daily Development Log

Jedna pozycja per dzień — **header + jedno zdanie**. Co _realnie_ się wydarzyło,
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

## 2026-04-27 — KaTeX w kartach oceny i historii, instrukcje LaTeX w prompcie OpenAI, opcjonalna rubryka z `rubrics-katex` na `/task`, normalizacja wyniku w `grade-result-normalize`, dev `?exemplary=1` + mock API, karta CKE ze sprawozdaniem i linkiem zasad na właściwą stronę PDF, skrypt konwersji rubryki i poprawki `zasady_pdf_page` w JSON

UI renderuje `$...$` przez KaTeX zamiast surowego tekstu; model proszony o LaTeX we wszystkich polach z matematyką; strona zadania czyta opcjonalny plik sidecar z LaTeXem; merge wymaga potwierdzenia zachowania rubryki bez pliku sidecar.

## 2026-04-26 — solve: sąsiednie zadania (poprzednie/następne) w kolejności bazy pod wyborem ABCD, na wyniku i na ekranie ładowania AI, spójne query z listy zadań, next-task link pod paskiem w trakcie oceny, brak ekranu ładowania AI przy wyczerpanym limicie 20 darmowych ocen (preflight z DB), instant P/F (wiersze stwierdzeń + karty P i F) dla zamkniętych 1-pkt, treść zadania na wyniku tylko przy wejściu z /progress z `?attempt=`, nawigacja: `?from=progress` + „Lista zgłoszeń” → /progress?view=ostatnie + aktywna zakładka Postępy do pierwszej oceny w sesji, potem jak zwykły /solve, bez zwijanej sekcji „Szczegóły zadania” na wyniku /solve

Nawigacja sekwencyjna także w fazie `grading`; reszta bez zmian — filtry w URL, handoff, limity, preflight; zadania `closed_tf` z kluczem `FF` / `PF / FP` oceniane lokalnie po uzupełnieniu wszystkich par; po świeżej ocenie w sesji wynik zostaje bez duplikatu treści u góry. „Lista zadań” z `/task` i `/solve` wraca na `/zadania` z tym samym query co baza (bez `attempt` / `from`), więc Rok / Temat / Trudność zostają po powrocie z zadania. Odznaka „Sprawdź ocenę” (wynik AI jeszcze nie otwarty w /solve) jest spójna między Postępami a Bazą zadań; link z bazy dodaje `?attempt=` + `from=browser`, a parametr `from` znika po pokazaniu wyniku jak przy `from=progress`; dział i wymaganie CKE zostają na stronie `/task/[id]`.

## 2026-04-25 — /progress: trzeci widok „Ostatnie rozwiązania” (chronologiczna lista ocen z localStorage, domyślny filtr zadań otwartych, link do ostatniej oceny w /solve)

Ułatwia nawigację, gdy długa ocena AI trwa w tle i student przechodzi dalej; uzupełnienie pod przyszłe powiadomienia po zakończeniu oceny.

## 2026-04-26 — fix kwoty AI grading liczyły self-grade ABCD jako AI (4 quota counters w `db/queries.ts` filtrują `provider <> 'self'`), fix middleware redirectTo wyciekający `0.0.0.0:3000` z Dokploy standalone (post-login user lądował na `algoacademy.pl/app` zamiast wracać na trasę z której kliknął "Zaloguj"), NODE_ENV-aware fallback dla `MATURA_ORIGIN` w `middleware.ts` + `auth-urls.ts` żeby dev nie kierował na prod, memory `project_post_login_redirect_bug.md` upgrade z błędnej hipotezy "fix w `~/algoacademy.pl/proxy.ts`" na faktyczny "fix w naszym middleware"

Bug #1: użytkownik co rozwiązał 20 zamkniętych ABCD (instant local grade, `provider='self'`, zero tokenów) dostawał 402 `free_tier_quota_exceeded` na pierwszym AI grade — quota counters robiły `COUNT(*) FROM attempts WHERE user_id = ?` bez rozróżnienia AI vs self; fix: dodane `AND provider <> 'self'` do `checkFreeQuota` + `countUserGradesLastMinute` + `countUserGradesToday` + `countUserGrades` (display helper, dziś bez callerów ale spójność dla nadchodzącego self-grade UI gdzie student ręcznie wpisuje ile punktów dostał — też `provider='self'`); live DB potwierdziło real-user impact: user `019dc360` był 24/20 BLOCKED przy realnych 6 AI, po fixie 6/20; ADR 0010 Q1 ("count ALL attempts including rejects, tokens were spent") zostaje w mocy ale jego intent dotyczy tylko wierszy z token-cost — exclusion jest consistent z policy, nie deviation; schema strict (`provider TEXT NOT NULL`, tylko `self` + `openai` w prod, brak NULLi i legacy `gemini`). Bug #2: user raportował że `matura.algoacademy.pl/zadania` + Zaloguj → ląduje na `/app` na www, a `/` + Zaloguj działa; Phase 1 evidence przez Playwright MCP + curl 4 chronionych tras pokazał że wszystkie emitują `Location: ...?redirectTo=https://0.0.0.0:3000/<path>` (Docker bind leak przez `request.nextUrl.href`); www proxy ma allow-listę subdomen `.algoacademy.pl`, więc odrzuca `0.0.0.0` i fallbackuje na `/app`; fix to `redirectTo = ${MATURA_ORIGIN}${pathname}${nextUrl.search}` (3 linie + 4-line comment), plus NODE_ENV-aware default żeby w devie bez `.env.local` nie kierował na prod (po pytaniu usera czy fix nie psuje devu); query string preserved (testowane `?foo=bar`), `/` (PUBLIC_PATH) zachowany 200 bez redirectu; lokalna weryfikacja Playwright + curl zielona, tsc/lint/build zielone, ale pełen round-trip post-login da się zweryfikować dopiero po Dokploy redeploy.

## 2026-04-25 — tabela `image` (BYTEA + task_nr + year TEXT + level pp/pr), sync z PNG na dysku, solve czyta z Postgres, ruff format w scraperze pod CI

Solve serwuje stem PNG z `GET /api/solve/arkusz-image` po kluczu (year, level, task_nr z kodowaniem numerów z kropką); `POST /api/admin/sync-arkusz-images` wczytuje pliki z matura-scraper i zastępuje wiersze per para (rok, poziom); `/api/arkusz-images` nadal serwuje pliki z dysku bez DB; `cli.py` + `extract_arkusz_images.py` dopasowane do `ruff format` (zielony check w GitHub Actions).

## 2026-04-25 — three-tier grading quota PR code-complete + audited (anon=1 by hashed-IP on gpt-5.4, free=20 lifetime on gpt-5-mini, premium=unlimited+5/min+50/day on gpt-5.4 with Warsaw 00:00 day-reset), 19 commits + 6 fix-waves F1-F6 + G9 hardening, 8-reviewer parallel G-wave green, founder-requested deep audit of all quota systems → 3 small fixes applied (CREATE TABLE migration file added so schema is repo-reproducible, IPv4 :PORT stripping in getClientIp as proxy-chain defense, JSDoc on premium rate-limit +1 overshoot) + 1 [HUMAN] decision deferred to post-launch (A4 premium-downgrade: do prior premium-period grades count against free 20-cap?), branch feat/three-tier-grading-quota pushed at 90462a7+ ready to merge after 4-step deploy checklist

Founder lock 2026-04-25 morning: „1 zadanie dla niezalogowanego ocenianie / 20 zadanie / Jak złe oceniło to jest złe oceniło to jest kup [...] Dla płacących ratę limiting [...] maksymalnie na minutę 5 sprawdzeń i dziennie 50" + bypass-proof requirement („jakos to ma być tak żeby się nie dało obchodzic tych dokładnie limitów") + dwa upgrade-trigger UX: quality (post-thumbs-down → „kup premium, gpt-5.4 ocenia trafniej") + speed (loader >8s → „kup premium, 3× szybciej"); locked as ADR 0010 partial-supersede of ADR 0006 anon-zero-DB clause, ADR 0009 OpenAI-direct-only restored after morning Gemini purge ("OPEN ROUTER NIE WPADNIE ABSOLUTNIE NIGDY - smialo wypierdol go z docsow"); implementation: client-ip.ts + grading-quota.ts (TDD, SHA-256(IP+pepper) with IPv6 /64 canonicalization for residential-rotation defense), anon_grade_counters table (atomic UPSERT-OR-NOTHING via ON CONFLICT DO NOTHING + RETURNING after F6 caught CHECK+UPSERT collision), checkFreeQuota + countUserGradesLastMinute + countUserGradesToday with Warsaw timezone, tier-aware getProviderConfigsWithFallback (anon+premium=gpt-5.4 strategic teaser+paid quality, free=gpt-5-mini for 20-cap cost control), STAGE 0-8 monotonic /api/grade dispatch (content-type check → tier resolve → provider config → body parse → task lookup → photo check → mark started → grading loop → all-failed), fail-CLOSED on isUserPremium errors (no silent demotion), per-IP 30/h rate limit in middleware before public-prefix bypass, CORS Origin lock + Sec-Fetch-Site CSRF gap close (G9.2), boot-check via instrumentation.ts (OPENAI_API_KEY + GRADING_IP_PEPPER + DATABASE_URL crash production at register() if missing), SpeedUpgradeCard mounted in SolveGrading at 8s threshold, QualityUpgradeCard wired into GradingDisputeButton submitted+upgrade-only phases (F3 fix after qa-engineer caught dead-code in unmounted GradeFeedback). Audit-driven additions: migrations/manual/2026-04-25-anon-grade-counters.sql (CREATE TABLE was previously chat-history-only — founder had to remember from a paste), getClientIp now strips :PORT from IPv4 XFF (defense vs HAProxy/nginx variants that append source port — would silently break anon quota by treating each ephemeral port as fresh IP), countUserGradesLastMinute JSDoc documents +1 overshoot rationale; deferred A4 question filed to docs/state/current.md Open questions for founder decision before first premium cancellation. Verification at audit close: tsc + lint clean, vitest 49/49 (46 prior + 3 new IPv4-port cases), build 1096 static pages green. Pre-merge checklist remaining (founder-side): verify Traefik forwardedHeaders.trustedIPs (else XFF spoofable + anon quota bypassable), set GRADING_IP_PEPPER ≥32 bytes in Dokploy env, paste BOTH manual SQL files into Drizzle Gateway (CREATE TABLE + CHECK constraint, idempotent in either order), open PR via gh pr create or GitHub UI.

## 2026-04-25 — `next build --webpack` na produkcji, naprawa CI (lightningcss + Turbopack na Linuxie)

Next 16 domyślnie używa Turbopacka do `next build`; PostCSS/Tailwind ładuje natywny `lightningcss`, który w tym łańcuchu na GitHub Actions (ubuntu) nie rozwiązywał modułu — jawne `--webpack` omija ten fragment; po przełączeniu na webpack kolejny błąd dał `@tailwindcss/oxide` (też natywny) przez znany problem npm z opcjonalnymi zależnościami — w root `package.json` dodane jawne `optionalDependencies` na platformowe pakiety `oxide@4.2.2` i `lightningcss@1.32.0`, żeby `npm ci` na Linuxie zawsze instalował właściwy binding.

## 2026-04-24 — DB-pivot round (Postgres-on-Dokploy + ADR 0006 cross-domain cookie auth locked; anon AI-grade flow + email-capture KILLED; 3-table V1 schema users/attempts/events specced; CLAUDE.md § Auth model + memory added; launch-plan.md superseded-section appended; postgres-oauth-persistence task opened as P0; separately committed kontakt@ mailto sweep src fixes — stats footer + solve-shell zgłoś-błąd mailto), plus earlier same day: nav & copy harmonization pass (Baza zadań / Ćwicz / Postępy + matching H1s across /zadania?view=trening + /progress + worst-topics link), PP/PR znormalizowane do 3-register rule (Podstawa/Rozszerzenie w filter pills, Matura podstawowa/rozszerzona w countdown/profile/sidebar, PP/PR abbrev tylko w dense stats cells), cold-visit defaults na /zadania seeded level=PP + year=latest + sort=number-asc + closed-before-open w difficulty-asc, /progress dostało visible PP/PR toggle + clickable matura cards linkujące do baza pre-filtered, launch MoSCoW round zamknięty (ship-today approach + anon 3 free AI grades + landing → /o-projekcie + base-value principle + kontakt@algoacademy.pl)

Late-day DB-pivot: CEO-driven pivot od "localStorage jako persistence" do "Postgres na Dokployu (już stoi + Drizzle Gateway na `db.algoacademy.pl`) z 3-table V1 schema — `users` (TEXT id z SSO cookie, minimal), `attempts` (AI grading results, denormalized task metadata + hoisted filterable columns + JSONB result bez raw_response_text), `events` (generic audit/log, dot-namespaced type + JSONB payload, GIN-indexed)", auth model locked via [ADR 0006](adr/0006-cross-domain-shared-cookie-auth.md) jako permanent architectural decision — matura-app **NEVER** performs login, algoacademy.pl main owns identity i ustawia HMAC-signed cookie scoped do `.algoacademy.pl` (readable przez wszystkie subdomeny), matura-app middleware czyta + verifies + UPSERT-uje users + forwarduje headers, /api/grade 401+redirect gdy brak cookie, anon = browse + manual self-grade w LS (zero DB footprint), superseded dwa konfliktujące `[HUMAN]` locki: "anon 3 AI grades/IP + email-capture modal" i "Backend/DB out of MUST" (oba z 2026-04-24 rannej rundy), Stripe potwierdzone jako payment provider (V2 deferred), root CLAUDE.md rozszerzony o "Auth model — HARD RULE" section + pointer do ADR, memory `project_auth_model.md` + `project_storage_model.md` zaktualizowane (cross-session persistence rule: nigdy nie proponuj Auth.js/OAuth/magic-link w matura-app), launch-plan.md dostał "Superseded" sekcję nad MoSCoW table + MUST grading flows przepisane + SSO-integration i Postgres-schema promotowane z COULD do MUST, spec w [`docs/superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md`](superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md) z raw SQL + Drizzle TS + middleware + HMAC verify + cascade rules + rollout plan + V2 forward-compat notes na Stripe subscriptions, task file w [`docs/tasks/active/2026-04-24-postgres-oauth-persistence.md`](tasks/active/2026-04-24-postgres-oauth-persistence.md) z acceptance criteria + open questions + next concrete step (czeka na user review speca zanim writing-plans wywołamy). Zero touchu `matura-app/src/` — docs-only commit. Earlier same day: Krug "Don't Make Me Think" consistency + self-evidence pass — nav labels disambiguated ("Baza" sama była ambiguity między task-browser H1 "Baza zadań" a bazodanowym skrótem; "Trening" to abstract noun, "Ćwicz" imperative verb; "Postęp" singular nie pasował do grid + per-tag tiles które są multiple metrics), z matching H1s + cross-links na /zadania?view=trening, /progress, worst-topics-widget; PP/PR register normalization po research forum + blog corpus — polish students mówią "podstawa/rozszerzenie" comparatively (blog title "Podstawa i rozszerzenie na maturze"), "matura podstawowa/rozszerzona" kiedy mówią o konkretnym egzaminie ("matura rozszerzona jest 11 maja"), a "Poziom podstawowy" to CKE bureaucratese którego żaden uczeń nie używa conversationally; cold-visit na /zadania teraz seeduje PP + latest year + sort number-asc żeby "pierwsze wejście zachęcało do robienia czegoś" (founder: "nie może być że ktoś przychodzi i nie wie co robić"), URL z explicit paramsami honorowany verbatim; compareTasks difficulty-asc dostało categorical rule closed-before-open bo psychologicznie zamknięte ABSOLUTNIE zawsze są prostsze niż otwarte (open = written work + commitment, closed ABCD = guess-and-verify), desc direction zostaje rating-pure żeby "show me the hardest single task" query nadal działało; /progress dostało nowe <LevelFilterToggle> obok "Wg tematu / Wg arkusza" (wcześniej toggle istniał tylko na Ćwicz + home recommender, /progress czytał shared localStorage bez UI do zmiany), plus matura-progress-grid karty mają teraz clickable header linkujący do /zadania?level=X&year=Y (symmetry z progress-tracker.tsx który już miał clickable sub-tag headers — task tiles w środku karty nadal linkują bezpośrednio do /solve/[id] bo to inny granularity of action). Osobna decision-round over MoSCoW shape (`docs/launch-plan.md` refreshed 2026-04-24) — ship-today + iterate-live jako approach zamiast multi-week critical-path, anon dostaje 3 AI grades/IP "jak GPT" z pełnym wynikiem + email-capture modal po 4. submicie → Discord webhook lead + magic-link migracja gdy SSO z algoacademy.pl wchodzi, current landing hero content przenoszony do `/o-projekcie` z thin countdown-only strip PP/PR na `/` (resolves countdown-target + first-fold open Qs z 2026-04-22), base-value principle sformalizowany w memory (baza + progress + self-grade to retention baseline, AI grading = upgrade nie core — drives triage gdzie base-layer bugs = P0, AI-layer bugs = P1), Sentry + Backend/DB + Admin-panel out of MUST (Discord webhook + localStorage wystarczają na starcie), filter UX fix promoted do MUST (user-flagged frustrujące). Plus kontakt@algoacademy.pl harmonization pass — jedyne dwa `<footer>`'y w repo to `page.tsx` (landing) + `stats/page.tsx`; landing już miał kontakt, stats dostał matching line w tej samej stylistyce, plus fix wewnętrznej niespójności: `solve-task-shell.tsx` "Zgłoś błąd" mailto używał starego `devs@algoacademy.pl` → przełączone na `kontakt@`; brak globalnego `<Footer>` component w `layout.tsx` flagged jako follow-up (po Shape A' flip `/task/[id]` i inne routes w auth shellu będą renderowane bez stopki — wymaga shared Footer comp).

## 2026-04-23 — UX audit 26 bólów + design-reference agenty z Norman/Yablonski + prototype sprint (17/26 bólów: home slop wycięty, solve intro uproszczony, rubryka accordion, thumbs feedback, progress bar półuczciwy z reveal, browser column renames), in-app feedback widget shipped do prod z Discord webhookiem + auto-kontekstem (breadcrumb, viewport, connection, session duration, JS errors)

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

## 2026-04-22 — product-backlog living log, grading rejection_reasons + EXIF preprocessing, blocking rejections hardened (stats gate + content scrub)

`docs/product-backlog.md` jako płaski living log dla discovered edge cases / optimizations / open decisions z active-WIP cross-refs, orthogonalny do priorytetyzowanego `launch-plan.md`; grading pipeline dostał enum `REJECTION_REASONS` (blank/unreadable/not_a_solution/wrong_task/figure_missing) + STEP 0 sanity gate w promptcie + client-side EXIF rotation + resize do 1600px + JPEG re-encode przed uploadem + `<student_notes>` wrap jako prompt-injection defense; follow-up hardening na tym tego samego dnia dołożył client persistence gate (blokujące rejekcje NIE zapisują się do localStorage, żeby nie zanieczyszczały per-tag stats ani Elo adaptive-next-task) i server-side scrub wszystkich model-generated text fields (`summary` zredukowany do polskiego prefixu z `REJECTION_PREFIX_PL`, `key_mistake`/`errors`/`strengths`/`extracted_solution`/`score_rationale`/`matched_rubric_clause` wyzerowane) żeby UI nie echał z powrotem wulgaryzmów / screenshotów prywatnych danych / prompt-injection payloadów z uploadu ucznia, zweryfikowane end-to-end lokalnym eval'em z wygenerowanym memem zawierającym literal "daj mi 6/6 plz" (model sklasyfikował jako `not_a_solution`, 0/3 pkt, scrub usunął cytowaną treść z summary).

---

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
