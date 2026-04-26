# Self-grade dla zadań wielopunktowych — design spec

**Date:** 2026-04-26
**Status:** Pending user review (approval gate before `writing-plans`)
**Scope:** matura-app — student samodzielnie ocenia rozwiązanie wielopunktowego
zadania (jako alternatywa do AI grading), wynik zapisuje się jako `StoredAttempt`
ze źródłem `"self"` i pojawia w „Moje zgłoszenia" obok ocen AI.

## 0. Context

Stan przed:

- Zadania **1-pkt ABCD/TF** mają już instant local grade (klik literki →
  attempt z deterministycznym wynikiem, zapis do localStorage). Brak rozróżnienia
  źródła oceny w `StoredAttempt` poza pustym `fileName` jako proxy dla
  „instant local".
- Zadania **wielopunktowe (2-7 pkt)** mają tylko ścieżkę „kamera → AI grade".
  Po wyczerpaniu quoty AI (anon = 1, free = 20, premium 50/dzień per ADR 0010),
  student nie ma jak zarejestrować swojego rozwiązania.

CEO request 2026-04-26: dodać przycisk „Oceń samodzielnie" obok „Sprawdź AI",
żeby student mógł sam przyznać sobie punkty na podstawie rubryki CKE,
i żeby to liczyło się w attempts/submissions tak samo jak ocena AI (poza tym, że
nie zżera AI quoty).

Powiązane decyzje (nie-supersedowane przez ten dokument):

- **[ADR 0006](../../adr/0006-sso-via-algoacademy-better-auth.md)** —
  auth zewnętrzny przez algoacademy.pl. Self-grade musi działać identycznie
  dla anon (LS-only) i logged-in (LS + DB), bez tworzenia osobnej ścieżki auth.
- **[ADR 0010](../../adr/0010-three-tier-grading-quota.md)** — AI quota.
  Self-grade NIE liczy się do AI quoty (queries.ts już ma
  `WHERE provider <> 'self'` przygotowane).
- **[CLAUDE.md § Auth model + Base value principle](../../../CLAUDE.md)** —
  base value (baza + progress + self-grade + AI grading) musi działać
  bez AI. Self-grade to czwarty element bazy, nie nakładka.

## 1. Non-goals (explicit cuts from V1)

- **Brak edycji już zapisanego self-grade'a.** Submit = immutable attempt.
  Chcesz zmienić → kolejny attempt (Q4-3 confirmed `[HUMAN]` 2026-04-26).
- **Brak zdjęcia / uploadu w self-grade flow.** Tylko liczba punktów + notatka
  tekstowa (Q3-B confirmed `[HUMAN]` 2026-04-26). Storage zdjęć dla self-grade
  to V2 jeśli kiedyś będzie potrzebne.
- **Brak self-grade dla 1-pkt ABCD/TF.** Tam działa instant local — dodanie
  tam self-grade tylko by zaśmiecało UI. Gating: `!isInstantGrade`.
- **Brak „override AI score" jako osobnego konceptu.** Self-grade po AI grade
  to zwykły kolejny attempt w historii, nie linkowany override (Q4-2 confirmed
  `[HUMAN]` 2026-04-26).
- **Brak wymuszania struktury rubryki przez parser-owanie checkboxów.** CKE
  rubryki są tier-based, nie additive. Renderujemy rubrykę jako tekst,
  parser tier-lines tylko enhance'uje subdescriptions pod chipami (parser fail
  = chipy gołe, plain text rubryki — UI nadal w pełni funkcjonalne).
- **Brak migracji historycznych instant ABCD attemptów do `provider='self'`
  w DB.** One zostają w LS. Tylko nowe attempty po deploy'u dostają `source`
  field; legacy LS attempty dostają `source` przez backfill na load
  (`fileName==='' && fileSize===0` → `source='instant'`, inaczej `source='ai'`).

## 2. Architectural overview

```
                        ┌─────────────────────────────┐
                        │  /solve/[id] intro screen   │
                        │                             │
                        │   [📷 Sprawdź AI ]          │   ← primary, zielony #16a34a
                        │   [✏️ Oceń samodzielnie]    │   ← secondary, outline
                        └────────┬───────────┬────────┘
                                 │           │
                  AI flow ───────┘           └─────── self-grade flow (NEW)
                   (existing)                              │
                                                           ▼
                                          ┌─────────────────────────────────┐
                                          │  Phase: "self-grade"            │
                                          │  - chips 0..max (selected one)  │
                                          │  - rubryka (text, scrollable)   │
                                          │  - solution_short box (gdy jest)│
                                          │  - textarea notatki ≥20 znaków  │
                                          │  - [Anuluj] [Zapisz ocenę N/M]  │
                                          └────────┬────────────────────────┘
                                                   │ submit
                                                   ▼
                                       saveAttempt({ source: "self", ... })
                                                   │
                                ┌──────────────────┴────────────────┐
                                ▼                                    ▼
                        localStorage (always)               POST /api/attempts
                        matura:grading-attempts:v1          (logged-in only)
                                                            └─→ DB: provider='self'
                                                                    note=<text>
                                                                    rubric_tier_index=<int|null>
```

**Quota / cost impact:** zero. Self-grade nie woła żadnego API LLM-owego.
Per-attempt cost = 1 INSERT do Postgres (logged-in) lub 1 LS write (anon).

## 3. Decisions (locked through Q1–Q4 round + data analysis)

Wszystkie decyzje confirmed `[HUMAN]` 2026-04-26 chyba że oznaczone inaczej.

### 3.1 Pozycja przycisku (Q1 = B)

Secondary CTA pod „Sprawdź AI" w sekcji intro. Outline button, bez tła,
mniejszy padding. AI primary jest **zielony** (`#16a34a`, Tailwind green-600)
— sygnalizuje „happy path / akcja-do-wykonania". Self-grade pozostaje
neutralny outline.

Odrzucone:
- A (dwa równoległe primary CTA) — decision fatigue na intro
- C (self-grade pojawia się dopiero po AI fail) — nie zaspokaja świadomych
  studentów chcących oszczędzić quotę

### 3.2 Form shape — Variant D (chips + rubryka jako tekst)

Po analizie 222 multipoint open tasks:

| Metryka | Wynik | Implikacja |
|---------|-------|-----------|
| Parser tier-radio coverage (oba formaty: nowy „X pkt – ..." + stary „Zdający otrzymuje ... X p. gdy:") | 63% (139/222) | Tier-radio jako primary nieakceptowalne — 37% zadań dostałoby gołą fallback |
| Parser coverage 2021+ | 90-96% | Nowsze rubryki strukturalne, parser działa stabilnie |
| Parser coverage 2015-2020 | 30-45% | Stare rubryki to proza + multi-sposób + „Schemat oceniania:" sekcje |
| `solution_short` coverage dla multipoint open | 12% (28/227) | Nie da się bazować na „pokażemy poprawną odpowiedź" jako standardzie |

**Wniosek:** chipy 0..max jako primary input + pełna rubryka renderowana
jako tekst zawsze pod spodem + opcjonalny highlight box „Poprawna odpowiedź:"
gdy `solution_short` istnieje. Parser tier-lines DZIAŁA jako enhancement —
gdy się powiedzie, dodaje subdescriptions pod chipami i bold-highlight tier
markerów w tekście rubryki. Gdy fail, chipy pokazują samo „N pkt", rubryka
plain text.

Odrzucone:
- B' (czyste tier-radio) — 37% zadań w fallbacku, niespójne UX
- B'' (plain markdown + numeric input) — gorsze UX dla 63% zadań które mogą
  mieć subdescriptions
- C (slider) — gorsza precyzja dotyku dla 2-3 pkt zadań

### 3.3 Required note ≥20 znaków (Q3 = B)

Self-grade wymaga textarea z minimum 20 znaków („Krótka notatka — co
zapamiętać?"). Walidacja po stronie klienta (submit disabled + counter
„X/20") oraz serwera (Zod schema, 400 jeśli nie spełnione).

Powód: zerowy proof-of-work daje pole do oszustwa „klikam max bez czytania".
Notatka to lekka friction, ale tworzy artifact w historii do którego student
może wrócić.

Odrzucone:
- A (zero proof) — trywialnie kliknąć max
- C (opcjonalne zdjęcie LUB tekst) — wymaga rozbudowy storage/upload, OOS

### 3.4 Anon support (Q4-1)

Anon (niezalogowany) MOŻE robić self-grade. Zapis tylko do localStorage
(bez DB), spójnie z dzisiejszym instant ABCD. Nie łamie ADR 0006 (anon
nadal zero-DB-footprint).

### 3.5 Multi-attempt po AI grade (Q4-2)

Self-grade po AI grade tego samego zadania = nowy osobny `StoredAttempt`
rekord. Bez specjalnego linkowania „override", bez UI sygnalizującego
„druga ocena". Każdy attempt jest niezależny.

### 3.6 Immutable attempts (Q4-3)

Submitted self-grade nie jest edytowalny. Chcesz zmienić → nowy attempt.
Spójne z AI grading flow.

### 3.7 Visual badges na liście (Q4-4)

Lista „Moje zgłoszenia" + task detail attempts dostaje badges:
- 🤖 **AI** (background `#e8f4fd` / fg `#0071e3` — niebieski)
- ✏️ **Własna** (background `#fff4e6` / fg `#c2410c` — pomarańcz)
- ⚡ **Auto** (background `#f0f0ed` / fg `#6b7280` — szary, dla instant ABCD/TF)

To spłaca dług który już istniał (instant ABCD vs AI nie były wizualnie
rozróżnione poza pustym fileName jako proxy).

## 4. Data model changes

### 4.1 `StoredAttempt` (LocalStorage DTO) — `src/lib/attempts.ts`

```typescript
export type AttemptSource = "ai" | "self" | "instant";

export interface StoredAttempt {
  id: string;
  taskId: string;
  taskNumber: string;
  taskTitle: string;
  sourceYear: number;
  sourceLevel: Level;
  fileName: string;          // "" dla self / instant
  fileSize: number;          // 0  dla self / instant
  createdAt: string;
  source: AttemptSource;     // NEW — required
  result: unknown;           // for self: SelfGradeResult, for ai: NormalizedGradeResult
}

export interface SelfGradeResult {
  points_awarded: number;    // user-input, [0..max_points]
  max_points: number;
  note: string;              // ≥20 chars, ≤2000
  rubric_tier_index?: number | null;  // null gdy parser fail / nie kliknął tier
  graded_at: string;         // ISO timestamp
}
```

### 4.2 LocalStorage backfill on load — `loadAttempts()`

Stare attempty bez `source` field dostają backfill:
- `fileName === "" && fileSize === 0` → `source = "instant"`
- inaczej → `source = "ai"`

Backfill jednorazowy na pierwszym `loadAttempts()` po deploy'u. Persisted
back to LS żeby kolejne loady go nie powtarzały.

### 4.3 DB schema — `src/db/schema.ts` + migracja

Tabela `attempts` dostaje dwie nowe kolumny:

```sql
ALTER TABLE attempts
  ADD COLUMN note TEXT,
  ADD COLUMN rubric_tier_index INTEGER;
```

Zmiana check constraintu na `provider`:

```sql
ALTER TABLE attempts DROP CONSTRAINT attempts_provider_check;
ALTER TABLE attempts ADD CONSTRAINT attempts_provider_check
  CHECK (provider IN ('openai', 'self'));
```

Zapisany jako migracja Drizzle + manual SQL file w
`matura-app/docs/manual-sql/` (zgodnie z workflow z postgres-oauth-persistence).

`provider = 'self'` → `model` pozostaje NULL (nie używamy LLM-a),
`note` zawsze populated (≥20 znaków server-validated),
`rubric_tier_index` populated tylko gdy parser tiers + user kliknął chip
matchujący tier — inaczej NULL.

## 5. UI flow + components

### 5.1 Phase machine w `solve-task-shell.tsx`

Istniejący enum:
```typescript
type Phase = "intro" | "capture" | "grading" | "result";
```

Rozszerzony:
```typescript
type Phase = "intro" | "capture" | "grading" | "self-grade" | "result";
```

`"self-grade"` to full-screen phase (nie modal/sheet) — spójne z istniejącymi
phase'ami. Anuluj wraca do `"intro"`. Submit przechodzi do `"result"`.

### 5.2 Pliki dotykane

| # | Plik | Zmiana |
|---|------|--------|
| 1 | `src/components/solve/solve-task-shell.tsx` | Phase `"self-grade"`, secondary CTA pod kamerą, render `<SelfGradeForm/>`, handler submit, tworzenie `StoredAttempt` z `source: "self"`, gating `!isInstantGrade` |
| 2 | `src/components/solve/self-grade-form.tsx` **NEW** | Komponent formularza — chipy 0..max + rubryka jako tekst + opcjonalny solution box + textarea + submit. Self-contained. ~150 linii. |
| 3 | `src/lib/grading-rubric-parser.ts` **NEW** | `parseTieredRubric(rubric, maxPoints): RubricTier[] \| null` — heurystyka łapiąca oba formaty (nowy + stary). ~80 linii. |
| 4 | `src/lib/attempts.ts` | `AttemptSource` type, `source` field na `StoredAttempt`, backfill w `loadAttempts()` |
| 5 | `src/app/api/attempts/route.ts` | POST DTO rozszerzony o `source` / `note` / `rubric_tier_index`, walidacja Zod (note ≥20 gdy source='self', points w [0..max]), persist do DB z `provider='self'` |
| 6 | `src/db/schema.ts` + nowa migracja | `note` + `rubric_tier_index` kolumny, provider check constraint update |
| 7 | `src/components/progress/progress-recent-attempts.tsx` | `<AttemptSourceBadge/>` przy każdej pozycji |
| 8 | `src/components/task-detail/task-attempts.tsx` | `<AttemptSourceBadge/>` w expandable row |
| 9 | `src/components/ui/attempt-source-badge.tsx` **NEW** | Reusable chip — 3 warianty (ai/self/instant). ~30 linii. |
| 10 | `src/lib/grading-rubric-parser.test.ts` **NEW** | Vitest — corpus 50+ rubryk z `data/processed`, gate na coverage ≥60% |

**Nowe pliki: 4** (form, parser, badge, parser test).
**Edytowane: 6.**
**Migracja DB: 1** (2 kolumny + check constraint).

### 5.3 Visual style decisions

- AI primary CTA: `bg-[#16a34a] text-white`, lekki shadow `shadow-sm`
- Self-grade secondary CTA: outline, neutral border, accent na hover
- Chip selected: zielony tła `bg-[#16a34a] text-white`
- Chip default: białe tło, szary border `bg-white border-gray-300`
- Solution box (gdy `solution_short`): tło `bg-emerald-50 border-emerald-200`,
  text `text-emerald-900`. **Empty state: box hides** (brak fallback message —
  rubryka pod spodem zawiera info).
- Notatka counter: `text-emerald-600` gdy ≥20, `text-amber-500` gdy <20
- Result screen po self-grade: ten sam layout co AI result, ale z badge
  „Własna" w topbarze + sekcja „Twoja notatka" zamiast „Błędy/Strony/Podsumowanie"

## 6. Rubric parser (`grading-rubric-parser.ts`)

```typescript
export interface RubricTier {
  points: number;
  description: string;  // pierwsza linia po „X pkt – ..." (max 80 znaków, cut przy newline)
}

export function parseTieredRubric(
  rubric: string | null | undefined,
  maxPoints: number,
): RubricTier[] | null {
  if (!rubric) return null;

  const tierMap = new Map<number, string>();

  // Format A (2021+): "X pkt – opis"
  const newFmt = /^[\s•·*-]*(\d+)\s*(?:pkt|p\.?|punkt(?:y|ów)?)\s*[–\-—:]\s*(.+?)$/gim;
  for (const m of rubric.matchAll(newFmt)) {
    const pts = parseInt(m[1], 10);
    if (pts > maxPoints || tierMap.has(pts)) continue;
    tierMap.set(pts, m[2].trim().slice(0, 80));
  }

  // Format B (2015-2020): "Zdający otrzymuje ... X p. gdy: <description>"
  const oldFmt = /Zdają[^.]{0,80}\.{2,}\s*(\d+)\s*p\.?\s*\n?\s*(?:gdy[:\s]*)?(.{0,200})/gi;
  for (const m of rubric.matchAll(oldFmt)) {
    const pts = parseInt(m[1], 10);
    if (pts > maxPoints || tierMap.has(pts)) continue;
    const desc = m[2].split(/\n|albo|\.[\s•]/i)[0].trim();
    tierMap.set(pts, desc.slice(0, 80));
  }

  // Validation: ≥2 unique tiers AND max tier === maxPoints
  if (tierMap.size < 2) return null;
  if (!tierMap.has(maxPoints)) return null;

  return Array.from(tierMap.entries())
    .sort(([a], [b]) => b - a)
    .map(([points, description]) => ({ points, description }));
}
```

**Test gate (`grading-rubric-parser.test.ts`):** corpus z `matura-scraper/data/processed`,
losowy sample 50+ multipoint open tasks, oczekiwany hit rate ≥60% (current data: 63%).
Test fixtures dla każdego wykrytego edge case (multi-sposób, zagnieżdżone bullety,
„ALBO" alternatywy).

## 7. API contract

### 7.1 POST `/api/attempts` — extended request body

```typescript
{
  id: string;                // UUID, idempotent
  taskId: string;
  taskNumber: string;
  taskTitle: string;
  sourceYear: number;
  sourceLevel: "PP" | "PR";
  fileName: string;          // "" dla self/instant
  fileSize: number;          // 0  dla self/instant
  createdAt: string;
  source: "ai" | "self" | "instant";  // NEW
  note?: string;             // required when source==="self", ≥20 ≤2000
  rubric_tier_index?: number;
  result: {
    points_awarded: number;
    max_points: number;
    // ...source-specific fields
  };
}
```

### 7.2 Walidacja serwera (Zod)

```typescript
const SelfGradePayload = z.object({
  source: z.literal("self"),
  note: z.string().min(20).max(2000),
  result: z.object({
    points_awarded: z.number().int().min(0),
    max_points: z.number().int().min(2),  // 1-pkt nie idą tą ścieżką
  }).refine(r => r.points_awarded <= r.max_points,
    { message: "points_awarded > max_points" }),
  // ... rest
});
```

400 gdy walidacja fail. Kod błędu w body żeby klient mógł pokazać
celowany komunikat (NOTE_TOO_SHORT / POINTS_OUT_OF_RANGE).

### 7.3 Persist

```sql
INSERT INTO attempts
  (id, user_id, task_id, ..., provider, model, points_awarded, max_points, note, rubric_tier_index, created_at)
VALUES
  ($id, $userId, $taskId, ..., 'self', NULL, $points, $maxPoints, $note, $tierIdx, $now)
ON CONFLICT (id) DO NOTHING;
```

### 7.4 Logging

```typescript
safeLogEvent('attempt.self_graded', userId, {
  taskId,
  taskNumber,
  pointsAwarded,
  maxPoints,
  parserHit: tierIdx !== null,
  noteLength: note.length,  // length only, never content
});
```

**Sensitive-data policy compliance** (per CLAUDE.md § Observability):
NEVER log `note` content (free-text, możliwe że emocjonalne / autobiograficzne).
Tylko length + boolean parserHit.

## 8. Edge cases

| Scenariusz | Zachowanie |
|------------|-----------|
| Zadanie 1-pkt ABCD/TF | Self-grade button NIE pokazuje się. Instant grade dalej działa. |
| Rubric brak / pusty string | Form pokazuje chipy + komunikat „Brak rubryki CKE — oceń wedle uznania" zamiast rubric-text bloku. |
| Parser fail | Chipy pokazują same liczby (bez subdesc), rubryka renderowana jako plain text bez bold-highlightu. UI w pełni funkcjonalne. |
| `solution_short` brak | Solution box się nie pokazuje (no fallback message). Rubryka pod spodem zawiera info. |
| Network fail przy logged-in submit | Zapis do LS wykonuje się natychmiast; POST `/api/attempts` jest fire-and-forget z istniejącym retry on next mount. Anon: zero impact (brak DB call). |
| Anon → robi self-grade → loguje się później | Hydration mechanism działa standardowo: `hydrateAttemptsFromDb()` merguje LS attempts z DB-side. Self-grade'y zostają w LS jako anon (bo anon nigdy nie miał DB row). To akceptowalne — same constraint co dla anon AI grades w obecnym modelu. |
| Student wpisze note 19 znaków | Submit button disabled, counter `19/20` w kolorze amber. |
| Student wpisze note 2001 znaków | Textarea ma `maxLength={2000}` HTML attribute + walidacja serwer 400. |
| Multi-attempt (self po AI) | Każdy attempt osobny rekord. Lista sortowana po `createdAt DESC`. |
| Edycja istniejącego self-grade | Niemożliwa. Nie ma UI „edit". Submit zawsze tworzy nowy attempt. |
| Click „Anuluj" w trakcie wypełniania | Wraca do `"intro"`, stan formy zgubiony (jak istniejący `"capture"` flow). Bez confirm modal — brak proof-of-work przed submit, więc lekka anulacja OK. |

## 9. Testing

### 9.1 Unit (Vitest)

- **`grading-rubric-parser.test.ts`** — corpus 50+ random rubryk z
  `matura-scraper/data/processed/matura/*.json`, gate: hit rate ≥60%.
  Test fixtures dla edge cases: multi-sposób, „ALBO", zagnieżdżone bullety,
  pusty rubric, single-tier rubric (powinien wracać `null`).
- **`attempts.test.ts`** — backfill `source` na `loadAttempts()`,
  `saveAttempt({ source: "self" })` zapisuje LS + woła POST, wszystkie 3
  source values są round-trip-safe.

### 9.2 Integration

- **`api/attempts.test.ts`** — POST z `source: "self"`:
  - happy path → 200, DB row z `provider='self'`
  - note <20 znaków → 400 `NOTE_TOO_SHORT`
  - points > max → 400 `POINTS_OUT_OF_RANGE`
  - source missing → 400 (Zod default)
  - source='ai' nadal działa identycznie (regresja)

### 9.3 Manual checklist (E2E pre-launch)

- [ ] Zadanie 4-pkt (parser hit) → klik „Oceń samodzielnie" → chipy z subdesc
      → wybierz 2 pkt → notatka 30 znaków → submit → result screen z badge
      „Własna" → klik wstecz → entry w „Moje zgłoszenia" z badge „Własna"
- [ ] Zadanie 6-pkt z 2015 (parser fail) → form pokazuje chipy gołe + plain
      rubryka → submit działa
- [ ] Zadanie z `solution_short` (1-2 pkt closed_abcd) → solution box widoczny
- [ ] Zadanie bez `solution_short` → solution box hidden, rubryka widoczna
- [ ] Anon flow → submit → LS only, zero DB call w network tab → reload →
      nadal w „Moje zgłoszenia"
- [ ] Logged-in flow → submit → DB row visible w Drizzle Gateway z
      `provider='self', note=<text>`
- [ ] AI grade → potem self-grade tego samego zadania → 2 osobne entries w
      „Moje zgłoszenia" (różne badges, różne czasy, oba widoczne)
- [ ] 1-pkt ABCD task → button „Oceń samodzielnie" NIE pokazuje się
- [ ] Mobile (real device, iOS Safari) — chipy 0..6 mieszczą się czytelnie,
      textarea działa, keyboard nie zasłania submit button

### 9.4 Eval harness — N/A

Self-grade nie używa AI, więc nie wpada do `eval:grading` harness'a.

## 10. Open questions / pending decisions

- **Format `result` JSON dla source='self'** — czy używamy tego samego pola
  `result` co dla AI (z różnym shape per source) czy osobnego `self_grade_result`?
  Default: tego samego (mniej kolumn DB, JSONB elastyczne). Decyzja czeka na
  user review tego speca.

- **Provenance markers w spec'u** — wszystkie Q1-Q4 są oznaczone `[HUMAN]`
  bo confirmed dziś, ale variant D wybrał agent na podstawie analizy danych
  i user zatwierdził generic'em „dobra podoba mi się chyba jest git". Czy
  ta zgoda upgrade'uje agent's pick do `[HUMAN]`? Default: tak,
  user jednoznacznie zaakceptował po obejrzeniu mockupu z danymi.

- **Solution box empty-state copy** — gdy `solution_short` brak (88% zadań),
  default: box hides. Alternatywa: box z napisem „CKE nie podaje krótkiej
  odpowiedzi — zerknij na rubrykę poniżej". Pending user choice (zadałem to
  pytanie ale user pominął — przyjmuję default „hide").

## 11. Implementation order (suggested)

Sub-tasks luźno niezależne, ale taki order minimalizuje rework:

1. **Parser + test** (1-2h) — `grading-rubric-parser.ts` +
   `grading-rubric-parser.test.ts` z corpus gate. Standalone, zero dependencies.
2. **DB migration + schema update** (0.5h) — kolumny + check constraint +
   manual SQL file. Można wgrać do Drizzle Gateway zanim zacznie się pisać
   API endpoint (idempotent ALTER).
3. **`StoredAttempt` + `AttemptSource` type + backfill** (0.5h) — `attempts.ts`
   zmiana typu + `loadAttempts()` backfill. Standalone unit test dla backfill.
4. **`SelfGradeForm` component** (2-3h) — używa parsera, własny stan, submit
   callback. Storybook story / standalone preview na osobnej stronie żeby
   testować bez integracji.
5. **`AttemptSourceBadge` component** (0.5h) — czysta prezentacja, 3 warianty.
6. **API route extension** (1h) — Zod schema, walidacja, persist. Integration
   test.
7. **Solve-shell integration** (1-2h) — phase, secondary CTA, render form,
   handler submit. To jest jedyny duży diff w istniejącym pliku.
8. **Badges w listach** (0.5h) — drop `<AttemptSourceBadge>` w 2 miejscach.
9. **Manual E2E** (0.5h) — przejść checklist powyżej.
10. **Docs** — task file (active → done), `current.md`, daily changelog.

**Total estimate:** 1-1.5 dnia solo, jeden PR.

## 12. Out of scope (explicit)

- Zmiana AI grading flow w żaden sposób (poza zmianą koloru przycisku
  „Sprawdź AI" na zielony — to jest w scope)
- Edycja attemptów (any source)
- Self-grade analytics / statystyki „ile self vs ai" — tylko raw events
  via `safeLogEvent`, dashboardy pull-model przez Drizzle Gateway
- Premium-only self-grade gating — self-grade jest ZAWSZE darmowe
  (nie zżera AI quoty per ADR 0010, brak logiki tier-based)
- Migracja LS → DB dla legacy anon attemptów — jak przy postgres-oauth
  pivocie, anon legacy attempts zostają w LS
