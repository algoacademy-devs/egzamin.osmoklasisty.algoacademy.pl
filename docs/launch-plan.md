# Launch Plan — Pre-Launch Execution Sequence

> **Living doc.** Updated as items ship. Compares against
> [`launch-decision-framework.md`](launch-decision-framework.md) for prioritization rules and
> [`launch-readiness.md`](launch-readiness.md) for day-0 ops checklist. When MoSCoW or
> sequence changes, update here first — this is the single source of truth for "co robimy
> następnie". Target: **May 2026 matura market window** — students panic-study from late April.

## MoSCoW snapshot (2026-04-21)

### ✅ Shipped (pre-launch work already done)

- Scraper pipeline (541 zadań, 57 testów, S0/S1 bugi zamknięte)
- Grading flow: dual-provider Gemini→OpenAI fallback, multi-path rubric handling, eval harness
- Task browser + solve flow + attempt history + per-tag progress + Elo adaptive
- Instant-grade dla 304 1-pkt ABCD
- Dockerfile + Dokploy (already configured, push-to-deploy działa)
- `next.config.ts` `output: "standalone"`
- Infra direction locked (ADR 0003 Dokploy+OpenRouter, ADR 0004 produkt-dla-uczniów)
- Pełna infrastruktura docs: launch-readiness, decision framework, daily changelog, business
  context, project context, 3 ADRy, plan wpisz-cyfrę

### 🔴 MUST — pre-launch blockers

| # | Co | Effort | Framework rationale |
|---|---|---|---|
| 1 | **OpenRouter migration** (collapse dual-SDK → OpenAI-compatible client) | 0.5d | Irreversible w sensie unified-billing, easier model-swap |
| 2 | **Auth (magic-link) + Postgres + JSONB attempts** | 1-1.5d | Retention=core; lost progress = trust-fatal |
| 3 | **Geometry figure crops → multimodal grading** (49 zadań) | 1d | 32% geometrii graded blind = trust-fatal |
| 4 | **Wpisz-cyfrę instant-grade** (4 zadania) | 2.5h | [Plan ready](../matura-scraper/docs/WPISZ_CYFRE_INSTANT_GRADE_PLAN.md); 4 trust-fatal tasks |
| 5 | **Kill switch + rate limit na `/api/grade`** | 2h | Cost blowup irreversible |
| 6 | **Sentry + Plausible + grading-call logs (anonymized)** | 3h | Blind otherwise; no way to diagnose post-launch |
| 7 | **Staging environment** (secondary Dokploy project) | 2h | Hotfix-prod-in-panic = bug cascade |
| 8 | **Landing page v0** (hero + CTA) | 4-6h | Students need entry point |
| 9 | **Cost-efficiency eval pass** (lock model przez harness) | 0.5d | Real traffic = real bills; pick cheapest-good-enough |
| 10 | **E2E z real API keys** (varied fixture set) | 2h | Validation of everything above |
| 11 | **ToS + Privacy page** (GDPR, LLM retention info) | 2h | Non-negotiable prawnie dla PL students |
| 12 | **Public `/changelog`** page (hand-curated PL) | 1h | Builds cult trust post-launch |
| 13 | **Contact channel** (mail min, Discord TBD) visible in footer | 30min | Feedback loop = product-research ore |

**Suma MUST: ~5-6 dni roboczych.**

### 🟡 SHOULD — shortly after launch (Stage 0 → Stage 1)

- **Wersja A/B multi-select** (5 zadań, plan analogiczny do wpisz-cyfrę) — ~0.5d
- Grading quality iteracje na podstawie real student feedback (prompt tuning cycles)
- Pierwsza fala UI polish bazowana na real user behavior
- Stripe integration na `/api/grade` — trigger ~100 active students
- Expanded eval golden set (więcej fixture per topic)

### 🟢 COULD — Stage 2+ (after revenue)

- Teacher dashboard (assign tasks, monitor progress, review grades)
- Mobile wrapper / PWA (Capacitor)
- Advanced analytics dashboard
- Glicko-2 rating replacing Elo
- Pre-2015 corpus expansion

### ⛔ WON'T — explicit scope cuts

- Multi-subject (fizyka, chemia) — [ADR 0001](adr/0001-abandoned-multi-subject.md)
- Social / student-to-student features
- Video content
- Full UI rewrite beyond current Pass-D — Pass-D wystarcza do launch
- Gamification beyond score badges (streaks, leaderboards, achievements)

## Feedback channels (decyzje do wzięcia)

### Contact (MUST przed launch)

- **Email: definitely** — np. `mail@algoacademy.pl` lub `hello@…`. Catches everyone. Widoczny
  w footer + obok grading result ("Coś nie tak z oceną? Napisz nam: …").
- **Discord: TBD** — wartościowy jeśli chcesz chatu w czasie rzeczywistym z early users
  (max 100 aktywnych w Stage 0 → server bardzo manageable). Decyzja do wzięcia przed launch.
- **<1h response time** pierwsze 2 tygodnie — committed i napisany w UI. Po 2 tyg relax do same-day.

### Monitoring (post-launch passive feedback)

- **Sentry** — error events (FREE tier wystarczy dla Stage 0)
- **Plausible** — page views, conversion funnel (landing → grading → return next day)
- **Grading-call logs** (anonymized JSON: task_id, model, tokens, points_awarded/max_points,
  result_summary — bez obrazu, bez user_id) — **największa wartość** dla prompt iteracji
  post-launch. Tu zobaczysz co AI *faktycznie* napisał na problematycznych zadaniach.

## Execution sequence — 6 dni dla 1-osobowego teamu

Focused ~6-8h dni. Każdy kończy się z konkretnym milestone'em.

### Dzień 1 — Monitoring + ops foundations (~5-6h)

Dockerfile + Dokploy już **są** — weryfikujemy że push-to-deploy działa, potem layer'a monitoring.

- Weryfikacja staging-vs-prod Dokploy split (1h) — jeśli jest tylko jeden projekt, stworzyć drugi
- Sentry `@sentry/nextjs` wired (1.5h)
- Plausible (self-hosted na tym samym Dokploy jako container lub managed) (1h)
- Grading-call log table/file + minimal export script (1.5h)
- Kill switch env var `GRADING_DISABLED` + rate limit 30/24h/IP na `/api/grade` (1h)
- **Milestone:** app jest publicznie osiągalny z monitoring + safety rails

### Dzień 2 — Auth + DB migration (~7-8h)

- Supabase Auth (magic link) lub NextAuth config (1.5h) — decision point
- Postgres schema: `users` (id, email, name, created_at), `attempts` (id, user_id, task_id,
  points_awarded, max_points, created_at, result JSONB) (1.5h)
- localStorage → DB migration code path (server action + migration on first login) (2h)
- `attempts.ts` + `solve-task-shell.tsx` wired to DB with localStorage fallback (2.5h)
- **Milestone:** multi-device progress tracking działa end-to-end

### Dzień 3 — OpenRouter + wpisz-cyfrę instant-grade (~6-7h)

- OpenRouter migration (0.5d) — `OPENROUTER_API_KEY`, baseURL config, test call przez harness
- Wpisz-cyfrę per existing plan (2.5h) — schema + pipeline + UI branch + tests
- **Milestone:** provider lock-in zniesiony; 4 trust-fatal zadania zamknięte instant-grade'em

### Dzień 4 — Geometry figures + cost eval (~6-7h)

- Scraper PDF page render → PNG via pdf2image/pypdfium2 (3h)
- `grading.ts` attach figure to multimodal call gdy `figure_dependent` (2h)
- Cost-efficiency eval pass na 4 OpenRouter candidates (2h):
  `google/gemini-2.5-flash`, `google/gemini-2.5-pro`, `openai/gpt-5-mini`, `anthropic/claude-haiku-4-5`
  — pick cheapest holding ≥90% human-agreement
- **Milestone:** geometry trust-fatal zamknięte; default model locked

### Dzień 5 — Landing (done? TBD) + legal + changelog + contact (~5-6h)

- Landing v0 — jeśli jeszcze nie zrobione (ten plik tworzy minimal wersję; możliwe że ship = ok)
- ToS + Privacy page (LLM retention, GDPR, contact) (1h)
- Public `/changelog` page z 3 seed entries (1h)
- Contact channel w footer + obok grading result (30min)
- Discord server decision + (optional) setup (0-2h)
- **Milestone:** wszystkie user-facing touch points gotowe

### Dzień 6 — E2E + announcement prep (~4-5h)

- E2E z real API keys na 5-10 varied fixture (2h):
  1 geometria z figurą, 1 multi-step PR algebra, 1 1-pkt ABCD, 1 wpisz-cyfrę (instant), 1
  closed_tf, 1 zadanie z multi-path rubryką
- Fix anything E2E surfaces (1-2h buffer)
- Final sanity: kill switch works, staging→prod path, monitoring events landing
- Announcement plan — which channels, copy drafted, timing (1h)
- **Launch decision point.**

## Revisit cadence

- **Co tydzień** w trakcie tych 6 dni — aktualizować status w MUST/SHOULD tabelach
- **Po każdym milestone** — dopisać linijkę w `changelog-daily.md`
- **Gdy plan się zmienia** (scope shift, bug blocker, nowy discovery) — update MoSCoW tutaj
  pierwszy, potem dostosuj następne dni
- **Framework re-check** — gdy coś w SHOULD zaczyna się czuć jak MUST, zastosuj
  [`launch-decision-framework.md`](launch-decision-framework.md) 2-question test zanim
  przesuniesz. Unikaj scope-creep.

## Success criteria (dla "launch = done")

- [ ] App publicznie osiągalny pod docelowym domenem
- [ ] Gemini→OpenRouter migration shipped (jeden klient API)
- [ ] Auth + DB shipped, cross-device progress działa
- [ ] Geometry figures + wpisz-cyfrę closed (brak znanych trust-fatal grading bugs)
- [ ] Sentry + Plausible + grading-logs capturing data
- [ ] Kill switch + rate limit verified w prod
- [ ] Staging env działa separately
- [ ] Landing v0 + `/changelog` + ToS/Privacy + contact all live
- [ ] E2E happy path + 5 edge cases pass z real API keys
- [ ] First 3 students tested (sami / znajomi) have positive first experience
