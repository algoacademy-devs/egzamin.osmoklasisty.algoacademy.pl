---
id: 2026-04-28-rozwiazania-analysis-page
status: active
priority: P1
created: 2026-04-28
updated: 2026-04-28 00:00
blocks: []
blocked-by: []
owner: —
---

# Strona analizy rozwiązania `/rozwiazania/[taskId]/[attemptId]`

## Cel

Kliknięcie próby na `/rozwiazania` otwiera dedykowaną stronę z pełną analizą: wybrana odpowiedź vs prawidłowa (instant), zdjęcie + komentarze AI (otwarte), klucz oceniania i linki CKE.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Studenci wracają do swoich rozwiązań, żeby zrozumieć błędy. Obecna ścieżka prowadzi z powrotem do widoku "rozwiąż zadanie" — mylące i uciążliwe. Dedykowana strona analizy to kluczowy element retention (użytkownik widzi swoje postępy i rozumie błędy) i trust (widzi zdjęcie + klucz CKE).

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 00:00 — plan zatwierdzony przez użytkownika; branch `feat/rozwiazania-analysis-page` utworzony
- 2026-04-28 — schema.ts: dodano `photoData: pgBytea("photo_data")` do tabeli `attempts` (nullable)
- 2026-04-28 — grade-result-normalize.ts: dodano `selectedAnswer?: string` do NormalizedGradeResult i normalizeGradeResult()
- 2026-04-28 — solve-task-shell.tsx: ABCD już miał `selected_answer`; dodano `selected_answer` do raw w submitTfInstant (był tylko `selected_tf`) i submitThreeDigits (był tylko `selected_three_digit`) — normalizeGradeResult teraz wyciąga jednolicie via `raw.selected_answer`
- 2026-04-28 — /api/grade/route.ts: dodano wyciąganie JPEG bajtów z `photoDataUrl` (po przecinku w data URL → Buffer.from base64), przekazywane jako `photoData` do `insertAttempt`; błąd przy konwersji non-fatal (próba zapisana bez foto)
- 2026-04-28 — nowy endpoint GET /api/attempts/[id]/route.ts: zwraca `{ photoDataUrl: string | null }` dla właściciela próby; Cache-Control private max-age 3600
- 2026-04-28 — nowa strona /rozwiazania/[taskId]/[attemptId]/page.tsx (server wrapper) + AttemptAnalysisClient (client component): header z wynikiem, sekcja zamkniętych odpowiedzi, zdjęcie/extractedSolution dla AI, komentarze AI, samoocena, rubryka z "Pokaż więcej", linki CKE
- 2026-04-28 — progress-recent-attempts.tsx: zmiana linku z /solve/[taskId]?attempt=... na /rozwiazania/[taskId]/[attemptId]
- 2026-04-28 — lint fix: `setIsLoadingPhoto(true)` synchronicznie w useEffect → zastąpione przez `photoDataUrl === undefined` jako stan ładowania; setState wywołane tylko w callbackach fetch
- 2026-04-28 — tsc+lint+build: czyste (0 błędów); /rozwiazania/[taskId]/[attemptId] pojawia się w build output jako SSR dynamic route
- 2026-04-28 (UX polish round) — `[HUMAN]` request: usunąć kartę "Samoocena" (redundantne z headerem), pokazać "Twoja odpowiedź" + "Prawidłowa odpowiedź" osobno z kolorami (zielony jeśli OK, czerwony jeśli źle); fix multi-version PP answer_key ("A / B / C") renderowane jako raw string
- 2026-04-28 — `grade-result-normalize.ts`: dodano `correctAnswer?: string` do NormalizedGradeResult; reads `raw.correct_answer ?? raw.correct_tf`
- 2026-04-28 — `solve-task-shell.tsx` + `solve-task-shell-trening.tsx`: wszystkie 3 instant submissions (ABCD/TF/3-digit) zapisują teraz `correct_answer: effectiveKey` (wersja-specyficzna) zamiast `task.answer_key` (raw multi-version string); ABCD multi-version PP nie pokaże już "A / B / C" — tylko literę dla wersji którą uczeń rozwiązał
- 2026-04-28 — `attempt-analysis-client.tsx`: `SelfGradeSection` → `SelfNoteSection` (renderuje się tylko jeśli notatka istnieje; brak dublowania punktów z headera); `ClosedAnswerSection` zawsze pokazuje obie linie (wybrana + prawidłowa) z kolorem `text-ok`/`text-bad` na wybranej (na podstawie `pointsAwarded === maxPoints`); preferuje `result.correctAnswer` nad `task.answer_key` (fallback dla legacy attemptów)
- 2026-04-28 — `[HUMAN]` correction round: usunięty h2 "Twoja odpowiedź" z karty (redundantny — label "Twoja odpowiedź:" jest teraz wewnątrz dl); zmieniono label "Wybrana odpowiedź" → "Twoja odpowiedź:"; logika koloru przepisana z `pointsAwarded === maxPoints` na string-equality `selectedAnswer.toUpperCase() === correctAnswer.toUpperCase()` (per [HUMAN] spec); 3-digit instant submission zapisuje teraz `correct_answer: correct ? joined : task.answer_key` żeby string-equality dawała match gdy uczeń trafił poprawny wariant z accepted set ("123, 124" → user "124" → store "124", zielony)

## Edge cases / gotchas odkryte podczas pracy

- `photo_data` BYTEA jest nullable — stare próby (przed wdrożeniem) nie mają zdjęcia; fallback na `extractedSolution`
- Anon nie może wysyłać zdjęć — `photo_data` dotyczy tylko zalogowanych AI-prób
- `selected_answer` nie jest w starych instant-grade wynikach — graceful fallback: pokaż tylko prawidłową odpowiedź bez "twoja odpowiedź"
- `tasks.ts` używa `fs.readFileSync` — server-only; dlatego URL zawiera `[taskId]` żeby server mógł załadować task
- `dynamicParams` domyślnie `true` dla tej trasy — SSR on-demand, nie SSG (UUID attemptId jest arbitralny)
- Konwersja Buffer → base64 dla odpowiedzi API: `buffer.toString("base64")`, odpowiedź = `data:image/jpeg;base64,...`

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` zdjęcia → BYTEA w `attempts` (Postgres), nie localStorage — użytkownik potwierdził
- `[HUMAN]` anon nie ma dostępu do wysyłania zdjęć → brak fallback localStorage dla foto
- `[AGENT]` URL = `/rozwiazania/[taskId]/[attemptId]` — zawiera taskId żeby server mógł załadować task bez API round-trip
- `[AGENT]` nowy endpoint `GET /api/attempts/[id]` zwraca tylko `photoDataUrl` (nie pełny result) — list endpoint nie ładuje foto
- `[AGENT]` `pgBytea` już zdefiniowany w schema.ts — reuse zamiast nowego customType

## Acceptance criteria

- [ ] Kliknięcie próby na `/rozwiazania` → otwiera `/rozwiazania/[taskId]/[attemptId]`
- [ ] Instant-grade: widać wybraną odpowiedź (jeśli dostępna) i prawidłową odpowiedź
- [ ] AI-graded: widać zdjęcie (z DB) lub `extractedSolution` (fallback) + komentarze AI + rubrykę + linki CKE
- [ ] Self-grade: widać punkty + notatkę + rubrykę + linki CKE
- [ ] Linki CKE (arkusz + zasady) działają
- [ ] tsc + lint + build clean
- [ ] Wygląd poprawny na mobile (375px)

## Next concrete step (if I walked away right now)

Kod gotowy, build czysty. Następny krok: **SQL migration** — wkleić do Drizzle Gateway na `db.algoacademy.pl`:
```sql
ALTER TABLE attempts ADD COLUMN photo_data BYTEA;
```
Potem zcommitować branch i otworzyć PR do main. Po deploy: smoke test ręczny (rozwiąż ABCD + wgraj zdjęcie, sprawdź stronę analizy).

## Open questions / needs user input

- (none)

## Research / sources actually used

- `matura-app/src/db/schema.ts` — `pgBytea` custom type już tam jest
- `matura-app/src/app/api/attempts/route.ts` — struktura POST/GET
- `matura-app/src/components/progress/progress-recent-attempts.tsx` — obecne linki
