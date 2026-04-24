# Launch plan — matura 2026 pre-launch MoSCoW

_Last updated: 2026-04-24 (DB-pivot round: Postgres+SSO-cookie auth moved INTO MUST, anon AI-grade flow + email-capture KILLED by ADR 0006 — see "Superseded" section below)_

> **Market window:** matura PP = 2026-05-05, PR = 2026-05-11. Panic-study peak = ostatnie 2 tygodnie przed egzaminem.
>
> **Approach:** ship-today, iterate-live. Feedback loop już działa (Discord webhook na feedback widget + dispute button + grading rejection pipeline). Zamiast multi-week critical-path — zamykamy MUST w jednym zrywie, wszystko inne iteruje się w locie.
>
> **Living doc.** Source-of-truth dla MoSCoW. Aktualizacja tutaj pierwsza, potem dostosuj task files / `state/current.md`.
> Referenced: [`product-backlog.md`](product-backlog.md), [`launch-readiness.md`](launch-readiness.md), [`state/current.md`](state/current.md).

---

## Base value principle (2026-04-24 locked)

Base minimal value kupujące szacunek + cierpliwość userów (user 2026-04-24):

> "zadania w jednym miejscu, śledzenie progresu ile zrobili do matur i tematów (z self ręcznym ocenianiem), AI grade kilka testowych … żeby ta stronka still była useful, a nie że ktoś wejdzie coś nie zadziała i nigdy nie wróci."

AI grading = **upgrade** na górze, nie baseline. App musi być useful first-visit nawet gdy AI layer się rypnie (rate limit, cost cap, provider outage). Drives triage post-launch: **base-layer bugs = P0**, **AI-layer bugs = P1**.

---

## Status — co zrobione między 21.04 a 24.04

Duża część pierwotnej MoSCoW z 21.04 już zamknięta (commits na main):

- ✅ **UX/UI redesign web + mobile** (`a8691f9`, `b066136`, `d628e19`, `f0b7be4`)
- ✅ **Progress tracking restore** matura-grid + mastery formula (`708e8c7`, `0ebeb9f`, `b8d120b`)
- ✅ **Feedback widget** → Discord z kontekstem (`51d0f46`, `705c40e`, `dcb2542`)
- ✅ **Thumb up/down na AI gradings** (`576b41a`)
- ✅ **Dispute "Nie zgadzam się z oceną"** → Discord z zdjęciem (`fbcd877`, `3a1004d`, `397c15f`)
- ✅ **DMMT task-detail pass** (T2-T8) + **browser filter UX redesign** (`46ce239`, `df0dd97`, `08a8c97`)
- ✅ **Grading rejection pipeline** — blank/unreadable/not-a-solution/wrong-task/figure-missing + STEP 0 sanity + prompt injection guard + EXIF preprocessing (`6a66c2c`, `ecb1506`)
- ✅ **Declutter audit pass** — matura-native identifiers, sortable temat, progress bars (`c35bc26`)
- ✅ **Handoff-first docs enforcement** — pre-commit hook + PreToolUse hook (`a253542`)

---

## Superseded by DB-pivot round (late 2026-04-24)

**Late 2026-04-24 CEO-driven pivot** revised the auth / persistence story:
- Postgres-on-Dokploy + cross-domain cookie SSO from algoacademy.pl landed as
  **`[HUMAN]` lock** (ADR [0006](adr/0006-cross-domain-shared-cookie-auth.md)).
- AI grading is **login-gated from the start** — no 3-free-grades/IP anon flow,
  no email-capture modal. Anon users still get manual self-grade (localStorage).
- "Backend/DB out of MUST" is **reversed** — schema ships in V1 (3 tables:
  users, attempts, events).

Original 2026-04-24 MoSCoW rows that are **no longer authoritative**:

- ~~"Flow anon: 3 AI grades / IP lifetime + email-capture modal po 4."~~ → see below
- ~~"Flow logged: 30 AI grades / 24h / IP (= ma email-capture token w LS)"~~ → see below
- ~~"Login pre-SSO: email capture → Discord lead + localStorage token"~~ → killed
- ~~"Backend/DB Out of MUST"~~ → reversed, Postgres in V1 MUST
- ~~"Anon 3 AI grades / IP lifetime" in MUST > Grading flows~~ → killed

## Locked decisions (2026-04-24 round, incorporating DB-pivot)

Tagi: `[HUMAN]` = user explicit lock; `[AGENT]` = agent pick bez push-back'u (re-confirm przed downstream commit).

| Decyzja | Stan | Tag |
|---|---|---|
| **Base value principle** | App useful first-visit nawet gdy AI layer fails. Base = baza + progress + self-grade; AI = upgrade. Triage: base P0, AI P1. | `[HUMAN]` 2026-04-24 |
| **Ship approach** | Ship-today, iterate-live. Zero multi-week critical path. | `[HUMAN]` 2026-04-24 |
| **Auth model** | Cross-domain HMAC cookie from algoacademy.pl — matura-app NEVER performs login. See [ADR 0006](adr/0006-cross-domain-shared-cookie-auth.md). | `[HUMAN]` 2026-04-24 (late) |
| **Flow anon** | Browse + manual self-grade only. No AI grading access. Zero DB footprint for anon. | `[HUMAN]` 2026-04-24 (late, supersedes "3 AI grades / IP") |
| **Flow logged** | 30 AI grades / 24h / IP (rate-limit bucket keyed on IP, not user) + unlimited self-grade. | `[HUMAN]` 2026-04-24 (late, supersedes "email-capture token" version) |
| **"Login"** | Cross-domain HMAC cookie set by algoacademy.pl main auth. Redirect `/api/grade` → algoacademy.pl/login when cookie missing. | `[HUMAN]` 2026-04-24 (late, replaces email-capture) |
| **DB / persistence** | Postgres on Dokploy, Drizzle ORM, Drizzle Gateway at db.algoacademy.pl. V1 schema = 3 tables: users, attempts, events. | `[HUMAN]` 2026-04-24 (late, reverses "Backend/DB out of MUST") |
| **Payment provider (V2)** | Stripe. Subscription state table + users.stripe_customer_id deferred to V2 (post-first-paid-user). | `[HUMAN]` 2026-04-24 (late) |
| **Rate limit bucket** | Jeden IP = jeden bucket, niezależnie od stanu loginu | `[HUMAN]` 2026-04-24 |
| **Self-grade dla anon** | Dostępny bez gate, localStorage + Elo update (jak logged) | `[AGENT]` z user-context "ocenianie ręczne przez usera" 2026-04-24 |
| **Landing relocation** | Full landing content na `/o-projekcie` (link w footer + nav). Thin countdown-only strip PP/PR nad task browserem na `/` (urgency trigger, nie full hero). | `[AGENT]` rec C, 2026-04-24 |
| **"Moje zgłoszenia"** | Rebrand istniejącej attempts list → tab na `/progress` (copy change głównie) | `[AGENT]` 2026-04-24 |
| **Geometry crops scope** | Split na dwa taski: grading input dla 49 blind tasks (SHOULD) + mobile whole-task images (SHOULD) | `[AGENT]` 2026-04-24 |
| **Backend/DB** | Out of MUST — localStorage na razie | `[HUMAN]` 2026-04-24 |
| **Sentry** | Out of MUST — Discord feedback + grading-call logs wystarczają na razie | `[HUMAN]` 2026-04-24 |
| **Kontakt kanał** | `kontakt@algoacademy.pl` w footer każdej publicznej strony. Bez sztywnego <1h SLA. | `[HUMAN]` 2026-04-24 |
| **`/changelog`** | Public, prose z datami ("24.04.2026 — dzisiaj otworzyliśmy apkę publicznie") | `[HUMAN]` 2026-04-24 |
| **Rate limit 30/h/IP** | Locked | `[HUMAN]` 2026-04-22 + 2026-04-24 |
| **Admin panel** | Out of MUST (wymaga backendu) | `[HUMAN]` 2026-04-24 |
| **X-Forwarded-For extraction** | Pre-launch critical (silent-killer gdy Traefik fronts app) | `[HUMAN]` 2026-04-22 |
| **Filter UX fix** | User-flagged frustrujące (task browser) → MUST, naprawiane in-session | `[HUMAN]` 2026-04-24 |

---

## 🔴 MUST — ship-blockers

### Go public (czyli samo "apka otwarta")

- **Flip middleware** — apka publicznie dostępna: `/` = task browser, `/task/[id]` + rubryka + odpowiedź public, tylko `/solve/[id]` za loginem
- **Landing relocate** — current countdown + hero content przenieść na `/o-projekcie`; link w footer + nav
- **Thin countdown strip** PP/PR nad task browserem na `/` (urgency, nie full hero)
- **Filter UX fix** na task browser (user-flagged frustrujące)
- **Kontakt `kontakt@algoacademy.pl`** w footer każdej publicznej strony
- **`/changelog` page** + launch-day entry

### Cost safety

- **OpenRouter merge** na main + per-key spend cap $100-150/d
- **X-Forwarded-For extraction** w `/api/grade` (silent-killer gotcha — bez tego wszyscy z jednego Traefik IP = jeden bucket)
- **Rate limit** 30/h/IP + **kill switch** `GRADING_ENABLED` env flag

### Grading flows (anon + logged) — revised per ADR 0006

- **Anon** — browse + manual self-grade only (localStorage, zero DB). `/api/grade` returns 401 when cookie missing.
- **Logged** (verified SSO cookie from algoacademy.pl): 30 AI grades / 24h / IP rate-limit + unlimited self-grade. AI grading results persist to Postgres `attempts` table.
- **Split button "Oceń z AI / Oceń samodzielnie"** na `/solve/[id]` — Maisho. Self-grade zawsze dostępny (anon + logged), nie wlicza się do rate limitów. Delivers base-value principle: "app useful nawet gdy AI się rypnie".

### Persistence (DB-pivot MUST)

- **Postgres schema** (3 tables: `users`, `attempts`, `events`) wklejony w Drizzle Gateway SQL tab → potwierdzone że widać w db.algoacademy.pl
- **`matura-app/src/db/schema.ts`** + **Drizzle client** + **middleware cookie verification** + **`/api/grade` login gate** — all V1 must-haves
- **Env vars w Dokployu**: `DATABASE_URL`, `ALGOACADEMY_AUTH_SECRET`, `ALGOACADEMY_AUTH_COOKIE_NAME` — wszystkie ustawione, app fail-closed gdy brakuje
- See [spec](superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md) + [task](tasks/active/2026-04-24-postgres-oauth-persistence.md)

### Observability (minimal)

- **Grading-call logs anonymized** (task_id, model, tokens, latency, verdict) → plik lub Discord webhook

## 🟡 SHOULD — ship if time before launch OR shortly after

- **"Moje zgłoszenia"** rebrand attempts list → tab na `/progress`
- **Landing content polish** na `/o-projekcie` (co tam ma być, visual pass)
- **Geometry crops grading input** — 49 blind geom tasks → multimodal call
- **Mobile whole-task images** zamiast PDF linków
- **Multi-photo upload** (2-3 zdjęć na rozwiązanie) — Maisho
- **Per-task AI commentary** (prompt tuning per zadanie) — Maisho
- **Closed-answer edge cases** — 9 zadań (4 Wpisz-cyfrę + 5 A/B multi-select) client-side instant-grade
- **Sentry setup** (ops visibility)
- **Cost-efficiency eval** (GPT-5.5 vs Sonnet 4.6 vs Gemini Pro vs Haiku 4.5) — Maisho
- **SEO polish** — OG image + sitemap + robots.txt + JSON-LD structured data
- **Brand + UI audit formalny** (rubryki ≥50/60, ≥35/40)
- **E2E smoke test** na staging z real keys (Playwright, 3 fixtures) — Maisho
- **Profil/login/stats phantom cleanup**
- **ToS / Privacy / Regulamin minimal**

## 🟢 COULD — post-launch (order flexible)

- ~~**SSO integration** z algoacademy.pl~~ → **promoted to MUST** per ADR 0006 (late 2026-04-24)
- ~~**Postgres schema** (users + attempts JSONB) + migracja localStorage → DB~~ → **promoted to MUST** per DB-pivot (late 2026-04-24)
- **Stripe subscriptions** — V2 tabela `subscriptions` + `users.stripe_customer_id` + webhook handler. Rysujemy jak pierwszy user kliknie upgrade.
- **30/account limit** (nakłada się na 30/IP jako defense-in-depth — per-IP zostaje forever, bo inaczej sybil attack: ktoś robi nowe konta i omija limit. Natural deterrent: nowe konto = utrata synchronizacji progresu + gamifikacji. Implementacja: zwykły middleware, AI to zoneshotuje.)
- **Admin monitoring dashboard** (grading_feedback queries + anomaly alerts)
- **Auto-fallback** na stronger model na thumbs-down ([STRICT TODO w backlog](product-backlog.md))
- **"Moje zgłoszenia" full async** pattern (wyślij → idź gdzie chcesz → powiadomienie) — wymaga backendu
- **ToS + Privacy GDPR-compliant** (MUST jak tylko konta wchodzą realnie)
- **Matura distribution viz** na `/progress` + test poziomujący + target % w ustawieniach
- **Gamification**: streak, dźwięk (React confetti już jest)
- **Referral links** bonus gradings
- **Exam timer mode**
- **`/kontakt`** dla poweruserów
- **PWA / native app**
- **Pre-2015 matury**
- **Multi-subject**
- **Community Discord**
- **Kolabo z CKE**

## ⛔ CUT — explicit scope cuts

- **Full UI rewrite** — już zrobione, wyrzucone z listy
- **Drzewka tagów** / hierarchia wielopoziomowa
- **Claude-book UX analysis**
- **ML score prediction** (wymaga n ≥ 1000 labeled)
- **Multiplayer / social features**
- **Multi-subject** (fizyka, chemia) — [ADR 0001](adr/0001-abandoned-multi-subject.md) locked
- **Video content**
- **Analiza trendów historycznych**

---

## Task files — create / update

### Create

- [ ] `docs/tasks/active/2026-04-24-anon-free-trial-flow.md` (anon 3-grade + email capture + Shape A' middleware flip razem)
- [ ] `docs/tasks/active/2026-04-24-landing-relocate.md` (move hero → /o-projekcie + thin countdown strip na /)
- [ ] `docs/tasks/active/2026-04-24-filter-ux-fix.md` (user-flagged frustrujące)
- [ ] `docs/tasks/active/2026-04-24-mobile-whole-task-images.md` (distinct od geometry-multimodal-crops)
- [ ] `docs/tasks/active/2026-04-24-moje-zgloszenia.md`
- [ ] `docs/tasks/active/2026-04-24-closed-answer-edge-cases.md`
- [ ] `docs/tasks/active/2026-04-24-seo-polish.md`
- [ ] `docs/tasks/active/2026-04-24-tos-privacy-minimal.md`

### Update

- [ ] [`docs/state/current.md`](state/current.md) — dodaj `[HUMAN]` locki z 2026-04-24 round
- [ ] [`docs/tasks/active/2026-04-22-launch-readiness-ops.md`](tasks/active/2026-04-22-launch-readiness-ops.md) — Sentry out of MUST; contact = `kontakt@algoacademy.pl` bez SLA
- [ ] [`docs/tasks/active/2026-04-22-landing-page.md`](tasks/active/2026-04-22-landing-page.md) — scope shift: `/` = task browser, landing content → `/o-projekcie`
- [ ] [`docs/tasks/active/2026-04-23-public-ia-bloat-cut.md`](tasks/active/2026-04-23-public-ia-bloat-cut.md) — Q1/Q2/Q3 closed (Shape A', email capture, 3-grade anon)
- [ ] [`docs/tasks/active/2026-04-22-geometry-multimodal-crops.md`](tasks/active/2026-04-22-geometry-multimodal-crops.md) — scope locked: grading input only; mobile = osobny task
- [ ] [`docs/changelog-daily.md`](changelog-daily.md) — entry za 2026-04-24 z ship-today decyzjami

---

## Open questions — potrzebują odpowiedzi żeby ruszyć

1. **OpenRouter worktree location** — jaki branch/ścieżka, kto merguje?
2. **Dokploy access** — kto push'uje? Dashboard + live pair session?
3. **SSO readiness (algoacademy.pl)** — timeline? Nie blocker na launch, ale blokuje COULD #1.
4. **Plausible analytics** — wpiąć przed launch (5 min) czy post? Nie MUST.

---

## Success criteria — "launch = done"

- [ ] App publicznie osiągalny pod `matura.algoacademy.pl` (anonimowy visitor widzi task browser)
- [ ] OpenRouter migration on main (jeden klient API)
- [ ] Anon 3-grade/IP + email-capture + logged 30/h/IP flow verified end-to-end
- [ ] Self-grade dostępny bez gate dla anon + logged
- [ ] Rate limit + kill switch verified w prod (X-Forwarded-For correctly attributed)
- [ ] `/changelog` + kontakt email w footer + landing na `/o-projekcie` + thin countdown strip na `/` all live
- [ ] Filter UX no longer user-flagged frustrujące
- [ ] **Base value principle verified:** apka useful (browse + progress + self-grade) gdy AI layer hipotetycznie wyłączony przez kill switch

---

## Cross-references

- [`launch-readiness.md`](launch-readiness.md) — day-0 operational checklist (rate limit, staging, changelog, kill switch — orthogonal infra)
- [`launch-decision-framework.md`](launch-decision-framework.md) — trust-fatal × irreversible axis (kiedy SHOULD awansuje do MUST)
- [`product-backlog.md`](product-backlog.md) — flat living list discovered items, edge cases, open decisions
- [`capacity-and-cost-model.md`](capacity-and-cost-model.md) — traffic + cost analysis (X-Forwarded-For why critical, per-user grading budget)
- [`state/current.md`](state/current.md) — 30-second brief current state
- [`changelog-daily.md`](changelog-daily.md) — day-by-day prose log

---

## Revisit cadence

- **Co milestone shipped** — ✅ mark w MUST list, commit reference
- **Gdy scope się zmienia** (new discovery, blocker, re-scope) — update tutaj pierwszy, potem task files (source-of-truth hierarchy)
- **Framework re-check** — gdy coś w SHOULD/COULD zaczyna się czuć jak MUST, zastosuj [`launch-decision-framework.md`](launch-decision-framework.md) 2-question test zanim przesuniesz. Unikać scope-creepu.
