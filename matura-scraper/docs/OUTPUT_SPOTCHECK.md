# Output Spot Check

Date: 2026-04-08

Representative processed files checked:

- `data/processed/matura/pp_2015.json`
- `data/processed/matura/pr_2015.json`
- `data/processed/matura/pp_2021.json`
- `data/processed/matura/pr_2022.json`
- `data/processed/matura/pp_2025.json`
- `data/processed/matura/pr_2025.json`

## Summary

The sampled outputs are structurally sound. All sampled files contain the plural
`cke_requirement_codes` field on every task, and `grading_rubric` is present and substantial in all
six files. The main quality difference is OCR noise in older rubrics, especially `pp_2015.json`, but
that does not look like a schema or extraction failure.

## Spot Check Table

| File | Tasks | Points | Sample task | Plural codes | Rubric quality |
|---|---:|---:|---|---|---|
| `pp_2015.json` | 34 | 50 | `1` -> `Algebra / liczby_rzeczywiste`, `1.8`, 1 pt | yes | substantial, OCR-noisy but complete |
| `pr_2015.json` | 16 | 50 | `1` -> `Algebra / wartość_bezwzględna_parametry`, `R1.1`, 1 pt | yes | substantial |
| `pp_2021.json` | 35 | 45 | `1` -> `Algebra / potęgi_pierwiastki_logarytmy`, `1.4`, 1 pt | yes | substantial |
| `pr_2022.json` | 15 | 50 | `1` -> `Algebra / potęgi_pierwiastki_logarytmy`, `R1.2`, 1 pt | yes | substantial |
| `pp_2025.json` | 35 | 50 | `1` -> `Algebra / potęgi_pierwiastki_logarytmy`, `I.3`, 1 pt, raw codes `I.3/I.4` | yes | very substantial |
| `pr_2025.json` | 13 | 50 | `1` -> `Funkcje_i_Ciągi / funkcje_wykładnicze_logarytmiczne`, `V.14`, 2 pts | yes | very substantial |

## What Looks Good

- Final task payloads include both `cke_requirement_code` and `cke_requirement_codes`.
- Tagging is consistent with the normalized taxonomy:
  - algebraic tasks map to `Algebra`
  - function/sequence/calculus tasks map to `Funkcje_i_Ciągi`
  - geometry tasks map to `Geometria`
  - combinatorics/probability/statistics tasks map to `Dyskretna`
- Rubrics are not truncated in the sample outputs. The 2025 rubrics are especially detailed and
  long enough to be useful as grading prompts.
- Sample PR outputs show nontrivial task types and point values are being preserved correctly.

## Issues Found

- `pp_2015.json` rubric text is visibly OCR-noisy in places, which makes it less pleasant to read,
  but it still contains the full grading content.
- `pp_2021.json` and `pp_2022.json` are 45-point papers, not 50-point papers. That is reflected in
  `sources.json` now and matches the official arkusz front page.
- The sample `pp_2025.json` first task has multiple raw CKE codes (`I.3` and `I.4`) while the
  normalized tag uses the first winning code. That is expected behavior, but it is worth keeping an
  eye on for search/ranking UX.

## Recommended Follow-Up

1. Do a semantic review of the 25-tag taxonomy names for recommendation/search quality.
2. Run one dirty multimodal grading test using a rich 2025 rubric and a real student solution photo.
3. If OCR readability matters for the product, add a later pass for rubric cleanup or image-based
   rubric extraction on older PDFs.
