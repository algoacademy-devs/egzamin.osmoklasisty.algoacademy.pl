---
id: 2026-04-23-feedback-widget
status: done
priority: P1
created: 2026-04-23
updated: 2026-04-23 16:45
blocks: [launch-week-iteration-loop]
blocked-by: []
owner: —
commits: [51d0f46, 705c40e]
---

# Feedback widget — persistent bottom-right button → Discord webhook

## Cel
Na każdej stronie `matura-app` (desktop + mobile) widoczna mała ikonka bottom-right.
Kliknięcie otwiera modal z textareą + opcjonalnym polem email. Wysłany feedback
leci jako structured embed na wewnętrzny kanał Discord z auto-załapanym kontekstem
(aktualna strona, breadcrumb ostatnich 5 stron, urządzenie, viewport, anonymous
session ID). Ship'owalne solo, bez zależności od Sentry / Dokploy / OpenRouter.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Launch window = maj 2026. Po launchu pierwsze 2-4 tygodnie to okno kiedy users
pokazują nam co JEST ZEPSUTE w UI / flow / copy — a my nie mamy innego sposobu
żeby się o tym dowiedzieć. Bez widgetu:

- Frustrowany user wychodzi cicho ("to głupie") i nigdy nie wraca. Zero sygnału.
- Nasz jedyny kanał to email `kontakt@...` — wymaga że user (a) przeżyje frustrację,
  (b) znajdzie gdzie pisać, (c) przełączy appkę, (d) potrafi zwerbalizować kontekst.
  W praktyce capture rate = ~0%.
- Grading-specific feedback (thumb 👍/👎, `user-feedback-strategy.md` §3.1) nie
  pokrywa feedbacku o interfejsie, copy, filterach, onboardingu. To osobny wątek.

Widget rozwiązuje to pragmatycznie: **łap feedback w momencie wkurzenia, z
kontekstem którego user sam by nie podał**. "Byłem na zadaniu jakimś... z kratki
geometrii... po Oceń zdjęcie czekałem 20s i się zawiesiło" → z breadcrumba widać
dokładnie które zadanie, którą ścieżką, co kliknął, jaki viewport. Jedna
wiadomość = actionable bugfix zamiast długiego back-and-forth.

Pre-launch P1 (nie P0) — launch może ship'ować bez widgetu w teorii (email jest),
ale w praktyce "naprawiaj na bieżąco przez email-only w pierwszym tygodniu" = lose
condition. User explicitly flagged ASAP 2026-04-23. Upgrade §3.2
(`user-feedback-strategy.md`) z 🟢 COULD post-launch → 🔴 MUST pre-launch.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-23 14:00 — task file utworzony. Brainstorm z userem zakończony,
  direction: custom build (nie SaaS), scope minimal (breadcrumb tak, click
  tracking nie), grading-specific (§3.1) odroczone do osobnego tasku.
- 2026-04-23 14:30 — user wkleił full reference-code spec. Vs pierwszy szkic
  dodaje: (1) 3 kategorie bug/idea/other z default "other", (2) popover ~360px
  zamiast full modal, (3) Discord embed ma per-category emoji + color, (4)
  breadcrumb jako `string[]` nie `{path, at}[]`, (5) viewport jako
  `{w, h}` object, (6) split `BreadcrumbTracker` komponent osobno od widgetu.
  User explicitly zwolnił z `writing-plans` phase → koduję bezpośrednio.
- 2026-04-23 14:35 — napisane: `session-id.ts` (localStorage + memory
  fallback dla private mode), `breadcrumb.ts` (pierwotna wersja z
  `{path, at}` — do przepisania na string[] per spec), `route.ts` (POST
  handler — do przepisania pod category field + string[] breadcrumb).
- 2026-04-23 14:45 — re-aligned z user-spec: `breadcrumb.ts` przepisane
  na `string[]` + exposed `useBreadcrumbTracker()` hook + `getBreadcrumb()`
  getter; `route.ts` przepisany pod `{message, category, email?, pathname,
  breadcrumb: string[], viewport: {w,h}, userAgent, sessionId, timestamp}`
  payload + per-category Discord embed color (bug=red, idea=orange,
  other=green); utworzone `components/feedback/breadcrumb-tracker.tsx`
  (client wrapper renderujący null), `components/feedback/feedback-widget.tsx`
  (główny UI: trigger button + popover + radio-group kategorie + textarea
  z licznikiem + email + submit + toast success + inline error).
- 2026-04-23 14:55 — layout.tsx zamontowany: `<BreadcrumbTracker />` +
  `<FeedbackWidget />` **poza** auth-ternary (`{user ? shell : children}`)
  żeby widget był widoczny na landing + authenticated app.
- 2026-04-23 15:30 — end-to-end działający test na user-dev-serverze:
  `POST /api/feedback 200 in 1466ms` — widget → route → Discord embed dotarł
  do kanału. Potrzeba było 2× iteracji żeby user wkleił właściwy (post-rotacji)
  webhook URL; 401 "Invalid Webhook Token" diagnozowane przez direct `curl`
  bez ekspozycji URL-a do agent-context.
- 2026-04-23 15:45 — user feedback v1: (1) ikona niewidoczna/nieintuicyjna,
  (2) brak identyfikacji "kto" (session UUID nieczytelny, nie widać że
  2 feedbacki to ta sama osoba), (3) potrzeba więcej passive context
  (bez bólu user-a). **Iteracja v2:**
  - NEW `src/lib/feedback/identity.ts` — `getFriendlyHandle(sessionId)`
    deterministyczny emoji+4hex ("🦊 a4f2"), + localStorage persist dla
    opcjonalnego nickname + email
  - NEW `src/lib/feedback/identity.test.ts` — pure-fn vitest dla handle
    (determinizm, shape, distribution, collision probability, empty fallback)
  - NEW `src/lib/feedback/session-context.ts` — `getPassiveContext()` zbiera:
    locale, timezone, connection (effectiveType + downlink + saveData),
    screen (w×h + DPR), referrer, docTitle, sessionDurationSec, attemptCount
    (z istniejącego localStorage `matura:grading-attempts:v1`), recentErrors
    (z `window.onerror` + `unhandledrejection` listeners, buffer 5×200chars)
  - EDIT `src/components/feedback/breadcrumb-tracker.tsx` — dodane
    `installErrorCapture()` (jeden mount-point dla breadcrumb + error buffer)
  - EDIT `src/components/feedback/feedback-widget.tsx` — nowy button
    (info-blue pill "💬 Daj znać", nie ikonka-kropka), nickname input +
    email persist w localStorage, popover footer pokazuje friendly handle
    ("Wysyłasz jako 🦊 a4f2"), message+category reset po submit a
    nickname+email persist
  - TODO `src/app/api/feedback/route.ts` — akceptacja nowych pól payload,
    bogaty Discord embed (handle, nickname, locale+tz, connection, screen,
    session duration, attempt count, recent errors).

## Edge cases v2

- **"Info blue" (#1cb0f6) użyty na button-ie zamiast accent-green.** globals.css
  ma `--color-info` explicitly oznaczone jako "reserved for future Playful,
  not yet consumed" — idealny kandydat (widoczny, ale nie kradnie zielonego
  CTA primary-action-color).
- **Gender problem w Polish adjective+animal handle** — zrezygnowane. Użyte
  tylko emoji + 4-hex (`🦊 a4f2`), bo "Wesoła Lis" vs "Wesoły Sowa" = syntax
  error gramatyczny, a per-animal gender table = scope-bloat dla MVP.
- **Discord embed field size limits:** 1024 chars per field, 25 pól per embed.
  Rozbijamy passive context na kilka fields żeby nie przekroczyć limitu
  pojedynczego. Error messages truncate na 200 chars (łącznie 5×200=1000 = 1 field).
- **Nickname field persist = form state survives session close.** Jeśli user
  dzieli laptop z rodzeństwem, nickname pokaże się wpisany. Akceptowalny
  trade-off dla MVP (alternatywa: per-session reset, gorszy UX dla zwykłego
  user-a który jest sam).
- 2026-04-23 15:55 — **user v3 tweaks** (approved inline w chat-cie, public-page
  gate satisfied): button label `Daj znać` → `Feedback`, default kategoria
  `other` → `bug` (z `bug` na czele listy kategorii to lepszy default bo
  większość feedbacków na wczesnym etapie = bug reports). Post-submit reset
  kategorii też idzie na `bug`.
- 2026-04-23 16:15 — shipped na prod (commit `51d0f46`, push do main). Prod test
  z landing page ujawnił **middleware-auth bug**: `/api/feedback` był łapany
  przez middleware auth-gate → POST bez cookie redirectował do `/login` (307).
  Na authenticated stronach (gdzie user testował wcześniej) działało bo cookie
  było setnięte. **Fix:** `matura-app/src/middleware.ts` — dodany `PUBLIC_API_PREFIXES`
  z `/api/feedback` który middleware przepuszcza niezależnie od auth state.
  `/api/grade` zostaje auth-gated (freemium quota = account-bound).
- 2026-04-23 16:15 — **pending na prod:** `DISCORD_WEBHOOK_URL` env var na
  Dokploy. Project-level Environment ma 1 zmienną (user dodał), ale: (a) jeśli
  Dokploy jest typu Docker Compose — env wymaga `env_file` w compose (Dokploy
  GitHub issue znany od 08/2024), (b) jeśli Dockerfile — wystarczy restart
  kontenera. User ma ograniczone perms (Viewer?), nie widzi restart buttona.
  Escalation-path: admin robi restart albo user dostaje Editor role.
- 2026-04-23 16:45 — **✅ SHIPPED end-to-end.** User znalazł service-level
  Environment (service `maturaalgoacademypl-appprimary-zdchj3` → Environment
  tab), wpisał `DISCORD_WEBHOOK_URL=...` bezpośrednio (nie `${{project.X}}`),
  zredeployował kontener. External curl z agent terminala: `POST
  https://matura.algoacademy.pl/api/feedback` → `{"ok":true}` / 200. Discord
  embed dotarł na kanał feedbacku.
- 2026-04-24 — **CEO-driven UI polish (iteracja v4).** `[HUMAN]` CEO flagged
  w chat-cie: (1) trigger "Feedback" po angielsku, (2) 3 kategorie +
  nickname = zbyt dużo pól dla jednego prostego "daj znać". Zmiany:
  - Trigger pill `Feedback` → `Daj znać` (pił compact, polski).
  - Popover header `Powiedz nam co myślisz` → `Daj znać co myślisz`
    (exact CEO wording).
  - aria-label `Feedback` / `Zamknij feedback` → `Daj znać co myślisz` /
    `Zamknij`.
  - **Removed** 3-category radio group (bug/pomysł/inne). Client zawsze
    wysyła `category: "other"` żeby nie zmieniać API contract — backend
    emoji/color dla "other" (💬 zielony) jest tym którego chcemy dla
    każdego feedbacku.
  - **Removed** nickname input — friendly handle (`🦊 a4f2`) i tak
    identyfikuje osobę bez wpisywania. Email zostaje (opcjonalny,
    żebyśmy mogli odpisać).
  - Placeholder `Pisz co chcesz` → `Napisz co myślisz — każda uwaga nam
    pomaga.` (CEO follow-up w chat-cie: "cos tak ladnie do usera
    siezwracac i milo" — cieplej, wartość uwagi uznana).
  - GDPR-notka skrócona bo mniej pól do tłumaczenia.
  - Discord embed label `Feedback` → `Daj znać` (PL konsystencja
    internal channel).
  - Cleanup: `readStoredNickname` / `writeStoredNickname` import usunięty,
    `Category` type + `CATEGORIES` const usunięte, `category` state
    usunięty.
- 2026-04-24 — **CEO follow-up v4.1:** pill label `Daj znać` → `Daj znać
  co myślisz` (pełna fraza, matchuje aria-label + popover header).
  `text-sm` → `text-xs` na buttonie — "minimalnie zmniejszyć tekst" żeby
  dłuższa fraza nie zajmowała za dużo bottom-right real-estate na mobile.
- 2026-04-24 — **CEO follow-up v4.2:** placeholder "Napisz co myślisz —
  każda uwaga nam pomaga." → "Błędy, coś nieintuicyjnego, coś byś
  zmienił? Przeczytamy i przemyślimy! :)". CEO: stare brzmiało "ridiculous"
  (AI-generic); nowe primuje konkretny feedback (błędy, nieintuicyjne UX,
  sugestie zmian) i zmniejsza dystans (`:)` + "przemyślimy" = humanness
  signal).
- 2026-04-24 — **CEO follow-up v4.3:** usunięty cały disclosure paragraph
  ("Wysyłamy też aktualną stronę i urządzenie — bez danych osobowych.
  Wysyłasz jako 🐻 3b81.") — CEO: niepotrzebny noise dla usera. Friendly
  handle dalej jest computowany server-side w `/api/feedback/route.ts`
  (`getFriendlyHandle(p.sessionId)`) i trafia do Discord embed, więc ops
  nadal grupuje feedback po osobie. Client-side tylko ukryty — usunięte:
  `handle` state, `setHandle` hydration, `getFriendlyHandle` import.
  Privacy trade-off: pathname/viewport/UA nadal wysyłane, ale bez
  wzmianki w UI. Żadne z tego nie jest PII w sensie GDPR (żadnej nazwy,
  maila bez wpisania, zawartości formy) — defensywne. Follow-up: legal
  line w footer/ToS kiedy ToS powstanie, nie w popoverze.

## Lekcja z Dokploy onboardingu (do przyszłego task-file-a)

Dokploy ma 4 scopes env vars — pomylenie = trudny debug:

1. **Service-level Environment** (service → Environment tab) — *runtime*, `process.env.X` w server code. **TU idzie `DISCORD_WEBHOOK_URL`**.
2. **Project-level Environment** (project → Environment) — globalna pula, **NIE injectuje automatycznie**. Wymaga `${{project.X}}` reference w service-level env żeby dotarło do kontenera. Użyteczne gdy wiele serwisów dzieli ten sam secret (DB URL dla app + worker).
3. **Build-time Arguments** (service → Environment → Build-time Args) — `ARG` w Dockerfile-u, dostępne TYLKO przy `docker build`. Dla `NEXT_PUBLIC_*` które są inline'owane w bundle.
4. **Build-time Secrets** — jak Args ale ukryte w logach build-u. Wrzucenie runtime secret-u tutaj = zawsze `process.env.X === undefined` w runtime.

Pomocne dla przyszłych agentów onboardujących Dokploy (np. task `dokploy-dockerfile`, kolejni dev-i).

## Lekcja z widget-u na landing

- **`matura-app/src/middleware.ts`** auth-gated WSZYSTKIE routes oprócz `/`, `/login`, i wyłączeń w `matcher`. `/api/feedback` nie był w exclude → POST z landing-u (unauthenticated) redirectowany do `/login` (307). Fix: `PUBLIC_API_PREFIXES` allowlist evaluowany przed auth-gate. **Applies do każdego przyszłego public API endpoint-a** (np. telemetry, status page, healthcheck).

## Commits

- `51d0f46` — feat(feedback): in-app widget → discord webhook with auto-context
- `705c40e` — fix(feedback): allow unauthenticated POST to /api/feedback

## Plik diff summary
- NEW `matura-app/src/lib/feedback/session-id.ts`
- NEW `matura-app/src/lib/feedback/breadcrumb.ts`
- NEW `matura-app/src/components/feedback/breadcrumb-tracker.tsx`
- NEW `matura-app/src/components/feedback/feedback-widget.tsx`
- NEW `matura-app/src/app/api/feedback/route.ts`
- EDIT `matura-app/src/app/layout.tsx` (+2 imports, +2 mounts in body)
- TODO `matura-app/.env.local.example` (create file — nie istniał)

## Edge cases / gotchas odkryte podczas pracy

- **Discord webhook rate limit** — Discord dławi webhooki przy ~5 msg/5s per hook.
  Launch-week peak feedback volume ~1/minute maks, więc w praktyce nie problem.
  Ale jeśli ktoś będzie flood'ował przez naszego klienta i w-memory rate limit
  zawiedzie, Discord odrzuci z 429. Obsługa: catch 429 w API route → return 503
  "Chwilowe problemy, spróbuj za chwilę" do użytkownika. NIE retry'ować server-side.

- **`usePathname()` w Next.js 15 App Router** — zmienia się na SPA navigation
  (client-side), nie tylko na full reload. Breadcrumb musi updateować się przez
  `useEffect(..., [pathname])`, nie przez router events (to pattern z Pages
  Routera, nieaktualny).

- **`sessionStorage` vs `localStorage` rozróżnienie:**
  - `breadcrumb` → `sessionStorage` (per-tab, reset gdy user zamknie kartę;
    breadcrumb z poprzedniej sesji jest mniej użyteczny dla debug'u).
  - `sessionId` → `localStorage` (persist cross-tab, cross-session; pozwala powiązać
    wiele feedbacków od tej samej osoby bez auth).

- **SSR / `'use client'`** — widget potrzebuje `localStorage`/`sessionStorage`,
  więc musi być `'use client'`. Podczas SSR `return null` (nie próbować render'ować
  bez access do storage). Po hydration pokazuje button. Mount w `layout.tsx` = OK
  bo RSC renderuje shell, client component się hydrate'uje.

- **Z-index clash z grading modalem** — `matura-app/src/components/grading/*`
  używają `z-50`. Widget button `z-40` (pod modalami), widget modal `z-50`
  (ten sam poziom, ale widget modal otwiera się top-level niezależnie, więc w
  praktyce nie nakłada się na grading modal). **Do zweryfikowania w browserze**
  podczas implementacji.

- **GDPR / PII:** Widget NIE zbiera:
  - Klików user-a (tylko breadcrumb pathnames — żadnych tekstów ani identyfikatorów
    interaktywnych elementów).
  - Zawartości formularzy / input-ów.
  - Screenshotów.

  Widget zbiera: pathname, breadcrumb, viewport, user-agent, sessionId (anonimowy
  UUID z localStorage), timestamp, wiadomość (user input), email (user input,
  opcjonalny). Email jest PII, więc w notce modalu explicitly: "Email zapiszemy
  żeby odpisać, nic więcej."

- **Abuse surface: Discord webhook URL MUSI być server-side only.** Nigdy w bundle
  JS, nigdy w publicznym env var. Bo anyone with URL może flood'ować nasz kanał
  z curla. Pattern: `DISCORD_WEBHOOK_URL` (bez `NEXT_PUBLIC_` prefixu) tylko w
  `/api/feedback/route.ts`.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` **Custom build, nie SaaS.** User potwierdził "najprostszą możliwą
  opcję". Rozważone: Sentry User Feedback (wymaga Sentry SDK first — blocker na
  `launch-readiness-ops`), Feedback Fish (free tier limited, Discord tylko przez
  Zapier), Canny/Userback (płatne). Custom ~2h i ~120 linii kodu faktycznie
  szybciej niż setup + konfig jakiegokolwiek SaaS w obecnym stanie repo.

- `[HUMAN]` **Widget generalny osobno od grading-specific feedback (§3.1).**
  User: "to jest zupełnie co innego niż to ocenianie zadania przez AI". Widget
  pokrywa: UI, copy, onboarding, flow, generalne wrażenia. §3.1 (thumb 👍/👎 +
  "zła ocena" button przy grading result) zostaje osobnym taskiem do zrobienia
  po widget'cie.

- `[AGENT]` **Pozycja: bottom-right.** User dał "po prawej/lewej" bez preferencji.
  Standard industry (Intercom, Crisp, Canny — wszystkie right). Mobile: right-
  handed users mają thumb reach lepszy od prawej. Zmiana trivial jeśli user chce.

- `[AGENT]` **Rate limit: 10 req/h per sessionId, NIE per IP.** Feedback spam
  jest low-value (vs grading-spam = $$$) — rate limit jest defensive, nie
  punitive. Wybrany sessionId jako klucz żeby uniezależnić się od XFF timeline
  (rate limit per IP wymaga X-Forwarded-For extraction z Traefik, który jest
  pre-launch-critical w `launch-readiness-ops`, ale jeszcze niezrobiony).
  Tradeoff: ktoś może wyczyścić localStorage i dostać nowy sessionId. Akceptowalne
  — łamanie 10/h jest ręcznym, niski ROI dla abusera.

- `[AGENT]` **Breadcrumb = last 5 pathnames w sessionStorage. NIE click-level.**
  "Ostatnie 5 kroków w nawigacji" to 80% wartości debug'owej za 20% pracy. Click
  tracking wymaga `data-fb` tagów na każdym interaktywnym elemencie, constant
  maintenance podczas ewolucji UI, oraz privacy consideration (co zbieramy?).
  Pomijamy w MVP, dokleimy później jeśli breadcrumb okaże się niewystarczający.

- `[AGENT]` **Brak screenshota, brak kategorii, brak thumb.** Scope-fence.
  Wszystkie trzy mają nie-trywialny cost i każdą można dodać w iteracji 2 jeśli
  signal z MVP pokaże że warto.

- `[AGENT]` **Submit cooldown: 10s disable po wysłaniu feedbacku.** Chroni przed
  akcydentalnym double-submit (user nie widzi toast, klika drugi raz). Trivial —
  `useState` + `setTimeout`.

- `[HUMAN]` **Copy approved 2026-04-23 w full-spec wklejonym przez user-a:**
  header "Powiedz nam co myślisz", kategorie "🐛 Bug / 💡 Pomysł / 💬 Inne",
  placeholder dla email "Email (opcjonalnie, żebyśmy mogli odpisać)", GDPR-
  notka "Wysyłamy też: aktualną stronę, urządzenie, ostatnie odwiedzone
  strony. Bez danych osobowych.", toast sukcesu "Dzięki, przeczytamy. 💚",
  error inline "Coś nie zadziałało — spróbuj jeszcze raz." Public-page
  approval gate — copy **pre-approved w spec-u**, można commit bez drugiej
  rundy.

- `[HUMAN]` **3 kategorie z default "other"** — user wkleił jednoznacznie:
  bug / idea / other, radio-style (jedna zawsze wybrana).

- `[HUMAN]` **Popover ~360px, nie full-screen modal** — user wkleił "popover
  (nie full-screen modal) — karta ~360px szer., również bottom-right".
  Mobile: full-width minus 16px marginesy.

- `[AGENT]` **Inline SVG ikony zamiast lucide-react.** User wkleił "lucide
  MessageCircle" w spec-u, ale codebase (w `src/components/ui/icons.tsx`)
  używa własnych stroke-based SVG. Dodawanie lucide = ~60kB runtime bundle
  + konflikt z konwencją. Dekyzja: inline SVG chat-bubble matchujący styl
  istniejących ikon (viewBox 0 0 20 20, `currentColor`, `strokeLinecap=round`).

- `[AGENT]` **Design tokens zamiast generic `gray-*`.** User-ski reference
  code używał `bg-gray-900`, `border-gray-300`, `text-gray-500`. Codebase
  ma enforced Playful token system (`globals.css` + `matura-app/CLAUDE.md` —
  "No gradients, no decorative shadows"). Mapowanie: `gray-900 → bg-ink`,
  `gray-300 → border-border`, `gray-50 → bg-chip`, `gray-500 → text-ink-muted`.
  Visual diff: pomijalny (ten sam color family), ale konsystencja z resztą
  UI.

- `[AGENT]` **Breadcrumb jako `string[]`, nie `{path, at}[]`.** User-owy
  reference code ma `string[]`. Timestamp per-entry nie jest load-bearing
  (Discord message już ma timestamp całej sesji), uproszczenie wygrywa.

## Acceptance criteria

- [ ] `<FeedbackWidget />` mounted w `matura-app/src/app/layout.tsx` — widoczny
      na każdej stronie (desktop + mobile)
- [ ] Button fixed bottom-right (`bottom-4 right-4`), 44×44px minimum (mobile
      tap target), z-index 40
- [ ] Click → modal/popover z: textarea (required, 3-2000 znaków), email input
      (optional, prosty email regex), submit, close
- [ ] GDPR-notka w modalu — jedna linijka pod polami
- [ ] Submit → `POST /api/feedback` z payload: `{ message, email?, pathname,
      breadcrumb[], viewport, userAgent, sessionId, timestamp }`
- [ ] Rate limit: 10 req/h per sessionId, in-memory Map, cleanup stale entries
      co 1h
- [ ] API route waliduje payload; odpowiada 200 / 400 (walidacja) / 429 (rate
      limit) / 503 (Discord down) / 500 (inne)
- [ ] Discord embed czytelny: title, description (message), fields (URL,
      breadcrumb, device, session, email-or-"brak", timestamp)
- [ ] `DISCORD_WEBHOOK_URL` dodany do `matura-app/.env.local.example` z komentarzem
- [ ] Breadcrumb: `usePathname()` + `useEffect` push ostatnich 5 pathnames do
      `sessionStorage`
- [ ] Session ID: UUID generowany raz w `localStorage`, persist cross-session
- [ ] Po submit: toast success ("Dzięki, przeczytamy 💚"); error: toast error
      z fallback email
- [ ] 10s cooldown po submit przed możliwością ponownego wysłania
- [ ] Widget button icon + copy + GDPR-notka wording **APPROVED przez user-a**
      (public-page approval gate)
- [ ] Discord webhook URL poda user (env var), nie w repo
- [ ] Test manualny: wyślij feedback z localhost → Discord dostaje czytelną
      wiadomość ze wszystkimi polami

## Next concrete step (if I walked away right now)

Kod skończony, build passes clean (tsc + lint + Next.js build z 1093 static
pages, `/api/feedback` zarejestrowany). Pending:

1. **User setup Discord webhook** (instrukcja: `.env.local.example` oraz
   README w commit-message) — webhook URL do `.env.local`, restart `npm run
   dev`.
2. **User live-test** — kliknięcie ikonki bottom-right na dowolnej stronie,
   wysłanie "test", weryfikacja że wiadomość pojawia się na kanale Discord
   z poprawnym embed-em (title, description, pathname, breadcrumb, viewport,
   sessionId).
3. **Po potwierdzeniu że działa** — commit całości jednym commit-em:
   `feat(feedback): in-app widget → Discord webhook z auto-kontekstem`.
   Public-page gate pre-satisfied: copy zatwierdzone przez user-a w
   full-spec wklejonym 2026-04-23, ikona chat-bubble matchuje user-owy
   "lucide MessageCircle" request (przełożona na inline SVG żeby matchować
   codebase convention, brak nowej zależności).
4. **Move task → done** po commit — `docs/tasks/active/` → `docs/tasks/done/`,
   update `docs/state/current.md` Recently done section.

## Build verification — run 2026-04-23 15:05

- `npx tsc --noEmit` → 0 błędów
- `npm run lint` → 0 findings
- `npm run build` → exit 0, 1093 static pages, `/api/feedback` route live
- Warning (nie-blocker): "middleware file convention is deprecated, use proxy"
  — istnieje w repo od wcześniej, nie-związane z tym taskiem, do osobnego PR-a.

## Open questions / needs user input

- **Dokładne copy modalu** — placeholder "Napisz co nie działa..." i nagłówek
  "Co byś zmienił?" są _drafty_. User zatwierdza przed commit (approval gate).
- **Ikona buttona** — SVG chat bubble / SVG question mark / 📬 emoji / inne?
  Preferencja user-a przed finalnym commitem.
- **Discord webhook URL** — kanał na Discordzie trzeba stworzyć (`#feedback`
  lub podobny), webhook z GUI Discord-a → user ustawia w `.env.local` i na
  Dokploy. Nie blokuje implementacji (można test'ować z placeholder webhook-iem).
- **Czy w widgetcie pokazać też osobne pole "twój email do odpowiedzi"** vs
  jedno ogólne pole "email (opcjonalnie)"? Draft ma jedno pole. Jeśli chcesz
  differentiate (np. "email do kontaktu" vs "twój identyfikator") — zmiana trywialna.

## Research / sources actually used

- [docs/user-feedback-strategy.md](../../user-feedback-strategy.md) §1.2 i §3.2 —
  in-app widget był rozważany, 🟢 COULD post-launch. Ten task re-prioritizuje na
  🔴 MUST pre-launch (zmiana statusu tego doka w osobnej edycji).
- [docs/tasks/active/2026-04-22-launch-readiness-ops.md](2026-04-22-launch-readiness-ops.md) —
  rate-limit in-memory pattern (30/h/IP dla `/api/grade`); dla `/api/feedback`
  używamy podobny wzorzec ale per sessionId, 10/h.
- [CLAUDE.md § Public-page approval gate](../../../CLAUDE.md) — widget visible
  na landing, więc copy + ikona wymagają approval.
- [docs/state/current.md](../../state/current.md) — Sentry już [HUMAN]-decided;
  widget komplementarny (instant feedback vs post-error), nie konflikt.
