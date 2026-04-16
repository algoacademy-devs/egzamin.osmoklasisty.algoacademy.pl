# Research

## CKE / OKE coverage

- 2023, 2024, and 2025 use `Formuła 2023`.
- 2015-2022 use `Formuła 2015`.
- The math curriculum is compatible enough for a common tagging layer, but the task structure and
  point totals differ between the formulas.
- The official math reports can cover both levels in one yearly PDF. For example, the 2025
  sprawozdanie contains `Poziom podstawowy` and `Poziom rozszerzony` sections in one document.
- Verified 2025 sprawozdanie structure: 87 pages total, PP section ~pages 4-11 with task table,
  PR section ~pages 12-16, then commentary pages 17-85, then wnioski.

## Curriculum structure

- The common abstraction should be built on official CKE requirement codes and not on ad hoc tags.
- The main official curriculum-oriented sources for this project are the CKE/BIP math informators for
  `Formuła 2023` and the corresponding annexes for `2023-2024`, plus the older `Formuła 2015`
  informators. These documents are the best source for general requirement areas and topic
  grouping, while yearly `sprawozdanie` PDFs are the best source for per-task requirement codes.
- The official math informator for PR explicitly keeps the four general requirement areas:
  `I. sprawność rachunkowa`, `II. wykorzystanie i tworzenie informacji`,
  `III. wykorzystanie i interpretowanie reprezentacji`, `IV. rozumowanie i argumentacja`.
- The official math PR informator also groups content into four stable thematic blocks:
  `liczby rzeczywiste / wyrażenia algebraiczne / równania / układy`,
  `funkcje / ciągi / trygonometria / optymalizacja / rachunek różniczkowy`,
  `planimetria / geometria analityczna / stereometria`,
  `kombinatoryka / prawdopodobieństwo / statystyka`.
- This official grouping aligns well with the current normalized taxonomy:
  `Algebra`, `Funkcje_i_Ciągi`, `Geometria`, `Dyskretna`.

## CKE codes: PP vs PR

- Full observed inventory is collected for PP/PR 2015-2025: 541 tasks and 191 unique CKE codes.
- `cke_to_tags.json` maps all 191 observed codes.
- F2015 uses numeric and prefixed codes like `1.4`, `G10.9`, `P8.3`, `R11.2`; F2023 uses
  Roman-section codes like `I.4` and `XIII.2`.
- PR codes are verified in the full inventory and include advanced topics such as rachunek
  różniczkowy, advanced probability, trigonometric equations, and stereometry.

The taxonomy was rebuilt from the full observed official inventory. Semantic/product review can
still refine names and groupings, but coverage is complete for observed 2015-2025 codes.

## 2015-2020 considerations

- Formuła 2015 was used for matura 2015-2022.
- 2015-2020 use the same formula as 2021-2022 (already in `sources.json`).
- Potential issue: curriculum changes between 2015-2022 (e.g., "gimnazjum → 8 klasy" reform).
  Task structure and requirement code numbering may have shifted slightly across this period.
- F2015 CKE requirement codes are not compatible with the current F2023-oriented mapping keys:
  F2015 uses numeric and prefixed codes like `1.4`, `G10.9`, `P8.3`, `R11.2`, while F2023 uses
  Roman-section codes like `I.4` and `XIII.2`.
- Official 2015-2020 PP/PR sources are now in `sources.json`.
- PDFs are downloaded into `data/raw/matura/`.
- Inventory extraction succeeds for all 2015-2020 PP/PR sprawozdania with no task-count mismatches.

## Extraction strategy

- `sprawozdanie` is the source of record for task difficulty percentages and requirement codes.
- `zasady` is the source of record for answer keys AND full scoring rubrics.
- `arkusz` provides task numbering and point metadata when the report does not include enough detail.
- PDF layouts vary enough that a table-first parser with a text fallback is the safest MVP choice.
- For `arkusz`, image-based extraction is likely more robust than pure regex parsing because task
  headers, formulas, diagrams, and wiązki are laid out visually.

## Killer feature insight

CKE zasady oceniania PDFs contain per-task grading rubrics that are remarkably detailed:

- Exact point breakdowns for each score level (4 pkt, 3 pkt, ..., 0 pkt)
- Partial credit conditions with specific intermediate results
- Common errors and how to handle them (e.g., "if student assumes equilateral triangle → 0 pkt")
- Alternative valid solution approaches (Sposób I, Sposób II, ...)
- Edge cases with explicit scoring rules

This is essentially a ready-made grading prompt for a multimodal LLM. The hypothesis:
feed a photo of a student's handwritten solution + the zasady rubric text to Gemini/Claude
→ the model can grade it with reasonable accuracy.

This needs validation but is the fastest path to a testable product from the scraper output.
Prerequisite: scraper must extract and preserve **full zasady rubric text** per task.

## Risks

- CKE and OKE links may block scripted download attempts.
- Some older reports present tables inconsistently, so extraction should preserve partial data instead of
  forcing perfect structure.
- The Polish requirement text can contain multiple codes for one task, which is why the mapper must be
  deterministic and first-match based.
- PR source URLs use a different code pattern than the first naive guess. For math, the verified
  exam PDF pattern is based on `MMAP/EMAP` with level `R0`, not a separate `MMAR/EMAR` subject
  prefix.
- Zasady rubric text contains math formulas that may not extract cleanly from PDF as plain text.
  For killer feature, may need to use PDF page images rather than extracted text.
- Point totals can differ by year/formula. For example, official PP arkusze state 45 points for
  2021-2022, 46 points for 2023-2024, and 50 points for 2025.
