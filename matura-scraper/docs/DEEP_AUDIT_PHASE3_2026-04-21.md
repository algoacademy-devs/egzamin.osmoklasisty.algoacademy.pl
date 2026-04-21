# Deep Audit Phase 3 — 2026-04-21

Trzecia iteracja auditu, wykonana przez scraper expert agent po zakończeniu
Sprintów A i B. Cel: znaleźć to, czego dwie poprzednie fale auditu nie złapały
albo niedoszacowały.

Parowane dokumenty:
- [DEEP_AUDIT_2026-04-20.md](DEEP_AUDIT_2026-04-20.md) — fala 1 (geometria, multi-part, 2023-2025, multi-path)
- [DEEP_AUDIT_PHASE2_2026-04-21.md](DEEP_AUDIT_PHASE2_2026-04-21.md) — fala 2 (per-rok 2015-2022 + systemic)
- [DATA_AUDIT_2026-04-20.md](DATA_AUDIT_2026-04-20.md) — automated census

---

## TL;DR

Znaleziono **2 nowe krytyczne findings** i **1 strukturalne ryzyko**:

1. **S0 🚨 `pp_2025_11` false positive naszego Sprint A fixu** — 4-pkt fill-in task
   pozostał sklasyfikowany jako `closed_abcd` mimo classifier hardeningu.
2. **S0 🚨 Multi-part parent stem systemowo niszczony przez scraper** — 24 sub-tasks
   (10 rodzin, PP 2023-2025 + PR 2023-2025) tracą shared stem i rysunek. LLM grading
   multi-part jest fundamentalnie ślepy.
3. **Ryzyko strukturalne: `validate.py` nie łapie ŻADNEGO z bugów Sprint A+B** —
   brak ochrony przed regresją w przyszłych zmianach scrapera.

Oba findings są S0 bo **dotyczą gradingu, nie tylko kosmetyki UI**.

---

## Finding 1 — `pp_2025_11` false positive

### Problem

Task `matura_pp_2025_11` (4 pkt) to fill-in z czterema podzadaniami:
> *"Uzupełnij zdania. Wpisz odpowiednie przedziały w wykropkowanych miejscach..."*

Student wpisuje 4 różne przedziały (np. `[-4,4)`, `(-3,3]`, itd.).

W JSON po Sprint A+B:
- `task_type: "closed_abcd"` (błąd — to OPEN fill-in)
- `answer_key: "A"` (zupełnie błędne)
- `max_points: 4`

### Root cause

Sprint A #2 dodał `_CLOSED_POSITIVE_RE` jako guard przeciw mis-klasyfikacji OPEN
jako closed_abcd:
```python
_CLOSED_POSITIVE_RE = re.compile(
    r"dwie\s+poprawne\s+odpowiedzi"
    r"|poprawne\s+uzupe[łl]nienie"    # <-- za szeroki!
    r"|wybranie\s+\w+\s+poprawn",
    re.IGNORECASE,
)
```

Rubryka `pp_2025_11` zawiera `"4 pkt – poprawne uzupełnienie czterech zdań"`
(opis CKE dla fill-in) — matchuje `poprawne uzupełnienie`, więc guard nie
obniża klasyfikacji do OPEN. Ale to jest dosłownie fill-in, nie ABCD.

### Wpływ na grading

- UI pokazuje fake "Odpowiedź: A" dla 4-pkt fill-in
- Instant grader nie odpala (tylko 1-pkt ABCD), więc idzie do LLM
- LLM prompt zawiera `answer_key: "A"` jako "correct answer" — mylący sygnał
- Student pisze cztery przedziały, model potencjalnie oceni w kontekście "Czy A?"

### Fix

Punktowy override w `_TASK_TYPE_OVERRIDES` + `_ANSWER_KEY_OVERRIDES`:
- `("PP", 2025, "11")`: task_type → `open`, answer_key → prawdziwe 4 przedziały z rubryki.

Plus rozważyć zawężenie `_CLOSED_POSITIVE_RE` aby `poprawne uzupełnienie` wymagało
explicit markera ABCD-stylu (np. "wybranie", "A/B/C/D").

---

## Finding 2 — Multi-part parent stem systemowo niszczony (S0, większy impact)

### Problem

W zadaniach multi-part (numer z kropką: `12.1`, `12.2`, `12.3`) arkusz CKE
zazwyczaj ma strukturę:

```
Zadanie 12. [GENERAL STEM]
  W kartezjańskim układzie współrzędnych narysowano wykres
  funkcji y = f(x) (zobacz rysunek).
  [rysunek]

12.1. Dokończ zdanie. Wybierz właściwą...
12.2. Największa wartość funkcji f w przedziale [-4,1]...
12.3. Funkcja g jest określona wzorem g(x) = f(x)-3. Oblicz...
```

Sub-taski **referują do `f(x)` z parent stem** (sam wykres, opis kontekstu).
Bez parent context sub-task jest niezrozumiały.

### Root cause

`matura-scraper/src/matura_scraper/extractors/arkusz.py` zawiera funkcję
`_drop_group_headers_blocks` która **celowo usuwa parent `Zadanie 12.`** jako
"group header" — bo parent jest tylko wprowadzeniem, a same punktowane są 12.1,
12.2, 12.3.

Problem: ta reguła **ignoruje że parent block zawiera stem + figurę**.
Extractor traktuje je jak puste nagłówki grupy.

### Skala

Zweryfikowano w DEEP_AUDIT_PHASE2 Agent 2 i potwierdzone teraz:
- **10 rodzin multi-part, 24 sub-taski total**
- PP 2023: 5 rodzin (12.x, 31.x, etc.)
- PP 2024: 6 rodzin
- PP 2025: 7 rodzin
- PR 2023-2025: 6 rodzin

Efekt w JSON dla `matura_pp_2023_12_1`:
```json
{
  "number": "12.1",
  "title": "Zadanie 12.1. (0–1) Dokończ zdanie. Wybierz właściwą odpowiedź...",
  "grading_rubric": "Zadanie 12.1. (0–1)\n[wymagania CKE]\nRozwiązanie\nWersja A B",
  ...
}
```

**Nigdzie w danych nie ma `y = f(x)`** — kluczowego kontekstu.

### Wpływ na grading

- Student rozwiązując 12.2 ("oblicz max f na [-4,1]") widzi pytanie bez
  kontekstu — musi zgadnąć co to f
- LLM grading dostaje `title` i `grading_rubric` bez informacji o f.
  Przykład: LLM może zaakceptować dowolną wartość liczbową jako "rozsądną"
- Dodatkowo rubryka dla multi-part często jest skeletowa
  (`"1 pkt – poprawna odpowiedź. 0 pkt – niepoprawna."`) — bez parent kontekstu
  LLM nie ma jak zweryfikować merytoryki

### Fix — propozycje architektoniczne (do decyzji)

| Opcja | Opis | Koszt | Risk |
|---|---|---|---|
| A | Dodać `parent_stem: str\|None` do `Task` schema. Propagować w pipeline. Update types.ts + app. | ~2h | Medium (schema change) |
| B | Pre-pendować parent stem do `title` sub-partów. | ~30 min | Low (tylko scraper) |
| C | Pre-pendować parent stem do `grading_rubric` sub-partów jako "### Kontekst zadania nadrzędnego". | ~30 min | Very low (additive) |
| D | Kombinacja: `parent_stem` field + zachowane w rubric dla LLM. | ~2.5h | Medium |

**Szczegóły będą przez architect agent.** Wstępnie preferowana opcja C —
najmniejsze ryzyko, największy zysk (LLM widzi kontekst gdzie go potrzebuje),
bez zmian schema.

---

## Finding 3 — `validate.py` coverage gap

### Problem

Przeczytałem `validate.py` — sprawdza tylko:
- Duplicate IDs
- Duplicate task numbers per level
- cke_percent range `[0, 100]`
- difficulty_rating range `[800, 2400]`
- Expected task counts per source

Nie sprawdza **żadnego** z bugów które ręcznie naprawialiśmy w Sprint A+B:
- PDF chrome residuals w rubryce
- PUA codes w rubryce
- Answer_key pattern validation (czy ABCD to naprawdę ABCD)
- Title duplicate prefix / ladder markers
- Identical multi-version (`"A / A"`)
- Closed tasks z empty answer_key
- OPEN multipoint z rubric < 400 chars (skeleton signal)
- Multi-part bez parent stem

### Ryzyko

Przyszły `uv run matura-scraper run --all` z nową zmianą w np. `zasady.py` może
**cichaczem** wprowadzić regresję — CI przechodzi (bo validate warunków nie sprawdza),
testy jednostkowe przechodzą (bo testy nie mają real PDFs), JSON wygląda normalnie
w diff.

Utracimy pracę z Sprint A+B, nie zauważymy tego przez tygodnie.

### Fix

`validate.py` hardening z 8-10 nowych checków (warnings-first, zgodnie z locked
decision). Plus `test_validate.py` z testami regresyjnymi.

---

## Priorytet wdrożenia

Expert agent zaproponował: **validate hardening najpierw** (fundacja przeciw regresji).

Moja analiza: **multi-part parent stem fix najpierw** — ma bezpośredni impact
na grading quality dla 24 tasków (5% korpusu OPEN). Validate.py hardening jest
fundacyjny ale nie user-facing.

**Proponowana kolejność**:
1. `pp_2025_11` override (quick win, 10 min)
2. Multi-part parent stem fix (~45-60 min, największy impact)
3. `validate.py` hardening (~45 min, prevent regression)
4. Sprint B cosmetic cleanup — osobny commit albo na końcu

---

## Source

Expert agent run 2026-04-21, runtime ~7 min, cross-referenced:
- Pełny kod `matura-scraper/src/matura_scraper/` (5 plików)
- 4 audyty z 2026-04-20 i 2026-04-21
- Sample 20+ tasków z różnych lat
- `arkusz.py::_drop_group_headers_blocks` root cause'd for multi-part
- `_CLOSED_POSITIVE_RE` root cause'd for pp_2025_11

Full agent output zachowany w git commit log / transcript.
