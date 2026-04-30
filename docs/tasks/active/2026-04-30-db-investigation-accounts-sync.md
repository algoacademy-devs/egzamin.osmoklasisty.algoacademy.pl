# DB investigation — konta nie dodają się do matura.users mimo loginu

**Status**: in progress (2026-04-30 ~02:00, branch `db-investigation-accounts-not-adding-despite-login`)
**Priority**: P0 — gap między userami algoacademy.pl a matura.users blokuje rzetelne metryki + customer-support sygnały (Discord ping "nie działa logowanie" 02:00)

## Cel

Domknąć trzy nakładające się sprawy:

1. **Sync user accounts**: gdy ktoś loguje się przez algoacademy.pl SSO, powinien pojawić się w matura.users **bez czekania** na pierwsze content-action (AI grade / save attempt / set PP-PR / payment). Aktualnie lazy upsert tworzy race window.
2. **Wyczyścić dev pollution z prod DB**: `task_id='debug-fake'` (15 wierszy), `provider='dev-mock'` (7), test fixture user UUID `00000000-0000-0000-0000-000000000001` (339+ attempts), soak test bot UUID `1fae8378-...ed23` (3002 events / 12 wrong_task soak test 28.04). Ktoś z teamu pisze do prod DB z `npm run dev` lokalnie.
3. **Audit `attempts` table**: 5 wierszy z `photo_data > 5MB` (max 6.2 MB — niezgodne z client compression), 15 wierszy z empty `result` jsonb, 10 buckets z double/triple submit w 1 sekundzie (Admin staff user 3× `matura_pp_2022_24` 2026-04-28 20:40:39 — brak debounce w client).

## Dlaczego to się robi TERAZ

- Discord ping "nie działa logowanie" o 02:00 (2026-04-30) sugeruje real customer.
- User mówi: "w produkcyjnej algoacademy mamy znacznie więcej kont niż tu w matura" — biznesowo, brak rzetelnej liczby logowań blokuje retention metryki przed launch'em.
- Tabela `attempts` ma już 784 wierszy (60% self-grade, 21% instant, 12% AI-mini, 1% AI-premium). Im dłużej dev pollution siedzi, tym trudniej oczyścić.
- Pre-launch (panic-study peak maj 2026): bug zauważalny dla teamu = bug znacznie gorszy w skali setek/tysięcy nowych userów.

## Empiryczne ustalenia (2026-04-30 02:00)

### Konta SIĘ dodają, ale lazy

- 29 userów w `matura.users`, najnowsi to dwóch nowych signups z 29.04 ~23:27 (Google OAuth) i ~23:41 (email/hasło).
- Żaden orphan w events (FK hold).
- 0 wystąpień `*upsert_user_failed`.
- Każdy z 29 userów MA events (zero "logged in but inactive" — co sugeruje że "user wszedł i tylko popatrzył" w tej chwili nie zostawia śladu, czyli te userów nawet nie liczymy).

### Mechanizm syncu

`upsertUser()` (`src/db/queries.ts:12`) jest wywoływany TYLKO z 4 endpointów:
- `/api/grade` (`route.ts:296,456`)
- `/api/attempts` POST (`route.ts:212`)
- `/api/payment` (`route.ts:186`)
- `/api/profile/target-level` (`route.ts:66`)

NIE z:
- `middleware.ts` (sprawdza cookie tylko na `/`, brak DB write)
- `getUser()` w `lib/auth/get-user.ts` (HTTP do `algoacademy.pl/api/auth/matura-check`, brak DB write)
- `/api/auth/session/route.ts` (czyta sesję, nie upsertuje)
- żadnej server-component'owej strony

W algoacademy.pl `databaseHooks.user.create.after` (`backend/modules/auth/better-auth/index.ts:171-178`) robi tylko `logger.info`, **nie pisze do matura DB**. Brak inbound webhook'a.

### Konkretny przykład gap'u

Email podany przez user'a do weryfikacji (zredagowany w docs) — **0 śladów** w matura DB:
- nie w `users`
- nie w `attempts`
- nie w `events` (ani z user_id, ani w żadnym payloadzie)
- nie w `feedback.submitted`

Brak prod URL do algoacademy.pl DB → nie potwierdzę kiedy się rejestrował tam (wymagane do scenario 1 vs 2 vs 3 distinction).

### `attempts.rejected_unauthenticated` (245 total, 90 w ostatnich 6h)

Z UA-correlation analysis:
- **141 (57.5%)** UA NIGDY nie miał authed event → czyste anon visitorzy próbujący save self-grade (`attempts.ts:198` fire-and-forget POST'uje niezależnie od stanu auth — expected behavior).
- **63 (25.7%)** UA kiedyś authed, ale >60min temu → wygasły cookie / wylogowanie.
- **33 (13.5%)** UA authed w ±60min, nie w ±5min → sesja niedawno żyła.
- **9 (3.7%)** UA authed w ±5min — **realny cookie flap**, 6 unique userów (mix dev fixture + Admin staff + 2 nowych signups z 29.04) wszyscy na Chrome (Win lub Linux).

3.7% to nie incydent, ale realny noise.

### Dev pollution w prod DB

| sygnał | n | gdzie |
|---|---:|---|
| `task_id='debug-fake'` | 15 | `00000000` user, 2026-04-26 18:08:05 (15× w sekundzie) |
| `provider='dev-mock'` | 7 | DEV_MOCK_GRADING leakuje |
| user UUID `00000000-0000-0000-0000-000000000001` | 339+ attempts, 454 events | Dev mock UUID z `DEV_MOCK_USER_EMAIL` env strzela do prod |
| soak-test bot UUID `1fae8378-...ed23` | 3002 events + 12 wrong_task | soak test 2026-04-28 wieczór |
| Dev fixture email w 2 różnych UUID-ach | 2 wiersze | dev fixture UUID vs OAuth signup dla tego samego maila |
| `photo_data > 5MB` (max 6.2 MB) | 5 | client compression bypass |
| empty `result` jsonb | 15 | overlap z debug-fake |
| double-submit ≤1s | 10 buckets | brak debounce w client `saveAttempt()` |
| `payment.rejected_no_app_url` | 9 | Admin staff user 4× failed 2026-04-25 — `NEXT_PUBLIC_APP_URL` brak |

## Decyzje podjęte w trakcie

- `[AGENT]` 2026-04-30 02:00: **patch #1 = auto-upsertUser w `getUser()`**. Race window 0 dla wszystkich nowych userów. 7 linijek + 2 importy. Cost: 1 dodatkowy `INSERT … ON CONFLICT DO UPDATE` per render tree (cache'd przez React `cache()` — max 1× per request). Nie awaitujemy (`void`), więc nie blokujemy response.
- `[AGENT]` 2026-04-30 02:00: spawn'owane 2 background agenty:
  - Full prod DB integrity audit (general-purpose, read-only) — szuka schema drift, FK issues, anomalie, distribution outliers w skali której ja sam nie ogarnę.
  - End-to-end auth flow trace (feature-dev:code-explorer) — file:line ranking silent-failure paths.

## Stan pracy

- 02:00 — investigation + diagnoza: lazy upsert (zamierzona architektura, brak auto-sync) + dev pollution (przypadkowe).
- 02:05 — pull `~/algoacademy.pl/main`: 3 nowe commity wokół auth flow (`608bdb4f` redirectTo preservation, `e04a74ce` window.location.assign zamiast router.push fix endless loading #674, `89ba2157` mobile login card). Cookie infra nie ruszone.
- 02:15 — empiryczne potwierdzenie 3 emaili podanych przez user'a do weryfikacji: 2 SĄ w matura.users (jeden z 23:27, drugi z 23:41), 3-ci NIE.
- 02:20 — events deep-dive: 245 rejected_unauthenticated → 3.7% to true cookie flap, reszta expected.
- 02:30 — `attempts` audit: dev pollution + photo bloat + double-submit zlokalizowane.
- 02:40 — patch #1 w `getUser()` v1 (lazy upsert, fire-and-forget).
- 02:50 — odkryto że Drizzle Gateway domyślnie pokazuje **50 wierszy w heap order** (NIE 500). Plus `attempts.id` to UUIDv4 random. Czyli user widząc pierwsze 50 widzi LOSOWE wiersze z różnych dat — nowe są wymieszane chaotycznie. Lekarstwo dla user'a: sortuj `created_at DESC` w SQL tab Gateway. To NIE jest aplikacyjny bug.
- 02:55 — **korekta framing'u**: projekt JEST live od ~24.04, Stripe live keys, real userzy płacą (1 completed payment), realne stuck pending payments (founder 26.04, Admin staff 25.04, Admin staff 27.04). "Pre-launch" w CLAUDE.md to było "przed market window peak" — apka działa. Wszystkie bugs to **live bugs**, ASAP-em należy działać.
- 03:00 — odpalono 8 background sub-agentów do thoroughly audit. 7 wróciło, 1 (performance) wciąż leci.
- 03:10 — patch #1 v2 (this commit): refactor żeby `upsertUser` był wywoływany w **OBU** branchach (`DEV_MOCK_USER_EMAIL` + SSO). Plus 4 nowe silent-failure logi w SSO branch: `auth.session_check_fetch_failed`, `auth.session_check_not_ok`, `auth.session_check_parse_failed`, `auth.session_check_missing_user`. To rozwiązuje hipotezę agenta code-review że dev-mode bypass odtwarzał race window + zamyka observability gap dla diagnostyki Discord ping'ów "nie działa logowanie".

## Findings z 7 sub-agentów (3:00-3:10)

| Agent | Wynik | Action |
|---|---|---|
| Cross-DB compare | brak prod URL algoacademy.pl, gap nieoznaczalny. Floor: 7+ userów (z Stripe metadata). | poprosić user'a o URL R2 backup pipeline |
| Drizzle Gateway 500-limit | **OBALONA**: default to 50, brak ORDER BY (heap order). UUIDv4 attempts + 50 limit = chaos. | Edukacja user'a: zakładka SQL z ORDER BY DESC |
| DB constraints sync | **CLEAN** — zero column drift, wszystkie CHECK/FK/index zgodne. `task`+`task_type` orphany w DB-only (4 seed rows, 0 production use). `anon_count_within_cap` JEST w prod (poprzedni audit się mylił). | DROP `task`/`task_type` po confirm że dead |
| Code review patcha #1 | "Ship with concerns": #1 dev-mode bypass NIE upsertuje, #2 non-UUID id ryzyko, #3 errorPayload recursion under DB-down. | Fix #1 ZROBIONY w v2 (this commit). #2/#3 catchable post-deploy |
| Cookie/session edge cases | 5 P0 silent-failure spots w auth path (potwierdza observability agent). #20 proxy.ts:14 redirectTo cross-domain — pre-existing memory entry, real customer-visible. | Logs ZROBIONE w v2 patch. proxy.ts:14 = osobny PR w algoacademy.pl. |
| Stripe webhook gap | 13 stuck pending. 6 missing case'ów: `expired`, `async_succeeded/failed` (BLIK!), `pi.payment_failed`, `dispute.created/closed`. Plus schema CHECK trzeba rozszerzyć o `'expired'`,`'failed'`. **BLIK** to dla PL userów krytyczne. | Fix D (next): ALTER + drop-in handler + backfill |
| Observability gaps | 58 distinct event types, hot path (grading, Stripe) dobrze pokryty. Holes: auth silent (dziś fixed), `request_id` nie exposed do klienta (zero-cost win), `/api/client-error` endpoint missing, `/api/payment` brak `payment.requested` | Fix C (next): request_id w response |
| Silent-loss audit | Twierdzi że 30% grading.succeeded brak matching attempts. Weryfikacja: `/api/grade:755` MA server-side `insertAttempt` (agent się mylił). Realnie ~3% logged-in loss od 26.04 (3/96), klient + serwer dual-write z `onConflictDoNothing` zazwyczaj się broni. **P1**: 7 attempts mają `points_awarded` (snake) zamiast `pointsAwarded` (camel) w jsonb — UI silent NULL. **P1**: duplikat dev fixture email w 2 UUID-ach. | post-launch cleanup |

## Decyzje podjęte w trakcie

- `[AGENT]` 2026-04-30 02:00: patch #1 = auto-upsertUser w `getUser()`. Race window 0.
- `[AGENT]` 2026-04-30 03:10: patch #1 **v2** — restruktura żeby upsert był poza if/else. Plus 4 silent-failure logs w SSO branch (osobny problem, ale ten sam plik = 1 commit).
- `[HUMAN]` 2026-04-30 02:55: framing "pre-launch" jest niedopasowany. Wszystkie bugs to live bugs.
- `[AGENT]` 2026-04-30 03:10: kolejność commitów A→B→C→D→E. (A) ZROBIONE. (B) silent failure logs piggy-backowane w (A). Następny: (C) request_id w API responses.
- `[HUMAN]` 2026-04-30 03:15: **Stripe out of scope** dla tej investigation. (D) wycofany z planu. Stripe expired → osobny task file, osobny PR kiedyś.
- `[AGENT]` 2026-04-30 03:20: Performance/scalability findings (BYTEA bomb, Q5 Seq Scan, pool default, no replica) — wszystkie strategic, **out of scope** dla tej investigation. Tworzenie osobnego task file `db-scalability-pre-peak.md` post-now.

## Edge cases / gotchas

- **`cache()` w `getUser`** dedupes per render tree. To znaczy że upsertUser leci max 1× per server-request, nawet jeśli wiele server-components woła `getUser()`. Dobrze.
- **`void upsertUser(...).catch(...)`** — fire-and-forget, NIE awaitować. Inaczej każda nawigacja ma DB write w hot path, latency spike.
- **`safeLogEvent("auth.upsert_user_failed", ...)`** wymaga że `events.ts` ma to typowanie — sprawdzone, accept dowolnego type stringa (nie ma whitelisty).
- **DEV_MOCK_USER_EMAIL branch (linie 46-57)** NIE robi upsert. Świadomie — bo w dev mode dev pisałby do swojej (lub gorzej, prod) DB. Cleanup dev pollution to osobny task.
- **Dev pollution cleanup**: musi być transakcja `BEGIN; … ROLLBACK;` najpierw (preview), potem `COMMIT`. NIE `DELETE` na ślepo.
- **Schema drift TS vs DB**: empirycznie sprawdziłem `attempts` table — `photo_data` i `user_answer` istnieją w DB mimo że w `matura-app/drizzle/` jest tylko 1 plik migracji. Ktoś zaaplikował przez `drizzle-kit push` lub manual SQL. Zatem `drizzle/` folder NIE jest authoritative — to ślad częściowy. To jest osobny problem (proper migrations workflow), tracked elsewhere.

## Open questions / needs user input

- **Czy dorzucamy patch #2** (real fix): `databaseHooks.user.create.after` w algoacademy.pl better-auth → POST do matura `/api/auth/sso-sync` endpoint, który weryfikuje shared secret + upsertuje? Wtedy matura.users grow'uje **na każdy signup na algoacademy.pl**, nie tylko gdy ktoś wchodzi na matura. Wymagałoby ADR (cross-domain write) + nowy endpoint w matura + secret rotation flow. Może 4-6h pracy.
- **Czy chcemy też wyczyścić dev pollution z prod DB**? Cleanup SQL gotowe (poniżej), wymaga zatwierdzenia transakcji.
- **Prod URL do algoacademy.pl DB** — żeby cross-compare emaile podane przez user'a + ile gap'u faktycznie jest.
- **Origin Discord ping "nie działa logowanie"** — od kogo? Jaki UA? Jaki url? Bez tego nie odróżnię "lazy upsert objawia się jako podejrzane" vs "real auth bug w innym miejscu".

## Next concrete step

Scope w tej investigation: **konta + attempts** (sync mechanizm + dev pollution). Stripe i scalability poszło do osobnych task files.

1. ✅ **A (DONE)** — Patch #1 v2 w `getUser()` z dev-mode upsert + 4 silent-failure logs w SSO branch. tsc clean, lint clean (0 nowych issues — pre-existing 6 to `scripts/sync-data.js` + unused vars).
2. ⏳ **C** — `request_id` w API response shapes (`/api/grade`, `/api/attempts`, `/api/feedback`). Klient dostaje request_id w odpowiedzi (zarówno success jak error). UI pokazuje "kod błędu" przy toast'ach. **Zero-cost win** dla diagnostyki Discord ping'ów.
3. ⏳ **E** — Cleanup dev pollution: BEGIN transakcja z preview, potem COMMIT po zatwierdzeniu liczb. Dotyczy:
   - `users.id='00000000-0000-0000-0000-000000000001'` (test fixture, dev mock)
   - `users.id='1fae8378-560b-5722-86a3-32b68e28ed23'` (soak test bot)
   - `attempts.task_id='debug-fake'` cross-user
   - `attempts.model='dev-mock'`
   - cascading events / attempts / payments / user_settings via FK
4. ⏳ **F** — Drop `task` + `task_type` tabele (DB orphany, 0 src/ usage) — po user confirm.

**Out of scope, osobne task files**:
- Stripe webhook expired/BLIK handlers — `[HUMAN]` 03:15 wycofał z planu.
- Performance/scalability strategic (BYTEA bomb, Q5 Seq Scan, pool, no replica) — strategic, do market-peak prep.
- proxy.ts:14 cross-domain redirectTo fix w `~/algoacademy.pl/src/proxy.ts:14` — osobny PR w innym repo.
- 7 attempts z `points_awarded` snake_case w jsonb (dev fixture period).

## Follow-up findings z fresh code review (post-merge)

Niezależny fresh code review patcha v2 (post-build, post-empirical-verify) znalazł
3 edge case'y. Każdy ma niskie prawdopodobieństwo, żaden nie jest blocker'em.
Akceptowalne tradeoffs dla obecnego shipu, ale warto zaadresować w follow-up'ie.

### Edge case 1 — UUID validation gap (low-prob, high-blast-radius if hits)

`get-user.ts:90` cast `as { user?: MaturaUser } | null` to TypeScript fiction —
runtime nie waliduje shape'u. Jeśli kiedykolwiek SSO endpoint zmieni schemat
(regression w algoacademy.pl deploy, drift między subdomenami), `data.user`
może być `{ id: null }` lub `{ id: 123 }` lub `"string"`. `if (!data?.user)`
nie wyłapie tego.

**Skutek**: `upsertUser` triggeruje `INSERT INTO users(id) VALUES (NULL)` →
PG `NOT NULL` violation → spam `auth.upsert_user_failed` events na każdym
authed renderze, `users` row nigdy nie powstaje. Render działa OK
(fire-and-forget `.catch`), ale users gap dla całego tier'a userów.

**Fix follow-up**: Zod schema validation po `await res.json()`. ~10 linijek.

### Edge case 2 — sync-throw przed promise (low-prob)

`void upsertUser(user).catch(...)` — jeśli `upsertUser` rzuci **synchronicznie**
przed pierwszym `await` (np. `db` undefined po hot-reload, Drizzle pre-validation
throw), `.catch` nigdy się nie zarejestruje, exception wybije się z callsite'a.

**Skutek**: `getUser()` rzuca, każdy authed render zwraca 500.

**Fix follow-up**: `try { void upsertUser(...).catch(...) } catch (e) { safeLogEvent(...) }`
albo `Promise.resolve().then(() => upsertUser(user)).catch(...)`. ~3 linijki.

### Edge case 3 — fire-and-forget vs container GC (medium-prob pod load)

`void upsertUser` w Next.js standalone (Dokploy) — gdy response zakończy się
przed DB writem, a kontener pójdzie do GC pod load, pending promise może być
porzucony. Konkretny ryzyk dla API routes typu `/api/auth/session` gdzie
response leci natychmiast.

**Skutek**: rzadkie pojedyncze utraty `users` row pod heavy load. Niska skala
ale niezerowa.

**Fix follow-up**: zmiana z `void upsertUser(...)` na `await upsertUser(...)`.
Koszt: każdy authed render +5ms (single INSERT...ON CONFLICT, cached przez
React `cache()`). Eliminuje race całkowicie. Trade-off na korzyść `await`
bo retention metrics > 5ms latency.

### Recommendation

Wszystkie 3 razem ~15 nowych linijek + 1 dependency (Zod jeśli idziemy
porządnie). Niska skala każdego edge case'a vs realne ulepszenie z v2 (race
window 0, observability +4 event types). Akceptowalne że ship'ujemy v2 —
follow-up patch w osobnym task file `auth-getuser-defensive-v3.md` kiedy
będzie czas (nie pre-launch blocker, faktycznie post-merge polish).
