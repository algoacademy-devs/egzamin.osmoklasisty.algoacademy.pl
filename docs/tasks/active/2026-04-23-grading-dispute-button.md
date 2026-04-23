---
id: 2026-04-23-grading-dispute-button
status: active
priority: P1
created: 2026-04-23
updated: 2026-04-23 17:30
blocks: []
blocked-by: []
owner: —
---

# Grading dispute button — one-click "Nie zgadzam się z oceną" → Discord

## Cel
Pod każdym świeżym grading-result (non-instant, non-historical) subtelny
button **Nie zgadzam się z oceną**. Jeden klik → POST `/api/grading-dispute`
multipartem ze zdjęciem ucznia + kontekstem → Discord webhook dostaje
embed z inline-załączonym zdjęciem, werdyktem AI, tekstem ucznia (jeśli
był), task metadata, attemptId.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Grading quality = killer feature. Zła ocena = trust death → user churn.
Obecny mechanizm (thumbs 👍/👎 + reason radio w `grade-feedback.tsx`)
zapisuje **do localStorage only** — zero widoczności dla zespołu,
zero sygnału do debugowania promptu/modelu/rubryki.

Z nowym button-em: user klika → my mamy **zdjęcie jego rozwiązania +
dokładny werdykt AI** na Discordzie w sekundę. Ta para (photo, AI verdict)
to gotowa eval-fixture do prompt-tuningu / model-comparison przez
`npm run eval:grading`. Bez tego przed launchem grading quality jest
czarną skrzynką.

Ship PRZED launchem (maj 2026) bo pierwsze 2 tygodnie prod-u są oknem
gdzie musimy łapać grade-quality issues w real-time.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-23 18:05 — **v2 iteracja po user feedback "UX się zjebał":**
  - Usunięty `<GradeFeedback>` thumbs z solve-task-shell feedbackSlot
    (pliki `grade-feedback.tsx` + `grading-feedback.ts` zostają na dysku,
    orphaned pending 2-week signal review — jak dispute button wystarczy
    wolumenowo, usuniemy w osobnym commit-cie).
  - `<GradingDisputeButton>` przepisany z one-click na **expand-to-form**:
    closed = subtelny link-styled text "Nie zgadzam się z oceną", click →
    rozwija card z **optional textarea** (2000 char, counter) + Wyślij /
    Anuluj. User może submit pusty (1-klik signal) lub wypełnić (2-klik
    rich signal) — oba działają identycznie server-side.
  - `route.ts` przyjmuje nowe pole `disputeText` obok `studentText` —
    pierwsze to "dlaczego się nie zgadzam" (z dispute form), drugie to
    "co pisałem przed gradingiem" (z SolveIntro). Discord embed renderuje
    oba jako osobne pola żeby nie mylić. Field labels zmienione na
    "💬 Dlaczego się nie zgadza" (rozwiązanie disputes) i
    "✍️ Tekst pisany przed gradingiem" (previous-context).
  - Pozostał do zrobienia: wyciąć `<GradeFeedback>` z
    `solve-task-shell.tsx` (jeden edit 5 linii) + verify + commit.

- 2026-04-23 18:20 — **v3 iteracja — auto-dismiss thanks toast.** User
  feedback po zobaczeniu v2: "po dzięki sprawdzimy to powinno zniknąć
  po kilku sek". Fix: nowy phase `dismissed` + `useEffect` z
  `setTimeout(..., 2500ms)` który przechodzi z `submitted` na
  `dismissed`. W `dismissed` render `null` — czysty UI, zero ghost
  toast-a, zero możliwości double-submit-u tego samego attempt-u
  (duplicate intent = noise na Discord). 2500ms zgodne z
  `ATTEMPT_TOAST_TTL_MS` w `AttemptToast` żeby timing feedback'ów
  był konsystentny w całej aplikacji.

- 2026-04-23 17:30 — task file + 3 pliki src napisane (v1, one-click):
  - NEW `matura-app/src/components/solve/grading-dispute-button.tsx` —
    one-click button, zero-friction (bez confirm step, bez textarea).
    Spinner podczas submitu, po success render tylko "Dzięki, sprawdzimy
    to. 💚" (button znika), po error inline czerwony text.
  - NEW `matura-app/src/app/api/grading-dispute/route.ts` — multipart
    handler. Przyjmuje `photo: File` + `payload: JSON`, waliduje (max
    5 MB photo, rate limit 20/h per sessionId), forwarduje do Discord
    webhook jako **multipart** z `files[0]=photo` + `payload_json=embed`.
    Discord hostuje zdjęcie, pokazuje inline w embed-zie przez
    `attachment://` URL.
  - EDIT `matura-app/src/middleware.ts` — dodane `/api/grading-dispute`
    do `PUBLIC_API_PREFIXES` (ten sam pattern co dla `/api/feedback`).

## Edge cases / gotchas odkryte podczas pracy

- **Discord webhook multipart format to rzadka wiedza:** nie `files=`,
  nie `attachments=`, tylko `files[0]` (index) + `payload_json` jako
  OSOBNE form-data fields. Photo referencowane z embed-u przez
  `image.url = "attachment://<filename>"`. Filename musi matchować to
  co w form-data. Sanityzacja filename-a (tylko `[a-zA-Z0-9._-]`) bo
  Discord przy dziwnych znakach nie wyrenderuje inline.

- **Photo file available TYLKO po świeżym grade.** `solve-task-shell.tsx`
  trzyma `photo: File` w state, ale historical attempts z list history
  tego nie mają (attempts.ts persist-uje tylko metadata, nie fotkę).
  Dlatego button gated przez `isHistorical` prop (tak samo jak istniejące
  thumbs z `grade-feedback.tsx`). Post-launch iteracja: rozważyć persist
  photo-ref (S3? Dokploy volume?) jeśli okaże się że ludzie chcą
  dispute-ować stare oceny.

- **Purple embed color (0xa855f7) świadomy wybór** — wizualnie wyróżnia
  się od ogólnego feedback-u (zielony/czerwony/pomarańczowy per kategoria).
  Filtruje się w Discord kanale jako "grading disputes" na rzut oka.

- **Rate limit 20/h per sessionId (vs 10/h dla feedback).** Real student
  w sesji nauki może legitymalnie zgłosić 5-10 disputes. Stricter limit
  blokowałby prawdziwych userów.

- **Istniejący `grade-feedback.tsx` (thumbs) ZOSTAJE.** Thumbs 👍
  zostaje jako 1-click positive signal w localStorage (internal analytics).
  Thumbs 👎 + reason picker też zostaje (nie breakuje obecnego flow),
  ale nowy button to **realny kanał do zespołu**. Docelowo: jeśli data
  pokaże że thumbs 👎 jest unused po wprowadzeniu dispute button-a,
  można go w kolejnej iteracji usunąć. Na razie **coexistence bez breakage**.

- **Payload size:** embed z pełnym AI verdict + rubric clause + user text
  może zbliżać się do 6000 char Discord-embed limit. Server truncate-uje
  każde pole (summary 600, key_mistake 400, rationale 600, student text 500)
  żeby nigdy nie przekroczyć. Jeśli pola są dłuższe — dostaniesz `…` suffix
  znakiem że coś zostało obcięte.

- **Photo filename:** frontend wysyła `context.photo.name` (czasem jest
  "image.jpg" z kamery, czasem "IMG_1234.HEIC" z iPhone-a). Server
  sanityzuje `[^a-zA-Z0-9._-]` → `_`, fallback "solution.jpg". Discord
  attachment filename nie jest critical UX-owo ale dobrze żeby miał
  .jpg/.png extension dla preview.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` **Zero-friction, single-click:** bez textarea, bez confirm
  step. User pytał "po prostu klik → Discord i tyle?", potwierdziłem że
  to jest realny win bo 90% debug value to sama para (photo, AI verdict).
  Textarea można dodać jako optional iteracja jeśli data pokaże że
  potrzebujemy "why".

- `[HUMAN]` **Keep thumbs coexistence:** nie demolujemy istniejącego
  `grade-feedback.tsx`, tylko dodajemy nowy button pod nim. Założenie: po
  tygodniu patrzymy na Discord i decydujemy czy thumbs mają dalszy sens
  vs same disputes.

- `[AGENT]` **Purple embed color** — `0xa855f7` wyróżnia dispute od
  ogólnego feedback-u. Color-code dla szybkiego triage w kanale Discord.

- `[AGENT]` **20 req/h per sessionId rate limit** — 2× looser niż
  feedback widget bo disputes są legitymalne w wyższych wolumenach
  podczas sesji nauki.

- `[AGENT]` **Button nie ma confirm step** — worst case accidental submit
  = jeden Discord ping, blast radius znikomy, cost of false-positive
  << cost of false-negative (user który chciał zgłosić ale się rozmyślił
  przez 2 klikanie).

## Acceptance criteria

- [ ] Button "Nie zgadzam się z oceną" widoczny pod grading result dla
      non-instant, non-historical attempts (freshly graded in current session)
- [ ] Klik → spinner → toast "Dzięki, sprawdzimy to. 💚" (success) lub
      czerwony inline error (failure)
- [ ] Discord embed ma: emoji 🎓, fioletowy pasek, inline-załączone
      zdjęcie rozwiązania, fields z (Kto, Email, Zadanie, AI werdykt,
      AI uzasadnienie, Student text jeśli był, attemptId, Ścieżka)
- [ ] Rate limit 20/h per sessionId
- [ ] Hidden na historical attempts (brak photo w state)
- [ ] Hidden na instant-grade (closed_abcd 1-pkt — lokalny grading,
      brak AI call, dispute nie ma sensu)
- [ ] `matura-app/src/middleware.ts` przepuszcza POST bez auth (tak jak
      `/api/feedback`)
- [ ] End-to-end test na prod: dispute z zadania → Discord dostaje embed
      z photo + context

## Next concrete step (if I walked away right now)

Zostało: (1) wpiąć `<GradingDisputeButton />` do `solve-task-shell.tsx`
jako dodatkowy render pod `<GradeFeedback />` w `feedbackSlot`, z
propami `context={task, attemptId, photo, studentText, result}` +
`isHistorical={result === null}`, (2) verify tsc/lint/vitest/build,
(3) commit + push + czekać na Dokploy auto-deploy, (4) test na prod
curl-em + klikiem w UI.

## Open questions / needs user input

- (none — scope lock-in w chatcie przed klepaniem)

## Research / sources actually used

- [`docs/tasks/done/2026-04-23-feedback-widget.md`](../done/2026-04-23-feedback-widget.md) —
  bazowy pipeline (identity, session-id, Discord webhook, rate limit pattern)
- [`docs/user-feedback-strategy.md`](../../user-feedback-strategy.md) §3.1 —
  grading-quality feedback (thumbs + "wrong grade" button) oznaczone
  🔴 MUST pre-launch. Ten task zadowala część "wrong grade" button.
- [`matura-app/src/components/solve/grade-feedback.tsx`](../../../matura-app/src/components/solve/grade-feedback.tsx) —
  istniejący thumbs UI (localStorage only); nie modyfikowane, coexistence.
- Discord webhook multipart docs: https://discord.com/developers/docs/resources/webhook#execute-webhook
  (ref dla `files[N]` + `payload_json` form-data pattern).
