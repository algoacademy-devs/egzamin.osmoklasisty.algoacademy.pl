---
id: 2026-04-26-fix-middleware-redirect-origin
status: done
priority: P0
created: 2026-04-26
updated: 2026-04-26 (deploy verified end-to-end)
shipped-commit: fb7ff5c
shipped-merge: b0de808
blocks: []
blocked-by: []
owner: devs@
---

# Fix: middleware ships internal Docker bind in `redirectTo` — login fails for protected routes

## Cel
Po kliknięciu "Zaloguj się" z dowolnej chronionej trasy
(`/zadania`, `/progress`, `/task/*`, `/solve/*`) user wraca z powrotem
na tę trasę zamiast lądować na `algoacademy.pl/app`. Mierzalne:
`curl -sI https://matura.algoacademy.pl/zadania | grep location`
zwraca `redirectTo=https://matura.algoacademy.pl/zadania`, nie
`redirectTo=https://0.0.0.0:3000/zadania`.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Bug objawia się 100% — każdy logged-out user, który kliknie zaloguj
z głębi aplikacji (np. ze share'owanego linku do zadania,
z `/progress`, z paska adresu) ląduje na `algoacademy.pl/app` zamiast
wrócić tam, gdzie chciał. To trust-killer w panic-study window
(majowa matura 2026): student dostaje link do zadania od kolegi,
klika, loguje się, traci kontekst → frustracja → odpada.
Ship-blocker, nie nice-to-have.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-26 00:30 — User zgłosił: `/` + login działa, `/zadania` + login → ląduje na `algoacademy.pl/app`. Zacząłem Phase 1 root-cause.
- 2026-04-26 00:35 — Memory `project_post_login_redirect_bug.md` typowała `~/algoacademy.pl/src/proxy.ts:9-14` (PR #664). Read kodu obu repo: branch `pathname.startsWith('/auth/') && user.isLoggedIn` faktycznie hardkoduje redirect do `/app` ignorując `redirectTo`/`callbackUrl`. ALE — to drugi reżim, nie ten objaw.
- 2026-04-26 00:40 — MCP Playwright + curl: 4 chronione trasy (`/zadania`, `/progress`, `/task/*`, `/solve/*`) wszystkie emitują `Location: https://www.algoacademy.pl/auth/login?redirectTo=https%3A%2F%2F0.0.0.0%3A3000%2F<path>`. Internal Docker bind leakuje do public redirectTo. `auth-urls.ts` na statycznym landingu (`/`) nie ma tego buga, bo używa `MATURA_ORIGIN` env bezpośrednio.
- 2026-04-26 00:42 — Root cause potwierdzony: `matura-app/src/middleware.ts:163` używał `request.nextUrl.href`, który w Next.js standalone w Dokploy zwraca host kontenera (`0.0.0.0:3000`), nie publiczny.
- 2026-04-26 00:48 — Apply fix: `redirectTo` → `${MATURA_ORIGIN}${pathname}${request.nextUrl.search}`. Komentarz inline (workaround for specific bug, justified per CLAUDE.md).
- 2026-04-26 00:50 — Resync.sh ruszony w tle (node_modules / .venv brakowały po fresh worktree). Następnie tsc + lint + build + lokalna weryfikacja curl.
- 2026-04-26 00:53 — Verification green w lokalnym devie. `MATURA_ORIGIN=https://sentinel.test DEV_MOCK_USER_EMAIL= npm run dev`, anon curl 4 trasy: `/zadania`, `/progress`, `/task/[id]?foo=bar`, `/`. Wszędzie `Location` header zawiera `redirectTo=https%3A%2F%2Fsentinel.test%2F<path>` z query stringiem zachowanym. `/` (PUBLIC_PATH) zwraca 200 bez redirectu — zachowanie nienaruszone.
- 2026-04-26 01:05 — User zwrócił uwagę: po fixie w devie bez sentinela `MATURA_ORIGIN` default w kodzie był na prod (`matura.algoacademy.pl`), więc dev bez `.env.local` emitowałby `redirectTo=https://matura.algoacademy.pl/...` zamiast `localhost:3001`. Praktycznie nie objawia się (DEV_MOCK_USER_EMAIL i tak skipuje branch), ale brzydkie. Fix #2: NODE_ENV-aware default w `middleware.ts:11-19` + symetrycznie `auth-urls.ts:1-9`. Zaktualizowany komentarz w `.env.local.example:50-53`. Re-curl bez sentinela: `/zadania` → `redirectTo=http://localhost:3001/zadania` ✓, `/task/...?bar=baz` → `redirectTo=http://localhost:3001/task/...?bar=baz` ✓ (query zachowane). Prod kontrolnie nadal `0.0.0.0:3000` (fix nie zdeployowany). tsc + lint zielone po obu zmianach.
- 2026-04-26 01:25 — Branch przemianowany z `fix/middleware-redirect-origin` (programmer-perspective) na `fix/login-redirect-from-zadania` (user-symptom-perspective). Commit subject też zmieniony: `fix(app): login bug on /zadania (sent user to /app instead of back)`. Stary remote branch usunięty, nowy push z amended commit `fb7ff5c`. Pre-commit hooks ponownie zielone.
- 2026-04-26 01:30 — User zmergeował PR #12 na main (merge commit `b0de808`). Dokploy auto-redeploy zakończony. Curl prod 7/7 zielone: `/zadania`, `/progress`, `/task/[id]`, `/solve/[id]`, `/profil`, `/task/[id]?foo=bar` (query roundtrip), `/` (PUBLIC 200). Wszystko teraz emituje `redirectTo=https://matura.algoacademy.pl/<path>`, żadnego `0.0.0.0:3000`. User potwierdził też manual round-trip post-login ("dziala") — login z chronionych tras zwraca user'a tam gdzie kliknął, nie na `algoacademy.pl/app`. Bug zamknięty end-to-end.

## Edge cases / gotchas odkryte podczas pracy

- **`request.nextUrl.href` ≠ public URL w Dokploy.** Next.js
  standalone w kontenerze widzi `host` header tak jak go dostarcza
  Traefik. W naszym setupie albo Traefik nie forwarduje `Host:
  matura.algoacademy.pl`, albo Next standalone go ignoruje na rzecz
  `HOSTNAME` env (`0.0.0.0`). Skutek: każdy `request.nextUrl.*` w
  middleware jest skażony. Reguła obronna: w Dokploy/standalone
  **NIGDY nie ufać `request.nextUrl.href` / `nextUrl.host` do
  konstruowania publicznych URL-i** — używać `MATURA_ORIGIN` env
  jako single source of truth.
- **Asymetria A vs B**: `PUBLIC_PATHS = {"/"}`. Na `/` middleware
  nigdy nie idzie ścieżką `redirectTo`, więc statyczny przycisk
  `<a href={buildLoginUrl()}>` z `auth-urls.ts:11-12` (poprawne
  użycie `MATURA_ORIGIN`) zawsze zwracał dobry URL. Wszystkie inne
  trasy szły przez middleware → bug.
- **Bug #2 nadal może istnieć w `~/algoacademy.pl/src/proxy.ts:9-14`**
  — gdy zalogowany user ponownie trafi na `/auth/login` (np. przez
  refresh strony login po ustawieniu cookie), proxy hardkoduje
  redirect na `/app` bez patrzenia na `redirectTo`/`callbackUrl`.
  Nie zweryfikowane runtime'owo — Playwright bez credentiali nie
  zaloguje się. Po deployu fix #1 monitorować, czy ktoś dalej zgłasza
  podobne objawy. Jeżeli tak — fix w drugim repo per memory
  `project_post_login_redirect_bug.md`.

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` — komentarz inline 4-liniowy w `middleware.ts:163-166`
  zostaje (justified per CLAUDE.md "comments only when WHY is
  non-obvious; workaround for specific bug"). Bez tego komentarza
  następny agent prawdopodobnie próbuje z powrotem `request.nextUrl.href`
  jako "cleaner".
- `[AGENT]` — fix lokalny w tym worktree (halved-barbecue), po
  weryfikacji wnioski → user decyduje czy cherry-pick na main +
  redeploy, czy merge brancha.

## Acceptance criteria

- [x] `middleware.ts:163` używa `MATURA_ORIGIN` zamiast `request.nextUrl.href`
- [x] `npx tsc --noEmit` — green
- [x] `npm run lint` — green (3 warningi pre-existing w `solve-task-shell.tsx`, niepowiązane)
- [x] `npm run build` — green (1098 stron wygenerowanych)
- [x] Lokalna weryfikacja: dev server + curl `/zadania` z anon (DEV_MOCK_USER_EMAIL puste) → Location header zawiera `redirectTo=<MATURA_ORIGIN>/zadania`
- [x] Po deployu na prod: `curl -sI https://matura.algoacademy.pl/zadania | grep location` zwraca `redirectTo=https%3A%2F%2Fmatura.algoacademy.pl%2Fzadania` ✓ (verified 2026-04-26 ok. 01:30)
- [x] Po deployu: ręczny test loginu z `/zadania` → ląduje z powrotem na `/zadania`, nie `algoacademy.pl/app` ✓ (user-confirmed 2026-04-26)

## Next concrete step (if I walked away right now)

Czeka na zakończenie `bash scripts/resync.sh` (background ID `bs123z2og`).
Po nim: `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`.
Jeśli green → uruchomić `npm run dev` lokalnie z **DEV_MOCK_USER_EMAIL
puste/usunięte z `.env.local`** + `MATURA_ORIGIN=https://example.test`,
curl `http://localhost:3001/zadania`, sprawdzić że `Location` ma
`redirectTo=https://example.test/zadania` (nie `localhost:3001`).
Jeśli green → zaproponować user'owi: cherry-pick na `main` + redeploy
Dokploy. Jeśli red → wrócić do Phase 1 (alternatywne hipotezy:
może `MATURA_ORIGIN` nie ustawione w Dokploy env? — wtedy fallback
default w kodzie też ratuje, ale warto zweryfikować w panelu).

## Open questions / needs user input

- Po deployu i potwierdzeniu fixu: czy też naprawić bug #2 w
  `~/algoacademy.pl/src/proxy.ts:9-14` (logged-in `/auth/*` branch
  ignoruje `redirectTo`/`callbackUrl`)? Po fix #1 prawdopodobnie nie
  triggeruje się w praktyce, ale to ukryta mina w kodzie www.

## Research / sources actually used

- Phase 1 evidence: 4× curl `https://matura.algoacademy.pl/{zadania,progress,task/...,solve/...}`
  → wszystkie emitują `redirectTo=https://0.0.0.0:3000/<path>`
- Phase 1 evidence: `https://matura.algoacademy.pl/` snapshot w MCP
  Playwright → `Zaloguj` href = `…?redirectTo=https%3A%2F%2Fmatura.algoacademy.pl`
  (poprawnie, bo `auth-urls.ts` używa `MATURA_ORIGIN`)
- Code read: `matura-app/src/lib/auth/auth-urls.ts`,
  `matura-app/src/middleware.ts`, `matura-app/src/app/page.tsx`,
  `~/algoacademy.pl/src/proxy.ts`
- Memory: `project_post_login_redirect_bug.md` (proved incomplete:
  pointed to proxy.ts as primary cause; actual primary cause is in
  matura middleware. Memory's bug #2 hypothesis remains plausible
  but not the user-reported symptom.)
