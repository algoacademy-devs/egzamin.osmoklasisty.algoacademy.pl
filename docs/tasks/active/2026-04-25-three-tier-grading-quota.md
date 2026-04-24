---
id: 2026-04-25-three-tier-grading-quota
status: active
priority: **P0 — najwazniejsze grading per [HUMAN] 2026-04-25**
created: 2026-04-25
updated: 2026-04-25
blocks: [launch]
blocked-by: []
owner: agent + [HUMAN] decisions on Q1-Q4
---

# Three-tier grading quota + premium rate limiting + dual upgrade triggers

## Cel

Zaszyć w kodzie + UI trzytierowy model AI grading dokładnie według spec'a
z `[HUMAN]` 2026-04-25. Spec source-of-truth: memory
`project_grading_quota_spec.md` (ten sam canonical content, copia tutaj
dla agentów którzy nie wczytują memory).

| Tier | Lifetime | Per-min | Per-day | Model | Enforcement |
|---|---|---|---|---|---|
| Anon (no cookie) | **1** | — | — | **gpt-5.4** (good) | **Server-side, by hashed IP** (DB row) |
| Logged free | **20** | — | — | **gpt-5-mini** | DB `attempts` count by `user_id` |
| Logged premium | unlimited | **5** | **50** | **gpt-5.4** | DB rate-limit by `user_id` + day window |

**Bypass-proof requirement** (`[HUMAN]` 2026-04-25 explicit): „jakos to ma być
tak żeby się nie dało obchodzic tych dokładnie limitów" → wszystko serwer-side,
żadnych client-side flagów jako primary enforcement. VPN/Tor/mobile-NAT
bypass anon-IP = accepted trade-off (motivated bypass = lead).

**Dwa triggery upgrade w UI** (osobne CTA, NIE łączyć):
- Quality (post-grade thumbs-down) → „kup premium, gpt-5.4 ocenia trafniej"
- Speed (during grading loader) → „kup premium, 3× szybciej"

## Dlaczego TERAZ

Founder explicitly powiedział „takie sa najwazniejsze grading, to jest
absolutnie najwazniejsze" 2026-04-25. To gating decision dla launch:
freemium → premium konwersja jest jedynym revenue stream. Numbery były
wcześniej rozmyte (30 vs 20 vs nieograniczone) — teraz są zalockowane i
muszą wejść w kod ZANIM ktoś zacznie się rejestrować.

## Acceptance criteria

- [ ] **Const update**: `FREE_TIER_GRADE_QUOTA = 20` w `matura-app/src/lib/grading.ts`
      (obecny WIP ma 30 — błąd). `ANON_TIER_GRADE_QUOTA = 1` (już jest).
- [ ] **Anon enforcement**: client-side LS flag na 1 grade, bez DB row.
      Po wyczerpaniu: SOFT modal „zaloguj się, dostaniesz 20 więcej".
      Bypass przez clear-storage = akceptowalny.
- [ ] **Free user enforcement**: server-side count w `attempts` table.
      Query: `SELECT COUNT(*) FROM attempts WHERE user_id = $1`. Po 20 → 402.
- [ ] **Premium rate limit**: 5/min + 50/day per `user_id`. Implementacja:
      query attempts table z time window filter
      (`created_at > NOW() - INTERVAL '1 minute'` itd.) — nie potrzebny
      Redis, Postgres robi.
- [ ] **Dual upgrade UI**:
  - Quality CTA — w `grade-feedback.tsx` po thumbs-down submit.
  - Speed CTA — w `solve-task-shell.tsx` w trakcie grading loader,
    po np. 8s (próg do potwierdzenia).
- [ ] **402 response shape** dla free user'a po 20: `{ error: { type:
      "free_tier_quota_exceeded", message: "...", upgrade_cta: "...",
      stripe_checkout_url: "..." } }`. UI rysuje soft modal.
- [ ] **429 response shape** dla premium nad rate limit: `{ error:
      { type: "premium_rate_limit", message: "...", retry_after_seconds: N } }`.
- [ ] **Event observability** (per ADR 0008): nowe event types
  - `grading.rejected_quota_exceeded` — już istnieje, użyć dla free + premium
  - `grading.rejected_anon_quota_exceeded` (nowy) — dla anon LS hit
  - `grading.rejected_premium_rate_limit` (nowy) — z payload `window:
    "minute" | "day"`, current count, limit
- [ ] **Memory + ADR**: `project_grading_quota_spec.md` już lokuje. Nowy
      ADR 0010 (lub supersede ADR 0006 amendment) dokumentujący trzy-tier
      jako permanent.
- [ ] Smoke test wszystkich 3 ścieżek na localhost po implementacji.

## Locked decisions (Q1-Q4 — answered `[HUMAN]` 2026-04-25)

**Q1 — Reject counting** = `[HUMAN]` **A: TAK liczymy**.
Grade z `rejection_reason ≠ "none"` (blank/unreadable/wrong_task/figure_missing)
liczy się do limitu 20 free. Tokeny były wydane → uczciwie liczymy.
Mitigacja UX: clear photo-quality guidance PRZED upload, nie quota leniency.

**Q2 — Premium daily reset clock** = `[HUMAN]` **A: `Europe/Warsaw` 00:00**.
SQL: `created_at >= date_trunc('day', NOW() AT TIME ZONE 'Europe/Warsaw')`.

**Q3 — Anon enforcement** = `[HUMAN]` 2026-04-25 FINAL LOCKED **server-side,
po IP, hashowane**. SUPERSEDES dwa wcześniejsze interim w tej rozmowie
(„LS-only, bypassable akceptowalne" + „przy requescie nie ma IP"). Founder
explicit: „jakos to ma być tak żeby się nie dało obchodzić tych limitów".
Implementation: SHA-256(IP + secret-pepper) → DB row (anon_attempts table
albo events.ip_hash field). Raw IP nie zapisywany. VPN/Tor/NAT bypass
remains possible — accepted, motivated bypass = lead. NIE dodawać UA
fingerprint ani device-id jako second line — privacy weight zbyt duży.
X-Forwarded-For extraction (PRE-LAUNCH CRITICAL z `launch-readiness-ops`)
staje się hard dependency tej feature.

**Q4 — 21st grade UI flow** = `[HUMAN]` **A: soft modal**.
Komunikat „Limit wyczerpany, możesz dalej rozwiązywać i self-grade'ować;
AI grading wraca z premium" + Stripe CTA. NIE redirect-to-paywall, NIE
hard 402. Pasuje do base-value principle.

## Edge cases / gotchas

- **Anon → logged migration**: gdy anon-user (z LS flag = 1 grade used)
  loguje się pierwszy raz, czy dostaje 20 grades fresh? Albo „tracimy"
  ten 1 anon grade? Logical: fresh 20 (bo logowanie = nowy kontrakt).
  Konfirmacja open Q (potencjalnie Q5).
- **Premium downgrade**: jeśli ktoś anuluje premium, czy zostaje z
  użytymi grade'ami (nadal 0 lifetime cap usage bo był premium) lub
  nagle dostaje cap 20? Logical: spadnie do tier free, jego dotychczasowe
  grades w premium NIE liczą się do 20 (były unlimited), ale od teraz
  każdy grade liczy → 20 lifetime. Wymaga implementacji „premium_started_at"
  / „last_active_period" w queries — flaguję jako gotcha.
- **Rate limit per-account vs per-IP**: 5/min + 50/day jest per `user_id`
  (premium). Per-IP rate limit (30/h) z `launch-readiness-ops` jest
  separate anti-abuse layer. Oba muszą działać równolegle — premium
  user nie obchodzi anti-abuse, ale anti-abuse nie obchodzi premium quota.
  Implementacja: 2 osobne checki, w kolejności anti-abuse → quota.
- **Tokeny jakości grade'a (errors / quality)**: `errors[]` field w
  `GradingResult` zawiera nieoptymalności rozwiązania ucznia. NIE
  myliłem ich z `rejection_reason` — to odrębne. „Bad grade" trigger
  upgrade CTA słucha thumbs-down feedbacku, NIE samego score.

## Stan pracy

- 2026-04-25 — task opened. Memory `project_grading_quota_spec.md`
  zalockuje spec. MEMORY.md index zaktualizowany — quota spec wpisany
  pierwszą linią (top priority).
- 2026-04-25 — Q1-Q4 odpowiedzi: Q1=A (count rejects), Q2=A (Warsaw 00:00),
  Q3 = `[AGENT]` LS-only default (Twoje „idk" → wracamy w review przed
  shipping), Q4=A (soft modal). Spec w pełni zalockowany.
- Pending: code work nie zaczęty. Kolejność: (1) restore stash damage
  (OpenAI direct lock z tej sesji częściowo utracona, recoverable z
  /tmp/grading-combined.ts + /tmp/route-combined.ts), (2) update
  `FREE_TIER_GRADE_QUOTA = 30 → 20` (1-char fix), (3) premium rate
  limit query + check, (4) dual upgrade UI, (5) 402/429 response shapes
  + nowe event types, (6) ADR 0010 lub amend ADR 0006, (7) verify
  + commit + push.

## Decyzje podjęte w trakcie

- `[HUMAN]` 2026-04-25 anon=1, free=20, premium unlimited+5/min+50/day —
  cytat źródłowy w memory.
- `[HUMAN]` 2026-04-25 dwa upgrade-trigger UX: quality + speed (osobne CTA)
- `[AGENT]` 4 provisional defaults na Q1-Q4 — patrz wyżej, wymaga
  potwierdzenia zanim wjedzie do prod kod
- `[AGENT]` Implementacja rate-limit'u premium będzie SQL (`COUNT(*)
  WHERE created_at > ...`), nie Redis — Postgres wystarczy na pre-launch
  scale, refaktoring można odsunąć do post-launch jeśli QPS zjada DB CPU
- `[AGENT]` Soft modal po 21. grade (zamiast hard 402 paywall) — pasuje
  do base-value principle, do potwierdzenia w Q4

## Next concrete step

Czekam na odpowiedź `[HUMAN]` do Q1-Q4 (4 quick decyzje, ~30 sekund Twojego
czasu). Default'y w prowizjonalnym AGENT pickach są bezpieczne, ale
chciałbym mieć potwierdzenie zanim zaszyję w kodzie. Po Twoich odpowiedziach:

1. Update `FREE_TIER_GRADE_QUOTA = 30 → 20` w grading.ts (1-char fix)
2. Restoracja moich OpenAI direct lock changes (Gemini delete + GradingProviderError + H2/M2 payload + ADR 0009 + sweep) z `/tmp/grading-combined.ts`
3. Implementacja anon LS flag + 1 grade enforcement w client-side
4. Implementacja DB rate-limit query w queries.ts (`isGradeQuotaExceeded`,
   `getPremiumRateLimitStatus`)
5. Update `route.ts` Stage 2 (quota check) z dwiema gałęziami: anon vs logged
6. Update UI: dual upgrade CTA (quality + speed)
7. ADR 0010 albo supersede amendment ADR 0006 z three-tier policy
8. Verify tsc/lint/build, smoke test 3 ścieżek lokalnie
9. Commit + push

Time estimate: ~2-3h pracy z momentu rozpoczęcia (po Twoim Q1-Q4). Bez
Twoich odpowiedzi nie zaczynam — nie mam mandatu na permanent business
decyzje.
