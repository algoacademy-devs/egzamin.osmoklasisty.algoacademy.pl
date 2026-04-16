# Taxonomy Semantic Review

This review checks whether the current normalized taxonomy is good enough for search and recommendation use, not whether the extraction pipeline is complete.

Context from [DECISIONS.md](DECISIONS.md):
- Scope is official main-session PP/PR maturas for 2015-2025.
- Tags should be shared across formula changes when the mathematical skill is effectively the same.
- Raw CKE codes stay in the task payload for provenance and auditability.

## Current Taxonomy

The taxonomy currently has 4 mega-tags and 25 normalized sub-tags.

- `Algebra`
  - `liczby_rzeczywiste`
  - `potęgi_pierwiastki_logarytmy`
  - `wyrażenia_algebraiczne`
  - `wielomiany_wyrażenia_wymierne`
  - `równania_nierówności`
  - `wartość_bezwzględna_parametry`
  - `układy_równań`
- `Funkcje_i_Ciągi`
  - `funkcje_własności_wykresy`
  - `funkcja_liniowa`
  - `funkcja_kwadratowa`
  - `funkcje_wykładnicze_logarytmiczne`
  - `ciągi`
  - `granice_szeregi`
  - `rachunek_różniczkowy`
  - `optymalizacja`
- `Geometria`
  - `trygonometria`
  - `równania_trygonometryczne`
  - `planimetria`
  - `geometria_analityczna`
  - `geometria_wektorowa_okręgi`
  - `stereometria`
- `Dyskretna`
  - `kombinatoryka`
  - `prawdopodobieństwo`
  - `prawdopodobieństwo_zaawansowane`
  - `statystyka`

Observed-code coverage is complete: all 191 observed CKE requirement codes in the inventory map to one of these sub-tags.

## Distribution Across Inventory Tasks

Method: each inventory task is counted once using its first mapped CKE requirement code. This is the right level for search/recommendation usefulness because it approximates the tag a learner would actually browse by.

| Sub-tag | Tasks |
| --- | ---: |
| `planimetria` | 67 |
| `równania_nierówności` | 58 |
| `ciągi` | 43 |
| `stereometria` | 40 |
| `geometria_analityczna` | 39 |
| `potęgi_pierwiastki_logarytmy` | 34 |
| `trygonometria` | 29 |
| `funkcje_własności_wykresy` | 27 |
| `wyrażenia_algebraiczne` | 26 |
| `funkcja_kwadratowa` | 19 |
| `statystyka` | 18 |
| `kombinatoryka` | 16 |
| `prawdopodobieństwo` | 15 |
| `rachunek_różniczkowy` | 15 |
| `liczby_rzeczywiste` | 14 |
| `funkcja_liniowa` | 12 |
| `układy_równań` | 10 |
| `wartość_bezwzględna_parametry` | 10 |
| `optymalizacja` | 10 |
| `równania_trygonometryczne` | 9 |
| `granice_szeregi` | 7 |
| `wielomiany_wyrażenia_wymierne` | 6 |
| `prawdopodobieństwo_zaawansowane` | 6 |
| `geometria_wektorowa_okręgi` | 6 |
| `funkcje_wykładnicze_logarytmiczne` | 5 |

## Suspicious or Awkward Buckets

### `planimetria`
This is the biggest catch-all bucket by a wide margin. It currently absorbs a lot of different flat-geometry ideas:
- triangles, quadrilaterals, circles, similarity, and older formula variants
- some CKE code families from older F2015/R7/VIII/G10 style requirements

For search, this is usable, but it is too broad if the goal is precise recommendations.

### `równania_nierówności`
This is also too broad. It covers:
- equations
- inequalities
- absolute value constraints
- equation-solving patterns that learners would not naturally search as one topic

This is the most obvious candidate for a future split.

### `geometria_wektorowa_okręgi`
This bucket mixes two different learner intents:
- vector geometry
- circles / analytic geometry around circles

The current merged tag is serviceable, but it is semantically awkward and likely too mixed for good filtering.

### `geometria_analityczna`
This is broad, but not obviously wrong. It is a reasonable search bucket for now because it is internally coherent and the corpus uses it often.

### `stereometria`
Also broad, but coherent enough to keep. This is a valid learner-facing bucket, especially for exam prep search.

### `ciągi`
This is broad but acceptable. It is a natural top-level search term and maps well to learner intent.

### `prawdopodobieństwo_zaawansowane`
This one is tiny, but it is useful. It isolates harder PR-style probability, especially conditional probability and total probability. Keep it distinct.

### `granice_szeregi`
Small, but useful and distinct from derivative work. Keep it separate from `rachunek_różniczkowy`.

## Concrete Recommendations

### Keep as-is for now
- Do not rename the taxonomy immediately.
- Do not merge `prawdopodobieństwo` and `prawdopodobieństwo_zaawansowane`.
- Do not merge `granice_szeregi` with `rachunek_różniczkowy`.
- Keep `funkcje_wykładnicze_logarytmiczne`, `wielomiany_wyrażenia_wymierne`, and `optymalizacja` as small but coherent buckets.

### Recommended future splits
- Split `geometria_wektorowa_okręgi` into:
  - `geometria_wektorowa`
  - `okręgi_koła`
- Split `równania_nierówności` into:
  - `równania`
  - `nierówności`
  - `wartość_bezwzględna` if the corpus keeps treating absolute value separately
- Consider splitting `planimetria` if finer recommendation granularity becomes important:
  - `figury_płaskie`
  - `okręgi`
  - `podobieństwo_i_tales`
  - possibly a separate `wielokąty`/`trójkąty` family if search demand justifies it

### Possible renames only if the product wants cleaner labels
- `funkcje_własności_wykresy` could become a more explicit learner label such as `funkcje_i_wykresy`
- `geometria_wektorowa_okręgi` is the clearest candidate for a name change because the current label reads like two topics glued together

## Decision

Mapping coverage is complete for the current inventory:
- 191 observed CKE codes
- 191 mapped codes
- 0 unmapped observed codes

So the right conclusion is not “coverage work remains”; it is “semantic refinement is optional.” The taxonomy is already good enough to ship search/recommendation features, but the broad buckets above are the main places where finer splits would improve precision later.
