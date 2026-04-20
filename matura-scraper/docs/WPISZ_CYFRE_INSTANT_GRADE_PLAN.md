# Plan: Instant-grade for "wpisz cyfrę" tasks (PR 2015–2018, 4 tasków)

> **Cel tego dokumentu:** zebrać cały kontekst i research w jednym miejscu tak, żeby
> implementacja (scraper + app) była mechaniczna — ktokolwiek podejmuje ten ticket po
> przeczytaniu tego pliku wie dokładnie co robi, co musi jeszcze doprecyzować i kiedy jest
> gotowe.
>
> **Status:** Plan — *not yet implemented*. Research faza: częściowo złożony (szczegóły
> niżej w §"Open research"). Implementacja: ~1h po dokończeniu researchu.

## 1. Problem w jednym zdaniu

Cztery PR zadania z lat 2015–2018 typu "wpisz cyfrę" mają skeleton-only `grading_rubric`
(~200 znaków, sam nagłówek + kod wymagań, bez drabinki punktowej) → LLM ocenia je na ślepo
i halucynuje kryteria → uczeń dostaje nonsensowną ocenę z nonsensownym uzasadnieniem.
Commit `a44578c` załatał *odpowiedź* (hardcoded override na `answer_key`), ale nie *samego
procesu oceniania* — te zadania nadal idą przez LLM photo upload path.

## 2. Afektowane zadania (hard data, verified 2026-04-21)

| ID | PR rok | # | Pts | Answer | Stem (fragment) | Rubric len |
|---|---|---|---|---|---|---|
| `matura_pr_2015_06` | 2015 | 6 | 2 | `143` | "Oblicz granicę … W poniższe kratki wpisz kolejno cyfrę jedności i pierwsze dwie cyfry po przecinku" | ~500 znaków |
| `matura_pr_2016_06` | 2016 | 6 | 2 | `753` | "Wśród 10 tysięcy mieszkańców … oblicz prawdopodobieństwo warunkowe" | ~180 znaków |
| `matura_pr_2017_05` | 2017 | 5 | 2 | `125` | "Reszta z dzielenia wielomianu W(x)=x³−2x²+ax+3 przez dwumian …" | ~200 znaków |
| `matura_pr_2018_05` | 2018 | 5 | 2 | `166` | "Punkt A=(−5,3) jest środkiem symetrii wykresu funkcji homograficznej …" | ~500 znaków |

**Wszystkie cztery:**
- `task_type = "open"` (prawdopodobnie błędna klasyfikacja, patrz §7)
- `max_points = 2`
- Numeryczna odpowiedź 3-cyfrowa: suma dwóch lub trzech liczb z rozwiązania (np. "1 4 3" = 3 kolejne cyfry rozwinięcia)
- Source formula: F2015
- CKE cover page mówi "Wersja A" / "Wersja B" ale **nie ma Wersja A/B w rubric data** — odpowiedź jest ta sama niezależnie od wersji arkusza (weryfikacja: `grading_rubric` tych 4 tasków nie zawiera "Wersja" — patrz python check w §8.1)

## 3. Dlaczego CKE nie dał per-task rubryki tutaj

CKE dla wszystkich PR zadań "wpisz cyfrę" z lat 2015–2018 publikowało **jedną globalną
regułę** w osobnej sekcji PDF-a zasad oceniania (zwykle w Rozdziale "Ogólne zasady
oceniania zadań otwartych" lub sekcja "Schemat oceniania zadań wpisz cyfrę"). Reguła jest
wspólna dla wszystkich takich zadań w danym arkuszu, dlatego nie powielali jej per-task.

**Treść globalnej reguły (hipoteza — wymaga weryfikacji, patrz §8.2):**
> "Za udzielenie poprawnej odpowiedzi (wszystkie cyfry zgodne z oczekiwanym wynikiem) — 2
> punkty. W innym przypadku — 0 punktów."

**Kluczowe pytania do potwierdzenia z oryginalnymi PDF-ami zasad:**
1. Czy jest *jakikolwiek* partial credit (np. 1 pkt za 2/3 poprawnych cyfr w kolejności)?
2. Czy tolerowane są wariacje formatu (spacje między cyframi, przecinki, wiodące zera)?
3. Czy globalna reguła była identyczna dla PR 2015 vs PR 2018 (4 lata)?

Z samego faktu że `a44578c` ustanowił pojedyncze stringowe overrides (`"143"`, `"753"`
itd.) wynika że autor commitu *zakładał* exact-match. Ale żeby to było oficjalnie potwierdzone
trzeba otworzyć te 4 PDF-y zasad i przeczytać.

## 4. Stan obecny — co już jest zrobione (commit `a44578c`)

Scraper-side (w `matura-scraper/src/matura_scraper/pipeline.py:48-53`):
```python
_ANSWER_KEY_OVERRIDES: dict[tuple[str, int, str], str] = {
    ("PR", 2015, "6"): "143",
    ("PR", 2016, "6"): "753",
    ("PR", 2017, "5"): "125",
    ("PR", 2018, "5"): "166",
}
```

Przy merge raw → Task, jeśli standardowa ekstrakcja zwróciła pusty `answer_key` i ID pasuje
do override → wypełnia z override (linie 160-167). Warning logowany przy każdym użyciu.

**Co to rozwiązało:** UI task detail page pokazuje poprawny `answer_key` zamiast pustego
pola. Uczeń widzi "Klucz odpowiedzi: 143".

**Czego NIE rozwiązało:** grading flow. Uczeń klika "Oceń", robi zdjęcie → LLM dostaje
`grading_rubric` o długości ~200 znaków bez kryteriów → LLM ocenia bzdury. Overrides dotykają
tylko display answer_key, nie grading path.

## 5. Proponowane rozwiązanie: instant-grade (Opcja A)

Uczeń wpisuje swoją odpowiedź w input field, app porównuje z `answer_key`, zwraca 2/2 przy
exact match lub 0/2 przy mismatch. **Zero LLM calls, zero photo upload, zero latency.**

To jest **ten sam wzorzec co istniejący 1-pkt ABCD instant-grade** (shipped w commicie
`df2c0d5`, widać w `matura-app/src/components/solve/solve-task-shell.tsx:171`).

### Dlaczego to jest właściwe rozwiązanie

- **Nature zadania jest closed-form.** Uczeń wylicza liczbę, wpisuje cyfry. Nie ma
  otwartego dowodu do oceny. LLM nie ma co *oceniać* — może tylko porównać string.
- **Exact match jest deterministyczny.** Overrides są hand-verified z PDF-ów, więc
  porównanie jest 100% wiarygodne.
- **Zero cost, zero latency, zero kill-switch concerns.** Uczeń klika "Sprawdź", dostaje
  wynik w <50ms, nie dotyka API budget.
- **Spójne UX z istniejącym 1-pkt ABCD.** Te zadania są na tym samym poziomie "closed
  numeric answer" — powinny mieć analogiczny flow.
- **Immune na problemy grading quality** które dotykają reszty LLM-graded (multi-path,
  confidence, refusal, timeout).

### Dlaczego nie inne opcje

- **Opcja B (scraper wkleja globalną regułę do rubryki)** — działa ale zużywa LLM call
  niepotrzebnie. Dobra jako fallback gdyby okazało się że CKE ma partial credit (bo wtedy
  exact-match instant-grade nie oddaje tego poprawnie).
- **Opcja C (banner "AI nie oceni" + disable)** — najgorsze UX. Uczeń widzi zadanie na
  browserze, klika "Zrób", dostaje "nie oceniamy" → frustracja.

## 6. Precedent: jak działa 1-pkt ABCD instant-grade

Odniesienie: `matura-app/src/components/solve/solve-task-shell.tsx:171-185`.

**Wykrycie:**
```typescript
const isInstantGrade = task.task_type === "closed_abcd" && task.max_points === 1;
```

**Multi-version handling (merged "A / D"):**
```typescript
const answerVersions = task.answer_key.split(" / ").map(s => s.trim().toUpperCase());
const isMultiVersion = answerVersions.length > 1;
```

**UI flow:**
1. Jeśli `isInstantGrade` → zamiast photo upload pokaż przyciski A/B/C/D
2. Jeśli też `isMultiVersion` → najpierw picker "Wersja I/II/III", potem ABCD
3. Uczeń klika literę, app porównuje do `answerVersions[selectedVersion]`, zwraca 1/1 lub 0/1
4. Wynik idzie do localStorage attempts z `provider: "instant"` (nie LLM)

**Ten sam shape dla wpisz-cyfrę:**
1. Jeśli `isDigitInstantGrade` → input text field z placeholder "wpisz cyfry" + submit button
2. Wersja picker nie potrzebny (overrides nie mają wariantów wersji; weryfikacja w §8.1)
3. Uczeń wpisuje "143", app porównuje znormalizowane stringi, zwraca 2/2 lub 0/2
4. Attempt zapisany z `provider: "instant"` jak ABCD

## 7. Zmiany w schemacie (`matura-scraper/src/matura_scraper/schemas.py`)

**Opcja 7A — nowy `task_type`:**
Dodać `closed_digit` jako czwarty typ obok `closed_abcd` / `closed_tf` / `open`.

Plusy: semantycznie czyste, łatwy filter w task-browser, jasne dla agenta.
Minusy: migration każdego miejsca które pattern-matchuje na `task_type`.

**Opcja 7B — dodatkowy flag:**
Zostaw `task_type="open"`, dodaj `instant_grade_kind: Literal["none","digit","abcd"] = "none"`.

Plusy: mniej migration surface.
Minusy: dwa niezależne pola przenoszące tę samą semantykę.

**Rekomendacja: Opcja 7A** (`closed_digit`) — spójne z istniejącym `closed_abcd` /
`closed_tf`, semantyka w jednym polu. Migration cost akceptowalny (scraper + 3-4 miejsca
w app).

### Dodatkowe pole: `answer_normalization`

Żeby porównanie było niezależne od formatu (np. "143" vs "1 4 3" vs "1,4,3"), Task powinien
mieć `answer_format` opisujące jak porównywać:
```python
class AnswerFormat(str, Enum):
    exact = "exact"              # dosłowny string match po strip()
    digits_only = "digits_only"  # wyciągnij cyfry, porównaj sekwencję
```

Dla naszych 4 tasków: `answer_format = "digits_only"` (bo uczeń może wpisać "1 4 3" lub
"143" — oba powinny być poprawne).

## 8. Open research (zanim implementacja)

To jest lista rzeczy których nadal nie wiem na 100% — kolejny agent/dev ma je potwierdzić
**PRZED** wdrożeniem. Każdy punkt ma konkretne źródło gdzie szukać.

### 8.1 ✅ Verified — Wersja A/B w rubryce tych 4 tasków

Sprawdzone w live data 2026-04-21:
```python
# Żadne z 4 `grading_rubric` nie zawiera "Wersja A" ani "Wersja B"
# → pojedynczy answer_key wystarczy, brak potrzeby Wersja picker dla tego flow
```

### 8.2 ❓ Niepotwierdzone — dokładna globalna reguła CKE

**Co trzeba zrobić:** otworzyć każdy z 4 PDF-ów zasad oceniania (linki poniżej), znaleźć
sekcję globalną dla "wpisz cyfrę" zadań, przepisać dokładny tekst reguły.

**Źródła (linki CKE — w `pdf_urls.zasady` na każdym z 4 tasków):**
```
pr_2015 #6: data/raw/matura/zasady_pr_2015.pdf
pr_2016 #6: data/raw/matura/zasady_pr_2016.pdf
pr_2017 #5: data/raw/matura/zasady_pr_2017.pdf
pr_2018 #5: data/raw/matura/zasady_pr_2018.pdf
```
(lub pobrać z oficjalnych URL-i CKE w `pdf_urls.zasady` pola Task)

**Pytania które ma potwierdzić badacz:**
1. Czy reguła to **2 pkt exact match / 0 pkt inaczej** (jak zakłada obecny plan)?
2. Jeśli jest partial credit — jak dokładnie (np. "1 pkt za 2 z 3 cyfr w poprawnej
   kolejności")?
3. Czy akceptowane są warianty formatu (spacje, przecinki)?
4. Czy reguła jest identyczna dla wszystkich 4 lat, czy CKE zmieniało reguły w tym okresie?

**Konsekwencja dla planu:** jeśli partial credit istnieje, `answer_format = "digits_only"`
już działa (porównanie cyfra-po-cyfrze umożliwia scoring 0/1/2), ale logika w scoring
funkcji musi to zaimplementować. Jeśli exact-match only → prostszy code path.

### 8.3 ❓ Niepotwierdzone — czy po reformie F2023 istnieją nowe "wpisz cyfrę"

Scraper corpus: 22 sources (PP+PR 2015-2025). Automated regex na "wpisz kolejno / w kratki /
wpisz cyfrę" wykrył tylko pr_2015 #6 (pozostałe 3 mają inne sformułowania stem).

**Hipoteza:** Po F2023 reform (2023+) tego typu zadania dostały proper per-task rubrykę,
więc problem nie rozszerza się na nowsze roczniki.

**Co trzeba zrobić:** spot-check PR 2023-2025 arkusze — czy jest zadanie z **krótką
numeryczną odpowiedzią (bez rozwiązania)**? Jeśli tak → sprawdź czy rubryka ma drabinkę
per-task (jeśli ma, problem nie występuje).

### 8.4 ❓ Niepotwierdzone — czy PP ma podobne wpisz-cyfrę zadania

Automated regex nic nie znalazł w PP, ale scraper mógł przegapić. Warto zweryfikować
ręcznie 1-2 PP arkusze F2015.

## 9. Scraper changes — konkretne

**Plik:** `matura-scraper/src/matura_scraper/schemas.py`

```python
# Nowy enum task_type (lub extend istniejącego Literal)
TaskType = Literal["closed_abcd", "closed_tf", "closed_digit", "open"]

class Task(BaseModel):
    # ... existing fields
    task_type: TaskType
    answer_format: Literal["exact", "digits_only"] | None = None
    grading_quality: Literal["complete", "incomplete"] = "complete"  # <-- nowe, dla display warning
```

**Plik:** `matura-scraper/src/matura_scraper/pipeline.py`

Rozszerzyć `_ANSWER_KEY_OVERRIDES` do carrying task_type hint:

```python
# (level, year, task_number) -> (answer_key, task_type_override, answer_format)
_DIGIT_TASK_OVERRIDES: dict[tuple[str, int, str], tuple[str, str, str]] = {
    ("PR", 2015, "6"): ("143", "closed_digit", "digits_only"),
    ("PR", 2016, "6"): ("753", "closed_digit", "digits_only"),
    ("PR", 2017, "5"): ("125", "closed_digit", "digits_only"),
    ("PR", 2018, "5"): ("166", "closed_digit", "digits_only"),
}
```

W merge funkcji: jeśli ID match → set `task_type="closed_digit"`, `answer_format="digits_only"`,
answer_key z dict. Grading_quality zostaje "complete" bo dla closed_digit globalna reguła
CKE jest znana i exact-match pokrywa ocenianie.

**Regeneracja:** `uv run matura-scraper run --all --level ALL` → sync do app.

**Testy:** `tests/test_pipeline.py` dodać regression test:
- 4 zadania mają `task_type == "closed_digit"`
- `answer_format == "digits_only"`
- `answer_key` niepusty, zgodny z hardcoded

## 10. App changes — konkretne

**Plik:** `matura-app/src/lib/types.ts`

```typescript
type TaskType = "closed_abcd" | "closed_tf" | "closed_digit" | "open";
// task interface: add answer_format?: "exact" | "digits_only"
```

**Plik:** `matura-app/src/components/solve/solve-task-shell.tsx`

Obok istniejącego `isInstantGrade`:
```typescript
const isDigitInstantGrade = task.task_type === "closed_digit";
const isClosedInstant = isInstantGrade || isDigitInstantGrade;
```

UI rendering (nowa branch):
```tsx
{isDigitInstantGrade ? (
  <section className="bg-surface border border-border rounded-sm p-4">
    <label>Wpisz wynik:</label>
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9 ,.-]*"
      placeholder="np. 143"
      value={digitInput}
      onChange={(e) => setDigitInput(e.target.value)}
    />
    <button onClick={handleSubmitDigit}>Sprawdź</button>
  </section>
) : isInstantGrade ? (
  /* existing ABCD picker */
) : (
  /* existing photo upload */
)}
```

Scoring function (nowy helper):
```typescript
function normalizeDigits(s: string): string {
  return s.replace(/[^0-9]/g, ""); // strip everything non-digit
}

function gradeDigitAnswer(userInput: string, answerKey: string, maxPoints: number): GradingResult {
  const match = normalizeDigits(userInput) === normalizeDigits(answerKey);
  return {
    points_awarded: match ? maxPoints : 0,
    max_points: maxPoints,
    criteria: [{
      criterion: "Wpisanie poprawnych cyfr",
      points: match ? maxPoints : 0,
      explanation: match
        ? "Odpowiedź zgodna z oczekiwaną."
        : `Oczekiwano: ${answerKey}. Wpisano: ${userInput || "brak"}.`
    }],
    errors: match ? [] : [`Odpowiedź niepoprawna. Oczekiwano: ${answerKey}.`],
    strengths: match ? ["Poprawna odpowiedź"] : [],
    summary: match
      ? `Poprawnie! ${maxPoints}/${maxPoints} pkt.`
      : `Niepoprawnie. Poprawna odpowiedź: ${answerKey}.`,
    provider: "instant",
    confidence: 1.0,
    need_human_review: false,
  };
}
```

Attempt persistence: ten sam flow co ABCD instant — `saveAttempt(taskId, result)` z
`provider: "instant"`.

**Testy:** Vitest:
- `normalizeDigits("1 4 3")` → `"143"`
- `normalizeDigits("1,4,3")` → `"143"`
- `gradeDigitAnswer("143", "143", 2)` → 2/2
- `gradeDigitAnswer("1 4 3", "143", 2)` → 2/2 (whitespace tolerance)
- `gradeDigitAnswer("142", "143", 2)` → 0/2
- `gradeDigitAnswer("", "143", 2)` → 0/2

## 11. Acceptance criteria

Po wdrożeniu:

- [ ] 4 target tasks mają `task_type === "closed_digit"` w JSON
- [ ] 4 target tasks mają `answer_format === "digits_only"`
- [ ] 4 target tasks mają niepusty `answer_key` (już są po `a44578c`)
- [ ] Solve page dla tych 4 tasków pokazuje text input zamiast photo upload
- [ ] Submit z poprawną odpowiedzią → 2/2 + zielony badge
- [ ] Submit z niepoprawną odpowiedzią → 0/2 + komunikat "Oczekiwano: XYZ"
- [ ] Whitespace / przecinki w user input nie rozwalają porównania
- [ ] Attempt zapisany w localStorage z `provider: "instant"` (nie LLM)
- [ ] Task browser pokazuje score badge jak dla ABCD instant-grade
- [ ] Zero LLM API calls dla tych 4 tasków
- [ ] E2E test: rozwiązanie każdego z 4 zadań kończy się instant-grade (nie photo upload)
- [ ] `GRADING_QUALITY_EDGE_CASE` banner (z §7) **nie pokazuje się** dla tych 4 po
      wdrożeniu (bo grading jest teraz deterministyczny, nie niekompletny)

## 12. Edge cases

- **Uczeń wpisuje "0143"** (leading zero): normalizacja digits_only → "0143" vs "143" → no
  match. **Decyzja:** zostawić jako no-match; przykład: `143` to cyfra jedności + 2 cyfry po
  przecinku, nie można dodawać wiodących zer. Jeśli research w §8.2 pokaże że CKE toleruje
  → zmienić `normalizeDigits` żeby robiło `.replace(/^0+/, "")`.
- **Uczeń wpisuje "1.4.3"** (kropki): normalizacja strippingowa → "143" → match. OK.
- **Uczeń wpisuje tekst "sto czterdzieści trzy"**: no match. **Decyzja:** nie
  tolerować słów, CKE oczekuje cyfr. Komunikat błędu wyjaśnia.
- **Uczeń wpisuje "143 " (trailing space)**: normalizacja → "143" → match. OK.
- **Uczeń submituje pusty input**: 0/2 + komunikat "Wpisz odpowiedź". Frontend validation
  przed submit.
- **Uczeń klika "Sprawdź" wielokrotnie**: każde kliknięcie = nowy attempt w localStorage.
  Zgodne z zachowaniem ABCD instant-grade.

## 13. Effort estimate

Zakładając że research §8.2 potwierdzi exact-match (2 pkt all-or-nothing):

| Task | Effort |
|---|---|
| §8.2 research (otworzyć 4 PDF-y, przeczytać regułę) | ~30 min |
| Schema + pipeline changes + tests | ~45 min |
| Regenerate JSON + sync | ~5 min |
| App types + solve-task-shell branch + gradeDigitAnswer + tests | ~45 min |
| Manual E2E verification all 4 tasks | ~10 min |
| **Total** | **~2.5h** |

Jeśli research §8.2 pokaże że jest partial credit (1 pkt za 2/3 poprawnych) → dodatkowe
~20 min na rozbudowę scoring function.

## 14. Cross-references

- Discovery w: [DATA_AUDIT_2026-04-20.md §6](DATA_AUDIT_2026-04-20.md#6--s1--pr-wpisz-cyfrę-z-niekompletną-rubryką-4-tasków)
- Istniejący patch (answer_key only): commit `a44578c`, `pipeline.py:48-53`
- Documented w: [EXTRACTION_EDGE_CASES.md](EXTRACTION_EDGE_CASES.md) — dated 2026-04-20 entry
- Precedent: 1-pkt ABCD instant-grade — commit `df2c0d5`, patrz
  `matura-app/src/components/solve/solve-task-shell.tsx:171`
- Framework dla decyzji "fix before launch": [`docs/launch-decision-framework.md`](../../docs/launch-decision-framework.md)
  — ten edge case scoring = Trust-fatal (uczeń dostaje nonsens ocenę na 4 zadaniach →
  nie wraca) + Reversible (można naprawić jednym deployem). Dlatego fix przed launch.

## 15. Execution checklist (gdy wszystko zaplanowane)

Do odznaczenia przez osobę wdrażającą:

- [ ] §8.2 research zrobiony, global CKE rule potwierdzona (dopisać w tym pliku co pokazały PDF-y)
- [ ] §8.3 research zrobiony (czy F2023 też ma problem)
- [ ] §8.4 research zrobiony (czy PP ma problem)
- [ ] Jeśli §8.3/8.4 ujawnia więcej tasków → dodać do `_DIGIT_TASK_OVERRIDES`
- [ ] `schemas.py` zmiana (TaskType + answer_format + grading_quality)
- [ ] `pipeline.py` zmiana (`_DIGIT_TASK_OVERRIDES`, merge logic)
- [ ] Scraper unit testy (4 tasky sklasyfikowane jako `closed_digit`)
- [ ] `uv run matura-scraper run --all --level ALL` + `cd matura-app && npm run sync-data`
- [ ] `matura-app/src/lib/types.ts` zmiana
- [ ] `solve-task-shell.tsx` nowa branch dla `isDigitInstantGrade`
- [ ] `gradeDigitAnswer` helper + unit testy
- [ ] `npx tsc --noEmit && npm run lint && npm run build` clean
- [ ] E2E manual: wszystkie 4 tasky przechodzą przez instant path
- [ ] Commit + wpis do `EXTRACTION_EDGE_CASES.md` oznaczający że grading-side fix shipped
- [ ] (optional) Update `GRADING_AUDIT_2026-04-20.md` żeby oznaczyć ten edge case jako
      zamknięty
