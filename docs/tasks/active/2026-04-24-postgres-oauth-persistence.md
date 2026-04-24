---
id: 2026-04-24-postgres-oauth-persistence
status: active
priority: P0
created: 2026-04-24
updated: 2026-04-24 18:30
blocks: [e2e-verification, launch-readiness-ops]
blocked-by: [algoacademy-pl-auth-cookie-confirm]
owner: —
---

# Postgres V1 persistence + cross-domain cookie auth

## Cel

AI grading results persist to Postgres (not localStorage); `/api/grade`
gated behind verified `.algoacademy.pl` SSO cookie; generic `events`
table collecting every user action + error for audit and future Stripe
webhooks. Observable: logged-in user hits `/solve/*` → oceniania AI
row ląduje w `attempts`, zdarzenie ląduje w `events`, widoczne w
Drizzle Gateway.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Trzy wymuszenia z tej samej rozmowy z CEO (2026-04-24):

1. **"Musze przerzucic to z localStorage na SQLite/Postgres"** — CEO
   zlokowało persistence w MUST, bez niego launch nie ma sensu bo user-data
   jest ulotne per-device.
2. **"Wszystkie operacje w jednej tabelce na logi"** — generyczny audit
   trail na uruchomienie analityki / debugowania / Stripe webhooków,
   zanim mamy Sentry.
3. **"Cookie na wielu domenach, algoacademy.pl"** — SSO identity owned
   by parent product; matura nie duplikuje auth. Zamyka długi open thread
   "jak logujemy userów pre-launch".

Supersedes:
- `[HUMAN]` 2026-04-24 launch-plan lock "Anon 3 AI grades/IP + email-capture
  modal" (acquisition funnel killed).
- `[HUMAN]` 2026-04-24 launch-plan lock "Backend/DB out of MUST" (reversed
  — Postgres w V1 jest MUST).
- `[HUMAN]` 2026-04-22 "Postgres for persistence" — zachowane, ale dodana
  konkretna ścieżka (Dokploy self-host + Drizzle Gateway, nie Neon/Supabase).

Rationale doc:
[`docs/adr/0006-cross-domain-shared-cookie-auth.md`](../../adr/0006-cross-domain-shared-cookie-auth.md).

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-25 (continued 7c) — observability POLICY locked `[HUMAN]`:
  CEO: "wgl dostalismy takie polecenie ze nie robimy crona na webhooki na
  discorda tylko po prostu piszemy do events i sobie sprawdzamy w db co sie
  dzieje".
  Policy (locked, do not reopen without [HUMAN]):
  - NO Sentry / Datadog / New Relic / Grafana / Metabase setup.
  - NO cron jobs that watch events and fire alerts.
  - NO Discord webhook for MONITORING failures. (The existing feedback
    widget Discord webhook is a USER-INITIATED product feature — kept.)
  - NO email alerts / Slack notifications on errors.
  Observability = write failures to `events` table via safeLogEvent.
  When we want to know what's breaking → we query events in Drizzle Gateway.
  This is intentional: shipping speed + zero vendor lock-in + single source
  of truth. Revisit only by explicit [HUMAN] (CEO/founder) override.

- 2026-04-25 (continued 7b) — observability rollout complete across hot paths:
  `/api/grade` (10 event types), `/api/attempts` GET+POST (7 types),
  `/api/payment` POST (10 types), `/api/payment/webhook` (8 types).
  All routes now share `src/lib/events.ts` helpers: `safeLogEvent`,
  `requestContext` (request_id, route, user_id, content_type, user_agent),
  `errorPayload` (message + first 8 stack lines).
  Security: policy header in events.ts enumerates what NEVER to log
  (photoDataUrl, studentText, email, API key values, cookies, prompt text).
  Currently DO log: user.id (UUID), env-var Boolean presence (e.g.
  has_openai_api_key), Stripe metadata (session_id, event_id, error codes),
  task metadata (all public). Audit of current logging passed — zero PII
  leaks, zero secret values.
  Known paths NOT yet instrumented (acknowledged follow-up):
  - `/api/feedback` — Discord webhook failures are silent (not launch-blocking).
  - `/api/grading-dispute` — same pattern as feedback.
  - Middleware matura-check fetch — Edge runtime can't use `pg`, need
    alternative (e.g. forward header to first authed route, log there).
  - Client-side silent-fail of POST /api/attempts from saveAttempt() —
    if offline/network error, LS has it but no server-side record.
    Acceptable because hydrate will push on next session.

- 2026-04-25 (continued 7) — observability overhaul `[HUMAN]`:
  CEO: "przecież po to mamy events, żeby każda podejrzana rzecz w systemie
  miała swój log z ful context". Problem: AI grade failure produced UI error
  but ZERO events — `/api/grade` was dying before logEvent("grading.requested").
  Fix: every failure path across every important route now emits an event
  via new shared `src/lib/events.ts` helpers (safeLogEvent, requestContext,
  errorPayload). Events include request_id, user_id, route, content_type,
  user_agent, task_id, error, stack (first 8 lines).
  New event types in /api/grade: rejected_unauthenticated, rejected_no_provider,
  rejected_invalid_body, rejected_task_not_found, rejected_no_photo,
  provider_error (per-provider), failed (all providers), db_persist_failed,
  upsert_user_failed, is_premium_check_failed.
  Same pattern being rolled out to /api/attempts, /api/payment, webhook.

- 2026-04-25 (continued 6c) — Stripe return celebration `[HUMAN]`:
  CEO: "pierdolnij jakies ostre confetti / fajerwerki jak ktos kupic".
  /api/payment success_url now gets `?payment=success` marker (cancel_url
  stays clean). New `PaymentCelebration` client component in layout detects
  the marker on mount, fires react-confetti (600 pieces, 8s), shows a small
  "Witaj w Premium" toast, then scrubs the marker from the URL via
  history.replaceState so reloads don't re-trigger. Note: webhook might
  arrive after user returns, so isPremium flag in context could still be
  false at celebration time — that's OK, celebration isn't gated on it
  (Stripe only sends users to success_url on actual payment success).

- 2026-04-25 (continued 6b) — wiring premium through the stack:
  - `session-context.tsx`: SessionProvider now takes `isPremium: boolean`;
    new `useIsPremium()` hook; useSession unchanged for back-compat.
  - `layout.tsx`: server resolves `isPremium` via `isUserPremium()` after
    getUser and passes to SessionProvider (non-blocking, defaults false).
  - `/api/auth/session` now includes `isPremium` so clients fetching
    live state also get it.
  - `BetterModelSupportCard`: `if (isPremium) return null` — premium users
    no longer see upgrade CTA (honours `[HUMAN]` request).
  - `/profil` page: server fetches isPremium; badge added (visual follow-up
    below).

- 2026-04-25 (continued 6) — Premium model switching `[HUMAN]`:
  CEO spec: "dla osob bez premium ma byc gpt 5 mini, a z platnoscia gpt 5.4;
  jak ktos kupi to ocenia lepszym modelem, nie widzi zachęty do zakupu,
  ew. confetti/wyróżnienie w profilu".
  Implementation: grading.ts ma OPENAI_MODEL_FREE_DEFAULT='gpt-5-mini' +
  OPENAI_MODEL_PREMIUM_DEFAULT='gpt-5.4' (override via env).
  buildOpenAIConfig({premium}) wybiera odpowiedni model; /api/grade przekazuje
  `{premium: isPremium}`. isPremium idzie też do SessionContext via layout.tsx
  (server query + props). BetterModelSupportCard użyje useIsPremium → hide.
  Profile page dostanie badge/confetti (cosmetic follow-up).

- 2026-04-25 (continued 5) — Gemini provider cut — `[HUMAN]`:
  CEO decision: "GEMINI WYPIERDALAMY, OpenRouter nawet nie używamy — GPT only".
  `grading.ts` `getProviderConfigsWithFallback()` now returns only OpenAI
  (Gemini builder ignored — even if GEMINI_API_KEY env is set, it's dead).
  `/api/grade` ternary simplified to direct `callOpenAIGrader()` call.
  `callGeminiGrader` + `buildGeminiConfig` left as dead code for eval-harness
  backcompat — to be deleted in follow-up cleanup + `@google/genai` package
  removed. `.env.local.example` updated to remove GEMINI_API_KEY prominence
  (OPENAI_API_KEY now required, not one-of-two).

- 2026-04-25 (continued 4) — hybrid LS+DB attempts mechanism:
  Problem: /api/grade writes to DB but frontend still reads LS → zalogowany user
  na drugim urządzeniu nie widzi swojej historii. Rozwiązanie: LS jako cache,
  DB source-of-truth dla zalogowanych, anon dalej tylko LS.
  Files added/changed:
  - `/api/attempts` GET+POST — lista atempts z DB + zapis self-grade'ów
  - `/api/grade` — zwraca `attempt_id` w response żeby LS i DB miały ten sam UUID
  - `src/lib/attempts.ts` — `hydrateFromDb()` merges DB into LS na mount;
    `saveAttempt` POSTs do /api/attempts jeśli user zalogowany
  - `src/components/shell/attempts-hydrator.tsx` — client component w layout
    który woła hydrateFromDb kiedy session się pojawi
  - `src/app/layout.tsx` — renderuje Hydratora wewnątrz SessionProvider

- 2026-04-25 (continued 3) — /api/auth/session local proxy route:
  `src/app/api/auth/session/route.ts` — `GET` returns `{ user: MaturaUser }` (200)
  or `{ user: null }` (401). Same shape as algoacademy.pl's matura-check (confirmed
  from screenshot). Middleware now includes `/api/auth/session` in PUBLIC_API_PREFIXES
  so unauthenticated clients can call it. `session-context.tsx` extended with
  `useSessionQuery()` hook for live re-checks (fire-and-forget fetch on mount);
  `useSession()` stays zero-cost (reads context). All TSC clean.

- 2026-04-25 (continued 2) — SessionProvider for client-side auth:
  `src/lib/auth/session-context.tsx` — `"use client"` context + `SessionProvider`
  + `useSession()` hook. `layout.tsx` wraps the full tree in `<SessionProvider user={user}>`.
  Any client component can now call `useSession()` to get `MaturaUser | null` without
  a network round-trip. Middleware updated: `/api/payment/webhook` added to PUBLIC_API_PREFIXES
  (Stripe servers can't send a session cookie). `.env.local.example` updated with
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_APP_URL`.
  Webhook handler: `src/app/api/payment/webhook/route.ts` — verifies Stripe sig,
  handles checkout.session.completed → flips payments.status to 'completed', logs event.
  Also handles charge.refunded. idempotency_key on events prevents webhook retry duplication.
  grade/route.ts cast fixed (GradingResult → unknown → Record<string,unknown>).

- 2026-04-25 (continued) — wired full DB integration:
  `src/db/queries.ts` (upsertUser, isUserPremium, insertAttempt, logEvent);
  `src/app/api/grade/route.ts` rewritten: auth gate (401+login_url if no user),
  upsertUser on each call, isUserPremium for model tier, insertAttempt after
  success, logEvent for grading.requested/succeeded/failed.
  All DB writes non-blocking (fire-and-forget with .catch) so DB outage can't
  block a grading response. Next: update /api/payment/route.ts to embed user_id
  in Stripe metadata + insert pending payment row; create webhook handler.

- 2026-04-25 (new session) — pulled origin/main: PR #5 `payments` branch merged
  (`54657a8`). Adds `src/app/api/payment/route.ts` (Stripe Checkout, `mode='payment'`
  one-time, PLN, 50 zł) + `BetterModelSupportCard` component. Auth already live via
  PR #4. Rebased local docs commits on top cleanly. Key schema pivot: `subscriptions`
  table was wrong design (recurring billing fields). Replaced with `payments` table
  (one row per Checkout Session, status: pending→completed via webhook). Updated
  `src/db/schema.ts` + gave user final SQL to paste in Drizzle Gateway (drops old
  tables, recreates 4 correct tables: users/attempts/payments/events).
  Packages installed: drizzle-orm, pg, drizzle-kit, @types/pg, stripe.
  Files created: `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`.
  `next.config.ts` updated with `serverExternalPackages: ["pg"]`.
  `.env.local.example` updated with `DATABASE_URL`, `STRIPE_SECRET_KEY`,
  `NEXT_PUBLIC_APP_URL` placeholders.

- 2026-04-24 16:00 — konwersacja z CEO: "super szybko przerzucic na sqlite
  / potem postgres". SQLite rozważony i odrzucony (Dokploy Postgres już
  stoi + network-accessible via Drizzle Gateway).
- 2026-04-24 17:15 — auth scope pressure-tested. Początkowo zakładaliśmy
  Auth.js + Google OAuth w matura-app → user odpowiedział "konta będą
  różne, tylko cookie na wielu domenach, będzie name i userid" → pivot
  na cross-domain shared-cookie model.
- 2026-04-24 17:45 — CEO potwierdza: A2 TEXT user_id / B1 HMAC / C3 AI
  grading login-gated (anon self-grade zostaje w LS). Flag'owany konflikt
  z 2026-04-24 anon flow — CEO akceptuje supersedes.
- 2026-04-24 18:00 — ADR 0006 napisane i committed. Root CLAUDE.md
  rozszerzony o "Auth model — HARD RULE" section. Memory zapisany
  (`project_auth_model.md`). `project_storage_model.md` zaktualizowany.
- 2026-04-24 18:15 — `launch-plan.md` zaktualizowany: superseded sekcja
  dodana na górze, MOSCOW table + Grading flows + Persistence sekcje
  przepisane, COULD section promotowany Postgres+SSO do MUST.
- 2026-04-24 18:30 — spec napisany:
  [`docs/superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md`](../../superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md).
  Self-review passed (§14 w specu). Task file opened (ten).

## Edge cases / gotchas odkryte podczas pracy

- **Next.js middleware runs on Edge runtime domyślnie** → `node-postgres`
  tam nie działa. Verification HMAC jest pure-JS (Edge-compatible), ALE
  UPSERT usera musi być w Node runtime (server component / route handler).
  Middleware przekazuje `x-user-id` / `x-user-name` jako headers → helper
  `getCurrentUser()` robi UPSERT lazy na pierwszym wywołaniu.
- **Drizzle pg-core GIN indexes** wymagają raw SQL — builder API ich nie
  expose w tej chwili. Workaround: include w initial migration raw, `drizzle-kit generate`
  potem nie wykrywa diffu.
- **Cookie format nie jest jeszcze zweryfikowany z algoacademy.pl** —
  spec zakłada `base64(id).base64(name).hex(hmac)`. Musi być
  potwierdzone przez auth-service-owner ZANIM first deploy z auth
  działa.
- **Anon attempts z localStorage nie są migrowane** do DB — celowe,
  nie mieliśmy ich jak przypisać do user_id. Task-detail page robi
  client-side union (LS + DB) więc userom nie znika historia.
- **Cross-user LS leak na shared device** — jeśli user A zrobi attempts
  w LS → wyloguje → user B zaloguje się na tym samym komputerze,
  hydrate WIDZIAŁ te LS rows jako "pending push" i wysyłał do DB usera B.
  Defense: `ATTEMPTS_OWNER_KEY` w LS trzyma `last_user_id`. Jeśli się
  zmieni (lub nie ma → anon previously), wipe LS PRZED hydratacją.
  W praktyce: single-user-per-device scenario, ale obrona na zewnątrz.
- **Hydrate merge ordering** — DB rows i LS-only rows unioned a potem
  sort by createdAt desc. Bez sortu DB-old + LS-new dało kolejność
  niechronologiczną → task-detail "Twoje próby" pokazywało w złej kolejności.
- **Stripe webhook race vs `/api/payment` pending insert** — jeśli webhook
  `checkout.session.completed` dotrze ZANIM `/api/payment` zdąży wstawić
  pending row (rare ale możliwe przy szybkim test-mode payment + opóźniony
  DB write), UPDATE-only affected 0 rows i status zostawał na `pending`.
  Fix: UPSERT w webhooku (insert z status='completed' / on conflict update).
  Metadane z Stripe Checkout Session (amount_total, currency, product, user_id)
  są dostępne żeby zrekonstruować row gdyby nie istniał.
- **`payments` nie ma `updated_at`** (w odróżnieniu od `users`). Uwaga na
  przyszłość: Drizzle `onConflictDoUpdate` nie może referencować
  `updatedAt: sql\`NOW()\`` — TS error. `completedAt` wystarcza jako tombstone.
- **`is_team` / admin role** wycięte z V1 users table — dopiero gdy
  pierwszy admin feature ships, dodajemy `admins` join-table.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-24: **Cross-domain cookie auth** (nie Auth.js w
  matura-app) — ADR 0006 lock. Matura never does login; algoacademy.pl
  owns identity.
- `[HUMAN]` 2026-04-24: **AI grading login-gated**; anon = self-grade only,
  zero DB footprint. Supersedes 2026-04-24 "anon 3 AI grades/IP" lock.
- `[HUMAN]` 2026-04-24: **Postgres w V1 MUST**, 3 tabele (users, attempts,
  events). Supersedes 2026-04-24 "Backend/DB out of MUST" lock.
- `[HUMAN]` 2026-04-24: **Stripe** jako payment provider (V2; nie blokuje
  V1 schematu).
- `[AGENT]` `users.id TEXT PRIMARY KEY` (nie UUID) — cookie dostarcza
  opaque string, przyjmujemy dowolny format. User said "nie wiem" → default.
- `[AGENT]` **HMAC SHA-256** dla weryfikacji cookie (nie JWT) — user said
  "nie wiem" → default safe. Jeśli algoacademy.pl używa JWT, zmiana jest
  10 linijek w `verifyAuthCookie()`.
- `[AGENT]` **Drizzle ORM** (nie Prisma, nie raw SQL) — portable na
  Postgres, cleaner TypeScript niż Prisma, lżejszy cold start.
- `[AGENT]` **Drizzle Gateway dla admin UI** vs raw psql/pgAdmin — user
  już to ma zdeployowane na `db.algoacademy.pl`, nie dyskutujemy.
- `[AGENT]` **`drizzle-kit generate` + `migrate`** workflow (nie `push`) —
  `push` DROP-uje kolumny bez ostrzeżenia, niebezpieczne na prodzie z
  realnymi danymi. Push tylko jednorazowo na setup, potem migracje.
- `[AGENT]` **`raw_response_text` wywalone** z `attempts.result` — 20-50 KB
  per row dla danych których nikt nie czyta. Potrzebujemy logów grading-call
  → do `events`, nie do attempts.
- `[AGENT]` **`sub_tag` / `difficulty_rating` NIE denormalizowane** na
  attempts — są computed z current task JSON state, frozen-history nie
  ma sensu (Elo używa current, progress używa current).

## Acceptance criteria

- [ ] 3 tabele (users, attempts, events) widoczne w Drizzle Gateway z
      expected indexami.
- [ ] `matura-app/src/db/schema.ts` + `drizzle.config.ts` + `client.ts`
      istnieją, `npx drizzle-kit introspect` zero-diff vs prod.
- [ ] `verifyAuthCookie()` unit-tested (happy path + 3 failure modes).
- [ ] Middleware verifies cookie i przekazuje `x-user-id` / `x-user-name`
      headers.
- [ ] `getCurrentUser()` helper robi idempotent UPSERT na `users`.
- [ ] `/api/grade` 401 + redirect hint gdy brak verified cookie; 200 + DB row gdy jest.
- [ ] `events` logged for `user.upserted`, `grading.requested`, `grading.succeeded`,
      `grading.failed`, `auth.verify_failed` (minimum).
- [ ] Dokploy env vars ustawione: `DATABASE_URL`, `ALGOACADEMY_AUTH_SECRET`,
      `ALGOACADEMY_AUTH_COOKIE_NAME`. Deploy green.
- [ ] Ręczna verification: log do algoacademy.pl, wejdź na matura, oceń
      1 zadanie, sprawdź że attempt + events rows są w Drizzle Gateway.
- [ ] Task browser + self-grade + task detail nadal działają dla anonów
      (bez regresji base layer).
- [ ] Regression Playwright spec covers: (a) anon → "Zaloguj" redirect,
      (b) logged-in → grade → DB.

## Next concrete step (if I walked away right now)

**Najpierw — user musi zreview'ować spec**
(`docs/superpowers/specs/2026-04-24-postgres-oauth-persistence-design.md`).
Zatwierdzenie = GO na writing-plans.

**Gdy user zatwierdzi spec**: wywołać `superpowers:writing-plans` skill
żeby rozpisać implementation plan z checkpointami (per-spec → per-commit).
Plan będzie się kierował sekcją §11 (Rollout plan) w specu jako
backbone.

**ZANIM jakikolwiek kod touching matura-app/src/**: confirm z
algoacademy.pl-side owner że HMAC cookie istnieje + znamy format +
mamy shared secret. Bez tego Step 4 w §11 nie rusza.

## Open questions / needs user input

Z `docs/superpowers/specs/…#13`:

**Blocking pre-implementation:**
- [ ] Czy `algoacademy.pl` main service już ma HMAC-signed cookie
      scoped do `.algoacademy.pl`? Jeśli nie → to praca musi się wydarzyć
      tam NAJPIERW.
- [ ] Dokładny format cookie + HMAC scheme. Spec zakłada
      `base64.base64.hex-sha256`. Potwierdź z ownerami algoacademy.pl auth.
- [ ] Format `DATABASE_URL` dla Dokploy-internal networking (usługa-po-usłudze
      hostname vs public SSL).

**Non-blocking:**
- [ ] Rate-limit keying — per-IP (current) vs per-user (post-login)?
      Spec inherits per-IP, potwierdź OK.
- [ ] Event retention — bez TTL w V1, revisit przy >10M rows?

## Research / sources actually used

- **ADR 0006** — [`docs/adr/0006-cross-domain-shared-cookie-auth.md`](../../adr/0006-cross-domain-shared-cookie-auth.md)
  (written this session).
- **Auth.js docs** — verified Drizzle adapter schema via context7
  (`/websites/authjs_dev`) — confirmed we're NOT using it (cross-domain
  cookie supersedes Auth.js approach), but we checked the default schema
  would have required `users.email UNIQUE + emailVerified + name + image
  + accounts table` + mixed camelCase cols. Zero of those relevant now.
- **Current `matura-app/src/lib/attempts.ts`** — LS schema inspected to
  understand what's migrating (spoiler: nothing migrates from anon LS,
  only logged-in users going forward).
- **Current `matura-app/src/lib/grading.ts`** — `GradingResult` shape
  = what lands in `attempts.result` JSONB.
- **Root `CLAUDE.md`** — documentation-discipline + provenance rules +
  public-page approval gate (none of this touches public content, so
  no gate).
